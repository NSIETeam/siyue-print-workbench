// 讲义组装与本地导出：把草稿 + 书目 + 题图拼成结构化讲义，再交给 ml-docx 生成 .docx
import { docxFromBlocks } from './ml-docx.mjs?v=20261203-siyue4';
import { siyueLayout, moduleLabel } from './ml-style.mjs?v=20261203-siyue4';
import { tidyShot } from './ml-crop.mjs?v=20261203-crop3';
import { kvGet, kvSet, cachedJson } from './ml-cache.mjs';

const IMG_TTL = 7 * 24 * 60 * 60 * 1000;
// 裁图逻辑版本：改动 ml-crop 时同步 +1，避免命中旧裁图的本地缓存
const CROP_VER = 'c3';
const BOOK_TTL = 30 * 60 * 1000;
const enc = value => encodeURIComponent(value);

function bytesToBase64(bytes) {
  let out = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) out += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  return btoa(out);
}
function base64ToBytes(text) {
  const bin = atob(text);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

// 题图接口先返回一组图片地址，再逐张取（与阅读器「题图」按钮同一套接口）
async function imageLinks(ctx, question, meta) {
  const candidates = [];
  if (meta?.previewPath) candidates.push(meta.previewPath);
  if (meta?.originalImagePath) candidates.push(meta.originalImagePath);
  candidates.push('/module-library/candidate-original-image?id=' + enc(question.id) + '&revision=' + enc(question.revision || ''));
  for (const path of candidates) {
    try {
      const result = await ctx.api(path);
      const list = result?.images || result?.question?.images || [];
      if (Array.isArray(list) && list.length) return list;
    } catch { /* 换下一个来源 */ }
  }
  return [];
}

/** 把一组图片地址落成裁图：去掉页眉品牌条、页脚页码和四周白边，只留正文。 */
async function shotsFromLinks(ctx, links, text = '') {
  const shots = [];
  for (const link of links) {
    try {
      const blob = await ctx.fetchResource(link);
      if (!blob.type.startsWith('image/')) continue;
      const bytes = new Uint8Array(await blob.arrayBuffer());
      const bitmap = await createImageBitmap(blob).catch(() => null);
      const shot = { b64: bytesToBase64(bytes), w: bitmap?.width || 640, h: bitmap?.height || 180, type: blob.type };
      bitmap?.close?.();
      const tidy = await tidyShot(shot);
      if (!tidy?.empty) shots.push(tidy);
    } catch { /* 单张失败不影响整份讲义 */ }
  }
  return shots;
}

/** 取一道题的全部裁图；本机缓存过就不再请求 */
async function questionImages(ctx, question, meta) {
  const key = 'ml:ml1:img:' + CROP_VER + ':' + question.id + ':' + (question.revision || '');
  const hit = await kvGet(key, IMG_TTL);
  if (hit?.value?.shots?.length) return hit.value.shots;
  const links = await imageLinks(ctx, question, meta);
  const shots = await shotsFromLinks(ctx, links, meta?.text || question.text || '');
  if (shots.length) void kvSet(key, { shots });
  return shots;
}

/** 讲解板块的裁图：接口与题图同构，先取图片地址列表，再逐张落地。 */
async function noteImages(ctx, note) {
  if (!note?.previewPath) return [];
  const key = 'ml:ml1:noteimg:' + CROP_VER + ':' + note.id + ':' + (note.revision || '');
  const hit = await kvGet(key, IMG_TTL);
  if (hit?.value?.shots?.length) return hit.value.shots;
  let shots = [];
  try {
    const result = await ctx.api(note.previewPath);
    shots = await shotsFromLinks(ctx, result?.images || [], note.text || '');
  } catch { /* 接口不可用时退回文字 */ }
  if (shots.length) void kvSet(key, { shots });
  return shots;
}

/** OCR 出的讲解文字常混着重复页眉，只留下像「【知识点1：平行线性质】」这样的短句做小标题。 */
export function noteCaption(text) {
  const lines = String(text || '').split(/[\r\n]+/).map(s => s.trim()).filter(Boolean);
  // OCR 常把「【知识点1：平行线性质】」拆成两行，合并冒号结尾的半截标题。
  const merged = [];
  for (let i = 0; i < lines.length; i++) {
    let line = lines[i];
    if (/^【[^】]*[：:]$/.test(line) && lines[i + 1]) line += lines[++i];
    merged.push(line);
  }
  const picked = merged.filter(line => line.length <= 60 && /知识点|知识梳理|知识讲解|方法总结|考点|公式/.test(line));
  return [...new Set(picked)].slice(0, 3).join('；');
}

/**
 * 组装讲义结构。
 * 草稿只存 id 与 revision，标题、题号、题图都要回书目里取，这里统一补齐。
 */
export async function collectHandout(ctx, draft, templates) {
  const template = templates.find(t => t.id === (draft.handoutTemplate || 'standard')) || templates[0] || {};
  const books = new Map();
  for (const module of draft.modules || []) {
    if (books.has(module.bookId)) continue;
    const hit = await cachedJson('ml:ml1:book:' + module.bookId, BOOK_TTL,
      () => ctx.api('/module-library/books/' + enc(module.bookId)));
    books.set(module.bookId, hit.value);
  }

  const booksUsed = [];
  for (const module of draft.modules || []) {
    const value = books.get(module.bookId);
    if (value?.book && !booksUsed.some(b => b.id === value.book.id)) booksUsed.push(value.book);
  }
  const lectures = [];
  const media = new Map();
  const missing = [];
  let imageAt = 0, questionAt = 0, noteAt = 0;

  const pickKeyOf = (bookId, id) => (bookId || '') + '::' + (id || '');
  const pickedModules = new Set((draft.modules || []).map(m => pickKeyOf(m.bookId, m.moduleId || m.id)));

  /**
   * 把某个模块的知识梳理收进 entry。
   * 原稿的讲解图带页眉、页码，先按题图同一套规则裁干净再放进讲义。
   */
  async function fillNotes(entry, detail, pickKey, withKnowledge) {
    if (!withKnowledge) return;
    // 原稿拆行时会把页码单独拆成一行（文字只有「83」这种），那不是知识板块，丢掉。
    const noteRows = (detail.noteRows || []).filter(n => n && (n.previewPath || noteCaption(n.text)))
      .filter(n => !/^[\s\d·•.,，、/\-—]+$/.test(String(n.text || '')));
    for (const note of noteRows) {
      let shots = [];
      try { shots = await noteImages(ctx, note); } catch { /* 讲解图失败时退回文字 */ }
      const caption = noteCaption(note.text);
      // 整行只是品牌页眉（学期年级 + 教研组）且图也是一条扁横条时，不算知识板块。
      const firstLine = String(note.text || '').split(/[\r\n]+/).find(Boolean) || '';
      const headerLike = /(20\d\d\s*[·.\-/年]?\s*\d{0,2}\s*[春夏秋冬]季)|(教研室|教研组|数学组)\s*编|思跃培优/.test(firstLine);
      const informative = shots.some(s => s.h > s.w * 0.15);
      if (headerLike && !informative) continue;
      if (!shots.length && !caption) continue;
      const pictures = [];
      for (const shot of shots) {
        const name = 'n' + (++imageAt) + '.png';
        media.set(name, base64ToBytes(shot.b64));
        pictures.push({ name, w: shot.w, h: shot.h });
      }
      entry.notes.push({ slot: Math.max(0, Number(note.beforeQuestionIndex) || 0), caption: pictures.length ? '' : caption, pictures });
      noteAt++;
    }
    // 有些模块的原稿只拆出知识点文字、没有拆出讲解图：用文字补一块知识梳理，保证每个模块都能带。
    if (!entry.notes.length) {
      const caption = noteCaption((detail.notes || []).join('\n'));
      if (caption) entry.notes.push({ slot: 0, caption: caption.startsWith('【') ? caption : '【知识梳理】' + caption, pictures: [] });
    }
  }

  for (const module of draft.modules || []) {
    const book = books.get(module.bookId);
    let lecture = null, detail = null;
    for (const item of book?.lectures || []) {
      const found = (item.modules || []).find(m => m.id === (module.moduleId || module.id));
      if (found) { lecture = item; detail = found; break; }
    }
    if (!detail) { missing.push(module.moduleId || module.id || ''); continue; }
    const lectureTitle = lecture.title || '';
    let bucket = lectures.find(l => l.title === lectureTitle);
    if (!bucket) { bucket = { title: lectureTitle, modules: [] }; lectures.push(bucket); }
    const bookId = module.bookId;

    // 原稿把知识梳理单独放在每讲的「讲内内容」里，老师通常只选模块一/二/三。
    // 这里按讲补一次，让每个模块都自带这段知识介绍，不用再手动选「讲内内容」。
    if (!bucket.seeded) {
      bucket.seeded = true;
      if (draft?.layout?.knowledgeAuto !== 'off') {
        const knowledge = (lecture.modules || []).find(m => moduleLabel(m).knowledge && (m.noteRows || []).length);
        const knowledgeKey = knowledge ? pickKeyOf(bookId, knowledge.id) : '';
        if (knowledge && !pickedModules.has(knowledgeKey)) {
          const head = { title: '知识梳理', questions: [], notes: [] };
          await fillNotes(head, knowledge, knowledgeKey, draft?.layout?.knowledge?.[knowledgeKey] !== false);
          if (head.notes.length) bucket.modules.push(head);
        }
      }
    }

    const entry = { title: detail.title || '讲义模块', questions: [], notes: [] };
    // 每个模块的题量与知识板块都由老师单独调；键固定为 书::模块，换顺序也不会错位。
    const pickKey = pickKeyOf(bookId, module.moduleId || module.id);
    const limit = Math.max(0, Number(draft?.layout?.limits?.[pickKey]) || 0);
    const withKnowledge = draft?.layout?.knowledge?.[pickKey] !== false;
    await fillNotes(entry, detail, pickKey, withKnowledge);

    const picked = limit ? (module.questions || []).slice(0, limit) : (module.questions || []);
    for (const question of picked) {
      const meta = (detail.questions || []).find(q => q.id === question.id);
      let shots = [];
      try { shots = await questionImages(ctx, question, meta); } catch { /* 记为缺失 */ }
      if (!shots.length) { missing.push(question.id); continue; }
      const pictures = [];
      for (const shot of shots) {
        const name = 'q' + (++imageAt) + '.png';
        media.set(name, base64ToBytes(shot.b64));
        pictures.push({ name, w: shot.w, h: shot.h });
      }
      entry.questions.push({ label: question.label || meta?.label || '', pictures });
      questionAt++;
    }
    if (entry.questions.length || entry.notes.length) bucket.modules.push(entry);
  }

  return { template, books: booksUsed, lectures, media, missing, stats: { modules: lectures.reduce((n, l) => n + l.modules.length, 0), questions: questionAt, notes: noteAt } };
}

/** 从同一份版式模型生成 Word；页眉页脚、三线表、虚线框都在 docx 里是真元素。 */
export async function buildDocx(ctx, model, draft, title) {
  const layout = await siyueLayout(ctx, model, draft);
  // 目录页码：先按 PDF 的排版算一遍（只算不画），Word 里再留 PAGEREF 域供打开时更新。
  if (layout.blocks.some(b => b.kind === 'toc')) {
    try {
      const { pdfPageNumbers } = await import('./ml-pdf.mjs?v=20261203-siyue4');
      await pdfPageNumbers(layout, model.media, ctx);
    } catch { /* 算不出页码时目录留空，Word 里按 F9 仍可更新 */ }
  }
  const template = model.template || {};
  const bytes = docxFromBlocks(layout.blocks, {
    brand: layout.brand,
    fontSize: Math.round((Number(template.fontSize) || 11) * 2),
    marginMm: Number(template.marginMm) || 18,
    media: model.media,
    page: template.paper || 'A4',
    spacing: layout.spacing
  });
  return { bytes, blocks: layout.blocks, layout };
}

/** 从同一份版式模型生成 PDF：中文是可选中的真文字，图片按原题裁图嵌入。 */
export async function buildPdf(ctx, model, draft, title) {
  const { pdfFromLayout } = await import('./ml-pdf.mjs?v=20261203-siyue4');
  const layout = await siyueLayout(ctx, model, draft);
  const bytes = await pdfFromLayout(layout, model.media, ctx);
  return { bytes, blocks: layout.blocks, layout };
}
