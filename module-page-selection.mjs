// Coordinates are fractions of the displayed, rotated PDF crop box.
function rectangles(values) {
  if (!Array.isArray(values)) return [];
  return values.filter(r => r && [r.x,r.y,r.width,r.height].every(Number.isFinite) &&
    r.x >= 0 && r.y >= 0 && r.width > 0 && r.height > 0 && r.x + r.width <= 1.00001 && r.y + r.height <= 1.00001);
}

const make = (name, cls, text) => {
  const el = document.createElement(name);
  if (cls) el.className = cls;
  if (text) el.textContent = text;
  return el;
};

export function pageSelection({mount,toolbarHost,version,load,unavailableReason,resolve,select,leave,isCurrent}) {
  const menu = make('div','ml-page-pick-tools');
  const message = make('span','ml-page-pick-message');
  message.setAttribute('role','status');
  const tools = make('div','ml-page-pick-actions');
  menu.append(message,tools);
  const pages = new Map(), cache = new Map(), requests = new Map();
  const failedPages = new Set();
  let page = 0, chosenModule = '', chosenQuestion = '', stopped = false, pendingFocus = null, staleVersion = false;
  const staleNotice = '原件版本已更新，请重新打开讲义。';

  function button(label, action) {
    const el = make('button','',label);
    el.type = 'button';
    el.addEventListener('click',action);
    return el;
  }
  function current() { return !stopped && mount.isConnected && isCurrent(); }
  function activeModule(entry) {
    return entry?.number === page ? entry.modules?.find(m => m.key === chosenModule) : null;
  }
  function options(entry) {
    const active = activeModule(entry);
    return [...(active?.questions || []).map(item => ({kind:'question',item})),
      ...(entry?.modules || []).filter(m => m !== active).map(item => ({kind:'module',item}))];
  }
  function focusItem(kind,id,reveal = false) {
    const buttons = [...(pages.get(page)?.layer?.querySelectorAll('button') || [])];
    const chosen = buttons.find(b => b.dataset.regionKind === kind && b.dataset.regionId === id) || buttons[0];
    if (!chosen) return;
    chosen.focus({preventScroll:true});
    if (reveal) {
      const r = chosen.getBoundingClientRect(), frame = mount.querySelector('.book-reader-viewport').getBoundingClientRect();
      if (r.bottom <= Math.max(0,frame.top) || r.top >= Math.min(window.innerHeight,frame.bottom)) chosen.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
    }
  }
  function clearSelection() { chosenModule = chosenQuestion = ''; leave(); }
  function reset() {
    const before = chosenModule;
    clearSelection();
    paintLayer(pages.get(page));
    paintMenu();
    focusItem('module',before);
  }
  function activate(entry,kind,item,event) {
    if (!current() || pages.get(entry.number) !== entry || !entry.sheet.isConnected) return;
    if (page !== entry.number) begin(entry.number);
    const keyboard = event.detail === 0;
    if (kind === 'module') {
      chosenModule = item.key; chosenQuestion = '';
      leave(); paintLayer(entry); paintMenu();
      if (keyboard) {
        if (item.questions.length) focusItem('question',item.questions[0].id);
        else tools.querySelector('button')?.focus({preventScroll:true});
      }
      return;
    }
    const active = activeModule(entry);
    if (!active?.questions.includes(item)) return;
    chosenQuestion = item.id;
    for (const host of [entry.layer,tools]) {
      for (const b of host?.querySelectorAll('[data-region-kind="question"]') || []) b.setAttribute('aria-pressed',String(b.dataset.regionId === item.id));
    }
    const list = tools.querySelector('details');
    if (list) list.open = false;
    if (keyboard) focusItem(kind,item.id);
    select(active,item);
  }
  function itemButton(entry,kind,item,text) {
    const el = button(text,event => activate(entry,kind,item,event));
    el.dataset.regionKind = kind;
    el.dataset.regionId = kind === 'question' ? item.id : item.key;
    if (kind === 'question') el.setAttribute('aria-pressed',String(chosenQuestion === item.id && page === entry.number));
    return el;
  }
  function paintMenu() {
    if (!current()) return;
    if (!menu.isConnected) (toolbarHost || mount).querySelector('.book-reader-toolbar')?.append(menu);
    const entry = pages.get(page), active = activeModule(entry);
    const items = options(entry);
    const note = staleVersion ? staleNotice : !load ? (unavailableReason || '该原件暂无已核对的选题位置。') :
      failedPages.has(page) ? '本页暂不能选题。' : entry?.error || (!entry?.modules ? '正在核对本页可选位置…' : active ?
        (active.questions.length ? '已选「'+active.title+'」，点题目查看相似题。' : '本页已定位「'+active.title+'」，其中暂无可换题的已核定位。') :
        (items.length ? '点原稿中的模块，再点一道题查看相似题。' : '本页暂无已核对的模块位置。'));
    message.classList.toggle('ml-empty',!!(staleVersion || !load || failedPages.has(page) || entry?.error || entry?.modules && !(active ? active.questions.length : items.length)));
    message.textContent = menu.title = note;
    tools.replaceChildren();
    if (staleVersion || !load || failedPages.has(page)) return;
    if (entry?.error) { tools.append(button('重试定位',() => void loadEntry(entry))); return; }
    if (!entry?.modules) return;
    if (active) {
      const resetButton = button('重选',reset);
      resetButton.setAttribute('aria-label','重选模块'); tools.append(resetButton);
    }
    if (!items.length) return;
    const list = make('details','ml-pick-options');
    list.append(make('summary','',(active ? active.questions.length ? '选题' : '切换模块' : '点模块选题')+'（'+items.length+'）'));
    const choices = make('div','ml-pick-option-list');
    choices.append(make('p','ml-pick-help',note));
    for (const {item,kind} of items) {
      const name = kind === 'question' ? item.label || '题目' : item.title;
      choices.append(itemButton(entry,kind,item,kind === 'module' && active ? '切换到「'+name+'」' : name));
    }
    list.append(choices); tools.append(list);
  }
  function paintLayer(entry) {
    if (!entry) return;
    entry.layer?.remove(); entry.layer = null;
    if (!current() || staleVersion || !entry.sheet.isConnected || !entry.modules?.length) return;
    const active = activeModule(entry), layer = make('div','ml-pdf-region-layer');
    layer.setAttribute('role','group'); layer.setAttribute('aria-label',active ? '原页上的题目' : '原页上的模块');
    const position = (el,r) => Object.assign(el.style,{
      left:(100*r.x)+'%',top:(100*r.y)+'%',width:(100*r.width)+'%',height:(100*r.height)+'%'
    });
    for (const rect of active?.rects || []) {
      const boundary = make('span','ml-region-boundary'); boundary.setAttribute('aria-hidden','true');
      position(boundary,rect); layer.append(boundary);
    }
    for (const {item,kind} of options(entry)) {
      const isQuestion = kind === 'question';
      const label = isQuestion ? (item.label || '题目')+'，查看相似题' : '选择模块「'+item.title+'」';
      for (const [i,r] of item.rects.entries()) {
        const hit = itemButton(entry,kind,item,'');
        hit.className = 'ml-region-hit ml-region-'+kind; hit.title = label; hit.setAttribute('aria-label',label);
        hit.addEventListener('keydown',ev => {
          if (!['Enter',' '].includes(ev.key)) return;
          ev.preventDefault();
          if (!ev.repeat) hit.click();
        });
        if (i) hit.tabIndex = -1;
        hit.style.zIndex = String((isQuestion ? 110 : 2) + Math.floor(100*(1-Math.min(1,r.width*r.height))));
        position(hit,r); layer.append(hit);
      }
    }
    layer.addEventListener('keydown',ev => {
      if (ev.key === 'Escape' && active) { ev.preventDefault(); ev.stopPropagation(); reset(); }
    });
    entry.sheet.append(layer); entry.layer = layer;
  }
  function begin(next) {
    if (stopped) return;
    if (next !== page) {
      const previous = pages.get(page), selected = !!chosenModule;
      page = next; pendingFocus = null;
      if (selected) { clearSelection(); paintLayer(previous); }
    }
    // Keep the newly active page's existing buttons mounted between pointerdown and click.
    paintMenu();
  }
  async function readModules(number) {
    const result = await load(number);
    if (result?.sourceVersion !== version || result.page !== number || !Array.isArray(result.modules))
      throw Object.assign(Error('原件版本或页码已变，请重新打开讲义。'),{status:409});
    const modules = [];
    for (const m of result.modules) {
      const key = m.sourceSectionId || m.moduleId;
      if (!key) continue;
      const questions = [];
      for (const q of m.questions || []) {
        const rects = rectangles(q.rects);
        if (rects.length && resolve(m,q)) questions.push({...q,rects});
      }
      const bounds = rectangles(m.rects);
      const rects = bounds.length ? bounds : questions.flatMap(q => q.rects);
      if (rects.length) modules.push({...m,key,title:m.title || '讲义模块',questions,rects});
    }
    return modules;
  }
  async function loadEntry(entry) {
    if (!load || staleVersion || !current()) return;
    entry.error = '';
    if (entry.number === page) paintMenu();
    try {
      let modules = cache.get(entry.number);
      if (!modules) {
        let request = requests.get(entry.number);
        if (!request) {
          request = readModules(entry.number).finally(() => requests.delete(entry.number));
          requests.set(entry.number,request);
        }
        modules = await request;
      }
      if (!current() || staleVersion || pages.get(entry.number) !== entry || !entry.sheet.isConnected) return;
      if (!cache.has(entry.number)) {
        cache.set(entry.number,modules);
        if (cache.size > 12) cache.delete(cache.keys().next().value);
      }
      entry.modules = modules;
      if (entry.number === page && chosenModule && !activeModule(entry)) clearSelection();
      paintLayer(entry);
      if (entry.number === page) {
        paintMenu();
        if (pendingFocus && (document.activeElement === document.body || document.activeElement === mount)) focusItem(pendingFocus.kind,pendingFocus.id);
        pendingFocus = null;
      }
    } catch (err) {
      if (!current() || pages.get(entry.number) !== entry) return;
      if (err.status === 409) {
        staleVersion = true; cache.clear(); clearSelection();
        for (const item of pages.values()) paintLayer(item);
        paintMenu();
      } else {
        entry.error = err.message || '本页选题位置读取失败。';
        if (entry.number === page) { clearSelection(); paintMenu(); }
      }
    }
  }
  function unpaint(number,sheet) {
    const entry = pages.get(number);
    if (!entry || entry.sheet !== sheet) return;
    const focused = document.activeElement;
    if (number === page && entry.layer?.contains(focused) && focused?.dataset.regionKind)
      pendingFocus = {kind:focused.dataset.regionKind,id:focused.dataset.regionId};
    entry.layer?.remove(); pages.delete(number);
  }
  function painted(number,sheet) {
    if (!current() || !sheet.isConnected) return;
    failedPages.delete(number);
    const previous = pages.get(number);
    if (previous?.sheet === sheet) return;
    if (previous) unpaint(number,previous.sheet);
    const entry = {number,sheet,layer:null,modules:null,error:''};
    pages.set(number,entry);
    return loadEntry(entry);
  }
  function clearPages() {
    for (const entry of pages.values()) entry.layer?.remove();
    pages.clear(); failedPages.clear(); pendingFocus = null;
  }
  return {begin,painted,unpaint,focusQuestion:() => focusItem('question',chosenQuestion,true),
    unavailable(number = page) {
      failedPages.add(number);
      const entry = pages.get(number);
      if (entry) unpaint(number,entry.sheet);
      if (number === page) { clearSelection(); paintMenu(); }
    },
    dispose() { if (stopped) return; stopped=true; clearSelection(); clearPages(); cache.clear(); menu.remove(); }
  };
}
