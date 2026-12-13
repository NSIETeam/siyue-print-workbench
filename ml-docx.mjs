// 讲义 DOCX：本地生成 / 读回。零依赖（ZIP 用 store，OOXML 手写，读回用 DecompressionStream）。
const TE = new TextEncoder();
const enc = new TextEncoder();

// ---------- CRC32 ----------
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function u16(n) { return [n & 0xff, (n >>> 8) & 0xff]; }
function u32(n) { return [n & 0xff, (n >>> 8) & 0xff, (n >>> 16) & 0xff, (n >>> 24) & 0xff]; }

export function zipStore(files) {
  const now = new Date();
  const dosTime = (now.getHours() << 11) | (now.getMinutes() << 5) | Math.floor(now.getSeconds() / 2);
  const dosDate = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
  const chunks = [], central = [];
  let offset = 0;
  for (const [name, data] of files) {
    const nameBytes = enc.encode(name);
    const crc = crc32(data);
    const local = new Uint8Array([
      0x50, 0x4b, 0x03, 0x04, ...u16(20), ...u16(0x0800), ...u16(0),
      ...u16(dosTime), ...u16(dosDate), ...u32(crc), ...u32(data.length), ...u32(data.length),
      ...u16(nameBytes.length), ...u16(0), ...nameBytes
    ]);
    chunks.push(local, data);
    central.push(new Uint8Array([
      0x50, 0x4b, 0x01, 0x02, ...u16(20), ...u16(20), ...u16(0x0800), ...u16(0),
      ...u16(dosTime), ...u16(dosDate), ...u32(crc), ...u32(data.length), ...u32(data.length),
      ...u16(nameBytes.length), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(offset),
      ...nameBytes
    ]));
    offset += local.length + data.length;
  }
  const centralSize = central.reduce((sum, b) => sum + b.length, 0);
  const end = new Uint8Array([
    0x50, 0x4b, 0x05, 0x06, ...u16(0), ...u16(0), ...u16(files.length), ...u16(files.length),
    ...u32(centralSize), ...u32(offset), ...u16(0)
  ]);
  const total = offset + centralSize + end.length;
  const out = new Uint8Array(total);
  let at = 0;
  for (const c of [...chunks, ...central, end]) { out.set(c, at); at += c.length; }
  return out;
}

export async function zipRead(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let at = bytes.length - 22;
  while (at >= 0 && view.getUint32(at, true) !== 0x06054b50) at--;
  if (at < 0) throw new Error('不是有效的 docx 文件');
  const count = view.getUint16(at + 10, true);
  let ptr = view.getUint32(at + 16, true);
  const out = new Map();
  for (let i = 0; i < count; i++) {
    if (view.getUint32(ptr, true) !== 0x02014b50) break;
    const method = view.getUint16(ptr + 10, true);
    const csize = view.getUint32(ptr + 20, true);
    const nameLen = view.getUint16(ptr + 28, true);
    const extraLen = view.getUint16(ptr + 30, true);
    const commentLen = view.getUint16(ptr + 32, true);
    const localAt = view.getUint32(ptr + 42, true);
    const name = new TextDecoder().decode(bytes.subarray(ptr + 46, ptr + 46 + nameLen));
    const lNameLen = view.getUint16(localAt + 26, true);
    const lExtraLen = view.getUint16(localAt + 28, true);
    const start = localAt + 30 + lNameLen + lExtraLen;
    const raw = bytes.subarray(start, start + csize);
    out.set(name, method === 0 ? raw.slice() : await inflate(raw));
    ptr += 46 + nameLen + extraLen + commentLen;
  }
  return out;
}

async function inflate(raw) {
  if (typeof DecompressionStream === 'undefined') throw new Error('当前浏览器不支持读取压缩的 docx');
  const stream = new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

// ---------- XML ----------
export function xmlEscape(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&apos;')
    // 去掉 XML 1.0 不允许的控制字符，否则 Word 会判定文件损坏
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
}

const mmToTwip = mm => Math.round(mm * 56.6929);
const pxToEmu = px => Math.round(px * 9525);

const W_NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
// 图片的 wp:inline 必须自己声明 wp 前缀，否则 Word 打开会判文件损坏
const WP_NS = 'xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"';
const R_NS = 'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';

function run(text, { size, color = '222222', bold = false } = {}) {
  const props = [
    '<w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:eastAsia="宋体"/>',
    size ? `<w:sz w:val="${size}"/><w:szCs w:val="${size}"/>` : '',
    color ? `<w:color w:val="${color}"/>` : '',
    bold ? '<w:b/>' : ''
  ].join('');
  return `<w:r><w:rPr>${props}</w:rPr><w:t xml:space="preserve">${xmlEscape(text)}</w:t></w:r>`;
}

function boxXml(box) {
  if (!box) return '';
  const edge = (name, on) => on ? `<w:${name} w:val="dashed" w:sz="6" w:space="4" w:color="7A7A7A"/>` : '';
  const xml = edge('top', box.top) + edge('left', box.left) + edge('bottom', box.bottom) + edge('right', box.right);
  return xml ? '<w:pBdr>' + xml + '</w:pBdr>' : '';
}

let bookmarkId = 0;
/** 书签：目录里的 PAGEREF 指到这些位置，Word 打开/更新域时按真实页码显示。 */
function bookmark(name) {
  if (!name) return '';
  const id = 700 + (bookmarkId++);
  return `<w:bookmarkStart w:id="${id}" w:name="${name}"/><w:bookmarkEnd w:id="${id}"/>`;
}

/** 页码域：缓存值先用本地排版算出的页数，Word 里 F9 会按实际分页更新。 */
function pageRef(anchor, cached) {
  if (!anchor) return run(cached || '', { size: 20 });
  return `<w:r><w:fldChar w:fldCharType="begin"/></w:r>`
    + `<w:r><w:instrText xml:space="preserve"> PAGEREF ${anchor} \\h </w:instrText></w:r>`
    + `<w:r><w:fldChar w:fldCharType="separate"/></w:r>`
    + run(String(cached || ''), { size: 20 })
    + `<w:r><w:fldChar w:fldCharType="end"/></w:r>`;
}

function para(text, { style, align = 'left', before = 0, after = 120, line = 300, size, bold, keepNext = false, indent = 0, firstLine = 0, border = false, color, box, tabPos = 0, mark = '' } = {}) {
  const pPr = [
    style ? `<w:pStyle w:val="${style}"/>` : '',
    `<w:jc w:val="${align}"/>`,
    `<w:spacing w:before="${before}" w:after="${after}" w:line="${line}" w:lineRule="auto"/>`,
    keepNext ? '<w:keepNext/>' : '',
    tabPos ? `<w:tabs><w:tab w:val="right" w:leader="dot" w:pos="${tabPos}"/></w:tabs>` : '',
    indent || firstLine ? `<w:ind${indent ? ` w:left="${indent}"` : ''}${firstLine ? ` w:firstLine="${firstLine}"` : ''}/>` : '',
    boxXml(box) || (border ? '<w:pBdr><w:bottom w:val="single" w:sz="6" w:space="1" w:color="D8D8D8"/></w:pBdr>' : '')
  ].join('');
  return `<w:p><w:pPr>${pPr}</w:pPr>${bookmark(mark)}${text ? run(text, { size, bold, color }) : ''}</w:p>`;
}

/** 目录行：左文字 + 点线引导（靠右对齐制表位）+ 页码域 */
function tocRow(text, page, anchor, { indent = 0, size = 21, tabPos, before = 0, after = 0 } = {}) {
  const pPr = `<w:jc w:val="left"/><w:spacing w:before="${before}" w:after="${after}" w:line="280" w:lineRule="auto"/>`
    + `<w:tabs><w:tab w:val="right" w:leader="dot" w:pos="${tabPos}"/></w:tabs>`
    + (indent ? `<w:ind w:left="${indent}"/>` : '');
  return `<w:p><w:pPr>${pPr}</w:pPr>${run(text, { size })}<w:r><w:tab/></w:r>${pageRef(anchor, page)}</w:p>`;
}

/** 例题区的三线表：顶线、表头下线、底线，其余不画线 */
function tableXml(rows, width) {
  const cols = Math.max(1, ...rows.map(r => r.length));
  const colW = Math.round(width / cols);
  const head = '<w:tcBorders><w:bottom w:val="single" w:sz="8" w:space="2" w:color="222222"/></w:tcBorders>';
  const trs = rows.map((row, ri) => '<w:tr>' + Array.from({ length: cols }, (_, ci) => {
    const text = String(row[ci] ?? '');
    return `<w:tc><w:tcPr><w:tcW w:w="${colW}" w:type="dxa"/>${ri === 0 ? head : ''}</w:tcPr>`
      + para(text, { align: 'center', after: 60, size: 21, bold: ri === 0 }) + '</w:tc>';
  }).join('') + '</w:tr>').join('');
  return '<w:tbl><w:tblPr><w:tblW w:w="0" w:type="auto"/><w:tblBorders>'
    + '<w:top w:val="single" w:sz="8" w:space="2" w:color="222222"/>'
    + '<w:bottom w:val="single" w:sz="8" w:space="2" w:color="222222"/>'
    + '<w:left w:val="nil"/><w:right w:val="nil"/><w:insideH w:val="nil"/><w:insideV w:val="nil"/>'
    + '</w:tblBorders></w:tblPr><w:tblGrid>' + Array.from({ length: cols }, () => `<w:gridCol w:w="${colW}"/>`).join('')
    + '</w:tblGrid>' + trs + '</w:tbl>';
}

function imageParagraph(rid, wPx, hPx, id, maxWidthEmu, { align = 'left', after = 200, box, before = 40, full = false } = {}) {
  let cx = pxToEmu(wPx), cy = pxToEmu(hPx);
  // full：原稿裁图统一铺满正文宽度，知识板块与例题的左右边线才对得齐。
  if (full) { cy = Math.round(cy * maxWidthEmu / cx); cx = maxWidthEmu; }
  else if (cx > maxWidthEmu) { cy = Math.round(cy * maxWidthEmu / cx); cx = maxWidthEmu; }
  return `<w:p><w:pPr><w:jc w:val="${align}"/><w:spacing w:before="${before}" w:after="${after}" w:line="240" w:lineRule="auto"/>${boxXml(box)}</w:pPr>`
    + `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0" ${W_NS} ${WP_NS}>`
    + `<wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${id}" name="图片 ${id}"/>`
    + `<a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">`
    + `<a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">`
    + `<pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">`
    + `<pic:nvPicPr><pic:cNvPr id="${id}" name="q${id}.png"/><pic:cNvPicPr/></pic:nvPicPr>`
    + `<pic:blipFill><a:blip r:embed="${rid}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>`
    + `<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"/></pic:spPr>`
    + `</pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`;
}

const ANSWER_LINE = `<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="360" w:lineRule="auto"/>`
  + `<w:pBdr><w:bottom w:val="dotted" w:sz="4" w:space="1" w:color="C8C8C8"/></w:pBdr></w:pPr></w:p>`;

/**
 * 目录：每个讲次一个细框（Word 的表格边框画不出圆角，用细线方框近似），
 * 框内是讲次行 + 模块行，行尾点线引导对齐页码。
 */
function tocTableXml(groups, widthTwip) {
  const cellMargin = 90;
  const tabPos = widthTwip - cellMargin * 2;
  const edge = v => `<${v} w:val="single" w:sz="6" w:space="0" w:color="A9BCCD"/>`;
  return (groups || []).map(group => {
    const lecture = tocRow(group.text, group.page, group.anchor, { size: 21, tabPos, before: 60, after: 40 });
    const modules = (group.modules || []).map(row =>
      tocRow(row.text, row.page, row.anchor, { indent: 420, size: 18, tabPos, after: 20 })).join('');
    return '<w:tbl><w:tblPr><w:tblW w:w="' + widthTwip + '" w:type="dxa"/><w:tblBorders>'
      + edge('w:top') + edge('w:left') + edge('w:bottom') + edge('w:right')
      + '<w:insideH w:val="nil"/><w:insideV w:val="nil"/></w:tblBorders>'
      + '<w:tblCellMar><w:left w:w="' + cellMargin + '" w:type="dxa"/><w:right w:w="' + cellMargin + '" w:type="dxa"/>'
      + '<w:top w:w="40" w:type="dxa"/><w:bottom w:w="40" w:type="dxa"/></w:tblCellMar></w:tblPr>'
      + '<w:tblGrid><w:gridCol w:w="' + widthTwip + '"/></w:tblGrid>'
      + '<w:tr><w:trPr><w:cantSplit/></w:trPr><w:tc><w:tcPr><w:tcW w:w="' + widthTwip + '" w:type="dxa"/></w:tcPr>'
      + lecture + modules + '</w:tc></w:tr></w:tbl>'
      + para('', { after: 60 });
  }).join('');
}

const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles ${W_NS}>
<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:eastAsia="宋体"/><w:sz w:val="22"/></w:rPr></w:rPrDefault>
<w:pPrDefault><w:pPr><w:spacing w:line="300" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>
<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>
<w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:basedOn w:val="Normal"/><w:qFormat/>
<w:pPr><w:jc w:val="center"/><w:spacing w:before="240" w:after="240"/></w:pPr><w:rPr><w:b/><w:sz w:val="36"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:qFormat/>
<w:pPr><w:spacing w:before="320" w:after="160"/><w:pBdr><w:bottom w:val="single" w:sz="8" w:space="2" w:color="1F4E79"/></w:pBdr></w:pPr><w:rPr><w:b/><w:sz w:val="30"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:basedOn w:val="Normal"/><w:qFormat/>
<w:pPr><w:spacing w:before="260" w:after="120"/><w:keepNext/></w:pPr><w:rPr><w:b/><w:sz w:val="26"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Note"><w:name w:val="Note"/><w:basedOn w:val="Normal"/><w:qFormat/>
<w:pPr><w:spacing w:before="0" w:after="120"/></w:pPr><w:rPr><w:sz w:val="18"/><w:color w:val="7A7A7A"/></w:rPr></w:style>
</w:styles>`;

/**
 * blocks: [{kind:'title'|'h1'|'h2'|'note'|'text'|'image'|'answer', text?, media?:{name,w,h}}]
 * opts: {header, footer, fontSize(half-points), marginMm, media:Map(name→Uint8Array)}
 */
export function docxFromBlocks(blocks, opts = {}) {
  const { header = '', footer = '', brand = null, fontSize = 22, marginMm = 18, media = new Map(), page = 'A4', spacing = {} } = opts;
  // 老师可调的题目间隔，单位 pt → twip；整块间距按比例放宽。
  const gapTwip = Math.round(Math.max(6, Math.min(40, Number(spacing.image) || 18)) * 20);
  const blockTwip = Math.round(Math.max(8, Number(spacing.block) || 22) * 20);
  const pageSize = page === 'A4' ? [11906, 16838] : [11906, 16838];
  const margin = mmToTwip(marginMm);
  const contentEmu = Math.round((pageSize[0] - margin * 2) * 635); // twip → EMU(1twip=635emu)
  const rels = [];
  let ridAt = 100, imgAt = 0;
  const body = [];
  let pendingAnchor = '';
  const takeAnchor = () => { const id = pendingAnchor; pendingAnchor = ''; return id; };
  // 连续的 dashed 块合成一个虚线框：首块画上边、末块画下边、每块都画左右边
  const boxAt = blocks.map((b, i) => {
    if (!b.dashed) return null;
    const prev = blocks[i - 1], next = blocks[i + 1];
    return { top: !prev?.dashed, bottom: !next?.dashed, left: true, right: true };
  });
  for (const [index, block] of blocks.entries()) {
    const box = boxAt[index];
    if (block.kind === 'anchor') { pendingAnchor = block.id; continue; }
    if (block.kind === 'title') body.push(para(block.text, { style: 'Title', after: blockTwip, size: 32, mark: takeAnchor() }));
    else if (block.kind === 'intro') {
      body.push(para(block.title || '思跃教育 简介', { align: 'center', size: 32, bold: true, before: 180, after: 220 }));
      for (const paragraph of block.paragraphs || []) {
        body.push(para(paragraph, { size: 21, after: 120, line: 420, firstLine: 420 }));
      }
    } else if (block.kind === 'toc') {
      body.push(para(block.title || '目　录', { align: 'center', size: 32, bold: true, before: 60, after: 200 }));
      body.push(tocTableXml(block.groups || [], pageSize[0] - margin * 2));
    } else if (block.kind === 'h1') body.push(para(block.text, { style: 'Heading1', size: 30, bold: true }));
    else if (block.kind === 'h2') body.push(para(block.text, { style: 'Heading2', size: 26, bold: true, box }));
    else if (block.kind === 'section') body.push(para(block.text, { size: 24, bold: true, before: blockTwip, after: Math.round(blockTwip * 0.8), box, mark: takeAnchor() }));
    else if (block.kind === 'subhead') body.push(para(block.text, { size: 22, bold: true, after: 80, box }));
    else if (block.kind === 'qlabel') body.push(para(block.text, { size: fontSize, bold: true, after: 80, box }));
    else if (block.kind === 'note') body.push(para(block.text, { size: 19, color: '555555', bold: true, before: Math.round(blockTwip * 0.7), after: Math.round(gapTwip * 0.8), box }));
    else if (block.kind === 'rule') body.push(para('', { after: 80, border: true }));
    else if (block.kind === 'table') body.push(tableXml(block.rows || [], pageSize[0] - margin * 2));
    else if (block.kind === 'answer') {
      for (let i = 0; i < (block.lines || 1); i++) body.push(ANSWER_LINE);
    } else if (block.kind === 'pagebreak') {
      body.push('<w:p><w:r><w:br w:type="page"/></w:r></w:p>');
    } else if (block.kind === 'image') {
      const bytes = media.get(block.media.name);
      if (!bytes) continue;
      const rid = 'rId' + (ridAt++);
      rels.push(`<Relationship Id="${rid}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/${block.media.name}"/>`);
      body.push(imageParagraph(rid, block.media.w || 600, block.media.h || 200, ++imgAt, contentEmu, { after: block.after ?? (block.note ? Math.round(gapTwip * 0.8) : gapTwip), box, full: !!block.full }));
    } else {
      body.push(para(block.text || '', { size: fontSize, after: block.after ?? 120, box }));
    }
  }
  const sect = `<w:sectPr><w:headerReference w:type="default" r:id="rIdHeader1"/><w:footerReference w:type="default" r:id="rIdFooter1"/>`
    + `<w:pgSz w:w="${pageSize[0]}" w:h="${pageSize[1]}"/>`
    + `<w:pgMar w:top="${margin}" w:right="${margin}" w:bottom="${margin}" w:left="${margin}" w:header="720" w:footer="720" w:gutter="0"/>`
    + `<w:docGrid w:linePitch="312"/></w:sectPr>`;
  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document ${W_NS} ${R_NS}><w:body>${body.join('')}${sect}</w:body></w:document>`;

  let headerRid = '';
  let headerRels = '';
  if (brand?.logo && media.has('__logo.png')) {
    headerRid = 'rIdLogo1';
    headerRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
      + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
      + `<Relationship Id="${headerRid}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/__logo.png"/>`
      + '</Relationships>';
  }
  const infoLines = (brand?.lines?.length ? brand.lines : [brand?.term, brand?.grade, brand?.region]).filter(Boolean);
  const infoCell = '<w:tc><w:tcPr><w:tcW w:w="' + Math.round(contentEmu / 635 * 0.72) + '" w:type="dxa"/></w:tcPr>'
    + infoLines.map(line => para(line, { align: 'right', after: 0, size: 18 })).join('') + '</w:tc>';
  const logoCell = headerRid
    ? '<w:tc><w:tcPr><w:tcW w:w="' + Math.round(contentEmu / 635 * 0.28) + '" w:type="dxa"/></w:tcPr>'
      + imageParagraph(headerRid, 600, 144, 9001, Math.round(contentEmu * 0.26), { before: 0, after: 0 }) + '</w:tc>'
    : '<w:tc><w:tcPr><w:tcW w:w="0" w:type="dxa"/></w:tcPr></w:tc>';
  const headerXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:hdr ${W_NS} ${R_NS}><w:tbl><w:tblPr><w:tblBorders><w:top w:val="nil"/><w:bottom w:val="nil"/><w:left w:val="nil"/><w:right w:val="nil"/><w:insideH w:val="nil"/><w:insideV w:val="nil"/></w:tblBorders></w:tblPr>`
    + '<w:tr>' + logoCell + infoCell + '</w:tr></w:tbl>' + para('', { after: 0 }) + '</w:hdr>';
  const footerXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:ftr ${W_NS}><w:p><w:pPr><w:jc w:val="right"/><w:spacing w:before="0" w:after="0"/></w:pPr>`
    + run(footer ? footer + '  ' : '', { size: 18, color: '7A7A7A' })
    + `<w:r><w:rPr><w:sz w:val="18"/><w:color w:val="7A7A7A"/></w:rPr><w:fldChar w:fldCharType="begin"/></w:r>`
    + `<w:r><w:rPr><w:sz w:val="18"/></w:rPr><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r>`
    + `<w:r><w:rPr><w:sz w:val="18"/></w:rPr><w:fldChar w:fldCharType="end"/></w:r></w:p></w:ftr>`;

  const docRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">`
    + `<Relationship Id="rIdHeader1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header1.xml"/>`
    + `<Relationship Id="rIdFooter1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>`
    + rels.join('') + `</Relationships>`;

  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Default Extension="png" ContentType="image/png"/>
<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
<Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/>
<Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>
</Types>`;

  const rootRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

  const files = [
    ['[Content_Types].xml', enc.encode(contentTypes)],
    ['_rels/.rels', enc.encode(rootRels)],
    ['word/document.xml', enc.encode(documentXml)],
    ['word/styles.xml', enc.encode(STYLES)],
    ['word/header1.xml', enc.encode(headerXml)],
    ...(headerRels ? [['word/_rels/header1.xml.rels', enc.encode(headerRels)]] : []),
    ['word/footer1.xml', enc.encode(footerXml)],
    ['word/_rels/document.xml.rels', enc.encode(docRels)]
  ];
  for (const [name, bytes] of media) files.push(['word/media/' + name, bytes]);
  return zipStore(files);
}

/** 读回 docx，产出可编辑块（只处理上面生成器产生的结构，够用且稳定） */
export async function blocksFromDocx(bytes) {
  const files = await zipRead(bytes);
  const xml = new TextDecoder().decode(files.get('word/document.xml') || new Uint8Array());
  const styleOf = p => (p.match(/<w:pStyle w:val="([^"]+)"/) || [])[1] || 'Normal';
  const blocks = [];
  const paragraphs = xml.split('<w:p>').slice(1);
  for (const chunk of paragraphs) {
    const p = chunk.split('</w:p>')[0];
    const style = styleOf(p);
    if (p.includes('<w:drawing>')) {
      const relId = (p.match(/r:embed="([^"]+)"/) || [])[1];
      const ext = p.match(/<wp:extent cx="(\d+)" cy="(\d+)"/);
      blocks.push({ kind: 'image', relId, w: ext ? Math.round(+ext[1] / 9525) : 600, h: ext ? Math.round(+ext[2] / 9525) : 200 });
      continue;
    }
    if (p.includes('<w:br w:type="page"/>')) { blocks.push({ kind: 'pagebreak' }); continue; }
    const text = [...p.matchAll(/<w:t[^>]*>([\s\S]*?)<\/w:t>/g)].map(m => m[1]).join('')
      .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
    if (!text.trim()) { if (p.includes('<w:pBdr>')) blocks.push({ kind: 'answer', lines: 1 }); continue; }
    const kind = style === 'Title' ? 'title' : style === 'Heading1' ? 'h1' : style === 'Heading2' ? 'h2' : style === 'Note' ? 'note' : 'text';
    blocks.push({ kind, text });
  }
  // 把图片 relId 换成实际媒体名，便于重新导出
  const relsXml = new TextDecoder().decode(files.get('word/_rels/document.xml.rels') || new Uint8Array());
  const relMap = new Map([...relsXml.matchAll(/Id="([^"]+)"[^>]*Target="media\/([^"]+)"/g)].map(m => [m[1], m[2]]));
  const media = new Map();
  for (const block of blocks) {
    if (block.kind !== 'image') continue;
    const name = relMap.get(block.relId);
    if (!name) continue;
    const data = files.get('word/media/' + name);
    if (data) media.set(name, data);
    block.media = { name, w: block.w, h: block.h };
  }
  return { blocks, media };
}
