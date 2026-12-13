// ml-crop.mjs —— 裁图整理：只留原稿正文，去掉页眉（品牌标识 / 学期年级 / 教研组）、页脚页码和四周白边。
// 服务端给的是「一道题 / 一段讲解」的区域截图，区域跨页时会把相邻页的页眉一起截进来（可能出现在图片中间），
// 所以这里按「整栏横线 + 稀疏上方小栏 + 上下留白」的页眉特征逐处识别并整段删除。
// Word 与 PDF 共用同一份结果，避免两处各裁一遍导致宽窄不一。

const INK = 214;   // 灰度低于它算「有内容」；原稿的浅灰横线在 200 上下
const PAD = 2;     // 裁切后留出的呼吸边

function toBytes(text) {
  const bin = atob(text);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function toBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || '').split(',')[1] || '');
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

function toBlob(canvas) {
  if (typeof canvas.convertToBlob === 'function') return canvas.convertToBlob({ type: 'image/png' });
  return new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
}

function surface(w, h) {
  if (typeof OffscreenCanvas === 'function') {
    const canvas = new OffscreenCanvas(w, h);
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (ctx) return { canvas, ctx };
  }
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return { canvas, ctx: canvas.getContext('2d', { willReadFrequently: true }) };
}

/** 每行的黑点分布：用来找内容边界、横线和页码。 */
function profile(data, w, h) {
  const rowInk = new Uint32Array(h);
  const rowL = new Int32Array(h).fill(w);
  const rowR = new Int32Array(h).fill(-1);
  for (let y = 0; y < h; y++) {
    const base = y * w * 4;
    for (let x = 0; x < w; x++) {
      const i = base + x * 4;
      if (data[i + 3] < 8) continue;
      const lum = (data[i] * 299 + data[i + 1] * 587 + data[i + 2] * 114) / 1000;
      if (lum >= INK) continue;
      rowInk[y]++;
      if (x < rowL[y]) rowL[y] = x;
      if (x > rowR[y]) rowR[y] = x;
    }
  }
  return { rowInk, rowL, rowR };
}

const isRule = (p, w, y) => p.rowInk[y] > w * 0.45 && p.rowR[y] - p.rowL[y] + 1 > w * 0.72;

/**
 * 页眉栏：横线之上是品牌标识 + 两三行小字（稀疏），再往上（或图片顶端）是留白。
 * 返回栏顶行号；不像页眉时返回 -1。
 */
function headerBandTop(p, w, h, ruleY) {
  let i = ruleY - 1, gap = 0;
  while (i >= 0 && !p.rowInk[i] && gap < 14) { gap++; i--; }
  if (gap < 2 || i < 0) return -1;            // 横线紧贴正文，不是页眉分隔线
  const bandEnd = i;
  let bandTop = i, miss = 0;
  for (let y = i - 1; y >= 0; y--) {
    if (p.rowInk[y]) { bandTop = y; miss = 0; }
    else if (++miss > 4) break;
  }
  const bandH = bandEnd - bandTop + 1;
  if (bandH < 18 || bandH > h * 0.36) return -1;   // 太薄像误判，太厚已经进了正文
  let white = 0;
  for (let y = bandTop - 1; y >= 0 && !p.rowInk[y] && white < 40; y--) white++;
  if (white < 8 && bandTop > 0) return -1;        // 页眉上面一定有页边留白
  let ink = 0;
  for (let y = bandTop; y <= bandEnd; y++) ink += p.rowInk[y];
  if (ink > bandH * w * 0.3) return -1;           // 页眉是稀疏的，密实的是正文或色块
  return bandTop;
}

/** 正文盒：先删页眉页脚，再收紧四周白边；没有正文时返回 null。 */
function contentBox(p, w, h) {
  let first = -1, last = -1;
  for (let y = 0; y < h; y++) {
    if (!p.rowInk[y]) continue;
    if (first < 0) first = y;
    last = y;
  }
  if (first < 0) return null;

  // 切掉所有页眉栏（含其下的整栏横线）
  const segments = [];
  let from = first;
  for (let y = first; y <= last; y++) {
    if (!isRule(p, w, y)) continue;
    const bandTop = headerBandTop(p, w, h, y);
    if (bandTop < 0) continue;
    if (bandTop > from) segments.push({ from, to: bandTop - 1 });
    from = y + 1;
    y += 1;
  }
  if (from <= last) segments.push({ from, to: last });

  // 最后一段的页脚页码（· 11 ·）：与正文隔开一段留白，又窄又矮
  const tail = segments[segments.length - 1];
  if (tail) {
    let bandTop = tail.to, gap = 0;
    for (let y = tail.to - 1; y >= tail.from; y--) {
      if (p.rowInk[y]) { bandTop = y; gap = 0; }
      else if (++gap > 3) break;
    }
    let white = 0;
    for (let y = bandTop - 1; y >= tail.from && !p.rowInk[y] && white < 40; y--) white++;
    let left = w, right = -1;
    for (let y = bandTop; y <= tail.to; y++) {
      if (!p.rowInk[y]) continue;
      if (p.rowL[y] < left) left = p.rowL[y];
      if (p.rowR[y] > right) right = p.rowR[y];
    }
    const bandH = tail.to - bandTop + 1;
    if (bandH <= h * 0.06 && right - left + 1 < w * 0.55 && white >= 8 && bandTop - tail.from > bandH) tail.to = bandTop - 1;
  }

  // 每一段各自收紧上下留白，丢掉空段
  const kept = [];
  for (const seg of segments) {
    let top = seg.from, bottom = seg.to;
    while (top <= bottom && !p.rowInk[top]) top++;
    while (bottom >= top && !p.rowInk[bottom]) bottom--;
    if (bottom - top < 4) continue;
    kept.push({ top, bottom });
  }
  if (!kept.length) return null;

  // 左右边界按所有段一起算，段落之间才能对齐
  let left = w, right = -1;
  for (const seg of kept) {
    for (let y = seg.top; y <= seg.bottom; y++) {
      if (p.rowL[y] < left) left = p.rowL[y];
      if (p.rowR[y] > right) right = p.rowR[y];
    }
  }
  if (right - left < w * 0.7) { left = 0; right = w - 1; }   // 内容太窄时不横向裁，免得放大成大字报
  const x = Math.max(0, left - PAD);
  const cw = Math.min(w, right + 1 + PAD) - x;
  const rows = kept.map(seg => ({ y: Math.max(0, seg.top - PAD), h: Math.min(h, seg.bottom + 1 + PAD) - Math.max(0, seg.top - PAD) }));
  const ch = rows.reduce((n, r) => n + r.h, 0);
  return { x, w: cw, h: ch, rows };
}

/**
 * 整理一张裁图：去掉页眉、页脚、白边（页眉在图片中间时按段拼接保留正文）。
 * shot: {b64, w, h, type?}；返回整理后的同构对象，或 {empty:true}（只剩页眉，没有正文）。
 */
export async function tidyShot(shot) {
  if (!shot?.b64) return shot;
  let bitmap = null;
  try {
    bitmap = await createImageBitmap(new Blob([toBytes(shot.b64)], { type: shot.type || 'image/png' }));
    const src = surface(bitmap.width, bitmap.height);
    if (!src.ctx) return shot;
    src.ctx.drawImage(bitmap, 0, 0);
    const data = src.ctx.getImageData(0, 0, bitmap.width, bitmap.height).data;
    const box = contentBox(profile(data, bitmap.width, bitmap.height), bitmap.width, bitmap.height);
    if (!box) return { empty: true };
    const one = box.rows.length === 1 && box.rows[0].y === 0 && box.rows[0].h === bitmap.height;
    if (one && box.x === 0 && box.w === bitmap.width) return shot;
    const out = surface(box.w, box.h);
    if (!out.ctx) return shot;
    let y = 0;
    for (const row of box.rows) {
      out.ctx.drawImage(src.canvas, box.x, row.y, box.w, row.h, 0, y, box.w, row.h);
      y += row.h;
    }
    const blob = await toBlob(out.canvas);
    if (!blob) return shot;
    return { b64: await toBase64(blob), w: box.w, h: box.h, type: 'image/png', trimmed: true };
  } catch {
    return shot;
  } finally {
    bitmap?.close?.();
  }
}
