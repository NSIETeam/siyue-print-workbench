// Printed locations belong to the source PDF. Saved keys describe only an actor's arrangement.
function signature(text) {
  let a = 0x811c9dc5, b = 5381;
  for (const char of String(text || '')) {
    const c = char.codePointAt(0);
    a = Math.imul(a ^ c,0x01000193);
    b = Math.imul(b,33) ^ c;
  }
  return (a>>>0).toString(36) + '-' + (b>>>0).toString(36);
}
export const chapterKey = chapter => chapter.lesson?.id ? 'lesson:'+chapter.lesson.id :
  'chapter:'+ [chapter.sequence || 0,chapter.startPage || 0,signature(chapter.title)].join(':');
export const partKey = (part,index,parts) => {
  const key = p => [p.startPage || 0,p.endPage || 0,signature(p.title)].join(':');
  const id = key(part);
  return 'part:'+id+':'+parts.slice(0,index).filter(p=>key(p)===id).length;
};
export function numberedHeading(kind,ordinal,title) {
  const chapter=kind==='chapter';
  const prefix=chapter ? /^第\s*[0-9０-９零〇一二三四五六七八九十百千万两]+\s*[讲节课]\s*[·•：:、.．—–-]*\s*/ :
    /^(?:模块|板块)\s*[0-9０-９零〇一二三四五六七八九十百千万两]+\s*[·•：:、.．—–-]*\s*/;
  const name=(title || '').trim().replace(prefix,'').trim();
  return (chapter ? '第'+ordinal+'讲' : '模块'+ordinal)+(name?' · '+name:'');
}
export function compositionHeadings(modules) {
  let lastBook, lastLecture, chapter=0, number=0;
  return modules.map(m=>{
    const lecture=m.lectureOrder ?? m.lecture;
    const startsLecture=chapter===0 || m.bookId!==lastBook || lecture!==lastLecture;
    if (startsLecture) {chapter++;number=0;}
    lastBook=m.bookId;lastLecture=lecture;
    return {startsLecture,displayLecture:numberedHeading('chapter',chapter,m.lecture),displayModule:numberedHeading('module',++number,m.title)};
  });
}
export function arrange(rows,keys) {
  if (!keys?.length) return rows;
  const ranks = new Map(keys.map((k,i)=>[k,i]));
  return [...rows].sort((a,b)=>(ranks.get(a.key)??Infinity)-(ranks.get(b.key)??Infinity));
}
export function moveBefore(keys,key,target,after) {
  if (key===target || !keys.includes(key) || !keys.includes(target)) return keys;
  const result=keys.filter(k=>k!==key);
  result.splice(result.indexOf(target)+(after?1:0),0,key);
  return result.every((k,i)=>keys[i]===k) ? keys : result;
}

export function bindDirectoryDrag(root,reorder) {
  let drag, suppressClick=false;
  const rowFor = el => el?.closest('[data-dir-key]');
  const clear = () => {
    drag?.target?.removeAttribute('data-drop-edge');
    drag?.row.classList.remove('ml-dragging');
    drag=null;
  };
  root.addEventListener('pointerdown',e=>{
    const handle=e.target.closest('[data-dir-handle]');
    if (!handle || e.button!==0 || !e.isPrimary) return;
    clear();
    const row=rowFor(handle);
    drag={handle,row,id:e.pointerId,x:e.clientX,y:e.clientY,active:false};
    handle.setPointerCapture(e.pointerId);
  });
  root.addEventListener('pointermove',e=>{
    if (!drag || e.pointerId!==drag.id) return;
    if (!drag.active && Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<5) return;
    drag.active=true;drag.row.classList.add('ml-dragging');
    const list=drag.row.closest('.ml-toc-scroll'), rect=list.getBoundingClientRect();
    if (e.clientY<rect.top+28) list.scrollTop-=14;
    if (e.clientY>rect.bottom-28) list.scrollTop+=14;
    const under=document.elementFromPoint(e.clientX,e.clientY);
    let target=rowFor(under);
    if (drag.row.dataset.dirGroup==='chapters') target=target?.closest('section')?.querySelector('.ml-chapter-head');
    if (target===drag.row || target?.dataset.dirGroup!==drag.row.dataset.dirGroup) target=null;
    drag.target?.removeAttribute('data-drop-edge');
    drag.target=target;
    if (target) {
      const b=target.getBoundingClientRect();
      drag.after=e.clientY>=b.top+b.height/2;
      target.dataset.dropEdge=drag.after?'after':'before';
    }
  });
  root.addEventListener('pointerup',e=>{
    if (!drag || e.pointerId!==drag.id) return;
    const {row,target,after,active}=drag;
    clear();
    if (!active) return;
    suppressClick=true;
    setTimeout(()=>{suppressClick=false;},0);
    if (target) reorder(row.dataset.dirGroup,row.dataset.dirKey,target.dataset.dirKey,after);
  });
  root.addEventListener('click',e=>{
    if (suppressClick && e.target.closest('[data-dir-handle]')) {e.preventDefault(); e.stopImmediatePropagation();}
  },true);
  root.addEventListener('pointercancel',clear);
  root.addEventListener('lostpointercapture',clear);
  root.addEventListener('keydown',e=>{
    const row=rowFor(e.target);
    if (!row || !e.target.closest('[data-dir-handle]')) return;
    if (e.key==='Escape' && drag) {clear();return;}
    if (!e.altKey || !['ArrowUp','ArrowDown'].includes(e.key)) return;
    e.preventDefault(); e.stopPropagation();
    const siblings=[...root.querySelectorAll('.ml-toc [data-dir-key]')].filter(r=>r.dataset.dirGroup===row.dataset.dirGroup);
    const after=e.key==='ArrowDown', target=siblings[siblings.indexOf(row)+(after?1:-1)];
    if (target) reorder(row.dataset.dirGroup,row.dataset.dirKey,target.dataset.dirKey,after);
  });
}
