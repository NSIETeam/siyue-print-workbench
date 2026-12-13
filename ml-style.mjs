// ml-style.mjs —— 思跃讲义的版式模型
// Word 与 PDF 共用同一份版式描述：简介页、目录、学期年级、模块三线表、【例】【练】编号、例题虚线框、页码都在这里推导。
// 只做本地计算，不增加任何服务端请求。

const CN = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];
export function chineseNumber(n) {
  const value = Math.max(1, Number(n) || 1);
  if (value <= 10) return CN[value];
  if (value < 20) return '十' + CN[value - 10];
  if (value < 100) return CN[Math.floor(value / 10)] + '十' + (value % 10 ? CN[value % 10] : '');
  return String(value);
}

/** 从书名里读学期：2026.09.10 / 26秋季 → 2026 秋季 */
export function termOf(title = '') {
  const text = String(title);
  let year = '', month = 0;
  const date = /(20\d{2})\s*[.\-/年]\s*(\d{1,2})/.exec(text);
  const seasonYear = /(20\d{2})\s*年?\s*(春|夏|秋|冬)\s*季?/.exec(text);
  if (date) { year = date[1]; month = Number(date[2]); }
  else if (seasonYear) { year = seasonYear[1]; month = {春: 3, 夏: 7, 秋: 9, 冬: 12}[seasonYear[2]]; }
  else {
    // 原稿书名常用两位年份 + 季节：26秋季、25年寒假
    const short = /(?:^|[^\d])(\d{2})\s*年?\s*(春|夏|秋|冬)\s*季?/.exec(text);
    if (short) { year = '20' + short[1]; month = {春: 3, 夏: 7, 秋: 9, 冬: 12}[short[2]]; }
  }
  if (!year) return '';
  const season = month >= 7 && month <= 8 ? '暑假' : month >= 9 ? '秋季' : month <= 2 ? '寒假' : '春季';
  return year + ' ' + season;
}

/** 班型：A+班 → 培优A+；S班 → 培优S；清北班 → 清北 */
export function classOf(title = '') {
  const text = String(title);
  if (/清北班/.test(text)) return '清北';
  const plus = /([AS])\s*\+\s*班/i.exec(text);
  if (plus) return '培优' + plus[1].toUpperCase() + '+';
  const plain = /(?:^|[^\w])([AS])\s*班/i.exec(text);
  if (plain) return '培优' + plain[1].toUpperCase();
  return '';
}

/** 初三 → 初三年级；高中 → 高中年级 */
export function gradeOf(grade = '') {
  const text = String(grade).trim();
  if (!text) return '';
  return /年级$/.test(text) ? text : text + '年级';
}

export function regionOf(region = '') {
  const text = String(region).trim();
  return text ? text + '教研室 编' : '';
}

/** 例1、练1-1 → 【例1】、【练1-1】；没有标签时按题位编号 */
export function bracketLabel(label, index) {
  const text = String(label || '').trim().replace(/\s+/g, '');
  if (/^(例|练|习题|题)/.test(text)) return '【' + text + '】';
  return '【第' + (Number(index) + 1) + '题】';
}

/** 模块对照表第三列：例1-例4 / 例5 / 练1-1 */
export function labelRange(labels = []) {
  const rows = labels.map(x => String(x || '').trim()).filter(x => /^(例|练|习题)/.test(x));
  if (!rows.length) return '';
  const first = rows[0], last = rows[rows.length - 1];
  return first === last ? first : first + '-' + last;
}

/** 模块标题「模块一 · 双十字法」→ { name:'模块一', method:'双十字法' } */
export function splitModule(title = '') {
  // 原稿标题偶尔是多行（"电功与电功率基础\n模块一 电功与电功率基础"）：
  // 后一行包含前一行时只留后一行（它是带编号的那行），否则用 · 连起来。
  const lines = String(title || '').split(/[\r\n]+/).map(t => t.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const merged = lines.length > 1
    ? (lines[lines.length - 1].includes(lines[0]) ? lines[lines.length - 1] : lines.join(' · '))
    : (lines[0] || '');
  const parts = merged.split(/\s*[·•]\s*/);
  if (parts.length < 2) return { name: parts[0] || '模块', method: '' };
  return { name: parts[0], method: parts.slice(1).join(' · ') };
}

const KNOWLEDGE_TITLE = /^(讲内内容|知识讲解|知识梳理|知识点|知识清单|考点归纳)$/;
const NUMBERED = /^(模块|板块|考点|专题|例题|练习|限时训练|课后作业)/;

/**
 * 模块在讲义里的叫法：
 * 原稿没有「模块N」的（如「限时训练」「和差倍分」），按出现顺序补「模块一、模块二」；
 * 纯知识点页（「讲内内容」）统一叫「知识梳理」，不占模块号。
 */
export function moduleLabel(module, topicIndex) {
  const info = splitModule(module?.title || '');
  if (KNOWLEDGE_TITLE.test(info.name)) return { name: '知识梳理', method: info.method, knowledge: true };
  if (NUMBERED.test(info.name)) return { ...info, knowledge: false };
  return { name: '模块' + chineseNumber(topicIndex + 1), method: [info.name, info.method].filter(Boolean).join(' '), knowledge: false };
}

/** 讲次标题「第1讲 · 代数专题—因式分解」→「第一讲　代数专题—因式分解」 */
export function lectureHeading(title = '', index) {
  const text = String(title || '').replace(/\s+/g, ' ').trim();
  const m = /^第\s*(\d+)\s*讲\s*[·:：-]?\s*/.exec(text);
  if (m) return '第' + chineseNumber(Number(m[1])) + '讲　' + text.slice(m[0].length);
  const value = Number(index) || 0;
  return value > 0 ? '第' + chineseNumber(value) + '讲　' + text : text;
}

/**
 * 思跃教育简介：与原稿首页同一份文案，打字出来而不是贴图，方便改字号、可检索。
 * 原稿按栏宽折行，这里已合并成整段，由渲染器自己折行。
 */
export const SIYUE_INTRO = {
  title: '思跃教育 简介',
  paragraphs: [
    '北京思跃教育科技集团有限公司于2018年创立，立足于北京，辐射全国，是致力于全国中小学学生全面成长的综合性教育集团，现已开设济南分校、青岛分校、西安分校和广州分校。目前拥有思跃培优和思跃素养2大品牌，思跃素养专注于科学实验、机器人、编程、思维培优等素质课程，思跃培优专注于学科培训和高考志愿填报等内容。',
    '思跃集团独创“以周为单位”的循环学习理念，将整个学习过程分为“课上+课后+周中+考前”四大阶段；每个阶段又分解为若干教学环节，形成独具特色的“15步教学法”，通过对每一环节的精细把控，实现了教学过程可管控、学习效果有保障！',
    '思跃集团坚持“教研本地化”，让最优秀、最有经验的师资全身心投入本地化教研中，针对本地城市的考向，针对各学校的教学特色，开设A班、S班、S+班、清北班4个班型，用最匹配的、最优质的教研内容帮助学生高效进步。',
    '思跃集团坚持“关注学生、效果为先”的教育理念，坚持线上和线下小班教学，关注每一个学生，让孩子都能听懂、能学会。思跃不仅教会孩子课上要“学”，还教会孩子课后要“习”：上课—作业—改错—周中巩固—考前二刷错题与模拟测试，通过完善的学习流程，让孩子不仅学会知识，更要学会规划和管理自己的学习！',
    '思跃集团坚持“学霸老师成就学生”的选聘理念，老师均来自于985/211/双一流学校，经过“初试-复试-培训-考核-录取-体系培训-师傅帮带”7大严格的筛选培训，每周坚持“备课刷题-统一备课-课程录制-主管质检-定期测试-管控落实”6大教学服务环节，让专业的、有责任心的学霸老师，去成就学生。',
    '思跃集团死磕教育，以“成就学生”为使命，以“成为孩子受益，家长放心的教育机构”为愿景，以“科学的教育理念、本地化的教研体系、完善的教学流程、优质的师资队伍”为优势，为广大学子提供高品质的教学和服务，为广大家长创造更多教育价值，为社会培养优秀人才，为全国教育贡献力量！',
  ],
};

async function loadLogo(ctx, media) {
  if (media.has('__logo.png')) return media.get('__logo.png');
  try {
    const blob = await ctx.fetchResource('/miniapp/workbench/vendor/siyue-logo.png');
    const bytes = new Uint8Array(await blob.arrayBuffer());
    // 线上静态服务可能把 .png 当 application/octet-stream 返回，不能只看 MIME；按 PNG 魔数判定
    const png = bytes.length > 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
    if (png || (blob?.type || '').startsWith('image/')) {
      media.set('__logo.png', bytes);
      return bytes;
    }
  } catch { /* 没有标识时只出文字版式 */ }
  return null;
}

/**
 * 由 collectHandout 的产物推导版式块。
 * blocks 里 dashed:true 的相邻块会被渲染成一个连续的虚线框。
 * kind:'anchor' 的块不占版面，只标记「这一页从这里开始」，渲染器据此回填目录页码。
 */
export async function siyueLayout(ctx, model, draft) {
  const books = model.books || [];
  const book = books[0] || {};
  const title = String(draft?.title || '').trim();
  const settings = draft?.layout || {};
  const purpose = String(draft.purpose || '').trim();
  // purpose 只是「自动」之类的标记，不是学期；只有它真的像学期时才顶上去
  const autoTerm = termOf(book.title) || (/[春夏秋冬季]|20\d\d/.test(purpose) ? purpose : '');
  const autoGrade = gradeOf(book.grade);
  const autoClass = classOf(book.title);
  const line1 = String(settings.headerLine1 || '').trim() || [autoTerm, autoGrade, autoClass].filter(Boolean).join(' · ');
  const line2 = String(settings.headerLine2 || '').trim() || regionOf(book.region);
  const brand = {
    logo: await loadLogo(ctx, model.media),
    term: line1,
    grade: '',
    region: line2,
    lines: [line1, line2],
    customized: !!(settings.headerLine1 || settings.headerLine2),
  };
  // 题目间隔由老师在导出设置里调；Word 与 PDF 用同一份数值。
  const gap = Math.max(6, Math.min(40, Number(settings.questionGap) || 18));
  const spacing = { image: gap, block: Math.round(gap * 1.2) };
  const lectureList = model.lectures || [];
  const blocks = [];

  // 首页：思跃教育简介（与原稿首页一致，可关）
  if (settings.intro !== 'off') {
    blocks.push({ kind: 'intro', title: SIYUE_INTRO.title, paragraphs: SIYUE_INTRO.paragraphs, logo: !!brand.logo });
    blocks.push({ kind: 'pagebreak' });
  }

  // 目录：讲次 + 模块两级，页码由渲染器按 anchor 回填
  const groups = [];
  lectureList.forEach((lecture, index) => {
    let topicIndex = 0;
    const moduleRows = (lecture.modules || []).map((module, mi) => {
      const info = moduleLabel(module, topicIndex);
      if (!info.knowledge) topicIndex++;
      return {
        text: info.name + (info.method ? '　' + info.method : ''),
        anchor: 'lec' + (index + 1) + 'm' + (mi + 1),
        page: '',
      };
    });
    groups.push({
      text: lectureHeading(lecture.title, index + 1) || title || '讲义',
      anchor: 'lec' + (index + 1),
      page: '',
      modules: moduleRows,
    });
  });
  if (settings.toc !== 'off') {
    blocks.push({ kind: 'toc', title: '目　录', groups });
    blocks.push({ kind: 'pagebreak' });
  }

  let lectureIndex = 0;
  for (const lecture of lectureList) {
    if (lectureIndex) blocks.push({ kind: 'pagebreak' });
    lectureIndex++;
    blocks.push({ kind: 'anchor', id: 'lec' + lectureIndex });
    blocks.push({ kind: 'title', text: lectureHeading(lecture.title, lectureIndex) || title || '讲义' });
    const rows = [['模块', '方法', '例题范围']];
    let tableTopic = 0;
    for (const module of lecture.modules || []) {
      const info = moduleLabel(module, tableTopic);
      if (!info.knowledge) tableTopic++;
      // 知识梳理没有例题，不进「模块 / 方法 / 例题范围」对照表
      if (info.knowledge) continue;
      const labels = (module.questions || []).map(q => q.label);
      rows.push([info.name, info.method, labelRange(labels) || (labels.length ? labels.length + ' 题' : '')]);
    }
    if (rows.length > 1) blocks.push({ kind: 'table', rows, dashed: false });

    let topicAt = 0;
    for (const [mi, module] of (lecture.modules || []).entries()) {
      const info = moduleLabel(module, topicAt);
      if (!info.knowledge) topicAt++;
      blocks.push({ kind: 'anchor', id: 'lec' + lectureIndex + 'm' + (mi + 1) });
      blocks.push({ kind: 'section', text: '【' + info.name + '】' + (info.method || ''), dashed: true });
      // 知识介绍板块：按原稿位置插在对应题位之前，和题目同在一个虚线框内。
      const notesBySlot = new Map();
      for (const note of module.notes || []) {
        const slot = Math.max(0, Math.min((module.questions || []).length, Number(note.slot) || 0));
        if (!notesBySlot.has(slot)) notesBySlot.set(slot, []);
        notesBySlot.get(slot).push(note);
      }
      const putNotes = slot => {
        for (const note of notesBySlot.get(slot) || []) {
          const caption = String(note.caption || '').trim();
          if (caption) blocks.push({ kind: 'note', text: caption.startsWith('【') ? caption : '【知识梳理】' + caption, dashed: true });
          for (const picture of note.pictures || []) blocks.push({ kind: 'image', media: picture, dashed: true, full: true });
          for (const line of note.texts || []) blocks.push({ kind: 'text', text: line, dashed: true });
        }
      };
      putNotes(0);
      for (const [i, question] of (module.questions || []).entries()) {
        // 原题裁图里已经印着【例1】【练1-1】这类编号，不再另加一行文字编号，避免重复。
        for (const picture of question.pictures || []) blocks.push({ kind: 'image', media: picture, dashed: true, full: true });
        putNotes(i + 1);
      }
      blocks.push({ kind: 'sectionEnd' });
    }
  }
  return { brand, blocks, spacing, title, term: brand.term, grade: brand.grade, region: brand.region, groups };
}
