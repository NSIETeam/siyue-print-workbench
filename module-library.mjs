import {arrange, bindDirectoryDrag, chapterKey, compositionHeadings, moveBefore, numberedHeading, partKey} from './module-directory-order.mjs?v=20261130-compose-reviewed';
import {pageSelection} from './module-page-selection.mjs?v=20261130-reader-scroll';
import {renderTeachingText} from './module-rich-text.mjs?v=20261129-reader-library';
import {moduleDraftSession, formatLecture, automaticPaperTitle, numberingFields} from './module-draft.mjs?v=20261130-compose-reviewed';
import {PENDING_STYLES} from './export-styles.mjs?v=20261202-styles';
import {collectHandout, buildDocx, buildPdf} from './ml-export.mjs?v=20261203-siyue4';
import {termOf, gradeOf, regionOf, classOf} from './ml-style.mjs?v=20261203-siyue4';
import {tidyShot} from './ml-crop.mjs?v=20261203-crop3';
import {LOCAL_VERSION, cachedJson, kvGet, kvSet, poolAsCandidate, poolLoad, poolReady, poolSearch, poolSize, poolUpsert} from './ml-cache.mjs?v=20261202-local';
const apiRoot = '/module-library';
// A verified source section list, including an empty list, belongs to this edition.
// Bank group names remain available to the lesson's editing view.
export function directoryModules(chapter, hasOriginal, authored) {
  const modules = chapter.lesson?.modules || [];
  if (Array.isArray(chapter.sections) || (chapter.sourceChapter && chapter.startPage > 0)) return [];
  if (chapter.sourceChapter || (hasOriginal && !authored)) return modules.filter(m => m.sourceHeading === true);
  return modules;
}
function titleKey(value) {
  return String(value || '').normalize('NFKC').toLowerCase()
    .replace(/^第\s*[0-9一二三四五六七八九十百零〇两]+\s*(讲|课时|课|节|章|单元)[\s·.、：:-]*/, '')
    .replace(/[\s\p{P}\p{S}]/gu,'');
}
export function sectionModule(part,modules,parts) {
  if (!part) return null;
  if (part.moduleId) return modules.find(m => m.id === part.moduleId) || null;
  const name = title => titleKey(title).replace(/^(?:模块|板块)[一二三四五六七八九十百0-9]+/,'');
  const title = name(part.title);
  if (!title || parts.filter(p => name(p.title) === title).length !== 1) return null;
  const candidates = modules.filter(m => m.sourceHeading === true && name(m.title) === title);
  return candidates.length === 1 ? candidates[0] : null;
}
export function locateSourcePart(parts, previous) {
  if (!previous) return -1;
  const same = parts.map((part,index) => ({part,index})).filter(({part}) => part.title === previous.title);
  if (previous.startPage > 0) {
    const page = same.filter(({part}) => part.startPage === previous.startPage);
    if (page.length === 1) return page[0].index;
    const range = page.filter(({part}) => previous.endPage > 0 && part.endPage === previous.endPage);
    if (range.length === 1) return range[0].index;
  }
  if (previous.moduleId) {
    const linked = same.filter(({part}) => part.moduleId === previous.moduleId);
    if (linked.length === 1) return linked[0].index;
  }
  return same.length === 1 && !(previous.startPage > 0 && same[0].part.startPage > 0) ? same[0].index : -1;
}
const levels = ['基础', '中等', '进阶'];
const candidateLevels = ['入门', '基础', '进阶'];
const editions = [['student','学生版'],['teacher','教师版'],['answers','答案版']];
const studentNotice = '学生版保留所选模块的原文和题图，请核对其中已印出的答案或解析。';
// Keep source numbering consistent with WordDocuments.LegacyStart.
const printedNumber = /^\s*([【\[]?\s*(?:例(?:题)?|练(?:习|习题)?|测(?:试题|试)?|习题|题)\s*[0-9０-９一二三四五六七八九十百]+(?:\s*[-－﹣—]\s*[0-9０-９]+)*\s*[】\]]?\s*[.．、:：]?|第\s*[0-9０-９一二三四五六七八九十百]+\s*题[.．、:：]?|[【\[]\s*[0-9０-９]{1,3}\s*[】\]]|[0-9０-９]{1,3}\s*[.．、](?![0-9０-９]))\s*/;
function questionNumber(q, template, number, printed = printedNumber.exec(q.text || '')) {
  if (template === 'example') return '例' + number + '：';
  if (template === 'exercise') return number + '.';
  return printed?.[1].trim() || (q.label && q.label !== '自供' ? q.label : '第' + number + '题');
}

export function candidateMatchLabel(item) {
  const reasons = item.reasons || [];
  const match = (prefixes,fallback) => reasons.find(r => prefixes.some(p => r.startsWith(p))) || fallback;
  if (item.matchKind === 'exact-topic') return match(['同知识点'],'同知识点');
  if (item.matchKind === 'related-topic') return match(['相关知识点'],'相关知识点');
  if (item.matchKind === 'prerequisite') return match(['基础回顾'],'基础回顾');
  if (item.matchKind === 'text') return '题干相近';
  if (item.matchKind === 'search') return match(['知识点匹配','讲内知识点匹配','题干包含','来源包含'],'符合筛选');
  return '';
}
// 考点：一批候选题的匹配依据是一致的，只在面板顶部显示一次，卡片里不再逐条重复
export function candidateTopic(items) {
  const tally = new Map();
  const bump = value => {
    const text = String(value == null ? '' : value).trim();
    if (text) tally.set(text, (tally.get(text) || 0) + 1);
  };
  for (const item of items || []) {
    for (const reason of item.reasons || []) {
      const matched = /^(?:同知识点|相关知识点|基础回顾)\s*·\s*(.+)$/.exec(String(reason).trim()) ||
        /^知识点匹配「([^」]+)」$/.exec(String(reason).trim());
      if (matched) bump(matched[1]);
    }
  }
  if (!tally.size) for (const item of items || []) for (const point of item.knowledgePoints || []) bump(point);
  return [...tally].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([text]) => text);
}

export function publicSourceUrl(value) {
  if (typeof value !== 'string') return null;
  try {
    const url=new URL(value);
    return url.protocol==='https:' && !url.username && !url.password ? url : null;
  } catch {return null;}
}

/* —— 候选题可读性增强：题干文字预览、全量理由标签、难度差异 —— */
const levelRank = { '入门': 1, '基础': 2, '中等': 2, '进阶': 3 };

// 剥离与题号重复的前缀（线上 35% 题干存在"测1 测1"这类重复），并压成单行预览
export function candidateTextPreview(item, max = 160) {
  let text = String(item.text || '').replace(/\s+/g, ' ').trim();
  if (!text) return '';
  const label = String(item.label || '').trim();
  if (label) {
    const l = label.replace(/[（(].*?[)）]/g, '').trim();
    if (l && (text.startsWith(l + ' ') || text.startsWith(l + ' ' + l + ' '))) {
      text = text.slice(l.length).replace(new RegExp('^\\s*' + l.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*'), '').trim();
    }
  }
  text = text.replace(/^(\S{1,12})\s+\1(?=\s|$)/, '$1').replace(/^(\S{1,12})\s+\1(?=\s|$)/, '$1');
  return text.length > max ? text.slice(0, max) + '…' : text;
}

// 理由标签：把后端给出的多条 reasons 全部展示，知识点类高亮；去掉与上方匹配语重复的那条
const chipEscape = value => String(value == null ? '' : value).replace(/[&<>"']/g,
  c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export function candidateReasonChips(item, skip) {
  const seen = new Set();
  const rows = (item.reasons || [])
    .filter(r => typeof r === 'string' && r.trim())
    .map(r => r.trim())
    .filter(r => {
      if (skip && r === skip) return false;      // 与上方"同知识点 · xxx"重复，略过
      if (seen.has(r)) return false;
      seen.add(r);
      return true;
    });
  if (!rows.length && !candidateQuestionType(item)) return '';
  // 题型由题干本地推断，作为"为什么相似/不同"的补充维度
  const type = candidateQuestionType(item);
  const chips = rows.slice(0, 4).map(r =>
    '<li' + (/知识点|题干/.test(r) ? ' class="is-strong"' : '') + '>' + chipEscape(r) + '</li>');
  if (type) chips.push('<li>' + chipEscape(type) + '</li>');
  return '<ul class="ml-candidate-reasons">' + chips.join('') + '</ul>';
}

// 从题干文字推断题型：老师换题时最关心的差异维度之一，纯本地计算
export function candidateQuestionType(item) {
  const t = String(item.text || '').trim();
  if (!t) return '';
  if (/证明|求证/.test(t)) return '证明题';
  if (/\bA[．.、]/.test(t) || /[（(]\s*[)）]\s*$/.test(t)) return '选择题';
  if (/_{2,}|＿{2,}|____/.test(t)) return '填空题';
  // 无选项、无填空线，且是完整陈述的长题干 -> 解答题
  if (t.length >= 20) return '解答题';
  return '';
}

// 难度差异：相对原题高/低一档，让"为什么推荐"可判断
export function candidateDifficultyDelta(item, original) {
  const a = levelRank[item.difficulty], b = levelRank[original && original.difficulty];
  if (!a || !b) return '';
  const d = a - b;
  if (d === 0) return '<span class="ml-candidate-delta same">难度相当</span>';
  return '<span class="ml-candidate-delta">' + (d > 0 ? '难度高 ' + d + ' 档' : '难度低 ' + (-d) + ' 档') + '</span>';
}

export function candidateEmptyMessage(data,query,filtered) {
  if (data.notice) return data.notice;
  if (data.total > 0) return '这一页已无候选题，可返回第一页。';
  if (data.emptyReason === 'filtered') return '其他讲义中有匹配的原题，但没有符合当前筛选的题目。';
  if (data.emptyReason === 'no-external-image') return '当前可用的其他讲义中，暂无同学科的原题裁图可用于替换。';
  if (data.emptyReason === 'source-metadata') return '原题缺少可用于匹配的学科、知识点或题干信息。';
  if (query) return '其他讲义的可用原题中没有找到“' + query + '”。可尝试其他知识点或题干词。';
  if (data.emptyReason === 'no-related') return '其他讲义的可用原题中，暂未找到与这道题相似的题目。可搜索其他知识点。';
  return filtered ? '当前条件下没有候选题，可调整筛选。' : '暂未找到可替换的异册相似题，可搜索其他知识点。';
}

export async function renderModuleLibrary(options, ctx) {
  const { api, paint, heading, go, e, fetchResource, objectUrl, actorKey } = ctx;
  let localReads = 0, localCandidates = 0, servedCandidates = 0;
  const accountDraft = moduleDraftSession(actorKey, api, ctx.isCurrentActor || (() => true));
  const fromCentral = options.from === 'central-research';
  const toLibrary = (params = {}) => go('module-library', fromCentral || options.from === 'handouts' ? {...params,from:options.from} : params);
  const oldWholeLink = !options.collection && ['合订讲义', '整本讲义'].includes(options.category);
  if (oldWholeLink) options = {...options, category: ''};
  const hasLegacyFilter = ['q','category','subject','grade','region','page'].some(key => options[key]);
  const whole = options.collection === 'whole' || (!options.collection && (oldWholeLink || !hasLegacyFilter));
  const collection = whole ? 'whole' : 'all';
  const catalogParams = {collection};
  for (const k of ['q', 'category', 'subject', 'grade', 'region', 'page']) if (options[k]) catalogParams[k] = options[k];
  function browse(params) {
    const next = { ...catalogParams, page: '', ...params };
    toLibrary(Object.fromEntries(Object.entries(next).filter(([,value]) => value)));
  }
  // 把「重复读取」搬到本地：模板 / 目录 / 单册详情在保鲜期内直接用电脑上的副本，不再发请求。
  // 目录与详情会随时间变化，保鲜期取得比较保守；过期后自然回落到一次服务端读取。
  const CACHE_FRESH = {templates: 6 * 3600e3, catalog: 10 * 60e3, book: 30 * 60e3};
  const cacheKey = {
    templates: 'ml:' + LOCAL_VERSION + ':templates',
    catalog: 'ml:' + LOCAL_VERSION + ':catalog:regional-shelf-v1:' + new URLSearchParams(catalogParams),
    book: bookId => 'ml:' + LOCAL_VERSION + ':book:' + bookId,
  };
  const [draft, templatesHit, pageHit] = await Promise.all([
    accountDraft.open(),
    cachedJson(cacheKey.templates, CACHE_FRESH.templates, () => api(apiRoot + '/templates')),
    options.book
      ? cachedJson(cacheKey.book(options.book), CACHE_FRESH.book, () => api(apiRoot + '/books/' + encodeURIComponent(options.book)))
      : cachedJson(cacheKey.catalog, CACHE_FRESH.catalog, () => api(apiRoot + '/books?' + new URLSearchParams(catalogParams)))
  ]);
  // 命中本地副本时，本次打开不产生任何服务端请求。
  localReads = Number(!!templatesHit.local) + Number(!!pageHit.local);
  const serverTemplates = templatesHit.value;
  // 现有讲义里已有、但模板表还没登记的款式：一起列出来，标注「待开通」，不冒充可用。
  const templates = [...serverTemplates,
    ...PENDING_STYLES.filter(style => !serverTemplates.some(item => item.id === style.id))];
  const pageData = pageHit.value;
  // 本机题池在后台预热，不阻塞首屏；就绪后关键词检索即可纯本地完成。
  void poolLoad();

  const detail = options.book ? pageData : null;
  let listing = options.book ? null : pageData;
  if (listing?.selection) {
    for (const key of ['category', 'subject', 'grade', 'region']) {
      if (!Object.hasOwn(listing.selection, key)) continue;
      options = {...options, [key]:listing.selection[key] || ''};
      if (options[key]) catalogParams[key] = options[key];
      else delete catalogParams[key];
    }
  }
  let indexRun = null, indexPaused = false, indexError = '';
  const filters = { q: '', region: '', difficulty: '' };
  let filtersOpen = false;
  let sourceVisible = !!detail;
  let pagePicker = null, mountedReader = null;
  const galleryUrls = new Set();
  let sourceAsset = null, sourceError = '', sourcePending = null, sourceMissing = false;
  let pendingPage = null, readingLecture = '', readingFront = '', activePart = -1;
  let activeChapter = -1, foldedChapter = -1;
  let selected = null, lectureId = '', activeTray = null, modalState = null, busy = false;
  let trayOpen = false, trayOpener = 'toggle-tray', mobileTocOpen = false;
  let editRevision = 0, outline = null, documentResult = null, pollTimer = null, pendingExport = null;
  const first = detail?.lectures?.find(lecture => lecture.modules.length) || detail?.lectures?.[0];
  if (first) lectureId = first.id;
  if (options.lectureId && detail) {
    const hitLecture = detail.lectures.find(l => l.id === options.lectureId);
    if (hitLecture) {
      lectureId = hitLecture.id;
      selected = hitLecture.modules.find(m => m.id === options.moduleId) || null;
      sourceVisible = false;
    }
  }
  const back = options.from === 'handouts'
    ? () => location.assign('./?source=shared')
    : options.book ? () => toLibrary(catalogParams) : () => fromCentral ? go('central-research') : go('home', { choose: '1' });
  paint(heading('讲义库', back) +
    '<div class="ml-library"><div class="ml-library-bar"><div class="ml-draft-status" role="status" aria-live="polite"></div>' +
    '<button type="button" class="ml-tray-toggle" data-ml="toggle-tray" aria-expanded="false" aria-controls="ml-module-tray"></button></div>' +
    '<div class="ml-surface"></div><div class="ml-live" role="status" aria-live="polite"></div><dialog class="ml-dialog" aria-label="讲义库预览"></dialog></div>');
  const root = document.querySelector('.ml-library');
  if (!root) return;
  root.dataset.mlLocal = localReads + '/0/0/0';
  const surface = root.querySelector('.ml-surface');
  const dialog = root.querySelector('dialog');
  const status = root.querySelector('.ml-live');
  const libraryBar = root.querySelector('.ml-library-bar');
  const draftHint = root.querySelector('.ml-draft-status');
  const trayToggle = root.querySelector('.ml-tray-toggle');
  // 版式微调（页眉文字、题目间隔）存在本机，改完立刻生效，不写进服务端草稿。
  const layoutKey = 'siyue-layout-v1:' + (actorKey || 'default');
  try { draft.layout = {...JSON.parse(localStorage.getItem(layoutKey) || '{}'), ...(draft.layout || {})}; } catch { draft.layout = draft.layout || {}; }
  const saveLayout = () => { try { localStorage.setItem(layoutKey, JSON.stringify(draft.layout || {})); } catch {} };
  const esc = value => e(String(value ?? ''));
  const btn = (action, label, value = '', cls = '', disabled = false) =>
    '<button type="button" data-ml="' + action + '" data-value="' + esc(value) + '" class="' + cls + '"' +
    (disabled ? ' disabled' : '') + '>' + esc(label) + '</button>';
  const opt = (value, label, chosen) => '<option value="' + esc(value) + '"' + (value === chosen ? ' selected' : '') + '>' + esc(label) + '</option>';
  const showTrayButton = () => '<button type="button" data-ml="goto-tray" aria-controls="ml-module-tray">整理已选模块</button>';
  const trayEntry = (bookId, id) => draft.modules.find(item => item.bookId === bookId && item.id === id);
  const previewEntry = mod => {
    const item = activeTray || (mod && trayEntry(detail?.book.id,mod.id));
    return item?.unavailable ? null : item;
  };
  const counts = item => item.questions.length + ' 题';
  const lectureName = formatLecture;
  const meta = (...fields) => [...new Set(fields.filter(Boolean))].map(esc).join(' · ');
  const tell = message => { status.textContent = message; };
  const save = () => accountDraft.save();
  function placeDraftStatus() {
    const heading = surface.querySelector('.ml-book-identity');
    const target = heading && ['saved','saving'].includes(draftHint.dataset.state) ? heading : libraryBar;
    if (draftHint.parentElement !== target) target.append(draftHint);
  }
  accountDraft.listen(() => {
    if (!root.isConnected) return;
    const {type,message,copies} = accountDraft.status;
    const hint = draftHint;
    hint.dataset.state = type;
    hint.innerHTML = esc(message) + (type === 'conflict' ? btn('draft-remote','载入已保存版本') + btn('draft-local','用本页覆盖已保存版本')
      : type === 'retry' ? btn('draft-retry','重新同步') : type === 'recover'
        ? copies.map(c => btn('draft-recover', '查看「' + c.title + '」 · ' + c.count + ' 个模块',c.id)).join('') : '');
    placeDraftStatus();
  });
  function changed() {
    editRevision++;
    pendingExport = null;
    delete draft.requestId;
    delete draft.documentId;
    outline = documentResult = null;
    clearTimeout(pollTimer);
    save();
  }
  const paperTitle = () => draft.title.trim() || automaticPaperTitle(draft.modules);
  function insertionIndex(entry) {
    const items = draft.modules;
    const fromBook = items.filter(m => m.bookId === entry.bookId);
    if (!fromBook.length) return items.length;
    const compare = (a,b) => {
      const left = draft.directoryOrders?.length ? directoryRank(a) : null;
      const right = left != null ? directoryRank(b) : null;
      return (left != null && right != null ? left-right : 0) || a.lectureOrder-b.lectureOrder || a.moduleOrder-b.moduleOrder;
    };
    if ([entry,...fromBook].some(m => !Number.isInteger(m.lectureOrder) || !Number.isInteger(m.moduleOrder)) ||
        fromBook.some((m,i) => i && compare(fromBook[i-1],m) > 0)) return items.length;
    const next = fromBook.find(m => compare(m,entry) > 0);
    return next ? items.indexOf(next) : items.indexOf(fromBook.at(-1))+1;
  }
  const offsetOf = entry => {
    const i = draft.modules.indexOf(entry);
    return draft.modules.slice(0,i < 0 ? insertionIndex(entry) : i).reduce((n,m) => n + m.questions.length,0);
  };
  function slotNumber(entry,slot) {
    return entry.numberOverrides?.[slot]?.trim() || questionNumber(entry.questions[slot],draft.questionTemplate,offsetOf(entry)+slot+1);
  }
  function numberEditor(entry,slot) {
    const index = draft.modules.indexOf(entry);
    const auto = questionNumber(entry.questions[slot],draft.questionTemplate,offsetOf(entry)+slot+1);
    return '<details class="ml-number-edit"><summary>改题号</summary><label>此题题号<input type="text" maxlength="32" data-number-override data-module-index="' + index +
      '" data-slot="' + slot + '" placeholder="' + esc(auto) + '" value="' + esc(entry.numberOverrides?.[slot] || '') + '"></label><button type="button" data-ml="auto-number">恢复自动题号</button></details>';
  }
  function editNumber(input) {
    const index = Number(input.dataset.moduleIndex), slot = Number(input.dataset.slot);
    const entry = draft.modules[index];
    if (!entry?.questions[slot]) return;
    const value = input.value.replace(/[\x00-\x1f\x7f-\x9f\u2028\u2029]/g,'').slice(0,32);
    if (value !== input.value) input.value = value;
    if ((entry.numberOverrides?.[slot] || '') === value.trim()) return;
    entry.numberOverrides ||= entry.questions.map(() => '');
    entry.numberOverrides[slot] = value.trim();
    changed();
    for (const other of root.querySelectorAll('[data-number-override][data-module-index="' + index + '"][data-slot="' + slot + '"]')) {
      if (other !== input) other.value = value;
      other.closest('li')?.querySelector('[data-slot-number]')?.replaceChildren(slotNumber(entry,slot));
    }
    surface.querySelectorAll('.ml-result').forEach(x => x.remove());
  }
  function pages(data, act) {
    const count = Math.ceil(data.total / data.pageSize);
    if (count < 2) return '';
    return '<nav class="ml-pages" aria-label="分页">' + btn(act, '上一页', data.page - 1, '', data.page <= 1) +
      '<span>' + esc(data.page) + ' / ' + esc(count) + '</span>' + btn(act, '下一页', data.page + 1, '', data.page >= count) + '</nav>';
  }
  const shelf = () => {
    const categoryButton = (name, label) => {
      const current = name === (options.category || '');
      return '<button type="button" data-ml="category" data-value="' + esc(name) + '" aria-pressed="' + current +
        '" class="' + (current ? 'ml-current' : '') + '">' + esc(label) + '</button>';
    };
    const facet = (key, label, rows) => {
      const current = options[key] || '';
      const choices = rows || [];
      return facetSelect(key,label,opt('', '全部' + label, current) +
        (current && !choices.some(row => row.name === current) ? opt(current, current + '（0）', current) : '') +
        choices.map(row => opt(row.name, row.name + '（' + row.count + '）', current)).join(''));
    };
    const categories = listing.categories.slice();
    if (options.category && !categories.some(row => row.name === options.category)) categories.push({name:options.category,count:0});
    const index = listing.searchIndex;
    const statusLine = index ? '<div class="ml-index" role="status">' +
      '当前范围正文已检查 ' + index.ready + ' / ' + index.total + ' 份。' +
      (index.pending ? (indexPaused || indexError ? btn('resume-search','继续检索') : btn('pause-search','暂停检索')) : '') +
      (index.unreadable ? ' ' + index.unreadable + ' 份正文缺少可检索文字或仅能部分检索。' : '') +
      (index.otherPending && !index.pending ? ' 其他筛选项的数量随正文收录更新。' : '') +
      (indexError ? ' ' + esc(indexError) : '') + '</div>' : '';
    const hitLinks = book => (book.hits || []).map(hit => btn('book-hit',
      ({lecture:'讲次',module:'模块',note:'讲解',question:'题目'})[hit.kind] + ' · ' + hit.summary,
      JSON.stringify([book.id,hit.lectureId,hit.moduleId,hit.kind,hit.rowId,hit.rowRevision,hit.rowIndex]),'ml-filebtn')).join('');
    const covers = listing.items.map(book => {
      const info = meta(book.subjects?.join(' / ') || book.subject, book.grade, book.region,
        whole && book.lectureCount > 1 ? book.lectureCount + ' 讲' : '');
      const links = hitLinks(book);
      const formats = Array.isArray(book.formats) && book.formats.length > 1
        ? '<div class="ml-book-hits" aria-label="同份资料的文件格式">' +
          book.formats.map(f => btn('book', '查看 ' + f.format, f.id, 'ml-filebtn')).join('') + '</div>' : '';
      return '<li><button type="button" class="ml-book" data-ml="book" data-value="' + esc(book.id) + '" data-kind="' + esc(book.kind) + '">' +
        '<span class="ml-book-type">' + esc(book.category || '其他讲义') + '</span><span class="ml-book-title">' + esc(book.title) + '</span>' +
        (info ? '<small class="ml-book-meta">' + info + '</small>' : '') + '<span class="ml-book-open">查看目录 <span aria-hidden="true">›</span></span></button>' +
        formats + (links ? '<div class="ml-book-hits">' + links + '</div>' : '') + '</li>';
    }).join('');
    const reset = ['q','category','subject','grade','region'].some(k => options[k]) ? btn('reset-catalog','重置筛选') : '';
    const scopeSwitch = btn('switch-collection', whole ? '查看全部资料' : '查看整本讲义');
    return '<section class="ml-catalog"><div class="ml-section-head"><h2>' + (whole ? '整本讲义' : '全部资料') +
      '</h2><div class="ml-shelf-count"><span>' + esc(listing.total) + (whole ? ' 本' : ' 份') + '</span>' + scopeSwitch + reset + '<a class="ml-btn" href="/miniapp/workbench/seasonal/index.html">四季数学讲义</a></div></div>' +
      '<form class="ml-find ml-catalog-filters" data-form="catalog">' + facetSearch('关键词','书名或正文',options.q) +
      facet('subject', '学科', listing.subjects) + facet('grade', '年级', listing.grades) + facet('region', '地区', listing.regions) + filterAction('搜索','search',true) + '</form>' +
      statusLine + '<div class="ml-shelf-body"><nav class="ml-categories" aria-label="讲义分类">' + categoryButton('', '全部分类') +
      categories.map(c => categoryButton(c.name, c.name + '（' + c.count + '）')).join('') + '</nav>' +
      (covers ? '<ul class="ml-books">' + covers + '</ul>' : '<div><p class="ml-empty">' +
        (index?.pending ? '正在检索，当前已收录内容暂未命中。' : index?.unreadable ? '可检索内容中未找到匹配。' : '当前条件下没有讲义。') +
        '</p>' + (reset || scopeSwitch) + '</div>') + pages(listing, 'catalog-page') + '</div></section>';
  };
  const lectureMatch = lecture => lectureName(lecture).toLowerCase().includes(filters.q.toLowerCase());
  const matches = (mod,lecture) => (!filters.region || mod.region === filters.region) && (!filters.difficulty || mod.difficulty === filters.difficulty) &&
    (!filters.q || lectureMatch(lecture) || [mod.title, ...(mod.notes || []), ...mod.questions.map(q => q.label + ' ' + q.text)].join(' ').toLowerCase().includes(filters.q.toLowerCase()));
  const currentLecture = () => detail?.lectures.find(l => l.id === lectureId);
  function revealShelfCategory() {
    const nav = surface.querySelector('.ml-categories');
    const active = nav?.querySelector('[aria-pressed="true"]');
    if (!active) return;
    const bounds = nav.getBoundingClientRect(), item = active.getBoundingClientRect();
    if (item.left < bounds.left) nav.scrollLeft += item.left - bounds.left;
    if (item.right > bounds.right) nav.scrollLeft += item.right - bounds.right;
  }
  function updateSearchResults() {
    if (!root.isConnected || detail) return;
    const old = surface.querySelector('.ml-catalog');
    const nav = old?.querySelector('.ml-categories');
    const categoryScroll = nav?.scrollLeft || 0;
    const focusedCategory = nav?.contains(document.activeElement) ? document.activeElement.dataset.value : undefined;
    const next = document.createElement('template');
    next.innerHTML = shelf();
    // Updating only the count keeps the shelf heading and its module tray button in place.
    for (const selector of ['.ml-shelf-count > span','.ml-shelf-body','.ml-index','select[name="subject"]','select[name="grade"]','select[name="region"]']) {
      const before = old?.querySelector(selector);
      const after = next.content.querySelector(selector);
      if (before && after) before.replaceWith(after);
    }
    const updated = old?.querySelector('.ml-categories');
    if (updated) {
      updated.scrollLeft = categoryScroll;
      if (focusedCategory !== undefined)
        Array.from(updated.querySelectorAll('button')).find(b => b.dataset.value === focusedCategory)?.focus({preventScroll:true});
    }
  }
  async function searchRemaining() {
    if (indexRun || !listing?.searchIndex?.pending || !root.isConnected) return;
    const controller = new AbortController();
    const href = location.href;
    const stop = () => controller.abort();
    const active = () => !controller.signal.aborted && location.href === href && root.isConnected && (ctx.isCurrentActor?.() ?? true);
    const observer = new MutationObserver(() => { if (!active()) stop(); });
    observer.observe(document.body, {childList:true,subtree:true});
    window.addEventListener('hashchange',stop);
    indexRun = controller; indexPaused = false; indexError = ''; updateSearchResults();
    const scope = new URLSearchParams();
    for (const key of ['collection','category','subject','grade','region']) if (catalogParams[key]) scope.set(key,catalogParams[key]);
    try {
      while (active() && listing.searchIndex.pending) {
        const result = await api(apiRoot + '/search-index?' + scope,'POST',{},controller.signal);
        if (!active()) break;
        const updated = await api(apiRoot + '/books?' + new URLSearchParams(catalogParams),'GET',null,controller.signal);
        if (!active()) break;
        listing = updated; updateSearchResults();
        if (!result.processed && listing.searchIndex.pending) await new Promise(resolve => setTimeout(resolve,900));
      }
    } catch (error) {
      if (active()) { indexError = error.message || '正文检索暂时中断'; indexPaused = true; }
    } finally {
      window.removeEventListener('hashchange',stop); observer.disconnect();
      if (indexRun === controller) indexRun = null;
      if (root.isConnected && location.href === href) updateSearchResults();
    }
  }
  function moduleSelection(mod, lecture) {
    return {
      ...mod, bookId: detail.book.id, bookTitle: detail.book.title, lecture: lectureName(lecture),
      lectureOrder: detail.lectures.indexOf(lecture), moduleOrder: lecture.modules.indexOf(mod),
      questions: mod.questions.slice(), sourceQuestions: mod.questions.slice(),
      noteOriginals: (mod.noteRows || []).map(note => ({id:note.id, revision:note.revision})),
      originals: mod.questions.map(q => ({id:q.id, revision:q.revision}))
    };
  }
  function addModule(mod, lecture) {
    if (trayEntry(detail.book.id, mod.id)) return false;
    const entry = moduleSelection(mod,lecture);
    draft.modules.splice(insertionIndex(entry),0,entry);
    return true;
  }
  function sourceOrder() {
    const compare = new Intl.Collator('zh-CN', {numeric:true}).compare;
    const unknown = Number.MAX_SAFE_INTEGER;
    const sorted = [...draft.modules].sort((a,b) => {
      const book = compare(a.bookTitle,b.bookTitle) || compare(a.bookId,b.bookId);
      if (book) return book;
      return (a.lectureOrder ?? unknown) - (b.lectureOrder ?? unknown) || compare(a.lecture,b.lecture) ||
        (a.moduleOrder ?? unknown) - (b.moduleOrder ?? unknown);
    });
    return sorted;
  }
  function previewSourceOrder() {
    const sorted = sourceOrder();
    openModal('预览来源顺序', '<ol>' + sorted.map(m => '<li><strong>' + esc(m.title) + '</strong> · ' +
      meta(m.bookTitle,m.lecture) + '</li>').join('') + '</ol>' +
      btn('apply-sort','将此顺序用于成稿','','ml-primary',sorted.every((m,i) => m === draft.modules[i])));
  }
  function undoSourceOrder() {
    const keyOf = m => JSON.stringify([m.bookId,m.id]);
    const ranks = new Map(draft.orderBeforeSort.map((m,i) => [keyOf(m),i]));
    const before = draft.modules.filter(m => ranks.has(keyOf(m))).sort((a,b) => ranks.get(keyOf(a)) - ranks.get(keyOf(b)));
    let next = 0;
    draft.modules = draft.modules.map(m => ranks.has(keyOf(m)) ? before[next++] : m);
    delete draft.orderBeforeSort;
    changed();
    tell('已恢复排序前的模块顺序');
  }
  function bookHeader() {
    const regions = [...new Set([detail.book.region,...detail.lectures.flatMap(l => l.modules.map(m => m.region))].filter(Boolean))].sort();
    const applied = Object.values(filters).filter(Boolean).length;
    const filterLabel = '讲内筛选' + (applied ? '（已设 ' + applied + ' 项）' : '');
    return '<header class="ml-reader-heading"><div class="ml-book-heading">' + btn('catalog', whole ? '‹ 整本讲义' : '‹ 全部资料') + '<div class="ml-book-identity"><h2 title="' + esc(detail.book.title) + '">' + esc(detail.book.title) + '</h2></div>' +
      '<button type="button" class="ml-reader-icon ml-directory-link" data-ml="front" data-value="contents" title="查看原书目录" aria-label="查看原书目录"' +
      (readingFront === 'contents' && sourceVisible && !activeTray ? ' aria-current="location"' : '') + '>' + readerIcon('contents') + '</button></div>' +
      '<button type="button" class="ml-reader-icon" data-ml="toggle-filters" aria-label="' + filterLabel + '" title="' + filterLabel +
      '" aria-expanded="' + filtersOpen + '" aria-controls="ml-book-filters"' + (applied ? ' data-filtered' : '') + '>' + readerIcon('filter') + '</button>' +
      '<form class="ml-filters" id="ml-book-filters" data-form="module"' + (filtersOpen ? '' : ' hidden') + '>' +
      facetSelect('region','地区',opt('','全部地区',filters.region) + regions.map(s => opt(s,s,filters.region)).join('')) +
      facetSelect('difficulty','难度',opt('','全部难度',filters.difficulty) + [...new Set([...levels,...detail.lectures.flatMap(l => l.modules.map(m => m.difficulty)).filter(Boolean)])].map(s => opt(s,s,filters.difficulty)).join('')) +
      facetSearch('讲内搜索','讲次、模块或题干',filters.q) + filterAction('筛选','apply') +
      (applied ? filterAction('重置','reset',false,'reset-filter') : '') + '</form></header>';
  }
  function readerIcon(name) {
    const shape = {
      contents:'<path d="M8 6h13M8 12h13M8 18h13"/><circle cx="3" cy="6" r=".6"/><circle cx="3" cy="12" r=".6"/><circle cx="3" cy="18" r=".6"/>',
      filter:'<path d="M3 5h18l-7 8v5l-4 2v-7z"/>',
      search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/>',
      download:'<path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>',
      subject:'<path d="M3 5.5c3.3-.9 6.4-.5 9 1.4 2.6-1.9 5.7-2.3 9-1.4v13c-3.3-.9-6.4-.5-9 1.4-2.6-1.9-5.7-2.3-9-1.4zM12 7v13"/>',
      grade:'<path d="m2 9 10-5 10 5-10 5zM6 11v5c3.4 2.9 8.6 2.9 12 0v-5m3-1.5v6"/>',
      region:'<path d="M19.5 10c0 5-7.5 11-7.5 11S4.5 15 4.5 10a7.5 7.5 0 1 1 15 0Z"/><circle cx="12" cy="10" r="2.5"/>',
      difficulty:'<path d="M4 20v-5h3v5zM10.5 20V10h3v10zM17 20V4h3v16z"/>',
      chevron:'<path d="m7 10 5 5 5-5"/>',
      apply:'<path d="m4.5 12 5 5L20 6.5"/>',
      reset:'<path d="M4 10a8 8 0 1 1 .8 7M4 4v6h6"/>'
    };
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + shape[name] + '</svg>';
  }
  function facetSelect(key,label,optionsHtml) {
    return '<label class="ml-facet-field"><span class="ml-facet-label">' + label + '</span><span class="ml-facet-control">' +
      readerIcon(key) + '<select name="' + key + '" aria-label="' + label + '" title="' + label + '">' + optionsHtml + '</select>' + readerIcon('chevron') + '</span></label>';
  }
  function facetSearch(label,placeholder,value,maxLength) {
    return '<label class="ml-facet-field ml-facet-search"><span class="ml-facet-label">' + label + '</span><span class="ml-facet-control">' +
      readerIcon('search') + '<input type="search" name="q" aria-label="' + label + '"' + (maxLength ? ' maxlength="' + maxLength + '"' : '') + ' placeholder="' + placeholder + '" value="' + esc(value || '') + '"></span></label>';
  }
  function filterAction(label,icon,showLabel = false,action = '') {
    const attr = action ? 'type="button" data-ml="' + action + '"' : 'type="submit"';
    return '<button ' + attr + ' class="ml-filter-action" title="' + label + '" aria-label="' + label + '">' + readerIcon(icon) +
      (showLabel ? '<span>' + label + '</span>' : '') + '</button>';
  }
  function sourceIcon(action,label,name) {
    return '<button type="button" class="ml-reader-icon" data-ml="' + action + '" aria-label="' + label + '" title="' + label + '">' + readerIcon(name) + '</button>';
  }
  function courseNavigation() {
    const nav = detail.courseNavigation;
    if (!nav || !nav.lectures?.some(l => l.bookId !== detail.book.id) && !nav.parentBook) return '';
    const links = (nav.lectures || []).map((row,i) => {
      const same = row.bookId === detail.book.id;
      if (same) return '';
      return '<li><button type="button" data-ml="course-lecture" data-value="' + i + '"' +
        '>' + esc(lectureName(row)) + '</button><small>' + esc(row.bookTitle) + '</small></li>';
    }).join('');
    return '<details class="ml-course-nav"' + (detail.lectures.length === 1 ? ' open' : '') + '><summary>同课程讲次</summary>' +
      (nav.courseName ? '<p>' + esc(nav.courseName) + '</p>' : '') + (links ? '<ol>' + links + '</ol>' : '') +
      (nav.parentBook?.bookId && nav.parentBook.bookId !== detail.book.id ? btn('parent-book','打开所属整册') : '') + '</details>';
  }
  // A printed chapter and its editable lesson are two views of the same original.
  let unplacedLessons = [];
  function buildChapters() {
    unplacedLessons = [];
    if (!detail) return [];
    const printed = detail.originalContents || [];
    const available = new Set(detail.lectures);
    const sameNumber = (a,b) => a.sequence > 0 && a.sequence === b.sequence;
    const rows = printed.map(row => {
      const key = titleKey(row.title);
      const numbered = detail.lectures.filter(l => sameNumber(l,row));
      const exact = [...available].filter(l => titleKey(l.title) === key);
      let lesson = exact.find(l => sameNumber(l,row)) || (exact.length === 1 ? exact[0] : null);
      if (!lesson && (printed.length === 1 || detail.lectures.length > 1) && numbered.length === 1 && available.has(numbered[0]) &&
        printed.filter(other => sameNumber(other,row)).length === 1) lesson = numbered[0];
      available.delete(lesson);
      return {...row,lesson,sourceChapter:true};
    });
    const completeOriginal = printed.length > 0 && printed.every(ch => ch.startPage > 0);
    if (completeOriginal) unplacedLessons = [...available].filter(l => l.modules.length);
    else for (const lesson of available) rows.push({...lesson,lesson});
    return rows;
  }
  let chapters = buildChapters(), personalPreview = false;
  let rankOrder, rankChapters, moduleRanks;
  const mergeFronts = values => values.reduce((items,part) => {
    const last = items.at(-1);
    if (last && last.title === part.title && part.startPage <= last.endPage + 1) last.endPage = Math.max(last.endPage,part.endPage);
    else items.push({...part});
    return items;
  },[]);
  let fronts = mergeFronts(detail?.originalFrontMatter || []);
  const keyOfFront = part => /封面|cover/i.test(part.title) ? 'cover' : /目录|contents/i.test(part.title) ? 'contents' : part.title;
  function usePreviewDirectory(resource) {
    // Word pagination belongs to the particular PDF the reader is about to open.
    if (!resource.originalContents?.length && !resource.originalFrontMatter?.length) return false;
    const previous = chapters[activeChapter];
    const previousPart = previous?.sections?.[activePart];
    if (resource.originalContents?.length) {
      detail.originalContents = resource.originalContents;
      chapters = buildChapters();
    }
    if (resource.originalFrontMatter) fronts = mergeFronts(resource.originalFrontMatter);
    if (previous) {
      activeChapter = chapters.findIndex(c => (c.lesson && previous.lesson?.id === c.lesson.id) ||
        (c.sequence === previous.sequence && titleKey(c.title) === titleKey(previous.title)));
      const ch = chapters[activeChapter];
      activePart = locateSourcePart(ch?.sections || [],previousPart);
      if (ch && sourceVisible) {
        const part = ch.sections?.[activePart];
        const page = part?.startPage || ch.startPage;
        if (page) {
          pendingPage = page;
          readingLecture = lectureName(ch) + (part ? ' · ' + part.title : '') + ' · 起始第 ' + page + ' 页';
        }
      }
    } else if (sourceVisible) {
      const item = readingFront ? fronts.find(p => keyOfFront(p) === readingFront) : fronts.find(p => p.startPage === 1);
      if (item) { readingFront = keyOfFront(item); pendingPage = item.startPage; }
    }
    return true;
  }
  function chapterMatches(chapter) {
    const matching = chapter.lesson?.modules.some(m => matches(m,chapter.lesson));
    if (filters.difficulty) return !!matching;
    if (filters.region && ![detail.book.region,...(detail.book.regions || [])].includes(filters.region)) return !!matching;
    const query = filters.q.toLowerCase();
    return !query || matching || lectureName(chapter).toLowerCase().includes(query) ||
      chapter.sections?.some(p => p.title.toLowerCase().includes(query));
  }
  function chapterModules(chapter) {
    return chapter?.lesson?.modules.filter(m => matches(m,chapter.lesson)) || [];
  }
  function navButton(action,label,value,attrs='',cls='') {
    return '<button type="button" class="' + cls + '" data-ml="' + action + '" data-value="' + esc(value) + '" ' + attrs + '>' + esc(label) + '</button>';
  }
  function unplacedModules() {
    if (sourceVisible) {
      const first = unplacedLessons.find(l => l.modules.some(m => matches(m,l)));
      return first ? navButton('unplaced-lesson','查看未关联讲次的已录入模块',first.id,'','ml-course-nav') : '';
    }
    const buttons = unplacedLessons.flatMap(lesson => lesson.modules.filter(m => matches(m,lesson)).map(m =>
      navButton('unplaced-module',m.title,JSON.stringify([lesson.id,m.id]),
        selected?.id === m.id && lesson.id === lectureId && !sourceVisible ? 'aria-current="location"' : '')));
    if (!buttons.length) return '';
    return '<details class="ml-course-nav"' + (activeChapter < 0 && unplacedLessons.some(l => l.id === lectureId) ? ' open' : '') +
      '><summary>未关联讲次的已录入模块（' + buttons.length + '）</summary><div class="ml-branches">' + buttons.join('') + '</div></details>';
  }
  function directoryParts(ch) {
    const q = filters.q.toLowerCase(), all = ch.lesson?.modules || [];
    const bookRegion = !filters.region || [detail.book.region,...(detail.book.regions || [])].includes(filters.region);
    return (ch.sections || []).map((part,index) => ({part,index})).filter(({part}) => {
      const m = sectionModule(part,all,ch.sections);
      if ((!bookRegion && m?.region !== filters.region) || (filters.difficulty && m?.difficulty !== filters.difficulty)) return false;
      return !q || lectureName(ch).toLowerCase().includes(q) || part.title.toLowerCase().includes(q) || (m && matches(m,ch.lesson));
    });
  }
  function savedDirectory() {
    const order = draft.directoryOrders?.find(o => o.bookId === detail?.book.id);
    const version = sourceAsset?.version || detail?.sourceVersion;
    return order && (!order.sourceVersion || !version || order.sourceVersion === version) ? order : null;
  }
  function orderedRows(parent,rows) {
    return arrange(rows,savedDirectory()?.groups.find(g => g.parent === parent)?.keys);
  }
  function orderedChapters() {
    return orderedRows('chapters',chapters.map((chapter,index) => ({chapter,index,key:chapterKey(chapter)})));
  }
  function directoryNodes(ch) {
    const parts = ch.sections || [], all = ch.lesson?.modules || [];
    const rows = parts.map((part,index) => ({key:partKey(part,index,parts),part,index,mod:sectionModule(part,all,parts)}));
    for (const mod of directoryModules(ch,!!detail.previewUrl && !sourceMissing,detail.book.kind === 'mine')) {
      if (!rows.some(n => n.mod?.id === mod.id)) rows.push({key:'module:'+mod.id,mod});
    }
    return orderedRows(chapterKey(ch),rows);
  }
  function orderedModules(ch) {
    return [...new Set([...directoryNodes(ch).map(n=>n.mod).filter(Boolean),...(ch.lesson?.modules || [])])];
  }
  function directoryRank(entry) {
    const order=savedDirectory();
    if (entry.bookId !== detail?.book.id || !order) return null;
    if (rankOrder!==order || rankChapters!==chapters) {
      rankOrder=order;rankChapters=chapters;
      const items=[...orderedChapters().flatMap(({chapter})=>orderedModules(chapter)),...unplacedLessons.flatMap(l=>l.modules)];
      moduleRanks=new Map(items.map((m,index)=>[m.id,index]));
    }
    return moduleRanks.get(entry.id) ?? null;
  }
  function orderHandle(label) {
    return '<div class="ml-order-tools"><button type="button" data-dir-handle aria-expanded="false" aria-label="' + esc('调整顺序：'+label) +
      '" title="拖动排序，或用 Alt + 上下箭头" aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown"><svg viewBox="0 0 16 20" width="14" height="17" fill="currentColor" aria-hidden="true">' +
      '<path d="M6 4a1.4 1.4 0 1 1-2.8 0A1.4 1.4 0 0 1 6 4Zm6 0a1.4 1.4 0 1 1-2.8 0A1.4 1.4 0 0 1 12 4ZM6 10a1.4 1.4 0 1 1-2.8 0A1.4 1.4 0 0 1 6 10Zm6 0a1.4 1.4 0 1 1-2.8 0A1.4 1.4 0 0 1 12 10ZM6 16a1.4 1.4 0 1 1-2.8 0A1.4 1.4 0 0 1 6 16Zm6 0a1.4 1.4 0 1 1-2.8 0A1.4 1.4 0 0 1 12 16Z"/></svg></button>' +
      '<span class="ml-dir-steps" hidden><button type="button" data-dir-step="-1">上移</button><button type="button" data-dir-step="1">下移</button></span></div>';
  }
  function dirAttrs(group,key) { return ' data-dir-group="'+esc(group)+'" data-dir-key="'+esc(key)+'"'; }
  function reorderCurrentBook() {
    const own=draft.modules.filter(m=>m.bookId===detail.book.id);
    const ranks=new Map(own.map(m=>[m,directoryRank(m)]));
    const sorted=[...own].sort((a,b)=>(ranks.get(a)??Infinity)-(ranks.get(b)??Infinity) ||
      (a.lectureOrder??Infinity)-(b.lectureOrder??Infinity) || (a.moduleOrder??Infinity)-(b.moduleOrder??Infinity));
    if (own.every((m,i)=>m===sorted[i])) return false;
    let index=0;
    draft.modules=draft.modules.map(m=>m.bookId===detail.book.id ? sorted[index++] : m);
    delete draft.orderBeforeSort;
    return true;
  }
  function applyDirectoryOrder(group,key,target,after) {
    const book = detail?.book;
    if (!book) return;
    const parent = chapters.find(ch=>chapterKey(ch)===group);
    if (group !== 'chapters' && !parent) return;
    const rows = group==='chapters' ? orderedChapters() : directoryNodes(parent);
    const keys = rows.map(r=>r.key), next = moveBefore(keys,key,target,after);
    if (next===keys) return;
    const groups = (savedDirectory()?.groups || []).filter(g=>g.parent!==group);
    groups.push({parent:group,keys:next});
    draft.directoryOrders = [...(draft.directoryOrders || []).filter(b=>b.bookId!==book.id),
      {bookId:book.id,sourceVersion:sourceAsset?.version || detail.sourceVersion || null,groups}];
    if (reorderCurrentBook()) changed(); else save();
    personalPreview=true; sourceVisible=false; activeTray=selected=null;
    if (group==='chapters') activeChapter=chapters.findIndex(ch=>chapterKey(ch)===key);
    else activeChapter=chapters.indexOf(parent);
    lectureId=chapters[activeChapter]?.lesson?.id || ''; readingFront=''; activePart=parent ? directoryNodes(parent).find(n=>n.key===key)?.index ?? -1 : -1; foldedChapter=-1;
    draw();
    const moved=[...surface.querySelectorAll('.ml-toc [data-dir-key]')].find(r=>r.dataset.dirKey===key && r.dataset.dirGroup===group);
    moved?.querySelector('[data-dir-handle]')?.focus({preventScroll:true});
    locateLecture();
    tell('已按新目录顺序更新编稿');
  }
  bindDirectoryDrag(root,applyDirectoryOrder);
  function chapterNavigation(ch,i) {
    if (!chapterMatches(ch)) return '';
    const current = activeChapter === i;
    const name=savedDirectory() ? numberedHeading('chapter',orderedChapters().findIndex(n=>n.index===i)+1,lectureName(ch)) : lectureName(ch);
    const open = current && foldedChapter !== i;
    const modules = directoryModules(ch,!!detail.previewUrl && !sourceMissing,detail.book.kind === 'mine').filter(m => matches(m,ch.lesson));
    const parts = directoryParts(ch);
    if (sourceVisible && (filters.q || filters.difficulty) && !parts.length && !modules.length &&
        !(filters.q && lectureName(ch).toLowerCase().includes(filters.q.toLowerCase()) && !filters.difficulty)) return '';
    const visible = directoryNodes(ch).filter(n => n.part ? parts.some(p=>p.index===n.index) : modules.includes(n.mod));
    const children = open ? visible.map(node => {
      let link,label;
      if (node.part) {
        const p=node.part, j=node.index, repeated=p.startPage>0 && ch.sections.some((s,k)=>k!==j && s.title===p.title);
        label=repeated ? p.title + ' · 第 ' + p.startPage + ' 页' : p.title;
        link=navButton('part',label,j,activePart===j ? 'aria-current="location"' : '');
      } else {
        label=node.mod.title;
        link=navButton('module',label,node.mod.id,selected?.id===node.mod.id && !activeTray && !sourceVisible ? 'aria-current="location"' : '');
      }
      return '<div class="ml-dir-child"'+dirAttrs(chapterKey(ch),node.key)+'>'+link+(visible.length>1 ? orderHandle(label) : '')+'</div>';
    }).join('') : '';
    const expandable = (parts.length || modules.length) > 0;
    const attrs = (expandable ? 'aria-expanded="' + open + '" ' : '') + (current && activePart < 0 ? 'aria-current="location"' : '');
    const fold = current && expandable ? navButton('fold',open ? '▾' : '▸',i,'aria-label="' + (open ? '收起' : '展开') + '本讲目录" aria-expanded="' + open + '"','ml-fold') : '';
    return '<section><div class="ml-chapter-head"' + dirAttrs('chapters',chapterKey(ch)) + '>' + navButton('chapter',name,i,attrs+' title="'+esc(lectureName(ch))+'"','ml-lecture') + fold +
      (chapters.length>1 ? orderHandle(lectureName(ch)) : '') + '</div>' +
      (children ? '<div class="ml-branches">' + children + '</div>' : '') + '</section>';
  }
  function toc() {
    const rows = orderedChapters().map(({chapter,index})=>chapterNavigation(chapter,index)).join('');
    return '<aside class="ml-toc" aria-label="讲义目录"><div class="ml-toc-heading">' +
      navButton('mobile-toc','','','aria-label="' + (mobileTocOpen ? '收起讲次' : '展开讲次') + '" aria-controls="ml-book-directory" aria-expanded="' + mobileTocOpen + '"','ml-mobile-toc') +
      '</div><div id="ml-book-directory">' +
      '<div class="ml-toc-scroll" aria-label="讲次">' + (rows || '<p class="ml-empty">当前条件下没有讲次。</p>') + '</div>' + unplacedModules() + (chapters.length ? btn(personalPreview?'compose-original':'compose-view',personalPreview?'查看原页':'查看编稿') : '') + (!whole && detail.book.kind === 'handout' ? courseNavigation() : '') + '</div></aside>';
  }
  function lectureView() {
    const lecture = currentLecture();
    const modules = lecture?.modules.filter(m => matches(m,lecture)) || [];
    const added = modules.filter(m => trayEntry(detail.book.id,m.id)).length;
    const cards = modules.map(mod => {
      const entry = trayEntry(detail.book.id, mod.id);
      const text = mod.notes?.find(Boolean) || (entry || mod).questions.find(q => q.text)?.text || '';
      return '<li><h3>' + btn('module',mod.title,mod.id,'ml-card-title') + '</h3><small>' +
        meta(mod.region,mod.difficulty,counts(mod)) + '</small>' + (text ? '<p class="ml-excerpt">' + esc(text.slice(0,220)) + '</p>' : '') +
        '<div class="ml-actions">' + (entry ? '<span class="ml-in-tray">✓ 已选入</span>'
        : btn('add','选入讲义',mod.id,'ml-primary')) + (mod.questions.length && !entry?.unavailable ? btn('replace-module','换题',mod.id,'ml-module-replace') : '') + '</div></li>';
    }).join('');
    const title = lecture ? lectureName(lecture) : '讲次模块';
    const filtered = Object.values(filters).some(Boolean);
    return '<section class="ml-preview ml-lecture-view"><h2>' + esc(title) + '</h2>' +
      (modules.length ? '<div class="ml-section-head"><span>' + modules.length + ' 个模块 · 已选入 ' + added + ' 个</span></div>' +
        '<div class="ml-actions">' + btn('add-lecture',filtered ? '选入筛选结果' : '选入本讲全部模块','','ml-primary',added === modules.length) +
        btn('remove-lecture',filtered ? '移除本讲筛选结果' : '移除本讲已选模块','', '', !added) + showTrayButton() + '</div>' +
        '<ol class="ml-lecture-list">' + cards + '</ol>'
      : '<p class="ml-empty">' + (lecture ? '当前筛选条件下没有可编辑的模块。' : '没有符合筛选条件的模块。') + '</p>') + '</section>';
  }
  function recordedContent() {
    const lecture = currentLecture();
    if (!lecture?.modules.length) return '<p class="ml-empty">当前讲次尚未录入题目或讲解。</p>';
    return '<div class="ml-recorded"><h3>' + esc(lectureName(lecture)) + '</h3>' + lecture.modules.map((mod,mi) => {
      const rows = mod.noteRows?.length ? mod.noteRows : (mod.notes || []).map(text => ({text,beforeQuestionIndex:0}));
      const notes = new Map();
      const picture = (row,kind,index) => row.previewPath ? btn('recorded-image',kind === 'note' ? '查看讲解图' : '查看题图',JSON.stringify([mi,kind,index])) : '';
      for (const [i,n] of rows.entries()) {
        const pos = Math.max(0,Math.min(n.beforeQuestionIndex || 0,mod.questions.length));
        notes.set(pos,(notes.get(pos) || '') + '<li class="ml-note">' + esc(n.text) + picture(n,'note',i) + '</li>');
      }
      const questions = mod.questions.map((q,i) => {
        const printed = printedNumber.exec(q.text || '');
        return (notes.get(i) || '') + '<li><strong>' + esc(questionNumber(q,'source',i+1,printed)) + '</strong><p>' +
          esc((q.text || '').slice(printed?.[0].length || 0)) + '</p>' + picture(q,'question',i) + '</li>';
      }).join('') + (notes.get(mod.questions.length) || '');
      return '<section><h4>' + esc(mod.title) + '</h4>' + (questions ? '<ol class="ml-questions">' + questions + '</ol>' : '<p class="ml-empty">尚未录入正文。</p>') + '</section>';
    }).join('') + '</div>';
  }
  function frontMenu(hasOriginal) {
    const choices = hasOriginal ? fronts.filter(part => keyOfFront(part) !== 'contents') : [];
    const pages = new Map([['cover','书架封面'], ...choices.map(part => [keyOfFront(part),part.title])]);
    const items = [...pages].map(([key,title]) => navButton('front',title,key)).join('');
    const full = hasOriginal && !fronts.some(part => part.startPage === 1) ? btn('source-file','整本原件') : '';
    return '<details class="ml-original-extras ml-front-menu"><summary>卷首</summary><div>' + items + full + '</div></details>';
  }
  function sourceActions(hasOriginal) {
    const part = chapters[activeChapter]?.sections?.[activePart];
    const editable = sectionModule(part,currentLecture()?.modules || [],chapters[activeChapter]?.sections || []);
    const chosen = editable && trayEntry(detail.book.id,editable.id);
    const partTools = editable ? btn('module','查看模块题目',editable.id) +
      (chosen ? showTrayButton() : btn('add','选入讲义',editable.id,'ml-primary')) +
      (editable.questions.length && !chosen?.unavailable ? btn('replace-module','换题',editable.id) : '') : '';
    const moduleLink = activeChapter >= 0 && currentLecture()?.modules.length
      ? (partTools ? '<details class="ml-original-extras"><summary>模块操作</summary><div>' + partTools + '</div></details>' : '') +
        sourceIcon('exit-source','查看本讲模块','search') : '';
    return (readingFront === 'contents' ? frontMenu(hasOriginal) : '') + moduleLink +
      (hasOriginal ? sourceIcon('download-source','下载原件','download') : '');
  }
  function sourceView() {
    const hasOriginal = !!detail.previewUrl && !sourceMissing;
    const front = fronts.find(p => keyOfFront(p) === readingFront);
    if (readingFront === 'cover' && (!front || !hasOriginal)) {
      return '<section class="ml-preview"><div class="ml-reader-cover"><small>书架封面</small><h2>' + esc(detail.book.title) +
        '</h2><p>' + meta(detail.book.subject,detail.book.grade,detail.book.region) + '</p></div></section>';
    }
    if (readingFront === 'contents' && (!front || !hasOriginal)) {
      const rows = chapters.map((c,i) => '<li>' + btn('chapter',lectureName(c),i) +
        (hasOriginal && c.startPage ? '<small>第 ' + esc(c.startPage) + ' 页</small>' : '') + '</li>').join('');
      return '<section class="ml-preview"><div class="ml-section-head"><h2>讲义目录</h2>' + frontMenu(hasOriginal) + '</div>' +
        (rows ? '<ol class="ml-directory">' + rows + '</ol>' : '<p class="ml-empty">这份讲义还没有讲次。</p>') + '</section>';
    }
    let body;
    if (!hasOriginal) {
      body = '<p class="ml-notice">' + (sourceMissing ? '原件暂不可用。' : '这份讲义没有上传原件。') +
        (currentLecture()?.modules.length ? '下方显示已录入的正文。' : '') + '</p>' + recordedContent();
    } else if (sourceError) {
      body = '<p role="alert">原件预览未能打开。' + esc(sourceError) + '</p>' + btn('source-file','重试预览') +
        (currentLecture()?.modules.length ? '<h3>已录入的正文</h3>' + recordedContent() : '');
    } else if (sourceAsset?.kind === 'image') {
      body = '<img class="ml-source-image" src="' + esc(sourceAsset.url) + '" alt="' + esc(sourceAsset.name) + '">';
    } else if (sourceAsset?.kind === 'pdf') {
      body = '<div class="ml-page-workspace"><div class="ml-source-reader" role="region" aria-label="讲义原件页面"><p role="status">正在显示原件页面…</p></div>' +
        '<section class="ml-page-recommendations" aria-label="原页相似题" hidden></section></div>';
    } else {
      body = '<p role="status">正在读取讲义原件…</p>' +
        (currentLecture()?.modules.length ? '<details><summary>先看已录入的正文</summary>' + recordedContent() + '</details>' : '');
    }
    return '<section class="ml-preview ml-source-preview" aria-label="讲义预览"><div class="ml-section-head ml-original-heading">' + (hasOriginal ? '' : '<h2>讲义正文</h2>') +
      '<span class="ml-meta" title="' + esc(readingLecture) + '"' + (readingLecture ? '' : ' hidden') + '>' + esc(readingLecture) + '</span>' +
      '<div class="ml-reader-controls-host"></div><div class="ml-actions">' + sourceActions(hasOriginal) + '</div></div>' + body + '</section>';
  }
  function refreshSource() {
    if (!root.isConnected || !sourceVisible || activeTray || !(ctx.isCurrentActor?.() ?? true)) return;
    const panel = surface.querySelector('.ml-source-preview');
    if (!panel) return;
    const action = panel.contains(document.activeElement) ? document.activeElement.dataset.ml : null;
    panel.outerHTML = sourceView();
    if (action) surface.querySelector('.ml-source-preview [data-ml="' + action + '"]')?.focus({preventScroll:true});
    void mountSourceReader();
  }
  function syncReadingPage(page) {
    if (!Number.isInteger(page) || page < 1 || (pendingPage && pendingPage !== page)) return;
    const contains = row => row?.startPage > 0 && row.startPage <= page && page <= (row.endPage || row.startPage);
    const rows = chapters.filter(ch => ch.sourceChapter && contains(ch));
    const frontPages = fronts.filter(contains);
    // On a shared printed page, preserve the location the teacher chose explicitly.
    const row = rows.includes(chapters[activeChapter]) ? chapters[activeChapter] : null;
    const front = frontPages.find(f => keyOfFront(f) === readingFront);
    if (!row && !front && rows.length + frontPages.length !== 1) return;
    const printed = row || (front ? null : rows[0]);
    const nextChapter = printed ? chapters.indexOf(printed) : -1;
    const nextFront = printed ? null : front || frontPages[0];
    const priorPart = nextChapter === activeChapter ? printed?.sections?.[activePart] : null;
    const part = priorPart && (!priorPart.endPage || contains(priorPart)) ? priorPart : null;
    const target = part || printed || nextFront;
    const label = (printed ? lectureName(printed) + (part ? ' · ' + part.title : '') : nextFront.title) +
      ' · 起始第 ' + target.startPage + ' 页';
    if (activeChapter === nextChapter && readingLecture === label && readingFront === (nextFront ? keyOfFront(nextFront) : '')) return;
    const previous = activeChapter;
    activeChapter = nextChapter;
    if (!part) activePart = -1;
    readingFront = nextFront ? keyOfFront(nextFront) : '';
    readingLecture = label;
    selected = null;
    lectureId = printed?.lesson?.id || '';
    if (previous !== activeChapter) foldedChapter = -1;
    const heading = surface.querySelector('.ml-original-heading');
    const caption = heading.querySelector('.ml-meta');
    caption.hidden = false;
    caption.textContent = caption.title = readingLecture;
    const actions = heading.querySelector('.ml-actions');
    const focus = document.activeElement, action = actions.contains(focus) && focus.dataset.ml;
    actions.innerHTML = sourceActions(true);
    if (action) actions.querySelector('[data-ml="' + action + '"]')?.focus({preventScroll:true});
    const link = surface.querySelector('.ml-directory-link');
    if (readingFront === 'contents') link.setAttribute('aria-current','location');
    else link.removeAttribute('aria-current');
    // Only replace the affected directory branches. The live PDF, selection layer,
    // toolbar controls and an unsubmitted filter keep their DOM nodes and focus.
    const list = surface.querySelector('.ml-toc-scroll');
    for (const index of new Set([previous,activeChapter])) {
      const selector = '[data-ml="chapter"][data-value="' + index + '"]';
      const section = list.querySelector(selector)?.closest('section');
      if (!section) continue;
      const focused = section.contains(focus) && focus.closest('[data-ml]');
      section.outerHTML = chapterNavigation(chapters[index],index);
      if (focused) {
        const chapter = list.querySelector(selector);
        const same = [...(chapter?.closest('section')?.querySelectorAll('[data-ml]') || [])]
          .find(b => b.dataset.ml === focused.dataset.ml && b.dataset.value === focused.dataset.value);
        (same || chapter)?.focus({preventScroll:true});
      }
    }
    locateLecture();
  }
  function turnToSourcePage() {
    if (!pendingPage || !mountedReader || !surface.querySelector('.ml-source-reader[data-ready="true"]')) return;
    const page = pendingPage;
    pendingPage = null;
    mountedReader.goToPage(page);
  }
  async function mountSourceReader() {
    const mount = surface.querySelector('.ml-source-reader');
    if (!mount || mount.dataset.started || sourceAsset?.kind !== 'pdf') return;
    mount.dataset.started = 'true';
    const asset = sourceAsset;
    try {
      const {openBookReader} = await import('./book-reader.mjs?v=20261130-reader-scroll');
      if (!mount.isConnected || sourceAsset !== asset || !(ctx.isCurrentActor?.() ?? true)) return;
      if (![...document.querySelectorAll('link[rel="stylesheet"]')].some(l => new URL(l.href).pathname.endsWith('/book-reader.css'))) {
        const link = document.createElement('link'); link.rel = 'stylesheet'; link.href = new URL('./book-reader.css',import.meta.url); document.head.append(link);
      }
      const findSlot = (group,q) => {
        if (!q.moduleId) return null;
        const lessons = detail.lectures.filter(l => (!group.lectureId || l.id === group.lectureId) && l.modules.some(m => m.id === q.moduleId));
        if (lessons.length !== 1) return null;
        const lesson = lessons[0];
        const mod = lesson.modules.find(m => m.id === q.moduleId);
        const slot = q.slotIndex;
        const item = Number.isInteger(slot) && slot >= 0 ? mod?.questions[slot] : null;
        return item && item.id === q.id && item.revision === q.revision ? {lesson,mod,slot} : null;
      };
      const toolbarHost = surface.querySelector('.ml-reader-controls-host');
      const picker = pageSelection({mount,toolbarHost,version:asset.version,unavailableReason:asset.regionNotice,
        // 区域数据带 sourceVersion，等于不可变资源：翻回已看过的页直接读本机副本。
        load:asset.regionUrl ? page => cachedJson('ml:' + LOCAL_VERSION + ':regions:' + asset.regionUrl + ':' + asset.version + ':' + page,
          7 * 24 * 3600e3, () => api(asset.regionUrl + '?' + new URLSearchParams({page,sourceVersion:asset.version}))).then(hit => hit.value) : null,
        isCurrent:() => sourceAsset === asset && sourceVisible && !activeTray && (ctx.isCurrentActor?.() ?? true),
        resolve:findSlot,
        leave:() => { if (pagePicker === picker) dismissPageRecommendations(); },
        select:(group,q) => {
          const pos = findSlot(group,q);
          if (!pos) return tell('原题位置已更新，请重新打开讲义。');
          const row = trayEntry(detail.book.id,pos.mod.id);
          if (row && (row.unavailable || row.originals[pos.slot]?.id !== q.id || row.originals[pos.slot]?.revision !== q.revision))
            return tell('草稿中的原题版本已变更，请重新选入模块。');
          void startReplacement(row || moduleSelection(pos.mod,pos.lesson),pos.slot,true).catch(err => {
            if (root.isConnected && pagePicker === picker && err.message !== 'stale-view') tell(err.message || '相似题暂时无法读取。');
          });
        }});
      dismissPageRecommendations();
      pagePicker = picker;
      const reader = openBookReader({title:asset.name,mount,toolbarHost,pageLayer:picker,
        onPageChange:page => {
          if (mount.isConnected && sourceAsset === asset && pagePicker === picker && sourceVisible && !activeTray &&
              asset.canFollowDirectory && (ctx.isCurrentActor?.() ?? true)) syncReadingPage(page);
        },load:() => ({title:asset.name,file:{url:asset.resource}})}, {apiBase:new URL(ctx.apiBase || location.href,location.href).href});
      mountedReader = reader;
      await reader.ready;
      if (!mount.isConnected || sourceAsset !== asset || picker !== pagePicker || !(ctx.isCurrentActor?.() ?? true)) return;
      if (reader.error) throw Error(reader.error);
      if (reader.state !== 'ready') return;
      mount.dataset.ready = 'true';
      turnToSourcePage();
    } catch (err) {
      if (!mount.isConnected || sourceAsset !== asset) return;
      sourceAsset = null; sourceError = err.message || '阅读器未能显示页面。'; refreshSource();
    }
  }
  async function loadSource() {
    if (!detail.previewUrl || sourceMissing || sourceAsset || sourcePending) return sourcePending;
    sourceError = '';
    sourcePending = (async () => {
      let updated = false;
      try {
        const resource = await api(detail.previewUrl + (detail.previewUrl.includes('?') ? '&' : '?') + 'preview=true');
        const name = resource.fileName || detail.book.title;
        if (/\.pdf$/i.test(name)) {
          const base = new URL(ctx.apiBase || location.href,location.href), url = new URL(resource.url,base);
          if (!resource.url || !['http:','https:'].includes(url.protocol) || url.origin !== base.origin || url.username || url.password) throw Error('原件链接无效，请重试。');
          if (!root.isConnected || !(ctx.isCurrentActor?.() ?? true)) return;
          const version = resource.sourceVersion ?? detail.sourceVersion;
          const endpoint = resource.regionMapUrl ?? detail.regionMapUrl;
          const changedVersion = resource.sourceVersion && detail.sourceVersion && resource.sourceVersion !== detail.sourceVersion;
          const validRegions = typeof endpoint === 'string' && endpoint.startsWith('/module-library/books/' + encodeURIComponent(detail.book.id) + '/') &&
            !/[?#\\]/.test(endpoint) && /^[a-f0-9]{64}$/.test(version || '') && !changedVersion;
          sourceAsset = {kind:'pdf',name,resource:url.href,version,canFollowDirectory:!changedVersion || !!resource.originalContents?.length,regionUrl:validRegions ? endpoint : null,
            regionNotice:changedVersion ? '原件版本已更新，请重新打开讲义后选题。' : ''};
          updated = usePreviewDirectory(resource);
        } else {
          const blob = await fetchResource(resource.url);
          if (!root.isConnected || !(ctx.isCurrentActor?.() ?? true)) return;
          if (!blob.type.startsWith('image/')) throw Error('此格式可下载原件查看。');
          sourceAsset = {kind:'image',url:objectUrl(blob),name};
        }
      } catch (err) {
        sourceMissing = err.status === 404;
        sourceError = err.message || '请检查网络后重试。';
      } finally {
        sourcePending = null;
        if (updated && root.isConnected && (ctx.isCurrentActor?.() ?? true)) draw();
        else refreshSource();
        if (sourceVisible && activeChapter >= 0 && !chapters[activeChapter].startPage && !sourceError && !sourceMissing)
          tell('原件未标明这一讲的页码，可在阅读器中翻页。');
      }
    })();
    return sourcePending;
  }
  function referenceButton(q, index, pool) {
    if (!q.reference) return '';
    const label = q.reference.answer || q.reference.analysis ? '查看答案与解析' : '查看知识点';
    return '<details class="ml-reference" data-pool="' + pool + '" data-slot="' + index + '"><summary>' + label + '</summary></details>';
  }
  root.addEventListener('toggle', event => {
    const panel = event.target;
    if (!panel.open) return;
    if (panel.matches('details[data-paper-media]')) {void loadPaperMedia(panel);return;}
    if (!panel.matches('details.ml-reference') || panel.childElementCount > 1) return;
    const mod = activeTray || selected;
    const entry = previewEntry(mod);
    const pool = panel.dataset.pool === 'candidate' ? modalState?.items : (entry || mod)?.questions;
    const ref = pool?.[Number(panel.dataset.slot)]?.reference;
    if (ref) appendReference(panel,ref);
  }, true);
  function appendReference(panel, ref, edition) {
    for (const [field, label] of [['answer','参考答案'],['analysis','解析'],['knowledge','知识点']]) {
      const value = field === 'knowledge' ? ref?.knowledge?.join('、') : ref?.[field]?.trim();
      if (field === 'knowledge' && (edition === 'answers' || !value) || !edition && !value) continue;
      const heading = document.createElement('strong'), content = document.createElement('div');
      heading.textContent = label;
      panel.append(heading,content);
      if (!value) { content.textContent = '未提供'; continue; }
      if (field === 'knowledge') content.textContent = value;
      else renderTeachingText(content,value,ref.draftId && ref.itemId ? async index => {
        const blob = await ctx.referenceMedia(ref.draftId,ref.itemId,field,index);
        if (!root.isConnected || !(ctx.isCurrentActor?.() ?? true)) throw Error('页面已切换');
        return objectUrl(blob);
      } : null);
    }
  }
  function searchRowIndex(rows, kind) {
    if (activeTray || !options.rowId || !options.rowRevision || options.rowKind !== kind ||
      selected?.id !== options.moduleId || lectureId !== options.lectureId) return -1;
    const matchesRow = row => row?.id === options.rowId && row.revision === options.rowRevision;
    const position = Number(options.rowIndex);
    if (Number.isInteger(position) && matchesRow(rows[position])) return position;
    const first = rows.findIndex(matchesRow);
    return first >= 0 && !rows.slice(first+1).some(matchesRow) ? first : -1;
  }
  function bookComposition() {
    const chaptersInOrder=orderedChapters(), mine=draft.modules.filter(m=>m.bookId===detail.book.id);
    const moduleCount=detail.lectures.reduce((n,l)=>n+l.modules.length,0);
    const partial=chaptersInOrder.some(({chapter})=>!orderedModules(chapter).length || directoryNodes(chapter).some(n=>n.part && !n.mod));
    function moduleBlock(mod,lesson,ordinal,pageLink='') {
      const entry=trayEntry(detail.book.id,mod.id), current=entry || mod;
      const key=JSON.stringify([lesson.id,mod.id]);
      const notes=new Map();
      for (const n of mod.noteRows?.length ? mod.noteRows : (mod.notes || []).map(text=>({text,beforeQuestionIndex:0}))) {
        const i=Math.min(current.questions.length,Math.max(0,n.beforeQuestionIndex||0));
        if (!notes.has(i)) notes.set(i,[]);
        notes.get(i).push(n);
      }
      const contents=[];
      for (let i=0;i<=current.questions.length;i++) {
        for (const n of notes.get(i) || []) contents.push('<li class="ml-composed-note">'+esc(n.text || '')+paperMedia(n,'查看讲解图')+'</li>');
        const q=current.questions[i];
        if (!q) continue;
        const body=(q.text || '').replace(printedNumber,'').trim();
        contents.push('<li><strong data-slot-number>'+esc(entry ? slotNumber(entry,i) : questionNumber(q,'source',i+1))+'</strong> '+
          esc(body)+paperMedia(q,'查看题图')+(entry ? numberEditor(entry,i) : '')+'</li>');
      }
      return '<div class="ml-composed-module" data-compose-module="'+esc(mod.id)+'"><div class="ml-section-head"><h4>'+esc(numberedHeading('module',ordinal,mod.title))+'</h4><div class="ml-actions">'+
        pageLink+btn('compose-module','查看题目',key)+(entry ? btn('compose-remove','移出讲义',key) : btn('compose-add','选入讲义',key))+
        '</div></div><small>来源：'+meta(detail.book.title,lectureName(lesson),mod.title)+'</small><ol class="ml-composed-questions">'+contents.join('')+'</ol></div>';
    }
    const sections=chaptersInOrder.map(({chapter:ch,index},ci)=>{
      const seen=new Set(), chunk=[];let mn=0;
      for (const node of directoryNodes(ch)) {
        if (node.part && !node.mod) {
          chunk.push('<div class="ml-composed-part" data-compose-part="'+index+'-'+node.index+'"><h4>'+esc(node.part.title)+'</h4>'+
            (node.part.startPage ? btn('compose-page','查看原页 · 第'+node.part.startPage+'页',JSON.stringify([index,node.index])) : '')+'</div>');
        }
        if (node.mod && !seen.has(node.mod.id)) {seen.add(node.mod.id);chunk.push(moduleBlock(node.mod,ch.lesson,++mn,node.part?.startPage ? btn('compose-page','查看原页 · 第'+node.part.startPage+'页',JSON.stringify([index,node.index])) : ''));}
      }
      for (const m of ch.lesson?.modules || []) if (!seen.has(m.id)) chunk.push(moduleBlock(m,ch.lesson,++mn));
      return '<section data-compose-chapter="'+index+'"><div class="ml-section-head"><h3>'+esc(numberedHeading('chapter',ci+1,lectureName(ch)))+'</h3>'+
        (detail.previewUrl && ch.startPage ? btn('compose-page','查看原页 · 第'+ch.startPage+'页',JSON.stringify([index,-1])) : '')+'</div><small>来源：'+meta(detail.book.title,lectureName(ch))+'</small>'+chunk.join('')+'</section>';
    }).join('');
    const loose=unplacedLessons.map((l,i)=>'<section><h3>'+esc(numberedHeading('chapter',chaptersInOrder.length+i+1,lectureName(l)))+'</h3>'+l.modules.map((m,j)=>moduleBlock(m,l,j+1)).join('')+'</section>').join('');
    return '<article class="ml-preview ml-composition"><header><h2>'+esc(mine.length ? paperTitle() : detail.book.title)+' · 编稿</h2><div class="ml-actions">'+
      (detail.previewUrl?btn('compose-original','查看原件'):'')+
      (moduleCount?btn('compose-all','选入本册可编辑模块','','',mine.length>=moduleCount):'')+
      (mine.length?showTrayButton():'')+(savedDirectory()?btn('directory-reset','恢复本册原顺序'):'')+'</div></header>'+
      '<p class="'+(partial?'ml-notice':'ml-meta')+'">'+(partial?'部分正文仅能在原页阅读。':'')+
      '只有选入的模块进入导出讲义。已选 '+mine.length+' 个模块。</p>'+sections+loose+'</article>';
  }
  function moduleView() {
    if (personalPreview && !activeTray) return bookComposition();
    if (sourceVisible && !activeTray) return sourceView();
    const mod = activeTray || selected;
    if (!mod) return lectureView();
    const entry = previewEntry(mod);
    const shown = entry || mod;
    const lecture = detail && detail.lectures.find(l => l.modules.some(m => m.id === mod.id));
    const noteGroups = new Map();
    const positions = mod.noteRows?.length ? mod.noteRows : (mod.notes || []).map(text => ({text, beforeQuestionIndex:0}));
    const matchedNote = searchRowIndex(positions,'note');
    const matchedQuestion = searchRowIndex(mod.questions,'question');
    const focusAttrs = ' data-search-hit tabindex="-1" aria-describedby="ml-hit-label"';
    const hitLabel = message => '<strong id="ml-hit-label">' + message + '</strong>';
    for (const [index, note] of positions.entries()) {
      const slot = Math.min(shown.questions.length, Math.max(0, note.beforeQuestionIndex));
      const previous = noteGroups.get(slot) || '';
      noteGroups.set(slot, previous + '<li class="ml-note"' + (index === matchedNote ? focusAttrs : '') + '>' +
        (index === matchedNote ? hitLabel('搜索命中讲解') : '') + esc(note.text) + (note.previewPath ? btn('note-image', '查看讲解图', index) : '') + '</li>');
    }
    const questions = shown.questions.map((q, i) => {
      const hit = i === matchedQuestion;
      const source = mod.questions[i];
      const replacedHit = hit && (source.id !== q.id || source.revision !== q.revision);
      const original = replacedHit ? '<li' + focusAttrs + '>' + hitLabel('搜索命中原题，组讲义时已替换此题。') +
        '<strong>' + esc(source.label) + '</strong><p>' + esc(source.text) + '</p>' +
        (source.previewPath ? btn('source-question-image','查看原题图',i) : '') + '</li>' : '';
      return (noteGroups.get(i) || '') + original + '<li' + (hit && !replacedHit ? focusAttrs : '') + '>' +
        (hit && !replacedHit ? hitLabel('搜索命中原题') : replacedHit ? '<strong>讲义当前选题</strong>' : '') +
        '<div class="ml-question-head"><strong data-slot-number>' + esc(entry ? slotNumber(entry,i) : questionNumber(q,'source',i+1)) + '</strong><div class="ml-tools">' +
        (q.previewPath ? btn('question-image', '题图', i) : '') + (!activeTray?.unavailable && !(mod && trayEntry(detail?.book.id,mod.id)?.unavailable) ? btn('replace', '换题', i) : '') +
        (entry && q.id !== entry.originals[i].id ? btn('restore-slot','还原原题',i) : '') + '</div></div>' +
        (entry ? numberEditor(entry,i) : '') + '<p>' + esc((q.text || '').replace(printedNumber,'')) + '</p>' + referenceButton(q,i,'module') + '</li>';
    }).join('') + (noteGroups.get(shown.questions.length) || '');
    return '<article class="ml-preview"><div class="ml-section-head"><small>' + (activeTray ? '已选模块' : '模块预览') + '</small>' +
      (activeTray ? btn('exit-tray', '返回组讲义') : btn('lecture','返回本讲全部模块',lectureId)) + '</div><h2>' + esc(mod.title) + '</h2>' +
      '<p class="ml-meta">' + meta(activeTray?.lecture || lectureName(lecture), mod.difficulty, mod.region, counts(mod)) + '</p>' +
      '<ol class="ml-questions">' + questions + '</ol>' +
      (!mod.questions.length && !mod.notes?.length ? '<p class="ml-empty">此模块暂无可预览内容。</p>' : '') +
      (!activeTray ? '<div class="ml-actions">' + btn('add', entry ? '已选入讲义' : '选入讲义', '', 'ml-primary', !!entry) + (entry ? showTrayButton() : '') + '</div>' : '') + '</article>';
  }
  function tray() {
    if (!trayOpen) return '<aside id="ml-module-tray" class="ml-tray" aria-label="组讲义" hidden></aside>';
    const items = draft.modules;
    // 每个模块的题量、是否带知识梳理都存在 layout 里（本机按老师账号保存）。
    const pickKey = m => (m.bookId || '') + '::' + (m.id || m.moduleId || '');
    const limitOf = m => {
      const total = (m.questions || []).length;
      const raw = Number(draft.layout?.limits?.[pickKey(m)]);
      return raw > 0 ? Math.min(raw, total) : total;
    };
    const pickRow = (m, i) => {
      const total = (m.questions || []).length;
      const chosen = limitOf(m);
      const knows = draft.layout?.knowledge?.[pickKey(m)] !== false;
      return '<div class="ml-pick">' +
        '<label>题量<input type="number" data-pick-limit="' + i + '" min="1" max="' + Math.max(1, total) + '" value="' + chosen + '"' + (total ? '' : ' disabled') + '></label>' +
        '<small>共 ' + total + ' 题' + (chosen < total ? '，本份用前 ' + chosen + ' 题' : '') + '</small>' +
        ((m.noteRows || m.noteOriginals || []).length ? '<label class="ml-pick-check"><input type="checkbox" data-pick-knowledge="' + i + '"' + (knows ? ' checked' : '') + '>带知识梳理</label>' : '') +
        '</div>';
    };
    const rows = items.map((m, i) => '<li><div class="ml-tray-title">' + btn('tray-view', (i + 1) + '. ' + m.title, i,
      m === activeTray ? 'ml-selected' : '', !!m.unavailable) + '</div><small>' + meta(m.bookTitle, m.lecture, counts(m)) + '</small>' +
      (m.unavailable ? '' : pickRow(m, i)) + '<div class="ml-tools">' +
      btn('up', '上移', i, '', i === 0) + btn('down', '下移', i, '', i === items.length - 1) + btn('remove', '移除', i) + '</div></li>').join('');
    const names = items.map(m => [m.bookTitle,m.lecture,m.title].join(' ')).join(' ');
    const marked = new Set(items.map(m => m.difficulty).filter(d => levels.includes(d)));
    const inferred = names.includes('中考') ? '中考复习' : names.includes('复习') || marked.size > 1 ? '复习'
      : marked.has('基础') ? '预习' : marked.has('进阶') ? '拔高' : '巩固';
    const enumSelect = (name, label, values) => '<label>' + label + '<select name="' + name + '">' +
      values.map(([value, title, off]) => '<option value="' + esc(value) + '"' + (value === draft[name] ? ' selected' : '') +
        (off ? ' disabled' : '') + '>' + esc(title) + '</option>').join('') + '</select></label>';
    const printed = templates.find(t => t.id === draft.handoutTemplate);
    const settings = printed ? '<details class="ml-format"><summary>查看成稿设置</summary><p>' +
      meta(printed.paper, printed.cover ? '含独立封面' : '从正文开始', printed.fontSize + ' 磅', draft.edition === 'student' && '每题留白 ' + printed.answerLines + ' 行') +
      '</p><p>成稿标注「' + esc(draft.purpose === 'auto' ? inferred : draft.purpose) + '」，正文按所选模块的顺序编排。</p></details>' : '';
    const layout = draft.layout || {};
    const sourceBook = detail?.book || {};
    const autoLine1 = [termOf(sourceBook.title), gradeOf(sourceBook.grade), classOf(sourceBook.title)].filter(Boolean).join(' · ');
    const autoLine2 = regionOf(sourceBook.region);
    const gapValue = Math.max(8, Math.min(36, Number(layout.questionGap) || 18));
    const layoutSettings = '<details class="ml-format ml-layout"><summary>版式调整</summary><div class="ml-layout-body">' +
      '<label class="ml-switch"><input type="checkbox" name="intro"' + (layout.intro === 'off' ? '' : ' checked') + '>首页放「思跃教育简介」</label>' +
      '<label class="ml-switch"><input type="checkbox" name="toc"' + (layout.toc === 'off' ? '' : ' checked') + '>自动生成目录（讲次 + 模块 + 页码）</label>' +
      '<label class="ml-switch"><input type="checkbox" name="knowledgeAuto"' + (layout.knowledgeAuto === 'off' ? '' : ' checked') + '>每讲自动带知识梳理（原稿「讲内内容」）</label>' +
      '<label>页眉右上 · 第一行<input name="headerLine1" maxlength="60" placeholder="' + esc(autoLine1 || '学期 · 年级') + '" value="' + esc(layout.headerLine1 || '') + '"></label>' +
      '<label>页眉右上 · 第二行<input name="headerLine2" maxlength="60" placeholder="' + esc(autoLine2 || '教研室 编') + '" value="' + esc(layout.headerLine2 || '') + '"></label>' +
      '<label class="ml-gap">题目间隔 <output data-gap-value>' + gapValue + '</output> pt<input type="range" name="questionGap" min="8" max="36" step="2" value="' + gapValue + '"></label>' +
      '<small>留空按书名与地区自动填写；调整后导出 Word / PDF 时生效。</small></div></details>';
    const unavailable = items.some(m => m.unavailable);
    const needsQuestions = draft.edition === 'answers' && !items.some(m => m.questions.length);
    return '<aside class="ml-tray" id="ml-module-tray" aria-labelledby="ml-tray-heading"><div class="ml-section-head"><h3 id="ml-tray-heading">组讲义</h3>' +
      btn('hide-tray','收起组讲义') + '</div>' +
      (rows ? '<div class="ml-actions">' + (items.length > 1 ? btn('sort-source','预览来源顺序') : '') +
        (draft.orderBeforeSort?.length ? btn('undo-sort','撤销来源排序') : '') + '</div><ol>' + rows + '</ol>' : '<p class="ml-empty">打开一本讲义，在讲次中点「选入讲义」。</p>') +
      (items.length ? '<div class="ml-output"><h3>导出设置</h3><label>讲义名称<input name="title" maxlength="120" data-title-mode="' + (draft.title.trim() ? 'manual' : 'auto') +
        '" placeholder="' + esc(automaticPaperTitle(items)) + '" value="' + esc(paperTitle()) + '"></label><div class="ml-title-control"><small data-title-hint>' +
        (draft.title.trim() ? '自定义名称' : '按所选内容自动命名') + '</small><button type="button" data-ml="auto-title"' + (draft.title.trim() ? '' : ' hidden') +
        '>恢复自动命名</button></div>' + enumSelect('purpose', '用途', [['auto','自动 · ' + inferred],...['预习','巩固','拔高','复习','中考复习'].map(s => [s,s])]) +
        enumSelect('handoutTemplate', '讲义模板', templates.map(t => [t.id, t.name + (t.pending ? '（待开通）' : ''), t.pending])) +
        enumSelect('questionTemplate','题目模板',[['example','例题编号'],['exercise','练习编号'],['source','保留原题格式']]) +
        enumSelect('edition','成稿版本',editions) + (draft.edition === 'student' ? '<small class="ml-warning">' + studentNotice + '</small>' : '') +
        settings + layoutSettings + (unavailable ? '<p role="alert">请先移除来源已失效的模块。</p>' : '') +
        (needsQuestions ? '<p role="alert">答案版需要至少一道题，请加入含题目的模块。</p>' : '') +
        '<div class="ml-actions">' + btn('paper-check','核对整份讲义','','',unavailable || needsQuestions) +
        btn('outline', '生成大纲','','',unavailable || needsQuestions) + '</div>' + exportButtons(unavailable || needsQuestions) + results() + '</div>' : '') + '</aside>';
  }
  function exportButtons(disabled = false) {
    return '<div class="ml-actions ml-export-actions">' + btn('generate-docx','一键导出 Word','docx','ml-primary',disabled) + btn('generate-pdf','一键导出 PDF','pdf','ml-primary',disabled) + '</div>';
  }
  function results() {
    const plan = outline ? '<section class="ml-result"><h4>' + esc(outline.title) + ' · 大纲</h4><small>' + meta(outline.purpose, outline.questionCount + ' 题') +
      '</small><ol>' + outline.modules.map(m => '<li>' + (m.startsLecture ? '<strong>'+esc(m.displayLecture)+'</strong><br>' : '') + esc(m.displayModule || m.title) + '<small>' + meta(m.lecture,m.title,m.questionCount + ' 题') + '</small></li>').join('') + '</ol></section>' : '';
    if (!draft.documentId) return plan;
    let body;
    if (documentResult?.state === 'ready') body = '<p>' + esc(documentResult.title || '讲义已生成') + '</p><div class="ml-actions">' +
      btn('output-pdf', '预览 PDF') + btn('output-docx', '下载 Word') + '</div>';
    else if (['failed', 'error'].includes(documentResult?.state)) body = '<p role="alert">' + esc(documentResult.error || '生成失败') + '</p>' + btn('retry', '重新生成');
    else body = '<p role="status">' + (pendingExport?.id === draft.documentId
      ? '正在生成 ' + (pendingExport.format === 'pdf' ? 'PDF' : 'Word') + '，完成后自动下载。' : '讲义生成中…') + '</p>' + btn('poll', '查看进度');
    return plan + '<section class="ml-result">' + body + '</section>';
  }
  function draw() {
    const navFocus = document.activeElement?.closest('.ml-toc [data-ml]')?.dataset;
    const tocScroll = [...surface.querySelectorAll('.ml-toc-scroll')].map(list => list.scrollTop);
    const toggleFocused = document.activeElement === trayToggle;
    const reader = sourceVisible && !activeTray ? surface.querySelector('.ml-source-reader') : null;
    const toolbarHost = reader && surface.querySelector('.ml-reader-controls-host');
    const recommendations = reader && surface.querySelector('.ml-page-recommendations');
    if (!reader) dismissPageRecommendations();
    surface.innerHTML = (detail ? bookHeader() : '') + '<div class="ml-layout ' + (detail ? 'ml-reading' : 'ml-browsing') + (trayOpen ? ' ml-tray-open' : '') + '">' +
      (detail ? toc() + moduleView() : activeTray ? moduleView() : shelf()) + tray() + '</div>';
    placeDraftStatus();
    const shelfCount = surface.querySelector('.ml-shelf-count > span');
    const bookHeading = surface.querySelector('.ml-book-heading');
    if (bookHeading) bookHeading.append(trayToggle);
    else if (shelfCount) shelfCount.after(trayToggle);
    else if (trayToggle.parentElement !== libraryBar) libraryBar.append(trayToggle);
    trayToggle.textContent = draft.modules.length ? '组讲义（已选 ' + draft.modules.length + '）' : '组讲义';
    trayToggle.setAttribute('aria-expanded',String(trayOpen));
    if (toggleFocused && document.activeElement !== trayToggle) trayToggle.focus({preventScroll:true});
    surface.querySelectorAll('.ml-toc-scroll').forEach((list,i) => { list.scrollTop = tocScroll[i] || 0; });
    if (navFocus) {
      const previous = [...surface.querySelectorAll('.ml-toc [data-ml]')].find(el => el.dataset.ml === navFocus.ml && el.dataset.value === navFocus.value);
      (previous?.getClientRects().length ? previous : surface.querySelector('.ml-mobile-toc'))?.focus({preventScroll:true});
    }
    const mount = surface.querySelector('.ml-source-reader');
    if (mount && reader) {
      mount.replaceWith(reader);
      if (toolbarHost) surface.querySelector('.ml-reader-controls-host')?.replaceWith(toolbarHost);
      if (recommendations) surface.querySelector('.ml-page-recommendations')?.replaceWith(recommendations);
    }
    else if (mount) void mountSourceReader();
  }
  // 换题、选入这类只改动草稿的操作：阅读器已经挂在页面上时不要整体重绘。
  // 整体重绘会把阅读器从文档里摘下再插回，pdf.js 会按新宽度重排（页 canvas 重画、滚动位置丢失），
  // 选题层又被 sheet.replaceChildren 清掉，于是换完题就找不到刚才那道题的框了。
  function refreshReadingChrome() {
    const actions = surface.querySelector('.ml-source-preview > .ml-original-heading .ml-actions');
    if (actions && detail) {
      const opened = new Set([...actions.querySelectorAll('details[open] > summary')].map(el => el.textContent));
      actions.innerHTML = sourceActions(!!detail.previewUrl && !sourceMissing);
      for (const summary of actions.querySelectorAll('details > summary'))
        if (opened.has(summary.textContent)) summary.parentElement.open = true;
    }
    trayToggle.textContent = draft.modules.length ? '组讲义（已选 ' + draft.modules.length + '）' : '组讲义';
    trayToggle.setAttribute('aria-expanded',String(trayOpen));
    placeDraftStatus();
  }
  function drawKeepingReader() {
    dismissPageRecommendations();
    refreshReadingChrome();
  }
  // 收起推荐栏后阅读页会按新宽度重排（fit 缩放变大、页面高度变化），
  // 等重排稳定后再把原题滚回视野，否则会停在重排前的老位置上，看着像“跳走了”。
  function restoreReadingFocus() {
    pagePicker?.focusQuestion();
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (!root.isConnected || !pagePicker) return;
      pagePicker.focusQuestion();
    }));
  }
  function setTrayOpen(open,opener) {
    if (opener) trayOpener = opener;
    if (open !== trayOpen) {
      trayOpen = open;
      if (!open && activeTray) { activeTray = null; draw(); }
      else surface.querySelector('.ml-tray').outerHTML = tray();
    }
    const panel = surface.querySelector('.ml-tray');
    panel.parentElement.classList.toggle('ml-tray-open',open);
    trayToggle.setAttribute('aria-expanded',String(open));
    if (open) {
      focusTrayControl(panel.querySelector('[data-ml="hide-tray"]'));
    } else {
      focusTrayControl(root.querySelector('[data-ml="' + trayOpener + '"]') || trayToggle);
    }
  }
  function focusTrayControl(control) {
    control.focus({preventScroll:true});
    const rect = control.getBoundingClientRect();
    // The workbench has a sticky header and, on phones, a separate sticky module menu.
    const hit = document.elementFromPoint(rect.left + rect.width/2,rect.top + rect.height/2);
    if (!control.contains(hit)) control.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
  }
  function focusTrayRow(index, action) {
    const panel = surface.querySelector('.ml-tray');
    const row = panel.querySelectorAll(':scope > ol > li')[index];
    focusTrayControl(row?.querySelector('[data-ml="' + action + '"]:enabled') || row?.querySelector('[data-ml="tray-view"]:enabled') ||
      panel.querySelector('[data-ml="hide-tray"]'));
  }
  function locateLecture() {
    const scroller = surface.querySelector('.ml-toc-scroll');
    const current = scroller?.querySelector('[aria-current="location"]') || scroller?.querySelector('[aria-expanded="true"]');
    if (!current) return;
    const row = current.getBoundingClientRect(), frame = scroller.getBoundingClientRect();
    if (row.top < frame.top) scroller.scrollTop += row.top - frame.top;
    else if (row.bottom > frame.bottom) scroller.scrollTop += row.top - frame.top;
  }
  function candidatePanel() { return modalState?.inline ? surface.querySelector('.ml-page-recommendations') : dialog; }
  function dismissPageRecommendations() {
    if (!modalState?.inline) return;
    modalState.stopThumbs?.();
    if (dialog.open && (galleryUrls.size || dialog.querySelector('[data-candidate-gallery]'))) { dialog.close(); releaseGallery(); }
    modalState = null;
    const panel = surface.querySelector('.ml-page-recommendations');
    if (panel) { panel.hidden = true; panel.replaceChildren(); }
  }
  function close() {
    if (dialog.open) { dialog.close(); if (!modalState?.inline) { modalState?.stopThumbs?.(); modalState = null; } }
    else if (modalState?.inline) { dismissPageRecommendations(); pagePicker?.focusQuestion(); }
    else modalState = null;
  }
  dialog.addEventListener('cancel', () => {
    if (!modalState?.inline) { modalState?.stopThumbs?.(); modalState = null; }
  });
  function candidateView(title,html) {
    modalState.stopThumbs?.();
    if (!modalState.inline) return openModal(title,html);
    const panel = candidatePanel();
    if (!panel) return;
    panel.hidden = false;
    panel.innerHTML = '<div class="ml-section-head"><h3>' + esc(title) + '</h3>' + btn('close-candidates','收起推荐') + '</div>' + html;
  }
  function releaseGallery() {
    for (const url of galleryUrls) URL.revokeObjectURL(url);
    galleryUrls.clear();
  }
  dialog.addEventListener('close',() => { if (!dialog.open) releaseGallery(); });
  const viewWatch = new MutationObserver(() => {
    if (root.isConnected) return;
    modalState?.stopThumbs?.(); releaseGallery(); viewWatch.disconnect();
  });
  for (let parent = root.parentElement; parent; parent = parent.parentElement) viewWatch.observe(parent,{childList:true});
  function openModal(title, html) {
    releaseGallery();
    dialog.setAttribute('aria-label', title);
    dialog.innerHTML = '<div class="ml-section-head"><h3>' + esc(title) + '</h3>' + btn('close', '关闭') + '</div>' + html;
    if (!dialog.open) dialog.showModal();
  }
  function paperMedia(row,label) {
    const path=row.originalImagePath || row.previewPath;
    return path ? '<details class="ml-reference" data-paper-media="'+esc(path)+'"><summary>'+esc(label)+'</summary></details>' : '';
  }
  function appendProofMedia(parent,row,label) {parent.insertAdjacentHTML('beforeend',paperMedia(row,label));}
  async function loadPaperMedia(panel) {
    if (panel.dataset.loaded || panel.dataset.loading) return;
    panel.dataset.loading='true';
    panel.querySelector('[role="status"]')?.remove();
    const message=document.createElement('p'); message.setAttribute('role','status');
    panel.append(message); message.textContent='正在读取原图…';
    try {
      const result=await api(panel.dataset.paperMedia);
      const blobs=await Promise.all((result.images || []).map(url=>fetchResource(url)));
      if (!panel.isConnected || !(ctx.isCurrentActor?.() ?? true)) return;
      for (const blob of blobs) {
        const img=new Image();img.alt=panel.querySelector('summary').textContent;img.src=objectUrl(blob);panel.append(img);
      }
      if (blobs.length) message.remove(); else message.textContent='暂无原图。';
      panel.dataset.loaded='true';
    } catch {message.textContent='原图读取失败，收起后可重新展开重试。';}
    finally {delete panel.dataset.loading;}
  }
  function reviewPaper() {
    const edition = draft.edition || 'student', answersOnly = edition === 'answers';
    const modules = answersOnly ? draft.modules.filter(m => m.questions.length) : draft.modules;
    const count = modules.reduce((total,m) => total + m.questions.length,0);
    const settings = surface.querySelector('.ml-output');
    const settingName = name => settings.querySelector('select[name="' + name + '"]').selectedOptions[0].textContent;
    modalState = null;
    openModal('核对整份讲义','<article class="ml-proof"><h2>' + esc(paperTitle()) + '</h2><p class="ml-meta">' +
      meta(settingName('edition'),settingName('purpose'),settingName('handoutTemplate'),settingName('questionTemplate'),modules.length + ' 个模块',count + ' 题') +
      '</p><p>实际分页、答题留白和纸面布局以生成的 PDF 为准。</p>' + (edition === 'student' ? '<p class="ml-warning">' + studentNotice + '</p>' : '') + '</article>' +
      exportButtons() + btn('close','返回继续编辑'));
    const proof = dialog.querySelector('.ml-proof');
    function add(parent,tag,text,cls) {
      const el = document.createElement(tag);
      if (text) el.textContent = text;
      if (cls) el.className = cls;
      parent.append(el);
      return el;
    }
    const headings=compositionHeadings(modules);
    for (const [index,mod] of modules.entries()) {
      const section = add(proof,'section'), label=headings[index];
      if (label.startsLecture) add(section,'h3',label.displayLecture);
      add(section,'h4',label.displayModule);
      add(section,'small','来源：'+[mod.bookTitle,mod.lecture,mod.title].filter(Boolean).join(' · '));
      const list = add(section,'ol','','ml-questions');
      const notes = new Map();
      if (!answersOnly) {
        const rows = mod.noteRows?.length ? mod.noteRows : (mod.notes || []).map(text => ({text, beforeQuestionIndex:0}));
        for (const row of rows) {
          const slot = Math.max(0,Math.min(row.beforeQuestionIndex ?? 0,mod.questions.length));
          if (!notes.has(slot)) notes.set(slot,[]);
          notes.get(slot).push(row);
        }
      }
      for (let slot=0; slot<=mod.questions.length; slot++) {
        for (const row of notes.get(slot) || []) {
          const item = add(list,'li',row.text,'ml-note');
          appendProofMedia(item,row,'查看讲解图');
        }
        const q = mod.questions[slot];
        if (!q) continue;
        const item = add(list,'li');
        const printed = printedNumber.exec(q.text || '');
        add(item,'strong',slotNumber(mod,slot),'ml-proof-number').dataset.slotNumber = '';
        item.insertAdjacentHTML('beforeend',numberEditor(mod,slot));
        if (!answersOnly) {
          const text = (q.text || '').slice(printed?.[0].length || 0);
          if (text) renderTeachingText(add(item,'p'),text);
          appendProofMedia(item,q,'查看原题图');
        }
        if (edition !== 'student') appendReference(add(item,'div','','ml-reference'),q.reference,edition);
      }
    }
    dialog.scrollTop = 0;
  }
  async function run(fn) {
    if (busy) return;
    busy = true;
    root.setAttribute('aria-busy','true');
    try { await fn(); }
    catch (err) {
      if (root.isConnected && err.message !== 'stale-view') {
        const msg = err.message || '操作失败，请重试';
        if (dialog.open) {
          dialog.querySelector('[role="alert"]')?.remove();
          const alert = document.createElement('p');
          alert.setAttribute('role', 'alert');
          alert.textContent = msg;
          dialog.append(alert);
        } else tell(msg);
      }
    } finally { busy = false; root.removeAttribute('aria-busy'); }
  }
  async function showFile(url, fileName, download = false, stillCurrent = () => true) {
    const file = await fetchResource(url);
    if (!root.isConnected || !(ctx.isCurrentActor?.() ?? true) || !stillCurrent()) return;
    const urlObject = objectUrl(file);
    const link = document.createElement('a');
    link.href = urlObject;
    link.download = fileName;
    link.textContent = '下载 ' + fileName;
    if (download) { link.click(); return; }
    openModal(fileName, '');
    if (file.type.startsWith('image/')) {
      const img = new Image(); img.src = urlObject; img.alt = fileName; dialog.append(img);
    } else if (file.type.includes('pdf') || /\.pdf$/i.test(fileName)) {
      const frame = document.createElement('iframe'); frame.src = urlObject; frame.title = fileName; dialog.append(frame);
    }
    dialog.append(link);
  }
  // 讲解图按导出同一套规则整理（去页眉品牌条、页码、白边），预览和打印看到的是同一张。
  async function tidyBlob(blob) {
    try {
      const bytes = new Uint8Array(await blob.arrayBuffer());
      let text = ''; const CH = 0x8000;
      for (let i = 0; i < bytes.length; i += CH) text += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
      const shot = await tidyShot({b64: btoa(text), w: 0, h: 0, type: blob.type || 'image/png'});
      if (!shot || shot.empty || !shot.b64) return blob;
      const bin = atob(shot.b64), out = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
      return new Blob([out], {type: 'image/png'});
    } catch { return blob; }
  }
  async function images(q) {
    const opened = modalState;
    const result = await api(q.previewPath);
    const blobs = await Promise.all((result.images || []).map(url => fetchResource(url)));
    if (!root.isConnected || modalState !== opened || !(ctx.isCurrentActor?.() ?? true)) return;
    openModal(q.label || '题图', '<p>' + esc(q.text) + '</p>' + (!blobs.length ? '<p class="ml-empty">暂无题图。</p>' : ''));
    for (const raw of blobs) {
      const blob = q.tidy ? await tidyBlob(raw) : raw;
      const img = new Image(), url = objectUrl(blob);
      galleryUrls.add(url); img.src = url; img.alt = q.label || '题图'; dialog.append(img);
    }
    if (modalState && !modalState.inline) dialog.insertAdjacentHTML('beforeend', btn('back-candidates','返回候选题'));
  }
  function thumbnail(item,index) {
    if (!item.originalImagePath) return '<p class="ml-empty">暂无已核实的原题裁图。</p>';
    return '<button type="button" class="ml-candidate-thumb" data-ml="candidate-image" data-value="' + index +
      '" data-thumb-index="' + index + '" aria-label="' + esc((item.label || '候选题') + '，原题图，点击看大图') + '"><span>正在读取原题图…</span></button>';
  }
  async function cropLinks(item) {
    if (!item.originalImagePath) throw Error('暂无已核实的原题裁图。');
    const {images} = await api(item.originalImagePath);
    if (!Array.isArray(images) || !images.length) throw Error('原题裁图暂不可用，请重试。');
    return images;
  }
  async function cropImage(link,label,urls,valid) {
    const blob = await fetchResource(link);
    if (!valid()) return null;
    if (!blob.type.startsWith('image/')) throw Error('原题裁图格式无效。');
    const image = new Image(), url = URL.createObjectURL(blob); urls.add(url);
    image.alt = label; image.src = url;
    try {
      await image.decode();
      if (valid()) return image;
    } finally {
      if (!image.naturalWidth || !valid()) { urls.delete(url); URL.revokeObjectURL(url); }
    }
    return null;
  }
  function cropAvailable(node,available) {
    if (!node) return;
    node.classList.toggle('ml-crop-error',!available);
    if (!available) { node.classList.remove('is-tall'); node.textContent = '原题裁图未能读取，点击重试'; }
    for (const button of node.closest('li').querySelectorAll('[data-ml="pick"],[data-ml="pick-next"]')) {
      if (!available && !button.disabled) { button.disabled = true; button.dataset.cropBlocked = 'true'; }
      if (available && button.dataset.cropBlocked) { button.disabled = false; delete button.dataset.cropBlocked; }
    }
  }
  function candidateGallery(index) {
    const state = modalState;
    const item = index === 'original' ? state?.original : index === 'current' ? state?.entry.questions[state.slot] : state?.items[index];
    if (!item?.originalImagePath) return;
    const thumbnail = state.items.includes(item) ? candidatePanel()?.querySelector('[data-thumb-index="' + state.items.indexOf(item) + '"]') : null;
    if (!state.inline) state.stopThumbs?.();
    openModal((item.label || '候选题') + ' · 原题裁图',btn('crop-zoom','原始大小') + '<div data-candidate-gallery><p role="status">正在读取原题裁图…</p></div>' +
      (state.inline ? '' : btn('back-candidates','返回候选题')));
    const gallery = dialog.querySelector('[data-candidate-gallery]');
    const valid = () => gallery.isConnected && dialog.open && modalState === state && (ctx.isCurrentActor?.() ?? true);
    void (async () => {
      try {
        const links = await cropLinks(item);
        for (const [i,link] of links.entries()) {
          if (!valid()) return;
          const img = await cropImage(link,(item.label || '候选题') + '原题裁图 ' + (i+1),galleryUrls,valid);
          if (!img || !valid()) return;
          if (i === 0) {
            gallery.replaceChildren();
            if (thumbnail?.isConnected && thumbnail.classList.contains('ml-crop-error')) {
              cropAvailable(thumbnail,true); thumbnail.textContent = '正在读取原题图…';
            }
          }
          gallery.append(img);
        }
      } catch {
        if (valid()) {
          if (thumbnail?.isConnected) cropAvailable(thumbnail,false);
          gallery.insertAdjacentHTML('beforeend','<p class="ml-empty" role="alert">原题裁图未能读取，请重试或重新登录后再打开。</p>' + btn('candidate-image','重试读取原图',index));
        }
      } finally {
        if (valid()) gallery.querySelector('[role="status"]')?.remove();
      }
    })();
  }
  function showCandidateThumbnails(panel,state,valid) {
    const nodes = [...panel.querySelectorAll('[data-thumb-index]')];
    if (!nodes.length) return;
    const pending = new Set(), started = new Set(), urls = new Set();
    let running = 0, stopped = false, observer;
    const live = node => !stopped && valid() && node.isConnected;
    function schedule(node) {
      if (!live(node) || started.has(node)) return;
      pending.add(node); drain();
    }
    function drain() {
      while (running < 2 && pending.size && !stopped) {
        const node = pending.values().next().value;
        pending.delete(node); started.add(node); running++;
        const item = state.items[Number(node.dataset.thumbIndex)];
        void (async () => {
          try {
            const [link] = await cropLinks(item);
            if (!live(node)) return;
            const img = await cropImage(link,(item.label || '候选题') + '原题裁图',urls,() => live(node));
            if (img) {
              // 裁图内容是整列多题的长图时，正面按顶部裁一段可读的预览，靠角标提示点开看全图
              node.classList.toggle('is-tall', img.naturalHeight > img.naturalWidth * 2);
              cropAvailable(node,true); node.replaceChildren(img);
            }
          } catch {
            if (live(node)) cropAvailable(node,false);
          }
          finally { running--; drain(); }
        })();
      }
    }
    state.stopThumbs = () => {
      stopped = true; pending.clear(); observer?.disconnect();
      for (const url of urls) URL.revokeObjectURL(url);
      urls.clear();
    };
    if (typeof IntersectionObserver === 'function') {
      observer = new IntersectionObserver(entries => {
        for (const e of entries) if (e.isIntersecting) { observer.unobserve(e.target); schedule(e.target); }
      },{root:panel,rootMargin:'100px 0px'});
      nodes.forEach(n => observer.observe(n));
    }
    (observer ? nodes.slice(0,1) : nodes).forEach(schedule);
  }
  function startReplacement(entry, slot, inline = false) {
    if (!inline) dismissPageRecommendations();
    modalState?.stopThumbs?.();
    modalState = { entry, slot, inline, request:0, q:'', difficulty:'', region:'', grade:'', category:'', page:1, items:[], grades:[], regions:[], topic:[], matchKind:'' };
    candidateView(inline ? '相似题推荐' : '替换模块题目', '<p role="status">正在读取候选题…</p>' + btn('similar-current','重新查询'));
    return candidates(1,'');
  }
  function candidateFilters(state) {
    const select = (key,label,values) => facetSelect(key,label,opt('','不限',state[key]) +
      [...new Set([...values,state[key]].filter(Boolean))].map(v => opt(v,v,state[key])).join(''));
    return '<form data-form="candidates" class="ml-candidate-filters"><div class="ml-candidate-facets">' +
      select('difficulty','难度',candidateLevels) + select('region','地区',state.regions) + select('grade','年级',state.grades) + '</div>' +
      '<div class="ml-candidate-query">' + facetSearch('搜索其他知识点或题干','其他知识点或题干',state.q,120) + filterAction('搜索','search') + '</div>' +
      '<label class="ml-review-check"><input type="checkbox" name="review"' + (state.category ? ' checked' : '') + '>仅复习题</label></form>';
  }
  function filterCandidates(form) {
    if (!modalState) return;
    const f = form.elements;
    // 本地已有全部候选（无分页）时，纯前端过滤，避免每次切筛选都重跑后端全库计算
    return candidates(1,f.q.value.trim(),modalState.slot,{difficulty:f.difficulty.value,region:f.region.value,grade:f.grade.value,category:f.review.checked ? '复习' : '',localOnly:true});
  }
  // 用缓存的全部候选题在本地完成筛选，返回与后端一致的 data 结构
  function localCandidateData(state, filters, q) {
    const kw = (q || '').trim().toLowerCase();
    const items = state.allItems.filter(item => {
      if (filters.difficulty && item.difficulty !== filters.difficulty) return false;
      if (filters.region && !(item.regions || []).includes(filters.region) && item.region !== filters.region) return false;
      if (filters.grade && !(item.grades || []).includes(filters.grade) && item.grade !== filters.grade) return false;
      if (filters.category === '复习' && !item.review) return false;
      if (kw) {
        const hay = ((item.text || '') + ' ' + (item.label || '') + ' ' + (item.knowledgePoints || []).join(' ')).toLowerCase();
        if (!hay.includes(kw)) return false;
      }
      return true;
    });
    // 带关键词时，把这台电脑上沉淀的题池也搜一遍：命中的题直接补进来，不再回服务端。
    // 题池只从历次服务端返回里积累，不会为了搜索额外请求。
    if (kw && poolReady()) {
      const taken = new Set([...items.map(item => item.id),
        ...(state.entry?.questions || []).map(item => item.id),
        ...(state.entry?.originals || []).map(item => item.id)]);
      for (const row of poolSearch(q,{exclude:taken,limit:12,grade:filters.grade || '',region:filters.region || '',difficulty:filters.difficulty || ''})) {
        items.push(poolAsCandidate(row,['本地题池 · 题干命中']));
      }
    }
    const filtered = filters.difficulty || filters.region || filters.grade || filters.category || kw;
    return {
      items, total: filtered ? items.length : state.allTotal,
      page: 1, pageSize: Math.max(items.length, 1),
      original: state.original, grades: state.grades, regions: state.regions,
      emptyReason: items.length ? undefined : 'filtered', localFiltered: !!filtered
    };
  }
  async function candidates(page, q, slot = modalState.slot, filters = {}) {
    const state = modalState;
    const {entry} = state;
    const current = entry.questions[slot];
    const request = ++state.request;
    const panel = candidatePanel();
    const valid = () => root.isConnected && (ctx.isCurrentActor?.() ?? true) && modalState === state && state.request === request &&
      panel?.isConnected && (state.inline ? !panel.hidden : dialog.open);
    const {localOnly: _localOnly, ...cleanFilters} = filters;
    Object.assign(state,cleanFilters,{q,slot});
    const {category,difficulty,region,grade} = state;
    const panelTitle = state.inline ? '相似题推荐' : '替换模块题目';
    state.page = page;
    state.stopThumbs?.();
    for (const previous of panel?.querySelectorAll('.ml-questions,.ml-pages,.ml-empty,.ml-notice,[data-ml="retry-candidates"]') || []) previous.remove();
    const count = panel?.querySelector('.ml-candidate-condition');
    if (count) count.textContent = '正在查找候选题…';
    let data;
    const canLocal = filters.localOnly && Array.isArray(state.allItems) && state.allItems.length &&
      Number.isInteger(state.allTotal) && state.allTotal <= state.allItems.length;
    if (canLocal) {
      // 已经拿到全部候选题：本地筛选，无网络往返
      const {localOnly, ...rest} = filters;
      data = localCandidateData(state, rest, q);
      count && (count.textContent = data.total + ' 道候选题' + (data.localFiltered ? ' · 本地筛选' : ' · 已排除本册') + (data.local ? ' · 本机副本' : ''));
    } else try {
      // 先看这台电脑上有没有同一题位、同一版本的候选副本。
      // 讲义和题库变动都会换掉 revision，所以命中即等同于服务端此刻会返回的结果。
      const original = entry.originals[slot];
      const candidateKey = 'ml:' + LOCAL_VERSION + ':cand:' + entry.bookId + ':' + entry.id + ':' + original.id + ':' + (original.revision || '');
      const plain = page === 1 && !q && !category && !difficulty && !region && !grade;
      if (plain) {
        const hit = await kvGet(candidateKey, 12 * 3600e3);
        if (hit?.value?.items?.length) {
          data = {...hit.value, local: true};
          servedCandidates++;
        }
      }
      if (!data) {
        data = await api(apiRoot + '/candidates','POST',{bookId:entry.bookId,moduleId:entry.id,original:entry.originals[slot],
          current:{id:current.id,revision:current.revision},occupied:entry.questions.map(item => item.id),query:q,page,category,difficulty,region,grade});
        if (!Array.isArray(data?.items) || !Number.isInteger(data.total) || data.total < 0 || !(data.pageSize > 0) || !(data.page > 0))
          throw Error('推荐服务返回的数据不完整，请重试。');
        if (plain) {
          localCandidates++;
          void kvSet(candidateKey, data);
          void poolUpsert(data.items);
        }
      }
    } catch (err) {
      if (valid()) {
        state.items = [];
        const message = err.status === 403 ? '当前账号没有读取这些候选题的权限。' :
          err.status >= 500 || !err.message || /Failed to fetch|NetworkError|Load failed/i.test(err.message) ? '推荐服务暂时无法读取，请重试。' : err.message;
        candidateView(panelTitle,candidateFilters(state) + '<p role="alert" class="ml-notice">' + esc(message) + '</p>' + btn('retry-candidates','重试'));
      }
      return;
    }
    if (!valid()) return;
    // 把「本次由本机完成的部分」写到 DOM 上，方便回归脚本核对，不额外请求。
    root.dataset.mlLocal = localReads + '/' + localCandidates + '/' + servedCandidates + '/' + poolSize();
    const focusedName = panel.contains(document.activeElement) ? document.activeElement.name : '';
    Object.assign(state,{page:data.page,items:data.items,original:data.original,grades:data.grades || [],regions:data.regions || []});
    // 考点只跟"这一题位置的匹配依据"有关，取无筛选时的全量结果算一次，后续翻页/筛选沿用
    const plainList = !q && !category && !difficulty && !region && !grade;
    if (plainList && data.page === 1) {
      state.topic = candidateTopic(data.items);
      state.matchKind = candidateMatchLabel(data.items[0] || {}).split('·')[0].trim();
    }
    // 无筛选且一页装得下全部候选时，缓存全量，供后续本地筛选复用，省去重复请求
    const noFilter = !state.difficulty && !state.region && !state.grade && !state.category && !state.q;
    if (!filters.localOnly && noFilter && data.page === 1 && data.items.length >= data.total) {
      state.allItems = data.items.slice(); state.allTotal = data.total;
    } else if (data.page > 1 || (!noFilter && state.allTotal && state.allTotal > state.allItems.length)) {
      // 分页或带筛选返回，本地缓存不完整，作废以免筛出错误结果
      state.allItems = []; state.allTotal = 0;
    }
    const hasReplacement = current.id !== entry.originals[slot].id;
    const excluded = new Set(entry.questions.map(item => item.id));
    const pendingModule = !trayEntry(entry.bookId,entry.id);
    const positionName = (item,index) => {
      const label = slotNumber(entry,index), source = (item.label || '').trim();
      return source && titleKey(source) !== titleKey(label) ? label + '（原题号 ' + source + '）' : label;
    };
    const slots = entry.questions.map((item,index) => opt(String(index),positionName(item,index),String(slot))).join('');
    const cards = data.items.map((item,i) => {
      const unavailable = excluded.has(item.id) || !item.originalImagePath;
      const controls = btn('pick',excluded.has(item.id) ? '模块中已有' : pendingModule ? '选入并换题' : '使用此题',i,'',unavailable) +
        btn('pick-next','换入并继续',i,'',unavailable);
      const suggested = ['估算','暂定'].includes(item.difficultySource);
      const difficultyLabel = suggested && item.difficulty ? item.difficulty + (item.difficultySource === '暂定' ? '·暂定' : '·建议') : item.difficulty;
      const difficultyNote = suggested ? '教学建议难度，原稿未标注' : item.difficultySource ? '难度依据 · ' + item.difficultySource +
        (item.sourceDifficulty && item.sourceDifficulty !== item.difficulty ? '（原始难度：' + item.sourceDifficulty + '）' : '') : '';
      // 卡片正面只留选之前必须看一眼的三件事：原题图、难度、地区；考点在面板顶部统一显示，题号不再出现
      const grades = item.grades?.join('、') || item.grade || '';
      const tags = [['难度',difficultyLabel],[item.provenance==='独立新编'?'适用地区':'地区',item.regions?.join('、') || item.region]];
      const labels = '<dl class="ml-candidate-tags">' + tags.map(([key,value]) => '<div><dt>' + key + '</dt><dd>' + esc(value || '未标注') + '</dd></div>').join('') + '</dl>';
      const reasons = meta(...(item.reasons || [])), text = candidateTextPreview(item), delta = candidateDifficultyDelta(item, data.original);
      const detailsId = 'ml-candidate-details-' + i;
      const info = item.source || reasons || difficultyNote || text || grades || item.reference ? '<button type="button" class="ml-candidate-info" data-candidate-info="' + i +
        '" aria-label="' + esc((item.label || '候选题') + '的题目详情') + '" aria-expanded="false" aria-controls="' + detailsId + '"><span class="ml-candidate-more">详情</span></button>' : '';
      const publicUrl=publicSourceUrl(item.publicSourceUrl || item.sourceUrl);
      return '<li>' + thumbnail(item,i) + '<div class="ml-candidate-facts">' + labels +
        '<div class="ml-candidate-footer">' + info + '<div class="ml-tools">' + controls + '</div></div></div>' +
        '<div class="ml-candidate-details" id="' + detailsId + '" hidden>' +
        (item.source ? '<p><strong>来源</strong> ' + esc(item.source) + (publicUrl ? ' · <a href="'+esc(publicUrl.href)+'" target="_blank" rel="noopener noreferrer">' + esc(publicUrl.hostname) + '</a>' : '') + '</p>' : '') +
        (item.provenance ? '<p><strong>来源类型</strong> ' + esc(item.provenance) + '</p>' : '') +
        (grades ? '<p><strong>年级</strong> ' + esc(grades) + '</p>' : '') +
        (difficultyNote ? '<p>' + esc(difficultyNote) + '</p>' : '') +
        (delta ? '<p><strong>相对原题</strong> ' + delta + '</p>' : '') +
        (text ? '<p><strong>题干</strong> ' + esc(text) + '</p>' : '') +
        (reasons ? '<p><strong>推荐依据</strong> ' + reasons + '</p>' : '') + '</div></li>';
    }).join('');
    const facets = difficulty || region || grade || category;
    const filtered = q || facets;
    const clear = q && facets && data.emptyReason === 'filtered' ? btn('clear-candidate-facets','仅保留关键词') : btn('clear-candidates',facets ? '清除筛选' : '返回相似题');
    const topic = data.items.length ? (state.topic || []).join(' · ') : '';
    const topicRow = topic ? '<p class="ml-candidate-topic"><span class="ml-candidate-topic-label">考点</span><span class="ml-candidate-topic-value">' + esc(topic) +
      '</span>' + (state.matchKind ? '<span class="ml-candidate-topic-kind">' + esc(state.matchKind) + '</span>' : '') + '</p>' : '';
    candidateView(panelTitle, (state.inline ? '<p class="ml-replace-slot">' + esc(entry.title) + ' · ' + esc(positionName(current,slot)) + '</p>' :
      '<label class="ml-replace-slot">题位<select name="replace-slot" aria-label="选择要替换的题目">' + slots + '</select></label>') +
      topicRow +
      (!state.inline && (hasReplacement ? current : data.original)?.originalImagePath ? btn('candidate-image','查看当前题原图',hasReplacement ? 'current' : 'original') : '') +
      (hasReplacement ? '<details><summary>查看最初原题</summary><p>' + esc(data.original?.label || entry.sourceQuestions?.[slot]?.label || '原题') +
        '</p>' + (data.original?.originalImagePath ? btn('candidate-image','查看最初原图','original') : '') + '</details>' + btn('restore-dialog','还原原题') : '') + candidateFilters(state) +
      '<div class="ml-candidate-count"><span class="ml-candidate-condition" role="status">' + data.total + ' 道候选题' + (data.localFiltered ? ' · 本地筛选' : data.total ? ' · 已排除本册' : '') +
        (data.local ? ' · 本机副本' : '') + (poolReady() && poolSize() ? ' · 本机题池 ' + poolSize() : '') + '</span>' +
      (filtered ? clear : '') + '</div>' +
      (cards ? '<ol class="ml-questions">'+cards+'</ol>' : '<p class="ml-empty">' +
        esc(candidateEmptyMessage(data,q,filtered)) + '</p>' + (data.total > 0 ? btn('candidate-page','返回第一页',1) : '')) +
      (cards ? pages(data, 'candidate-page') : ''));
    showCandidateThumbnails(panel,state,valid);
    if (state.inline && !state.revealed) {
      state.revealed = true;
      panel.scrollTop = 0;
      requestAnimationFrame(() => {
        if (!valid()) return;
        const first = panel.querySelector('li [data-ml="candidate-image"]') || panel.querySelector('li strong, .ml-empty, h3');
        const heading = panel.querySelector('h3').getBoundingClientRect(), rect = first.getBoundingClientRect();
        if (rect.top >= window.innerHeight || heading.bottom <= 0) {
          (rect.top >= window.innerHeight ? first : panel.querySelector('h3')).scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
        }
      });
    }
    if (focusedName) panel.querySelector('[name="' + CSS.escape(focusedName) + '"]')?.focus({preventScroll:true});
  }
  async function restoreSlot(entry,slot) {
    const request = modalState;
    const expected = entry.originals[slot];
    if (entry.questions.some((q,i) => i !== slot && q.id === expected.id)) throw Error('原题已在本模块的其他题位，请先调整该题位。');
    let original = modalState?.original || entry.sourceQuestions?.[slot];
    if (!original || original.id !== expected.id || original.revision !== expected.revision) {
      const book = await api(apiRoot + '/books/' + encodeURIComponent(entry.bookId));
      original = book.lectures.flatMap(l => l.modules).find(m => m.id === entry.id)?.questions[slot];
    }
    if (!root.isConnected || !(ctx.isCurrentActor?.() ?? true) || (request?.inline && modalState !== request)) return;
    if (original?.id !== expected.id || original.revision !== expected.revision) throw Error('模块原题已更新，请重新添加模块。');
    entry.questions[slot] = original;
    changed();
    if (dialog.open || modalState?.inline) close();
    tell('已还原最初加入模块时的题目');
  }
  function payload() {
    return { title: paperTitle(), purpose: draft.purpose, handoutTemplate: draft.handoutTemplate, questionTemplate: draft.questionTemplate, edition:draft.edition || 'student',
      modules: draft.modules.map(item => ({ bookId: item.bookId, moduleId: item.id, originals:item.originals, noteOriginals:item.noteOriginals, questions: item.questions.map(q => ({ id:q.id, revision:q.revision })),...numberingFields(item) })),
      requestId: draft.requestId || crypto.randomUUID() };
  }
  async function poll() {
    clearTimeout(pollTimer);
    const id = draft.documentId;
    if (!id || !root.isConnected) return;
    try {
      const next = await api(apiRoot + '/documents/' + encodeURIComponent(id));
      if (!root.isConnected || draft.documentId !== id) return;
      documentResult = next;
      const result = surface.querySelector('.ml-output');
      if (result) {
        result.querySelectorAll(':scope > .ml-result').forEach(x => x.remove());
        result.insertAdjacentHTML('beforeend', results());
      }
      if (!['ready','failed','error'].includes(next.state)) { pollTimer = setTimeout(poll, 1500); return; }
      const intent = pendingExport;
      if (intent?.id !== id) return;
      pendingExport = null;
      if (next.state !== 'ready') return;
      const pdf = intent.format === 'pdf', url = pdf ? next.pdfUrl : next.docxUrl;
      try {
        if (!url) throw Error();
        await showFile(url,(next.title || paperTitle()) + (pdf ? '.pdf' : '.docx'),true,() => draft.documentId === id);
      } catch {
        if (root.isConnected && draft.documentId === id) tell('讲义已生成，下载未完成。请再次点击导出。');
      }
    } catch (err) { if (root.isConnected && err.message !== 'stale-view') tell('读取生成进度失败，可点击“查看进度”重试。'); }
  }
  function applyFilters(form) {
    const focused = form.contains(document.activeElement) ? document.activeElement : null;
    Object.assign(filters, {region:form.elements.region.value, difficulty:form.elements.difficulty.value, q:form.elements.q.value.trim()});
    const index = activeChapter >= 0 && chapterMatches(chapters[activeChapter]) ? activeChapter : chapters.findIndex(chapterMatches);
    if (index >= 0) {
      const ch = chapters[index];
      const query = filters.q.toLowerCase();
      const part = query ? directoryParts(ch).find(({part}) => part.title.toLowerCase().includes(query))?.index ?? -1 : -1;
      selectChapter(index,part);
      if (part < 0 && chapterModules(ch).length) { sourceVisible = false; draw(); }
    } else {
      const group = unplacedLessons.find(l => l.modules.some(m => matches(m,l)));
      activeChapter = activePart = -1; readingFront = ''; lectureId = group?.id || ''; selected = activeTray = null;
      sourceVisible = false; draw();
    }
    if (focused) {
      const nextForm = surface.querySelector('[data-form="module"]');
      (nextForm?.elements.namedItem(focused.name) || nextForm?.querySelector('button:not([type="button"])'))?.focus({preventScroll:true});
    }
  }
  function setFiltersOpen(open) {
    filtersOpen = open;
    const toggle = surface.querySelector('[data-ml="toggle-filters"]');
    toggle.setAttribute('aria-expanded',String(open));
    surface.querySelector('#ml-book-filters').hidden = !open;
    if (!open) toggle.focus({preventScroll:true});
  }
  function readOriginal(label,page) {
    pendingPage = Number.isInteger(page) && page > 0 ? page : null;
    readingLecture = label + (pendingPage ? ' · 起始第 ' + pendingPage + ' 页' : '');
    sourceVisible = true; activeTray = null; sourceError = '';
    draw(); locateLecture();
    void loadSource(); turnToSourcePage();
  }
  function showFront(val) {
    const fromMenu = !!document.activeElement?.closest('.ml-front-menu');
    readingFront = val; activeChapter = activePart = -1; lectureId = ''; selected = activeTray = null;
    const original = fronts.find(p => keyOfFront(p) === val);
    if (original && detail.previewUrl && !sourceMissing) readOriginal(original.title,original.startPage);
    else { sourceVisible = true; readingLecture = ''; pendingPage = null; draw(); }
    if (fromMenu) surface.querySelector('.ml-directory-link')?.focus({preventScroll:true});
  }
  function selectChapter(index,partIndex=-1) {
    const row = chapters[index];
    if (!row) return;
    foldedChapter = -1; activeChapter = index; activePart = partIndex; readingFront = '';
    selected = activeTray = null; lectureId = row.lesson?.id || '';
    const target = row.sections?.[partIndex] || row;
    const label = lectureName(row) + (target !== row ? ' · ' + target.title : '');
    if (!target.startPage && chapterModules(row).length && (sourceAsset || sourceMissing || !detail.previewUrl)) {
      sourceVisible = false; pendingPage = null; draw(); locateLecture(); return;
    }
    readOriginal(label,target.startPage);
    if (!mobileTocOpen && window.matchMedia('(max-width:620px)').matches) surface.querySelector('.ml-source-preview')?.scrollIntoView({block:'start'});
    if (!target.startPage && sourceAsset && !sourceMissing) tell('原件未标明这一讲的页码，可在阅读器中翻页。');
  }
  async function act(action, val) {
    if (action.startsWith('draft-')) {
      await accountDraft.resolve(action.slice(6),val);
      if (action === 'draft-remote' || action === 'draft-recover') {
        activeTray = outline = documentResult = pendingExport = null; editRevision++; clearTimeout(pollTimer);
        draw(); if (draft.documentId) void poll();
      }
      return;
    }
    const i = Number(val);
    const mod = activeTray || selected;
    const entry = previewEntry(mod);
    if (action === 'pause-search') { indexPaused = true; indexRun?.abort(); updateSearchResults(); return; }
    if (action === 'resume-search') { void searchRemaining(); return; }
    if (action === 'book-hit') {
      const [book,lectureId,moduleId,rowKind,rowId,rowRevision,rowIndex] = JSON.parse(val);
      return toLibrary({...catalogParams,book,lectureId,...(moduleId?{moduleId}:{}),
        ...(rowId && rowRevision ? {rowKind,rowId,rowRevision,rowIndex:String(rowIndex ?? '')} : {})});
    }
    if (action === 'category') return browse({category:val});
    if (action === 'catalog') return toLibrary(catalogParams);
    if (action==='directory-reset') {
      draft.directoryOrders=(draft.directoryOrders || []).filter(o=>o.bookId!==detail.book.id);
      if (reorderCurrentBook()) changed(); else save();
      draw();tell('已恢复本册原顺序');return;
    }
    if (action==='compose-view') {
      personalPreview=true;sourceVisible=false;activeTray=selected=null;draw();return;
    }
    if (action==='compose-page' || action==='compose-original') {
      personalPreview=false;
      const [ch,part]=action==='compose-page' ? JSON.parse(val) : [activeChapter,activePart];
      if (chapters[ch]) return selectChapter(ch,part);
      return act('source-file','');
    }
    if (action==='compose-all') {
      const additions=detail.lectures.flatMap(l=>l.modules.map(m=>({l,m}))).filter(({m})=>!trayEntry(detail.book.id,m.id));
      if (draft.modules.length+additions.length>200 || [...draft.modules,...additions.map(v=>v.m)].reduce((n,m)=>n+m.questions.length,0)>5000)
        return tell('本册超出单份讲义容量，请逐个选入需要的模块。');
      for (const {l,m} of additions) addModule(m,l);
      if (additions.length) changed();
      draw();return;
    }
    if (['compose-module','compose-add','compose-remove'].includes(action)) {
      const [lid,mid]=JSON.parse(val),lesson=detail.lectures.find(l=>l.id===lid),material=lesson?.modules.find(m=>m.id===mid);
      if (!material) return;
      if (action==='compose-module') {
        personalPreview=false;sourceVisible=false;activeTray=null;lectureId=lid;selected=material;
        activeChapter=chapters.findIndex(c=>c.lesson===lesson);activePart=-1;
      } else if (action==='compose-add') { if (addModule(material,lesson)) changed(); }
      else {draft.modules=draft.modules.filter(m=>!(m.bookId===detail.book.id && m.id===mid));changed();}
      draw();return;
    }
    if (personalPreview && (action==='chapter' || action==='part')) {
      if (action==='chapter') {activeChapter=i;activePart=-1;}else activePart=i;
      foldedChapter=-1;lectureId=chapters[activeChapter]?.lesson?.id || '';
      draw();
      const target=activePart<0 ? '[data-compose-chapter="'+activeChapter+'"]' : '[data-compose-part="'+activeChapter+'-'+activePart+'"]';
      surface.querySelector(target)?.scrollIntoView({block:'nearest'});
      return;
    }
    if (['front','source-file','lecture','module','unplaced-lesson','unplaced-module','tray-view'].includes(action)) personalPreview=false;
    if (action === 'reset-catalog') return toLibrary({collection});
    if (action === 'auto-title') {
      draft.title = ''; changed(); draw();
      surface.querySelector('.ml-output [name="title"]')?.focus({preventScroll:true});
      return;
    }
    if (action === 'toggle-filters') return setFiltersOpen(!filtersOpen);
    if (action === 'switch-collection') return browse({collection:whole ? 'all' : 'whole', category:''});
    if (action === 'catalog-page') return toLibrary({ ...catalogParams, page:val });
    if (action === 'book') return toLibrary({ ...catalogParams, book:val });
    if (action === 'parent-book') return toLibrary({...catalogParams,book:detail.courseNavigation.parentBook.bookId});
    if (action === 'course-lecture') {
      const row = detail.courseNavigation.lectures[i];
      if (row.bookId === detail.book.id) return act('lecture',row.lectureId);
      return toLibrary({...catalogParams,book:row.bookId,lectureId:row.lectureId});
    }
    if (action === 'mobile-toc') {
      mobileTocOpen = !mobileTocOpen;
      const disclosure = surface.querySelector('.ml-mobile-toc');
      disclosure.setAttribute('aria-expanded',String(mobileTocOpen));
      disclosure.setAttribute('aria-label',mobileTocOpen ? '收起讲次' : '展开讲次');
      return;
    }
    if (['front','part','module','unplaced-module'].includes(action)) mobileTocOpen = action === 'front' && val === 'contents' && window.matchMedia('(max-width:620px)').matches;
    if (action === 'reset-filter') {
      const f = surface.querySelector('[data-form="module"]');
      for (const k of Object.keys(filters)) f.elements[k].value = '';
      return applyFilters(f);
    }
    if (action === 'fold') {
      foldedChapter = foldedChapter === i ? -1 : i; draw();
      surface.querySelector('.ml-fold')?.focus({preventScroll:true});
      return;
    }
    if (action === 'chapter') return selectChapter(i);
    if (action === 'part') return selectChapter(activeChapter,i);
    if (action === 'front') return showFront(val);
    if (action === 'lecture') {
      activeChapter = chapters.findIndex(c => c.lesson?.id === val);
      lectureId = val; activePart = -1; selected = activeTray = null; readingFront = ''; sourceVisible = false;
      if (!currentLecture()?.modules.length && activeChapter >= 0) return selectChapter(activeChapter);
    }
    if (action === 'unplaced-lesson') {
      if (!unplacedLessons.some(l => l.id === val && l.modules.some(m => matches(m,l)))) return;
      return act('lecture',val);
    }
    if (action === 'unplaced-module') {
      const [id,module] = JSON.parse(val);
      if (!unplacedLessons.some(l => l.id === id && l.modules.some(m => m.id === module))) return;
      activeChapter = activePart = -1; lectureId = id; readingFront = '';
      return act('module',module);
    }
    if (action === 'module') {
      sourceVisible = false;
      selected = detail.lectures.find(l => l.id === lectureId)?.modules.find(m => m.id === val);
      activeTray = null;
    }
    if (action === 'add' || action === 'add-lecture') {
      const lecture = currentLecture();
      const additions = action === 'add' ? [val ? lecture.modules.find(m => m.id === val) : selected] : lecture.modules.filter(m => matches(m,lecture));
      let count = 0;
      for (const mod of additions) if (mod && addModule(mod, lecture)) count++;
      if (count) { changed(); tell('已选入 ' + count + ' 个模块'); }
    }
    if (action === 'remove-lecture') {
      const lecture = currentLecture();
      const scope = new Set(lecture.modules.filter(m => matches(m,lecture)).map(m => m.id));
      const keep = draft.modules.filter(m => m.bookId !== detail.book.id || !scope.has(m.id));
      const removed = draft.modules.length - keep.length;
      if (removed) { draft.modules = keep; changed(); tell('已移除本讲 ' + removed + ' 个模块'); }
    }
    if (action === 'sort-source') return previewSourceOrder();
    if (action === 'apply-sort') {
      const sorted = sourceOrder();
      draft.orderBeforeSort = draft.modules.map(m => ({bookId:m.bookId,id:m.id}));
      draft.modules = sorted; changed(); close(); tell('已将来源顺序用于成稿');
    }
    if (action === 'undo-sort') undoSourceOrder();
    if (action === 'toggle-tray') return setTrayOpen(!trayOpen,action);
    if (action === 'goto-tray') return setTrayOpen(true,action);
    if (action === 'hide-tray') return setTrayOpen(false);
    if (action === 'tray-view') activeTray = draft.modules[i];
    if (action === 'exit-tray') {
      const index = draft.modules.indexOf(activeTray);
      activeTray = null; draw();
      return focusTrayRow(index,'tray-view');
    }
    if (action === 'up' || action === 'down') {
      const j = i + (action === 'up' ? -1 : 1);
      if (j >= 0 && j < draft.modules.length) {
        [draft.modules[i], draft.modules[j]] = [draft.modules[j], draft.modules[i]];
        changed(); draw(); return focusTrayRow(j,action);
      }
    }
    if (action === 'remove') {
      if (activeTray === draft.modules[i]) activeTray = null;
      draft.modules.splice(i,1); changed(); draw();
      return focusTrayRow(Math.min(i,draft.modules.length-1),'remove');
    }
    if (action === 'replace-module' || action === 'replace') {
      const originalModule = action === 'replace-module' ? currentLecture().modules.find(m => m.id === val) : mod;
      if (!originalModule?.questions.length) return;
      const row = activeTray || trayEntry(detail?.book.id,originalModule.id);
      if (row?.unavailable) throw Error('模块原题已变更，请重新选入。');
      return startReplacement(row || moduleSelection(originalModule,currentLecture()), action === 'replace-module' ? 0 : i);
    }
    if (action === 'clear-candidates' || action === 'clear-candidate-facets')
      return candidates(1,action === 'clear-candidate-facets' ? modalState.q : '',modalState.slot,{category:'',region:'',grade:'',difficulty:''});
    if (action === 'retry-candidates') return candidates(modalState.page,modalState.q);
    if (action === 'candidate-page') return candidates(i, modalState.q);
    if (action === 'similar-current') return candidates(1,'');
    if (action === 'candidate-image') return candidateGallery(val);
    if (action === 'crop-zoom') {
      const gallery = dialog.querySelector('[data-candidate-gallery]');
      const full = gallery.classList.toggle('ml-crop-natural');
      dialog.querySelector('[data-ml="crop-zoom"]').textContent = full ? '适应窗口' : '原始大小';
      return;
    }
    if (action === 'back-candidates') return candidates(modalState.page,modalState.q);
    if (action === 'restore-slot' || action === 'restore-dialog') {
      const fromPage = modalState?.inline;
      const slot = action === 'restore-slot' ? i : modalState.slot;
      const working = action === 'restore-slot' ? entry : modalState.entry;
      await restoreSlot(working,slot);
      if (!activeTray && detail?.book.id === working.bookId) selected = currentLecture()?.modules.find(m => m.id === working.id) || selected;
      if (fromPage) { drawKeepingReader(); return restoreReadingFocus(); }
      draw();
      return surface.querySelector('.ml-preview [data-ml="replace"][data-value="' + slot + '"]')?.focus();
    }
    if (action === 'pick' || action === 'pick-next') {
      const {entry:working, slot, items} = modalState;
      if (!items[i]) return;
      const existing = trayEntry(working.bookId,working.id);
      if (existing && existing !== working) throw Error('已选模块发生变化，请重新打开换题。');
      if (!existing) draft.modules.splice(insertionIndex(working),0,working);
      const replacement = items[i];
      const reason = (replacement.reasons || []).find(r => /^(同知识点|相关知识点|基础回顾)\s*·\s*|^(讲内)?知识点匹配「[^」]+」$/.test(r));
      const matchedTopic = reason?.replace(/^(同知识点|相关知识点|基础回顾)\s*·\s*|^(讲内)?知识点匹配「|」$/g,'').trim().slice(0,120);
      working.questions[slot] = matchedTopic ? {...replacement,matchedTopic} : replacement;
      if (!activeTray && detail?.book.id === working.bookId) selected = currentLecture()?.modules.find(m => m.id === working.id) || selected;
      changed(); tell(existing ? '已替换该题' : '已选入模块并替换该题');
      if (action === 'pick-next') {
        const state = modalState;
        if (state.inline) refreshReadingChrome(); else draw();
        candidateView(modalState.inline ? '相似题推荐' : '替换模块题目','<p>正在查找换入题的相似题…</p>' + btn('similar-current','重新查询'));
        await candidates(1,'');
        if (state.inline && modalState === state && document.activeElement === document.body) {
          const panel = candidatePanel();
          const next = panel?.querySelector('li [data-candidate-info], li [data-ml="pick"]:enabled') ||
            panel?.querySelector('[data-ml="similar-current"]') || panel?.querySelector('[data-ml="close-candidates"]');
          next?.focus();
        }
        return;
      }
      const fromPage = modalState.inline;
      if (fromPage) {
        // 在原页换题时不要把推荐栏收掉：一旦收掉，阅读器按新宽度重排，页面会整块重绘、位置也会变。
        // 改成在原位留一张确认卡，宽度不变，可以接着点原件上别的题继续换，也可以自己收起。
        candidateView('已换入', '<p class="ml-replace-slot">' + esc(working.title) + ' · ' + esc(slotNumber(working,slot)) + '</p>' +
          (candidateTextPreview(items[i]) ? '<p class="ml-candidate-text">' + esc(candidateTextPreview(items[i])) + '</p>' : '') +
          '<p class="ml-notice">已换成这道题。点原件上的其他题可以接着换，点“收起推荐”回到整页阅读。</p>' +
          '<div class="ml-tools">' + btn('restore-dialog','撤销这次换题') + btn('close-candidates','收起推荐') + '</div>');
        refreshReadingChrome();
        return restoreReadingFocus();
      }
      close(); draw();
      return surface.querySelector('.ml-preview [data-ml="replace"][data-value="' + slot + '"]')?.focus();
    }
    if (action === 'note-image') {
      modalState = null;
      return images({ ...mod.noteRows[i], label: '讲解图', tidy: true });
    }
    if (action === 'recorded-image') {
      const [mi,kind,index] = JSON.parse(val);
      const m = currentLecture().modules[mi];
      modalState = null;
      return images(kind === 'note' ? {...m.noteRows[index],label:'讲解图',tidy:true} : m.questions[index]);
    }
    if (action === 'question-image') { modalState = null; return images((entry || mod).questions[i]); }
    if (action === 'source-question-image') { modalState = null; return images(selected.questions[i]); }
    if (action === 'source-file') {
      if (readingFront && !fronts.some(p => keyOfFront(p) === readingFront)) readingFront = '';
      if (activeChapter >= 0) return selectChapter(activeChapter,activePart);
      const front = fronts.find(p => keyOfFront(p) === readingFront);
      return readOriginal(front?.title || '讲义原件',front?.startPage || 1);
    }
    if (action === 'exit-source') sourceVisible = false;
    if (action === 'download-source') {
      const result = await api(detail.previewUrl);
      return showFile(result.url, result.fileName || detail.book.title, true);
    }
    if (action === 'close') return close();
    if (action === 'paper-check') return reviewPaper();
    if (action === 'outline') {
      const version = editRevision;
      const result = await api(apiRoot + '/outline','POST',payload());
      if (!root.isConnected || editRevision !== version) return;
      outline = result;
      tell('大纲已生成');
    }
    if (action === 'retry' && draft.documentId) {
      await api('/material-question-bank/papers/' + encodeURIComponent(draft.documentId) + '/retry', 'POST', {});
      return poll();
    }
    if (action === 'generate-docx') return localExport('docx');
    if (action === 'generate-pdf') return localExport('pdf');
    // 本地生成：Word 与 PDF 共用同一份思跃版式，失败再退回服务端
    async function localExport(format) {
      if (!(draft.modules || []).length || !root.isConnected) return;
      if ((draft.edition || 'student') !== 'student') return serverGenerate(format);
      tell('正在本地生成 ' + format.toUpperCase() + '…');
      try {
        const ctx = { api, fetchResource };
        const model = await collectHandout(ctx, draft, templates.filter(t => !t.pending));
        if (!root.isConnected) return;
        if (!model.stats.questions) throw Error('本地取题失败');
        const title = paperTitle() || '自编讲义';
        const result = format === 'pdf' ? await buildPdf(ctx, model, draft, title) : await buildDocx(ctx, model, draft, title);
        const mime = format === 'pdf' ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
        const ext = format === 'pdf' ? 'pdf' : 'docx';
        const blob = new Blob([result.bytes], {type: mime});
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url; link.download = title + '.' + ext;
        document.body.append(link); link.click(); link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 60000);
        tell('已本地导出 ' + ext.toUpperCase() + '：' + model.stats.questions + ' 道题' + (model.missing.length ? '，' + model.missing.length + ' 处缺失已跳过' : ''));
      } catch (err) {
        console.error('[ml-export] 本地导出失败', err);
        tell('本地导出没有完成，改用服务端生成…');
        return serverGenerate(format);
      }
    }
    // 服务端生成（原有链路，本地生成失败时兜底）
    async function serverGenerate(format) {
      if (dialog.open && dialog.querySelector('.ml-proof')) close();
      if (!draft.documentId) {
        draft.requestId ||= crypto.randomUUID(); save();
        const requestId = draft.requestId;
        const result = await api(apiRoot + '/documents','POST',payload());
        if (draft.requestId !== requestId || !root.isConnected || !(ctx.isCurrentActor?.() ?? true)) return;
        draft.documentId = result.id; save(); documentResult = result;
      } else if (['failed','error'].includes(documentResult?.state)) {
        const id = draft.documentId;
        await api('/material-question-bank/papers/' + encodeURIComponent(id) + '/retry','POST',{});
        if (draft.documentId !== id || !root.isConnected) return;
        documentResult = {id,state:'queued'};
      }
      pendingExport = {id:draft.documentId,format};
      draw(); return poll();
    }
    if (action === 'generate') return serverGenerate(val === 'pdf' ? 'pdf' : 'docx');
    if (action === 'poll') return poll();
    if (action === 'output-pdf' || action === 'output-docx') {
      const result = await api(apiRoot + '/documents/' + encodeURIComponent(draft.documentId));
      const pdf = action === 'output-pdf';
      return showFile(pdf ? result.pdfUrl : result.docxUrl,(result.title || '自编讲义') + (pdf ? '.pdf' : '.docx'), !pdf);
    }
    // 阅读器在页面上时（选入讲义等只改草稿的动作）不整体重绘，避免原件页面重排、选题框丢失
    if (sourceVisible && !activeTray && surface.querySelector('.ml-source-reader')) refreshReadingChrome();
    else draw();
    if (action === 'add' || action === 'add-lecture') {
      const control = val ? [...surface.querySelectorAll('.ml-lecture-list [data-ml="module"]')].find(b => b.dataset.value === val) : null;
      (control || surface.querySelector('.ml-preview [data-ml="goto-tray"]'))?.focus({preventScroll:true});
    }
    if (action === 'apply-sort' || action === 'undo-sort')
      surface.querySelector('.ml-tray [data-ml="' + (action === 'apply-sort' ? 'undo-sort' : 'sort-source') + '"]')?.focus();
    if (action === 'module' || action === 'lecture') locateLecture();
    if (action === 'tray-view') focusTrayControl(surface.querySelector('[data-ml="exit-tray"]'));
    if (action === 'module' || action === 'lecture') surface.querySelector('.ml-preview')?.scrollIntoView({ block:'nearest' });
  }
  root.addEventListener('click', event => {
    const info = event.target.closest('[data-candidate-info]');
    if (info) {
      const details = document.getElementById(info.getAttribute('aria-controls'));
      const ref = modalState?.items[Number(info.dataset.candidateInfo)]?.reference;
      if (details.hidden && ref && !details.dataset.loaded) {
        appendReference(details,ref);
        details.dataset.loaded = 'true';
      }
      details.hidden = !details.hidden;
      info.setAttribute('aria-expanded',String(!details.hidden));
      return;
    }
    const handle=event.target.closest('[data-dir-handle]'), step=event.target.closest('[data-dir-step]');
    if (handle || step) {
      const row=(handle || step).closest('[data-dir-key]'), tools=row.querySelector('.ml-dir-steps');
      const siblings=[...surface.querySelectorAll('.ml-toc [data-dir-key]')].filter(n=>n.dataset.dirGroup===row.dataset.dirGroup);
      const at=siblings.indexOf(row);
      if (handle) {
        tools.hidden=!tools.hidden;handle.setAttribute('aria-expanded',String(!tools.hidden));
        tools.firstElementChild.disabled=at<=0;tools.lastElementChild.disabled=at>=siblings.length-1;
      } else {
        const delta=Number(step.dataset.dirStep), target=siblings[at+delta];
        if (target) applyDirectoryOrder(row.dataset.dirGroup,row.dataset.dirKey,target.dataset.dirKey,delta>0);
      }
      return;
    }
    const button = event.target.closest('[data-ml]');
    if (!button || button.disabled) return;
    if (button.dataset.ml === 'auto-number') {
      const input = button.closest('.ml-number-edit').querySelector('[data-number-override]');
      input.value = ''; editNumber(input); input.focus(); return;
    }
    if (button.dataset.ml === 'close-candidates') { dismissPageRecommendations(); pagePicker?.focusQuestion(); return; }
    void run(() => act(button.dataset.ml, button.dataset.value));
  });
  root.addEventListener('error',event => {
    if (event.target.matches?.('img.ml-source-image') && sourceAsset?.kind === 'image') {
      sourceAsset = null; sourceError = '图片未能显示，可重试或下载原件。'; refreshSource();
    }
  },true);
  root.addEventListener('keydown', event => {
    if (event.key === 'Enter' && !event.isComposing && event.target.matches?.('.ml-reader-controls-host [data-reader-page]')) {
      event.preventDefault();
      event.target.form.requestSubmit();
      return;
    }
    if (event.key === 'Escape' && filtersOpen && event.target.closest('#ml-book-filters,[data-ml="toggle-filters"]')) {
      event.preventDefault(); setFiltersOpen(false); return;
    }
    if (event.key === 'Escape' && !event.defaultPrevented && modalState?.inline && !dialog.open && event.target.closest('.ml-page-recommendations')) {
      event.preventDefault(); dismissPageRecommendations(); pagePicker?.focusQuestion(); return;
    }
    if (event.key !== 'Escape' || event.defaultPrevented || !trayOpen || dialog.open || busy) return;
    if (event.target.closest('.ml-tray,.ml-tray-toggle') || activeTray && event.target.closest('.ml-preview')) {
      event.stopPropagation(); event.preventDefault(); setTrayOpen(false);
    }
  });
  root.addEventListener('submit', event => {
    const form = event.target;
    event.preventDefault();
    if (form.dataset.form === 'catalog') {
      browse({q:form.elements.q.value.trim(), subject:form.elements.subject.value, grade:form.elements.grade.value, region:form.elements.region.value});
    }
    if (form.dataset.form === 'module') applyFilters(form);
    if (form.dataset.form === 'candidates') void filterCandidates(form);
  });
  root.addEventListener('change', event => {
    const el = event.target;
    if (el.closest('[data-form="candidates"]') && (el.tagName === 'SELECT' || el.name === 'review')) return void filterCandidates(el.form);
    if (el.name === 'replace-slot' && modalState) return void run(() => {
      const index = Number(el.value);
      if (!modalState.entry.questions[index]) return;
      el.value = String(modalState.slot);
      return candidates(1,modalState.q,index);
    });
    if (el.tagName === 'SELECT' && el.closest('[data-form="catalog"]')) return el.form.requestSubmit();
    if (el.tagName === 'SELECT' && el.closest('[data-form="module"]')) return applyFilters(el.form);
    if (el.tagName === 'SELECT' && el.closest('.ml-output')) {
      draft[el.name] = el.value; changed(); draw();
      surface.querySelector('.ml-output select[name="' + el.name + '"]')?.focus({preventScroll:true});
    }
    if (el.hasAttribute('data-pick-limit')) {
      const index = Number(el.dataset.pickLimit);
      const item = draft.modules[index];
      if (!item) return;
      const total = (item.questions || []).length;
      const value = Math.max(1, Math.min(total, Number(el.value) || total));
      draft.layout = draft.layout || {};
      draft.layout.limits = draft.layout.limits || {};
      const key = (item.bookId || '') + '::' + (item.id || '');
      if (value >= total) delete draft.layout.limits[key];
      else draft.layout.limits[key] = value;
      saveLayout();
      tell(value >= total ? '本模块用全部 ' + total + ' 题' : '本模块只出前 ' + value + ' 题（共 ' + total + ' 题）');
      return draw();
    }
    if (el.hasAttribute('data-pick-knowledge')) {
      const index = Number(el.dataset.pickKnowledge);
      const item = draft.modules[index];
      if (!item) return;
      draft.layout = draft.layout || {};
      draft.layout.knowledge = draft.layout.knowledge || {};
      const key = (item.bookId || '') + '::' + (item.id || '');
      if (el.checked) delete draft.layout.knowledge[key];
      else draft.layout.knowledge[key] = false;
      saveLayout();
      tell(el.checked ? '本模块会带上知识梳理' : '本模块不带知识梳理');
      return draw();
    }
  });
  root.addEventListener('input', event => {
    if (event.isComposing) return;
    if (event.target.hasAttribute('data-number-override')) return editNumber(event.target);
    if (event.target.closest('.ml-layout')) {
      const el = event.target;
      draft.layout = draft.layout || {};
      // 勾选项按 on/off 存，文本框按原值存；渲染时只认 'off' 为关闭。
      draft.layout[el.name] = el.type === 'checkbox' ? (el.checked ? 'on' : 'off') : el.value;
      if (el.type === 'checkbox') {
        saveLayout();
        const words = {
          intro: ['首页会放思跃教育简介', '首页不放简介'],
          toc: ['会按所选模块生成目录', '不生成目录'],
          knowledgeAuto: ['每讲都会自动带上原稿的知识梳理', '不自动补知识梳理'],
        }[el.name] || ['已调整', '已调整'];
        tell(el.checked ? words[0] : words[1]);
        return;
      }
      if (el.name === 'questionGap') {
        const out = surface.querySelector('[data-gap-value]');
        if (out) out.textContent = el.value;
      }
      saveLayout();
      tell('版式已调整，导出 Word / PDF 时生效');
      return;
    }
    if (event.target.name === 'title') {
      draft.title = event.target.value; changed();
      const manual = !!draft.title.trim();
      event.target.dataset.titleMode = manual ? 'manual' : 'auto';
      surface.querySelector('[data-title-hint]').textContent = manual ? '自定义名称' : '按所选内容自动命名';
      surface.querySelector('[data-ml="auto-title"]').hidden = !manual;
      surface.querySelectorAll('.ml-result').forEach(x => x.remove());
    }
  });
  root.addEventListener('focusout',event => {
    if (event.target.name === 'title' && !draft.title.trim()) event.target.value = paperTitle();
  });
  if (detail) {
    if (options.lectureId) {
      activeChapter = chapters.findIndex(c => c.lesson?.id === lectureId);
      if (!selected && activeChapter >= 0) {
        const row = chapters[activeChapter];
        if (row.startPage || detail.previewUrl || !currentLecture()?.modules.length) {
          pendingPage = row.startPage; readingLecture = lectureName(row); sourceVisible = true;
        }
      }
    } else {
      const firstPage = fronts.find(p => p.startPage === 1);
      readingFront = firstPage ? keyOfFront(firstPage) : '';
    }
  }
  draw();
  if (listing) revealShelfCategory();
  if (listing?.searchIndex?.pending) void searchRemaining();
  if (options.lectureId && detail) {
    locateLecture();
    if (options.rowId) {
      const row = surface.querySelector('[data-search-hit]');
      if (row) {
        row.focus({preventScroll:true});
        // The shell restores the previous page position after this renderer returns.
        setTimeout(() => {
          if (row.isConnected && document.activeElement === row) row.scrollIntoView({block:'center'});
        }, 0);
        tell(row.querySelector('#ml-hit-label').textContent);
      } else tell('原稿已更新，搜索命中的题目或讲解可能已移除。可返回书架重新搜索。');
    } else if (lectureId !== options.lectureId || options.moduleId && selected?.id !== options.moduleId) tell('讲义目录已更新，请从当前目录选择模块。');
  }
  if (sourceVisible && detail.previewUrl) void loadSource();
  if (draft.documentId) void poll();
}
