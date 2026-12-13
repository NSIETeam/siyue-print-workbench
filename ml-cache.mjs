// ml-cache.mjs —— 讲义库的浏览器本地计算层
// 目标：把「重复读取」「筛选取数」「候选检索」三件事从服务端搬到使用者电脑上。
// 服务端只保留它独有的能力：题库知识点语义匹配（p: 题库不对前端开放批量接口）。
const DB_NAME = 'siyue-ml-cache';
const DB_VERSION = 1;
const STORE_KV = 'kv';
const STORE_POOL = 'pool';

// 结构版本号：讲义库的数据结构或本地算法改动时 +1，旧缓存自动失效。
export const LOCAL_VERSION = 'ml1';

let dbPromise = null;
function openDb() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') return reject(Error('no-idb'));
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_KV)) db.createObjectStore(STORE_KV, {keyPath: 'k'});
      if (!db.objectStoreNames.contains(STORE_POOL)) db.createObjectStore(STORE_POOL, {keyPath: 'id'});
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || Error('idb-open-failed'));
  }).catch(error => {dbPromise = null; throw error;});
  return dbPromise;
}

function run(store, mode, fn) {
  return openDb().then(db => new Promise((resolve, reject) => {
    const tx = db.transaction(store, mode);
    const request = fn(tx.objectStore(store));
    tx.onerror = () => reject(tx.error);
    if (request) {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    } else tx.oncomplete = () => resolve(undefined);
  }));
}

// ---------- 键值缓存 ----------
export async function kvGet(key, maxAge) {
  try {
    const row = await run(STORE_KV, 'readonly', store => store.get(key));
    if (!row || row.v !== LOCAL_VERSION) return null;
    if (maxAge && Date.now() - (row.at || 0) > maxAge) return null;
    return {value: row.value, at: row.at || 0, stale: maxAge ? false : false};
  } catch { return null; }
}

export async function kvSet(key, value) {
  try { await run(STORE_KV, 'readwrite', store => store.put({k: key, v: LOCAL_VERSION, at: Date.now(), value})); }
  catch { /* 存储不可用时静默降级，功能仍可用 */ }
}

export async function kvDel(key) {
  try { await run(STORE_KV, 'readwrite', store => store.delete(key)); } catch {}
}

// 先读本地、本地没有再问服务端；本地有就直接返回，不产生任何请求。
// onStale：本地命中但超过保鲜期时的可选回调（用于后台校验，不影响首屏）。
export async function cachedJson(key, freshMs, load) {
  const hit = await kvGet(key, freshMs);
  if (hit) return {value: hit.value, local: true};
  const value = await load();
  await kvSet(key, value);
  return {value, local: false};
}

// ---------- 本地题池 ----------
// 每次服务端返回候选题后沉淀到这里；越用越全，之后同类检索不再回到服务端。
const pool = new Map();
let poolLoaded = false;
let poolLoading = null;
let index = null;          // 倒排索引（内存，懒构建）
let dirty = true;

export async function poolLoad() {
  if (poolLoaded) return pool;
  if (poolLoading) return poolLoading;
  poolLoading = (async () => {
    try {
      const rows = await run(STORE_POOL, 'readonly', store => store.getAll());
      for (const row of rows || []) if (row && row.id) pool.set(row.id, row);
    } catch {}
    poolLoaded = true; dirty = true;
    return pool;
  })();
  return poolLoading;
}

export function poolSize() { return pool.size; }
export function poolReady() { return poolLoaded; }

export async function poolUpsert(items) {
  if (!Array.isArray(items) || !items.length) return;
  await poolLoad();
  const rows = [];
  for (const item of items) {
    if (!item || !item.id) continue;
    const text = String(item.text || '').trim();
    if (!text) continue;
    const row = {
      id: item.id, revision: item.revision || '', label: item.label || '', text,
      kp: Array.isArray(item.knowledgePoints) ? item.knowledgePoints.slice(0, 8) : [],
      difficulty: item.difficulty || '', difficultySource: item.difficultySource || '',
      regions: Array.isArray(item.regions) ? item.regions : (item.region ? [item.region] : []),
      grades: Array.isArray(item.grades) ? item.grades : (item.grade ? [item.grade] : []),
      source: item.source || '', provenance: item.provenance || '',
      previewPath: item.previewPath || '', originalImagePath: item.originalImagePath || '',
      reference: item.reference || null, review: !!item.review,
      seenAt: Date.now(),
    };
    const previous = pool.get(row.id);
    if (previous && previous.revision === row.revision && previous.text === row.text) continue;
    pool.set(row.id, row); rows.push(row);
  }
  if (!rows.length) return;
  dirty = true;
  try { await run(STORE_POOL, 'readwrite', store => { for (const row of rows) store.put(row); }); } catch {}
}

// 中文按二元组切分，字母数字按词切分；对短题干足够稳，且不需要分词词表。
function tokens(text) {
  const flat = String(text || '').replace(/\s+/g, '');
  const out = new Array(Math.max(flat.length - 1, 0));
  for (let i = 0; i < flat.length - 1; i++) out[i] = flat.slice(i, i + 2);
  const words = String(text || '').match(/[a-zA-Z]+|\d+/g);
  if (words) out.push(...words);
  return out;
}

function buildIndex() {
  const docs = new Map(), postings = new Map(), idf = new Map();
  let total = 0;
  for (const [id, row] of pool) {
    const list = tokens(row.text);
    if (!list.length) continue;
    const tf = new Map();
    for (const token of list) tf.set(token, (tf.get(token) || 0) + 1);
    docs.set(id, {tf, len: list.length});
    total += list.length;
    for (const [token, freq] of tf) {
      let bucket = postings.get(token);
      if (!bucket) postings.set(token, bucket = []);
      bucket.push([id, freq]);
    }
  }
  for (const [token, bucket] of postings) {
    const value = Math.log(1 + (docs.size - bucket.length + 0.5) / (bucket.length + 0.5));
    if (value > 0) idf.set(token, value);
  }
  index = {docs, postings, idf, avg: total / Math.max(docs.size, 1)};
  dirty = false;
}

function bm25(target) {
  if (dirty || !index) buildIndex();
  const {docs, postings, idf, avg} = index;
  const base = docs.get(target);
  if (!base) return new Map();
  const K1 = 1.4, B = 0.75;
  const acc = new Map();
  for (const [token, count] of base.tf) {
    const weight = idf.get(token);
    if (!weight) continue;
    const bucket = postings.get(token);
    if (!bucket) continue;
    for (const [other, freq] of bucket) {
      if (other === target) continue;
      const doc = docs.get(other);
      if (!doc) continue;
      const gain = weight * (freq * (K1 + 1)) / (freq + K1 * (1 - B + B * base.len / avg)) * count;
      acc.set(other, (acc.get(other) || 0) + gain);
    }
  }
  return acc;
}

const byScore = (a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1);

// 以某道本地题池里的题为基准，找相似题；纯本地计算，毫秒级。
export function poolSimilar(originalId, options = {}) {
  if (dirty) buildIndex();
  const {exclude = new Set(), grade = '', region = '', difficulty = '', limit = 20, minScore = 0.8} = options;
  const base = pool.get(originalId);
  if (!base) return [];
  const scored = bm25(originalId);
  const rows = [];
  for (const [id, score] of scored) {
    if (exclude.has(id)) continue;
    const row = pool.get(id);
    if (!row) continue;
    if (difficulty && row.difficulty && row.difficulty !== difficulty) continue;
    if (region && row.regions.length && !row.regions.includes(region)) continue;
    if (grade && row.grades.length && !row.grades.includes(grade) && score < 3) continue;
    const bonus = (grade && row.grades.includes(grade) ? 0.9 : 0) + (region && row.regions.includes(region) ? 0.4 : 0);
    const total = score + bonus;
    if (total < minScore) continue;
    rows.push([id, total]);
  }
  rows.sort(byScore);
  return rows.slice(0, limit).map(([id, score]) => ({row: pool.get(id), score: Math.round(score * 100) / 100}));
}

// 关键词检索：本地题池里按题干找题，用于筛选框的即时检索。
export function poolSearch(query, options = {}) {
  const {exclude = new Set(), limit = 24, grade = '', region = '', difficulty = ''} = options;
  const kw = String(query || '').trim().toLowerCase();
  if (!kw) return [];
  if (dirty) buildIndex();
  const rows = [];
  for (const [id, row] of pool) {
    if (exclude.has(id)) continue;
    if (difficulty && row.difficulty && row.difficulty !== difficulty) continue;
    if (region && row.regions.length && !row.regions.includes(region)) continue;
    if (grade && row.grades.length && !row.grades.includes(grade)) continue;
    const hay = (row.text + ' ' + row.label + ' ' + row.kp.join(' ')).toLowerCase();
    if (!hay.includes(kw)) continue;
    const at = hay.indexOf(kw);
    rows.push({row, at});
  }
  rows.sort((a, b) => (a.row.text.length - b.row.text.length) || (a.at - b.at));
  return rows.slice(0, limit).map(x => x.row);
}

// 把本地题池的一行还原成候选卡片需要的结构，使两种来源可以同屏混排。
export function poolAsCandidate(row, reasons) {
  return {
    id: row.id, revision: row.revision, label: row.label, text: row.text,
    hasPreview: !!row.previewPath, previewPath: row.previewPath,
    reference: row.reference, knowledgePoints: row.kp, reasons: reasons || [],
    difficulty: row.difficulty, difficultySource: row.difficultySource || '本地题池',
    regions: row.regions, grades: row.grades, region: (row.regions || [])[0] || '', grade: (row.grades || [])[0] || '',
    source: row.source, provenance: row.provenance, review: row.review,
    originalImagePath: row.originalImagePath, local: true,
  };
}
