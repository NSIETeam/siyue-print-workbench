// ml-pdf.mjs —— 本地生成思跃风格 PDF
// 中文用随包携带的宋体子集（GB2312 全集），pdf-lib 按实际用到的字再子集化一次；
// 正文是真文字，可选中、可检索、可批注，不是整页图片。
// 目录页码要靠「先排一遍、再画一遍」得到：第一遍只算版面，第二遍才落笔。
import { PDFDocument, rgb } from './vendor/pdf-lib/pdf-lib.mjs';
import fontkit from './vendor/fontkit.mjs';
import { kvGet, kvSet } from './ml-cache.mjs';

const FONT_PATH = '/miniapp/workbench/vendor/fonts-siyue-song.otf';
const LOGO_PATH = '/miniapp/workbench/vendor/siyue-logo.png';
const FONT_KEY = 'ml:ml1:font:song:v2';
const LOGO_KEY = 'ml:ml1:logo:v2';
const A4 = [595.28, 841.89];
const MARGIN = 48;
const BOTTOM = 54;
const INK = rgb(0.13, 0.14, 0.14);
const SOFT = rgb(0.36, 0.38, 0.37);
const LINE = rgb(0.55, 0.57, 0.56);

async function asset(fetchResource, path, key) {
  const hit = await kvGet(key, 30 * 24 * 3600e3);
  if (hit?.value?.bytes) return new Uint8Array(hit.value.bytes);
  const blob = await fetchResource(path);
  const bytes = new Uint8Array(await blob.arrayBuffer());
  void kvSet(key, { bytes: Array.from(bytes) });
  return bytes;
}

/** 把目录里的 anchor 填上真实页码（无理数页码时为 ''） */
function applyNumbers(layout, anchors) {
  for (const block of layout.blocks || []) {
    if (block.kind !== 'toc') continue;
    for (const group of block.groups || []) {
      group.page = anchors.get(group.anchor) || '';
      for (const row of group.modules || []) row.page = anchors.get(row.anchor) || '';
    }
  }
}

/**
 * 排一遍版面。draw=false 时只走几何、不落笔（用来先拿页码）。
 * 返回 anchor → 页码。
 */
async function renderPdf(layout, media, ctx = {}, { draw = true } = {}) {
  const fetchResource = ctx.fetchResource || globalThis.__mlFetchResource;
  if (typeof fetchResource !== 'function') throw Error('缺少资源读取能力，无法加载中文字体');
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  const [fontBytes, logoBytes] = await Promise.all([
    asset(fetchResource, FONT_PATH, FONT_KEY),
    draw ? asset(fetchResource, LOGO_PATH, LOGO_KEY).catch(() => null) : Promise.resolve(null),
  ]);
  // 字体已按讲义实际用字子集化；pdf-lib 的二次子集对 CFF 中文字体会丢字，这里直接嵌入。
  const font = await doc.embedFont(fontBytes, { subset: false });
  const logo = logoBytes ? await doc.embedPng(logoBytes).catch(() => null) : null;

  const width = A4[0] - MARGIN * 2;
  // 老师可调的题目间隔（pt），整块间距按同一比例放宽。
  const gap = Math.max(6, Math.min(40, Number(layout.spacing?.image) || 18));
  const blockGap = Math.max(8, Number(layout.spacing?.block) || 22);
  let page = null, y = 0, pageNo = 0;
  const anchors = new Map();
  // 锚点先记下，等这一块的 need() 定完页再写页码，否则会记到上一页
  let pendingAnchor = null;
  const newPage = () => {
    page = doc.addPage(A4);
    pageNo++;
    y = A4[1] - MARGIN;
    if (draw) {
      if (logo) {
        const h = 30, w = logo.width / logo.height * h;
        page.drawImage(logo, { x: MARGIN, y: y - h, width: w, height: h });
      }
      const lines = (layout.brand?.lines?.length ? layout.brand.lines : [layout.brand?.term, layout.brand?.grade, layout.brand?.region]).filter(Boolean);
      lines.forEach((line, i) => drawText(line, { x: A4[0] - MARGIN - measure(line, 9), y: y - 14 - i * 14, size: 9, color: SOFT }));
      page.drawLine({ start: { x: MARGIN, y: y - 44 }, end: { x: A4[0] - MARGIN, y: y - 44 }, thickness: 0.5, color: LINE });
    }
    y -= 62;
  };
  const measure = (text, size) => font.widthOfTextAtSize(String(text || ''), size);
  const drawText = (text, { x, y: pos, size = 11, color = INK, align = 'left', boxWidth = width }) => {
    if (!page || !text) return;
    const px = align === 'center' ? x + (boxWidth - measure(text, size)) / 2 : align === 'right' ? x + boxWidth - measure(text, size) : x;
    page.drawText(String(text), { x: px, y: pos, size, font, color });
  };
  const need = px => {
    if (y - px < BOTTOM) newPage();
    if (pendingAnchor) { anchors.set(pendingAnchor, pageNo); pendingAnchor = null; }
  };
  let box = null;
  const closeBox = () => {
    if (!box || !box.page || !draw || box.top - box.bottom < 18) { box = null; return; }
    box.page.drawRectangle({ x: MARGIN - 6, y: box.bottom, width: width + 12, height: box.top - box.bottom,
      borderColor: LINE, borderWidth: 0.6, borderDashArray: [4, 3] });
    box = null;
  };
  const openBox = () => { if (!box) box = { page, top: y + 8, bottom: y }; else box.bottom = Math.min(box.bottom, y); };

  /** 折行：按字宽累加，中文一个字一格，英文数字按比例。 */
  const wrapText = (text, size, maxWidth) => {
    const lines = [];
    let current = '';
    for (const ch of String(text)) {
      const next = current + ch;
      if (current && measure(next, size) > maxWidth) {
        // 避头尾：逗号句号这类不能出现在行首，往回带一个字
        if (/[，。、；：？！）》」』】”’,.;:?!)]/.test(ch) && current.length > 1) {
          lines.push(current.slice(0, -1));
          current = current.slice(-1) + ch;
        } else {
          lines.push(current);
          current = ch;
        }
      } else current = next;
    }
    if (current) lines.push(current);
    return lines;
  };

  /** 图片按正文宽度铺开后的实际尺寸，供占位与「标题跟着图走」判断 */
  const imageBox = block => {
    const natural = { width: block.media.w || 600, height: block.media.h || 200 };
    const maxH = A4[1] - MARGIN - BOTTOM - 24;
    let scale = block.full ? width / natural.width : Math.min(1, width / natural.width);
    if (natural.height * scale > maxH) scale = maxH / natural.height;
    return { w: natural.width * scale, h: natural.height * scale };
  };

  /** 首页简介：标题居中，正文两字缩进、行距放宽。 */
  const drawIntro = block => {
    const size = 10.5, lead = size * 1.95, indent = size * 2;
    need(80);
    y -= 26;
    if (draw) drawText(block.title || '思跃教育 简介', { x: MARGIN, y: y - 18, size: 18, align: 'center' });
    y -= 18 + 30;
    for (const paragraph of block.paragraphs || []) {
      const lines = wrapText(paragraph, size, width);
      for (const [i, line] of lines.entries()) {
        need(lead);
        if (draw) drawText(line, { x: MARGIN + (i === 0 ? indent : 0), y: y - size, size, color: INK });
        y -= lead;
      }
      y -= 8;
    }
  };

  /** 目录：每个讲次一个方框，讲次行 + 模块行，点线引导，右侧页码。 */
  const drawToc = block => {
    const groups = block.groups || [];
    const headSize = 15;
    need(60);
    if (draw) drawText(block.title || '目　录', { x: MARGIN, y: y - headSize, size: headSize, align: 'center' });
    y -= headSize + 18;
    const rowH = 20, subH = 16, padTop = 5, padBottom = 7;
    for (const group of groups) {
      const rows = group.modules || [];
      const height = padTop + rowH + rows.length * subH + padBottom;
      if (y - height < BOTTOM) newPage();
      const top = y;
      if (draw) {
        drawText(group.text, { x: MARGIN + 10, y: top - padTop - 14, size: 10.5 });
        const right = String(group.page || '');
        const rightX = A4[0] - MARGIN - 8;
        if (right) drawText(right, { x: rightX - measure(right, 9), y: top - padTop - 14, size: 9, color: SOFT });
        const from = MARGIN + 10 + measure(group.text, 10.5) + 5;
        const to = rightX - (right ? measure(right, 9) + 4 : 0);
        if (to > from + 8) page.drawLine({ start: { x: from, y: top - padTop - 11 }, end: { x: to, y: top - padTop - 11 }, thickness: 0.5, color: LINE, dashArray: [0.8, 2.4] });
      }
      rows.forEach((row, i) => {
        const rowY = top - padTop - rowH - i * subH;
        if (!draw) return;
        drawText(row.text, { x: MARGIN + 34, y: rowY - 12, size: 9.5, color: SOFT });
        const right = String(row.page || '');
        const rightX = A4[0] - MARGIN - 8;
        if (right) drawText(right, { x: rightX - measure(right, 9), y: rowY - 12, size: 9, color: SOFT });
        const from = MARGIN + 34 + measure(row.text, 9.5) + 5;
        const to = rightX - (right ? measure(right, 9) + 4 : 0);
        if (to > from + 8) page.drawLine({ start: { x: from, y: rowY - 13 }, end: { x: to, y: rowY - 13 }, thickness: 0.5, color: LINE, dashArray: [0.8, 2.4] });
      });
      if (draw) page.drawRectangle({ x: MARGIN - 2, y: top - height, width: width + 4, height, borderColor: LINE, borderWidth: 0.7 });
      y = top - height - 8;
    }
  };

  for (const [index, block] of (layout.blocks || []).entries()) {
    if (!page) newPage();
    if (!block.dashed && box) closeBox();
    if (block.kind === 'anchor') { pendingAnchor = pendingAnchor || block.id; continue; }
    if (block.kind === 'pagebreak') { closeBox(); newPage(); continue; }
    if (block.kind === 'intro') { drawIntro(block); continue; }
    if (block.kind === 'toc') { drawToc(block); continue; }
    if (block.kind === 'table') {
      const rows = block.rows || [];
      const cols = Math.max(1, ...rows.map(r => r.length));
      const colW = width / cols;
      const rowH = 24;
      need(rows.length * rowH + 16);
      const top = y;
      if (draw) {
        page.drawLine({ start: { x: MARGIN, y: top }, end: { x: MARGIN + width, y: top }, thickness: 0.8, color: INK });
        rows.forEach((row, i) => {
          const rowY = top - (i + 1) * rowH;
          row.forEach((cell, j) => drawText(cell, { x: MARGIN + j * colW + 6, y: rowY + 8, size: 10, align: 'center', boxWidth: colW - 12 }));
          if (i === 0) page.drawLine({ start: { x: MARGIN, y: rowY }, end: { x: MARGIN + width, y: rowY }, thickness: 0.8, color: INK });
        });
        page.drawLine({ start: { x: MARGIN, y: top - rows.length * rowH }, end: { x: MARGIN + width, y: top - rows.length * rowH }, thickness: 0.8, color: INK });
      }
      y -= rows.length * rowH + 16;
      continue;
    }
    if (block.kind === 'image') {
      const bytes = media.get(block.media.name);
      if (!bytes) continue;
      let { w, h } = imageBox(block);
      const after = block.note ? Math.round(gap * 0.8) : gap;
      // 模块标题已经排在本页时，图撑不下就按剩余高度收一档，别让标题孤零零留在页顶。
      const avail = y - BOTTOM - after;
      const fullH = A4[1] - MARGIN - BOTTOM;
      if (box && box.page === page && h > avail && avail > fullH * 0.5) {
        const shrink = avail / h;
        w *= shrink; h = avail;
      }
      need(h + after);
      if (box && box.page !== page) { closeBox(); box = { page, top: y + 8, bottom: y }; }
      if (draw) {
        let img = null;
        try { img = await doc.embedPng(bytes); } catch { img = null; }
        if (img) page.drawImage(img, { x: MARGIN + (width - w) / 2, y: y - h, width: w, height: h });
      }
      y -= h + after;
      if (box) box.bottom = y;
      continue;
    }
    if (block.kind === 'answer') {
      const lines = block.lines || 1;
      need(lines * 24);
      for (let i = 0; i < lines; i++) {
        if (draw) page.drawLine({ start: { x: MARGIN, y: y - 14 }, end: { x: MARGIN + width, y: y - 14 }, thickness: 0.5, color: LINE, dashArray: [2, 3] });
        y -= 24;
      }
      if (box) box.bottom = y;
      continue;
    }
    if (block.kind === 'rule') {
      need(16);
      if (draw) page.drawLine({ start: { x: MARGIN, y }, end: { x: MARGIN + width, y }, thickness: 0.6, color: LINE });
      y -= 16;
      continue;
    }
    const size = block.kind === 'title' ? 18 : block.kind === 'section' ? 14 : block.kind === 'note' ? 11 : block.kind === 'subhead' ? 12 : 11;
    const before = block.kind === 'title' ? blockGap * 1.2 : block.kind === 'section' ? blockGap : block.kind === 'note' ? blockGap * 0.7 : gap * 0.6;
    const after = block.kind === 'note' ? gap * 0.8 : gap * 0.6;
    // 模块标题后面紧跟的图/文字至少要留出一点空间，别让标题单独留在页底、图跑到下一页。
    let keep = 0;
    if (block.kind === 'section') {
      // 往后看几块，把紧跟的小标题、说明文字都算进「标题应与内容同页」的高度
      for (let j = index + 1; j < Math.min(index + 5, (layout.blocks || []).length); j++) {
        const next = layout.blocks[j];
        if (next.kind === 'image') { keep += Math.min(imageBox(next).h, 200); break; }
        if (next.kind === 'note') { keep += 22; continue; }
        if (next.kind === 'text') { keep += 30; continue; }
        break;
      }
    }
    need(before + size + after + keep);
    y -= before;
    if (block.dashed) openBox();
    if (draw) drawText(block.text || '', { x: MARGIN, y: y - size, size, align: block.kind === 'title' ? 'center' : 'left', color: block.kind === 'note' ? SOFT : INK });
    y -= size + after;
    if (box) box.bottom = y;
  }
  closeBox();
  if (draw) {
    for (const [i, p] of doc.getPages().entries()) {
      const text = String(i + 1);
      p.drawText(text, { x: A4[0] - MARGIN - measure(text, 9), y: 28, size: 9, font, color: SOFT });
    }
    doc.setTitle(String(layout.title || '讲义'));
    doc.setProducer('思跃教研 · 本地导出');
  }
  return { doc, anchors, pages: pageNo };
}

/** 只排页码，不产出文件：Word 的目录页码与 PDF 用同一套结果。 */
export async function pdfPageNumbers(layout, media, ctx = {}) {
  const { anchors } = await renderPdf(layout, media, ctx, { draw: false });
  applyNumbers(layout, anchors);
  return anchors;
}

/** 把版式块画成 PDF；版式与 Word 完全同源。 */
export async function pdfFromLayout(layout, media, ctx = {}) {
  const { anchors } = await renderPdf(layout, media, ctx, { draw: false });
  applyNumbers(layout, anchors);
  const { doc } = await renderPdf(layout, media, ctx, { draw: true });
  return await doc.save();
}
