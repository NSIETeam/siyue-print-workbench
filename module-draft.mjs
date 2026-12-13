const url = '/module-library/draft';
const sessions = new Map();
const defaults = () => ({ title:'', purpose:'auto', handoutTemplate:'standard', questionTemplate:'example', edition:'student', modules:[], directoryOrders:[] });

function read(store, key) {
  try { return JSON.parse(store.getItem(key)); } catch { return null; }
}
const refs = rows => (rows || []).map(({id,revision}) => ({id,revision}));
export function numberingFields(module) {
  const numbers = module.numberOverrides;
  if (!numbers?.some(value => value?.trim())) return {};
  return {numberOverrides:module.questions.map((_,index) => numbers[index]?.trim() || '')};
}

export function automaticPaperTitle(modules) {
  const topics = new Set();
  for (const module of modules) {
    if (module.unavailable) continue;
    const name = (module.title || '').replace(/^(?:模块|板块)\s*[一二三四五六七八九十百\d]+\s*[·：:、.．—-]?\s*/, '').trim();
    const lecture = (module.lecture || '').replace(/^第\s*[一二三四五六七八九十百\d]+\s*讲\s*[·：:、.．—-]?\s*/, '').trim();
    const title = name && !/^(?:例题|例题精讲|练习|随堂练习|课堂练习|知识讲解|基础训练|限时训练)$/.test(name) ? name : lecture || name || module.bookTitle;
    if (title) topics.add(title);
    for (const [slot,question] of module.questions.entries()) {
      if (!module.originals?.[slot] || module.originals[slot].id === question.id) continue;
      for (const topic of (question.matchedTopic || '').split('、').filter(Boolean)) if (!title?.includes(topic)) topics.add(topic);
    }
  }
  if (!topics.size) return '自编讲义';
  const names = [...topics].slice(0,3).join('、');
  const suffix = (topics.size > 3 ? '等' + topics.size + '个主题' : '') + (/讲义$/.test(names) && topics.size <= 3 ? '' : '讲义');
  return names.slice(0,120-suffix.length).replace(/[\uD800-\uDBFF]$/,'') + suffix;
}
function serialize(draft) {
  const matchedTopics = draft.modules.flatMap(m => m.questions.flatMap((q,slot) => q.matchedTopic ?
    [{bookId:m.bookId,moduleId:m.id,slot,id:q.id,revision:q.revision,topic:q.matchedTopic}] : []));
  return {
    title:draft.title, purpose:draft.purpose, handoutTemplate:draft.handoutTemplate, questionTemplate:draft.questionTemplate, edition:draft.edition || 'student',
    requestId:draft.requestId || null, documentId:draft.documentId || null, orderBeforeSort:draft.orderBeforeSort || null,
    directoryOrders:draft.directoryOrders?.length ? draft.directoryOrders : undefined,
    matchedTopics:matchedTopics.length ? matchedTopics : undefined,
    modules:draft.modules.map(m => ({bookId:m.bookId,moduleId:m.id,originals:refs(m.originals),
      questions:refs(m.questions),noteOriginals:m.noteOriginals ? refs(m.noteOriginals) : null,...numberingFields(m)}))
  };
}

async function hydrate(api, state) {
  if (!state) return defaults();
  const resolved = state.modules.length ? await api(url + '/restore','POST',state) : [];
  const topics = new Map((state.matchedTopics || []).map(h=>[JSON.stringify([h.bookId,h.moduleId,h.slot,h.id,h.revision]),h.topic]));
  const modules = state.modules.map((pick,index) => {
    const row = resolved[index];
    const keys = {bookId:pick.bookId,id:pick.moduleId,originals:pick.originals,noteOriginals:pick.noteOriginals,...numberingFields(pick)};
    if (row.unavailable) return {...keys, title:'来源已更新或无权查看的模块',unavailable:true,
      bookTitle:'请移除此项，再从可见讲义中选入',questions:pick.questions,notes:[],noteRows:[]};
    return {...row.module,...keys,bookTitle:row.bookTitle,lecture:formatLecture(row.lecture),lectureOrder:row.lectureOrder,
      moduleOrder:row.moduleOrder,questions:row.questions.map((q,i)=>{
        const matchedTopic = topics.get(JSON.stringify([pick.bookId,pick.moduleId,i,q.id,q.revision]));
        return matchedTopic ? {...q,matchedTopic} : q;
      }),sourceQuestions:row.module.questions};
  });
  return {...defaults(),...state,edition:state.edition || 'student',modules};
}

export function formatLecture(lecture) {
  if (!lecture) return '';
  if (!lecture.sequence || /^第\s*[0-9０-９一二三四五六七八九十百千万零〇两]+\s*(讲|节|课)/.test(lecture.title)) return lecture.title;
  return '第' + lecture.sequence + '讲 · ' + lecture.title;
}

export function moduleDraftSession(actor, api, isCurrentActor) {
  if (sessions.has(actor)) return sessions.get(actor);
  const prefix = 'siyue-module-pending-v2:' + actor + ':';
  const tabKey = 'siyue-module-editor:' + actor;
  const legacyKey = 'siyue-module-draft-v1:' + actor;
  const writer = crypto.randomUUID();
  let previousWriter = '';
  try {
    previousWriter = sessionStorage.getItem(tabKey) || '';
    sessionStorage.setItem(tabKey, writer);
  } catch {}
  const key = prefix + writer;
  let pending = null, conflict = null, issue = '', localError = false, inFlight = null, revision = 0, loaded = false;
  let notify = () => {}, available = [], sequence = 0, openId = 0, savedChangeId = null;
  function storePending() {
    try {
      if (pending) localStorage.setItem(key, JSON.stringify(pending));
      else localStorage.removeItem(key);
      localError = false;
    } catch { localError = true; }
    notify();
  }
  function refreshCopies(changeId = savedChangeId) {
    savedChangeId = changeId;
    try {
      available = Object.keys(localStorage).filter(k => k.startsWith(prefix) && k !== key)
        .map(k => ({key:k,entry:read(localStorage,k)})).filter(x => x.entry?.state?.modules && x.entry.changeId !== changeId)
        .sort((a,b) => (b.entry.time || 0) - (a.entry.time || 0));
    } catch { available = []; }
  }
  globalThis.addEventListener?.('storage', event => {
    if (!loaded || !isCurrentActor() || (event.key !== null && !event.key.startsWith(prefix))) return;
    refreshCopies(); notify();
  });
  function adopt(copy) {
    return {...copy.entry, recoveryKey:copy.key, recoveryId:copy.entry.changeId};
  }
  function journal() {
    const previous = available.find(copy => copy.key === prefix + previousWriter);
    if (previous) return adopt(previous);
    const legacy = read(sessionStorage,legacyKey);
    if (legacy?.modules?.length || legacy?.title) return {revision:0,changeId:crypto.randomUUID(),state:serialize({...defaults(),...legacy})};
    return null;
  }
  function release(entry) {
    // Remove only the specific recovered operation, never a newer edit made by that tab.
    if (entry?.recoveryKey?.startsWith(prefix) && read(localStorage,entry.recoveryKey)?.changeId === entry.recoveryId)
      try { localStorage.removeItem(entry.recoveryKey); } catch {}
    try { sessionStorage.removeItem(legacyKey); } catch {}
  }
  async function flush() {
    if (inFlight || conflict || !pending || !isCurrentActor()) return inFlight;
    const sent = pending;
    inFlight = (async () => {
      try {
        const version = await api(url, 'PUT', {revision:sent.revision, changeId:sent.changeId, draft:sent.state});
        revision = version.revision;
        release(sent);
        refreshCopies(sent.changeId);
        if (pending === sent) pending = null;
        else if (pending) pending = {...pending, revision};
        issue = '';
      } catch (error) {
        issue = error.message || '草稿同步失败';
        if (error.status === 409 && isCurrentActor()) {
          conflict = {revision:null, draft:null};
          try { conflict = await api(url); } catch {}
        }
      } finally {
        inFlight = null; storePending();
        if (pending && !issue && !conflict) void flush();
      }
    })();
    return inFlight;
  }
  const session = {
    draft:defaults(),
    get status() {
      if (conflict) return {type:'conflict',message:'另一页面已更新草稿。' +
        (conflict.draft ? '已保存「' + (conflict.draft.title || '自编讲义') + '」，共 ' + conflict.draft.modules.length + ' 个模块。' : '')};
      if (issue) return {type:'retry',message:localError ? '草稿未能同步，浏览器也无法保留恢复副本。' : '草稿尚未同步，已保留本页修改。'};
      if (pending) return {type:'saving',message:'正在保存草稿…'};
      if (available.length) return {type:'recover',message:'此浏览器有尚未同步的草稿副本。',
        copies:available.map(copy => ({id:copy.entry.changeId,title:copy.entry.state.title || '自编讲义',
          count:copy.entry.state.modules.length}))};
      return {type:'saved',message:revision ? '草稿已保存到教师账号' : ''};
    },
    listen(fn) { notify = fn; fn(); },
    async open() {
      const opening = ++openId, initial = sequence;
      if (inFlight) await inFlight;
      if (opening !== openId || !isCurrentActor()) throw Error('stale-view');
      const remote = await api(url);
      if (opening !== openId || !isCurrentActor()) throw Error('stale-view');
      if (initial !== sequence) return session.open();
      refreshCopies(remote.changeId);
      const unsaved = pending || (!loaded && journal());
      const usePending = unsaved && unsaved.changeId !== remote.changeId;
      const hydrated = await hydrate(api,usePending ? unsaved.state : remote.draft);
      if (opening !== openId || !isCurrentActor()) throw Error('stale-view');
      if (initial !== sequence) return session.open();
      if (usePending) {
        pending = unsaved;
        conflict = unsaved.revision !== remote.revision ? remote : null;
      } else {
        release(unsaved); refreshCopies(remote.changeId); pending = conflict = null;
      }
      Object.assign(session.draft,defaults(),{documentId:null,requestId:null,orderBeforeSort:null},hydrated);
      revision = remote.revision; loaded = true;
      storePending();
      if (pending && !conflict) void flush();
      return session.draft;
    },
    save() {
      sequence++;
      pending = {...pending,revision:pending?.revision ?? revision,changeId:crypto.randomUUID(),time:Date.now(),state:serialize(session.draft)};
      issue = ''; storePending();
      // Start immediately on structural edits; coalesce additional changes while a write is in flight.
      void flush();
    },
    async resolve(action, id) {
      const opening = ++openId, initial = sequence;
      function checkChoice() {
        if (opening !== openId || !isCurrentActor()) throw Error('stale-view');
        if (initial !== sequence) throw Error('载入期间有新的编辑，已保留本页修改。');
      }
      if (inFlight) await inFlight;
      checkChoice();
      if (action === 'recover' && !pending) {
        const remote = await api(url);
        checkChoice(); refreshCopies(remote.changeId);
        const copy = available.find(item => item.entry.changeId === id);
        if (copy) {
          const restored = await hydrate(api,copy.entry.state);
          checkChoice();
          refreshCopies();
          if (!available.some(item => item.key === copy.key && item.entry.changeId === id)) {
            notify(); throw Error('这份恢复副本刚刚已更新，请重新选择。');
          }
          Object.assign(session.draft,defaults(),{documentId:null,requestId:null,orderBeforeSort:null},restored);
          pending = adopt(copy); conflict = remote; revision = remote.revision;
        }
      } else if (action === 'retry') {
        if (conflict) { const remote = await api(url); checkChoice(); conflict = remote; refreshCopies(remote.changeId); }
        else { issue = ''; await flush(); }
      } else if (action === 'remote') {
        const remote = await api(url);
        checkChoice();
        const next = await hydrate(api,remote.draft);
        checkChoice();
        release(pending);
        Object.assign(session.draft,defaults(),{documentId:null,requestId:null,orderBeforeSort:null},next);
        pending = conflict = null; issue = ''; revision = remote.revision; refreshCopies(remote.changeId);
      } else if (action === 'local' && pending && conflict) {
        if (conflict.revision === null) { const remote = await api(url); checkChoice(); conflict = remote; refreshCopies(remote.changeId); notify(); return; }
        revision = conflict.revision;
        pending = {...pending,revision,changeId:crypto.randomUUID()};
        conflict = null; issue = ''; storePending(); await flush();
      }
      storePending();
      return session.draft;
    }
  };
  sessions.set(actor,session);
  return session;
}
