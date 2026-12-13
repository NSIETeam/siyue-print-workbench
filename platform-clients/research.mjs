import {logoutBrowserSession,restoreBrowserSession,watchBrowserSession} from '../workbench/platform-auth.mjs?v=20261115-polish';
import {classAnalysis} from './class-analysis.mjs?v=20261114';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const apiBase = new URL('../api/', import.meta.url);
const workbench = new URL('../workbench/', import.meta.url);
const sessionKey = 'siyue_web_token';
const token = () => sessionStorage.getItem(sessionKey) || '';
const draftInUrl = () => location.hash.slice(1).match(/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i)?.[0];
const regions = ['', '山东','北京','上海','天津','重庆','河北','山西','辽宁','吉林','黑龙江','江苏','浙江','安徽','福建','江西','河南','湖北','湖南','广东','海南','四川','贵州','云南','陕西','甘肃','青海','内蒙古','广西','西藏','宁夏','新疆','香港','澳门','台湾'];
const stateNames = {queued:'等待拆题',processing:'正在拆题',ready:'可编辑',failed:'处理未完成'};
let templates=[], status={}, drafts=[], draft=null, selected=null, tab='replace', busy=false, timer, epoch=0, imageUrls=new Map(), candidates=[], queryPage=1, lastSearch=null;
let authorized=false;
const options=(values,current)=>values.map(v=>`<option value="${esc(v)}" ${v===current?'selected':''}>${esc(v||'不限地区')}</option>`).join('');
const field=(label,name,value='',type='text')=>`<label class="field">${label}<input name="${name}" type="${type}" value="${esc(value)}"></label>`;
const area=(label,name,value='')=>`<label class="field">${label}<textarea name="${name}">${esc(value)}</textarea></label>`;
const select=(label,name,values,current)=>`<label class="field">${label}<select name="${name}">${options(values,current)}</select></label>`;
function toast(message,error=false){const e=$('#toast');e.textContent=message;e.className=error?'error':'';e.hidden=false;clearTimeout(timer);timer=setTimeout(()=>e.hidden=true,error?7000:3000);}
async function api(path,{body,method='GET',blob=false}={}){
  const session=token();
  const headers={Authorization:'Bearer '+session};
  if(body && !(body instanceof FormData))headers['Content-Type']='application/json';
  const response=await fetch(new URL(path,apiBase),{method,headers,body:body instanceof FormData?body:body?JSON.stringify(body):undefined});
  if(!response.ok){
    if(token()===session && (response.status===401 || response.status===428)){
      if(response.status===401)sessionStorage.removeItem(sessionKey);
      enterWorkbench();
    }
    const e=await response.json().catch(()=>null);
    throw Object.assign(Error(e?.message||`请求失败（${response.status}）`),{status:response.status});
  }
  return blob?response.blob():response.status===204?null:response.json();
}
function bind(selector,event,fn){$(selector)?.addEventListener(event,async e=>{try{await fn(e);}catch(error){toast(error.message,true);}});}
function buttons(root=document){root.querySelectorAll('[data-select]').forEach(b=>b.addEventListener('click',()=>choose(b.dataset.select)));}
function modal(title,content){$('#dialog-content').innerHTML=`<div class="dialog-head"><h2>${esc(title)}</h2><button id="close-dialog" aria-label="关闭">✕</button></div>${content}`;bind('#close-dialog','click',()=>$('#dialog').close());if(!$('#dialog').open)$('#dialog').showModal();}
function enterWorkbench(returnToDraft=true){
  clearTimeout(pollTimer);
  epoch++;
  authorized=false;
  $('header.top').hidden=true;
  document.title='思跃 · 工作台';
  $('#app').replaceChildren();
  $('#dialog').close();
  const url=new URL(workbench);
  if(returnToDraft){
    if(location.hash==='#class-analysis')url.searchParams.set('return_research','class-analysis');
    const id=draftInUrl();
    url.hash=id?`research?draft=${id}`:'research';
  }
  location.replace(url.href);
}
async function boot(){
  authorized=false;
  $('header.top').hidden=true;
  document.title='思跃 · 工作台';
  $('#app').innerHTML='<div class="loading">正在验证访问权限…</div>';
  if(!await restoreBrowserSession())return enterWorkbench();
  try{
    try{await api('research/access');}
    catch(e){if(e.status===404)return enterWorkbench(false);throw e;}
    const me=await api('me');
    if(me.mustChangePassword)return enterWorkbench();
    [templates,status]=await Promise.all([api('research/templates'),api('research/status')]);
    $('header.top').innerHTML=`<a class="brand" href="#"><span class="mark">研</span><span>思跃 <b>教研室</b><small>讲义编辑与教材编制</small></span></a><div id="identity"><a href="#class-analysis">班级错题分析</a><a href="${esc(workbench.href)}">错题打印工作台</a><span>${esc(me.name)}</span><button class="small" id="logout">退出登录</button></div>`;
    bind('#logout','click',async()=>{
      await logoutBrowserSession();
      enterWorkbench(false);
    });
    authorized=true;
    $('header.top').hidden=false;
    document.title='思跃 · 教研室';
    await route();
  }catch(e){
    if(e.status===401||e.status===428)return;
    $('#app').innerHTML=`<div class="empty">${esc(e.message)}<br><button id="retry-boot">重新连接</button></div>`;
    bind('#retry-boot','click',boot);
  }
}
let pollTimer;
async function route(){clearTimeout(pollTimer);if(!token())return enterWorkbench();if(!authorized)return;if(location.hash==='#class-analysis'){const request=++epoch;releaseImages();await classAnalysis($('#app'),api,esc,()=>request===epoch);return;}const id=draftInUrl();if(id)await openDraft(id);else await home();}
async function home(){epoch++;draft=null;selected=null;releaseImages();drafts=await api('research/drafts');$('#app').innerHTML=`<section class="home"><div class="hero"><div><div class="eyebrow">LESSON MATERIALS STUDIO</div><h1>让好讲义，常用常新。</h1><p>拆分已有讲义，按知识点换题，编成自己的教材。</p></div><button class="primary" id="new">＋ 新建讲义</button></div><div class="upload-card"><div><h2>从一份已有讲义开始</h2><p class="muted">上传 PDF 或 Word，拆出单题后逐题调整。支持公式、插图与原版面保留。</p></div><button id="upload">上传讲义 →</button></div><div class="section-head"><h2>我的讲义 <small>${drafts.length} 份</small></h2><div class="actions"><button id="templates">教材模板</button><span class="status-pill ${status.configured?'connected':''}" title="${esc(status.message)}">${status.configured?'学科网已配置':'学科网待接通'}</span></div></div>${drafts.length?`<div class="draft-grid">${drafts.map(d=>`<button class="draft-card" data-open="${d.id}"><span class="draft-icon">${esc(d.subject)} / ${esc(d.grade)}</span><h3>${esc(d.title)}</h3><span class="muted">${d.count} 道题 · ${esc(d.region||'不限地区')} · ${stateNames[d.state]||d.state}</span><small>${new Date(d.updatedAt).toLocaleString('zh-CN')}</small></button>`).join('')}</div>`:`<div class="empty">还没有讲义。上传现有材料，或从模板新建。</div>`}<p class="footer-note">独立教研空间 · 草稿自动保存至服务器</p></section>`;
  bind('#new','click',()=>createDialog(false));bind('#upload','click',()=>createDialog(true));bind('#templates','click',()=>templateDialog());document.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>location.hash=b.dataset.open);
}
function createDialog(upload){modal(upload?'上传讲义并拆题':'从模板新建讲义',`<form id="create">${upload?'<label class="field">讲义文件<input type="file" name="file" accept=".pdf,.docx" required><small>PDF / DOCX，最大50MB。复杂排版保留原稿供校对。</small></label>':''}${field('讲义名称','title')}<div class="field-row">${select('学科','subject',['数学','语文','英语','物理','化学','生物','政治','历史','地理'],'数学')}${select('学段','stage',['小学','初中','高中'],'初中')}</div><div class="field-row">${field('年级','grade','七年级')}${select('换题默认地区','region',regions,'山东')}</div><label class="field">教材模板<select name="templateId">${templates.map(t=>`<option value="${t.id}">${esc(t.name)}</option>`).join('')}</select></label><button class="primary full">${upload?'开始拆题':'创建讲义'}</button></form>`);
  bind('#create input[type=file]','change',e=>{const f=e.target.files[0];if(f)$('#create [name=title]').value=f.name.replace(/\.[^.]+$/,'');});
  bind('#create','submit',async e=>{e.preventDefault();const b=e.target.querySelector('button');b.disabled=true;try{const f=new FormData(e.target);if(!f.get('title').trim())throw Error('请输入讲义名称');const r=await api(upload?'research/upload':'research/drafts',{method:'POST',body:upload?f:Object.fromEntries(f)});$('#dialog').close();location.hash=r.id;}finally{b.disabled=false;}});
}
async function openDraft(id){const request=++epoch;const d=await api(`research/drafts/${id}`);if(request!==epoch)return;draft=d;if(!d.items.some(q=>q.id===selected))selected=d.items[0]?.id||null;renderEditor();if(d.state==='queued'||d.state==='processing')pollTimer=setTimeout(()=>openDraft(id).catch(e=>toast(e.message,true)),2500);}
function question(){return draft?.items.find(q=>q.id===selected);}
function orderedItems(){return [...new Set([...draft.template.sections,...draft.items.map(q=>q.section)])].flatMap(s=>draft.items.filter(q=>q.section===s));}
function renderEditor(){const d=draft;const ordered=orderedItems();const pending=d.items.filter(q=>!q.reviewed).length;
  $('#app').innerHTML=`<div class="toolbar"><div class="doc-title"><div class="actions"><button id="back" class="small">← 我的讲义</button><h2>${esc(d.title)}</h2></div><small>${esc(d.grade)} · ${esc(d.subject)} · ${d.items.length} 道题 · <span class="saved">已保存 ${new Date(d.updatedAt).toLocaleTimeString('zh-CN')}</span></small></div><div class="actions"><button id="original" ${!d.fileName?'disabled':''}>原稿</button><button id="undo" ${!d.canUndo?'disabled':''}>撤销</button><button id="layout">模板与栏目</button><button id="export" class="primary" ${!d.items.length?'disabled':''}>预览 / 导出</button></div></div><div class="editor"><nav class="outline" aria-label="题目目录"><h3>讲义目录</h3>${[...new Set([...d.template.sections,...d.items.map(q=>q.section)])].map(s=>`<div class="section-label">${esc(s)}</div>${d.items.filter(q=>q.section===s).map(q=>`<button data-select="${q.id}" class="${q.id===selected?'active':''}"><span class="question-num">${ordered.indexOf(q)+1}</span><span class="truncate">${esc(q.knowledge[0]||q.label||'待标注题目')}</span><small>${q.reviewed?'✓':'○'}</small></button>`).join('')}`).join('')}<button id="add" ${d.state!=='ready'?'disabled':''}>＋ 添加题目</button></nav><section class="canvas"><div class="paper"><div class="paper-head">${esc(d.template.header)}</div><h1>${esc(d.title)}</h1><div class="paper-meta">${esc(d.grade)} · ${esc(d.subject)}　姓名：________</div>${d.state!=='ready'?`<div class="empty"><h3>${stateNames[d.state]}</h3><p>${esc(d.message)}</p>${d.state==='failed'?'<button id="retry-import">重新拆题</button>':'<p>可以离开页面，任务会继续处理。</p>'}</div>`:ordered.length===0?'<div class="empty">讲义已创建。添加题目，或在「模板与栏目」填写知识梳理。</div>':''}${[...new Set([...d.template.sections,...d.items.map(q=>q.section)])].map(s=>{const items=d.items.filter(q=>q.section===s),note=d.notes[s];return (items.length||note)?`<h3 class="paper-section">${esc(s)}</h3>${note?`<div class="paper-note">${esc(note)}</div>`:''}${items.map(q=>`<article class="question ${selected===q.id?'selected':''}" tabindex="0" role="button" aria-label="编辑第${ordered.indexOf(q)+1}题" data-select="${q.id}"><div class="question-title"><span>第 ${ordered.indexOf(q)+1} 题 ${q.type?'· '+esc(q.type):''}</span><span class="badge ${q.reviewed?'':'warn'}">${q.reviewed?'已校对':'待校对'}</span></div><div data-content="${q.id}"></div><div class="answer-space"></div></article>`).join('')}`:'';}).join('')}<p class="footer-note">${esc(d.template.footer)}</p></div><button class="mobile-outline full" id="mobile-add">＋ 添加题目</button></section><aside class="inspector" id="inspector"></aside></div>`;
  bind('#back','click',()=>location.hash='');bind('#original','click',()=>download(`research/drafts/${d.id}/original`,d.fileName));bind('#undo','click',()=>mutate({action:'undo'}));bind('#layout','click',()=>templateDialog(d.template));bind('#export','click',exportDialog);bind('#add','click',addDialog);bind('#mobile-add','click',addDialog);bind('#retry-import','click',async()=>{await api(`research/drafts/${d.id}/retry`,{method:'POST',body:{}});await openDraft(d.id);});buttons();document.querySelectorAll('article[data-select]').forEach(a=>a.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();choose(a.dataset.select);}});
  for(const q of d.items)renderQuestion(document.querySelector(`[data-content="${q.id}"]`),q);renderInspector();
}
function releaseImages(){wordPreviewObserver.disconnect();for(const p of imageUrls.values())p.then(u=>URL.revokeObjectURL(u),()=>{});imageUrls.clear();}
function wordPreview(root,q){
  root.className='word-preview';
  root.textContent='等待生成 Word 题目预览…';
  root.dataset.previewPath=`research/drafts/${draft.id}/word-preview/${q.id}/${q.wordPreview}`;
  root.dataset.previewLabel=q.label||'原稿题目';
  wordPreviewObserver.observe(root);
}
let previewQueue=Promise.resolve();
const wordPreviewObserver=new IntersectionObserver(entries=>{
  for(const {target,isIntersecting} of entries){
    if(!isIntersecting)continue;
    wordPreviewObserver.unobserve(target);
    previewQueue=previewQueue.then(async()=>{
      if(!target.isConnected)return;
      const path=target.dataset.previewPath;
      try{
        const {pages}=await api(path);
        if(!target.isConnected)return;
        const images=await Promise.all(Array.from({length:pages},(_,i)=>{
          const pagePath=`${path}/${i+1}`;
          if(!imageUrls.has(pagePath))imageUrls.set(pagePath,api(pagePath,{blob:true}).then(b=>URL.createObjectURL(b)).catch(e=>{imageUrls.delete(pagePath);throw e;}));
          return imageUrls.get(pagePath);
        }));
        target.replaceChildren(...images.map((url,i)=>{
          const image=document.createElement('img');
          image.alt=`${target.dataset.previewLabel} · 第 ${i+1} 页`;
          image.src=url;
          return image;
        }));
      }catch(error){target.textContent=error.message;target.className='error-inline';}
    });
  }
},{rootMargin:'150px'});
async function imageUrl(rid){const key=draft.id+'/'+rid;if(!imageUrls.has(key))imageUrls.set(key,api(`research/drafts/${draft.id}/images/${encodeURIComponent(rid)}`,{blob:true}).then(b=>URL.createObjectURL(b)).catch(e=>{imageUrls.delete(key);throw e;}));return imageUrls.get(key);}
function richText(root,value,context){
  // Whitelist structure only; never run upstream scripts, styles, event handlers, or links.
  const parsed=new DOMParser().parseFromString(value,'text/html');const allowed=new Set(['P','BR','DIV','SPAN','B','STRONG','I','EM','U','SUB','SUP','UL','OL','LI','TABLE','TBODY','THEAD','TR','TD','TH','MATH','MROW','MI','MN','MO','MFRAC','MSQRT','MSUP','MSUB','MSUBSUP','MTEXT','MFENCED','MUNDER','MOVER','MUNDEROVER']);
  const sources=[...new Set([...parsed.querySelectorAll('img')].map(e=>e.getAttribute('src')))];
  function copy(n,parent){if(n.nodeType===3){parent.append(document.createTextNode(n.textContent));return;}if(n.nodeType!==1||['SCRIPT','STYLE','IFRAME','OBJECT','SVG'].includes(n.tagName))return;
    if(n.tagName==='IMG'){const image=document.createElement('img');image.alt='题目插图';parent.append(image);if(!context){image.replaceWith(document.createTextNode('[图片未载入]'));return;}const params=new URLSearchParams({...context,index:sources.indexOf(n.getAttribute('src'))});const path=`research/drafts/${draft.id}/media?${params}`;if(!imageUrls.has(path))imageUrls.set(path,api(path,{blob:true}).then(b=>URL.createObjectURL(b)).catch(e=>{imageUrls.delete(path);throw e;}));imageUrls.get(path).then(url=>image.src=url).catch(e=>image.replaceWith(document.createTextNode(`[${e.message}]`)));return;}
    if(!allowed.has(n.tagName.toUpperCase())){for(const c of n.childNodes)copy(c,parent);return;}
    const e=n.namespaceURI==='http://www.w3.org/1998/Math/MathML'?document.createElementNS(n.namespaceURI,n.localName):document.createElement(n.tagName.toLowerCase());for(const c of n.childNodes)copy(c,e);parent.append(e);
  }
  root.classList.add('stem');for(const n of parsed.body.childNodes)copy(n,root);
  const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);const texts=[];while(walker.nextNode())if(!walker.currentNode.parentElement.closest('math'))texts.push(walker.currentNode);
  for(const text of texts){const regex=/\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\]|\\\(([\s\S]+?)\\\)|(?<!\\)\$([^$\n]+?)\$/g;let match,last=0,parts=[];while((match=regex.exec(text.textContent))){parts.push(document.createTextNode(text.textContent.slice(last,match.index)));const span=document.createElement('span');try{span.innerHTML=window.katex.renderToString(match[1]??match[2]??match[3]??match[4],{displayMode:!!(match[1]||match[2]),trust:false,throwOnError:true,maxExpand:1000});}catch{span.textContent=match[0];}parts.push(span);last=regex.lastIndex;}if(parts.length){parts.push(document.createTextNode(text.textContent.slice(last)));text.replaceWith(...parts);}}
}
function renderQuestion(root,q){if(!root)return;root.replaceChildren();if(!q.original){richText(root,q.stem,{itemId:q.id,field:'stem'});return;}if(q.wordPreview){wordPreview(root,q);return;}for(const b of q.blocks){if(!b.images.length){const text=document.createElement('div');text.className='stem';text.textContent=b.text;root.append(text);}for(const part of b.images){const crop=document.createElement('div');crop.className='crop';const img=document.createElement('img');img.alt=q.label||'原稿题目';crop.append(img);root.append(crop);const [l,t,r,bottom]=part.bounds;img.onload=()=>{crop.style.aspectRatio=`${img.naturalWidth*(r-l)} / ${img.naturalHeight*(bottom-t)}`;img.style.width=`${100/(r-l)}%`;img.style.left=`${-100*l/(r-l)}%`;img.style.top=`${-100*t/(bottom-t)}%`;};imageUrl(part.id).then(url=>img.src=url).catch(e=>{crop.textContent=e.message;crop.className='error-inline';});}}}
function choose(id){if(selected===id){const q=question();if(q&&!q.knowledge.length&&q.stem.trim().length>3)analyze(true);return;}selected=id;epoch++;candidates=[];lastSearch=null;queryPage=1;document.querySelectorAll('[data-select]').forEach(e=>{e.classList.toggle(e.tagName==='ARTICLE'?'selected':'active',e.dataset.select===id);});renderInspector();if(innerWidth<680)$('#inspector').scrollIntoView({behavior:'smooth',block:'start'});const q=question();if(q&&!q.knowledge.length&&q.stem.trim().length>3)analyze(false);}
function renderInspector(){const q=question(),root=$('#inspector');if(!root)return;if(!q){root.innerHTML='<h2>开始编制讲义</h2><p class="muted">点击一道题，可换题、补充解析或修正拆题边界。</p><button id="empty-add" class="primary full">添加题目</button>';bind('#empty-add','click',addDialog);return;}
  root.innerHTML=`<div class="eyebrow">QUESTION ${orderedItems().indexOf(q)+1}</div><h2>${esc(q.knowledge[0]||q.label||'题目编辑')}</h2><div class="small-note">${esc(q.source)}${q.region?' · '+esc(q.region):''}</div><div class="tabs"><button data-tab="replace" class="${tab==='replace'?'active':''}">换一道题</button><button data-tab="edit" class="${tab==='edit'?'active':''}">题目与校对</button></div><div id="panel"></div>`;
  root.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{tab=b.dataset.tab;renderInspector();});if(tab==='replace')replacementPanel(q);else editPanel(q);
}
function replacementPanel(q){$('#panel').innerHTML=`<form id="search-form">${area('知识点（自动带入，可修改；多个用顿号分隔）','knowledge',q.knowledge.join('、'))}<div class="actions" style="margin:-6px 0 16px"><button type="button" id="analyze" class="small">重新识别知识点</button><small>${esc(q.knowledgeMethod)}</small></div>${select('题目地区','region',regions,draft.region)}<div class="field-row">${field('题型（留空不限）','type',q.type)}${field('难度（留空不限）','difficulty',q.difficulty)}</div><button class="primary full">从学科网查找相似题</button></form><div class="hint ${status.configured?'':'warning'}">${esc(status.message)}</div><div id="search-results" aria-live="polite"></div>`;
  bind('#analyze','click',()=>analyze(true));bind('#search-form','submit',async e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.target));lastSearch={itemId:q.id,knowledge:splitKnowledge(f.knowledge),region:f.region,type:f.type,difficulty:f.difficulty};queryPage=1;await search();});if(candidates.length)renderCandidates();
}
const splitKnowledge=s=>s.split(/[、,，;；\n]/).map(s=>s.trim()).filter(Boolean);
async function analyze(show){if(busy)return;const id=draft.id,qid=selected,request=++epoch;busy=true;try{const next=await api(`research/drafts/${id}/analyze/${qid}`,{method:'POST',body:{}});if(draft?.id!==id)return;draft=next;if(request===epoch){renderEditor();if(show)toast(question()?.knowledge.length?'知识点已识别，请核对':'未识别出可靠知识点，请手动填写');}}catch(e){if(show)toast(e.message,true);}finally{busy=false;}}
async function search(){if(busy)throw Error('正在保存，请稍后再试');if(!lastSearch.knowledge.length)throw Error('请先确认本题知识点');const request=++epoch,qid=selected;const button=$('#search-form button.primary');button.disabled=true;$('#search-results').innerHTML='<div class="hint">正在查询学科网…</div>';try{const result=await api(`research/drafts/${draft.id}/search`,{method:'POST',body:{...lastSearch,page:queryPage}});if(request!==epoch||qid!==selected)return;candidates=result.items;renderCandidates(result);}catch(e){if(request===epoch)$('#search-results').innerHTML=`<div class="hint warning">${esc(e.message)}</div>`;}finally{if(button.isConnected)button.disabled=false;}}
function renderCandidates(result){const root=$('#search-results');if(!root)return;root.innerHTML=`<p class="small-note">${esc(result?.message||'学科网候选题')}</p>${candidates.map((c,i)=>`<article class="candidate"><div class="small-note">候选 ${i+1} · ${esc(c.item.region||'不限地区')} · ${esc(c.item.type)}</div><div data-candidate-stem="${i}"></div><details><summary>答案与解析</summary><div data-candidate-answer="${i}"></div></details><footer><small>学科网</small><button class="primary small" data-replace="${c.id}">替换此题</button></footer></article>`).join('')}${result?.hasMore?'<button class="full" id="next-page">下一页候选</button>':''}`;
  candidates.forEach((c,i)=>{richText(root.querySelector(`[data-candidate-stem="${i}"]`),c.item.stem,{candidateId:c.id,field:'stem'});const answer=root.querySelector(`[data-candidate-answer="${i}"]`);richText(answer,c.item.answer,{candidateId:c.id,field:'answer'});const analysis=document.createElement('div');answer.append(analysis);richText(analysis,c.item.analysis,{candidateId:c.id,field:'analysis'});});root.querySelectorAll('[data-replace]').forEach(b=>b.onclick=()=>mutate({action:'replace',itemId:selected,candidateId:b.dataset.replace}).catch(e=>toast(e.message,true)));bind('#next-page','click',async()=>{queryPage++;await search();});
}
function editPanel(q){$('#panel').innerHTML=`${q.issues.length?`<div class="hint warning">${q.issues.map(i=>esc(i.message)).join('<br>')}</div>`:''}<form id="edit-item">${select('所属栏目','section',[...new Set([...draft.template.sections,...draft.items.map(x=>x.section)])],q.section)}${q.original?'<div class="small-note">原稿题干随教材导出。</div>':area('题干','stem',q.stem)}${area('参考答案','answer',q.answer)}${area('解析','analysis',q.analysis)}${area('知识点','knowledge',q.knowledge.join('、'))}<div class="field-row">${field('题型','type',q.type)}${field('难度','difficulty',q.difficulty)}</div>${field('答题留白行数（-1沿用模板）','answerLines',q.answerLines,'number')}<button class="full">保存题目内容</button></form><div class="actions" style="margin:16px 0">${q.blocks.some(b=>b.canFrame)?'<button id="crop" class="small">框选拆题</button>':''}${q.original?'<button id="merge" class="small">与下一题合并</button>':''}<button id="move-up" class="small">上移</button><button id="move-down" class="small">下移</button><button id="remove" class="small danger">删除</button></div><button id="review" class="primary full" ${q.reviewed?'disabled':''}>${q.reviewed?'已确认本题':'确认图文完整、答案适用'}</button>`;
  bind('#edit-item','submit',async e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.target));await mutate({action:'edit',itemId:q.id,item:{...q,...f,stem:q.original?q.stem:f.stem,knowledge:splitKnowledge(f.knowledge),answerLines:Number(f.answerLines)}});});bind('#review','click',()=>mutate({action:'review',itemId:q.id}));bind('#crop','click',()=>cropDialog(q));bind('#merge','click',async()=>{const i=draft.items.findIndex(x=>x.id===q.id);if(!draft.items[i+1])throw Error('已经是最后一题');await mutate({action:'merge',itemId:q.id,otherItemId:draft.items[i+1].id});});bind('#move-up','click',()=>move(-1));bind('#move-down','click',()=>move(1));bind('#remove','click',()=>{modal('删除这道题？','<p>删除后可以通过「撤销」恢复。</p><button class="danger full" id="confirm-remove">确认删除</button>');bind('#confirm-remove','click',async()=>{await mutate({action:'remove',itemId:q.id});$('#dialog').close();});});
}
async function move(delta){const ids=draft.items.map(q=>q.id),i=ids.indexOf(selected),j=i+delta;if(j<0||j>=ids.length)return;[ids[i],ids[j]]=[ids[j],ids[i]];await mutate({action:'order',order:ids});}
async function mutate(body){if(busy)throw Error('正在保存，请稍后再试');busy=true;const id=draft.id;try{const d=await api(`research/drafts/${id}/edit`,{method:'POST',body:{revision:draft.revision,...body}});if(draft?.id!==id)return;draft=d;if(!draft.items.some(q=>q.id===selected))selected=draft.items[0]?.id||null;epoch++;candidates=[];renderEditor();toast('已保存');}catch(e){if(e.status===409)await openDraft(id);throw e;}finally{busy=false;}}
function addDialog(){modal('添加自编题目',`<form id="new-question">${select('所属栏目','section',draft.template.sections,draft.template.sections.find(s=>s.includes('例题'))||draft.template.sections[0])}${area('题干','stem')}${area('参考答案','answer')}${area('解析','analysis')}${field('知识点（顿号分隔）','knowledge')}<button class="primary full">加入讲义</button></form>`);bind('#new-question','submit',async e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.target));await mutate({action:'add',item:{...f,knowledge:splitKnowledge(f.knowledge)}});$('#dialog').close();selected=draft.items.at(-1).id;tab='edit';renderEditor();});}
function templateDialog(current){let t=structuredClone(current||templates[0]);function render(){modal(current?'模板、栏目与版式':'教材模板',`<div class="template-cards">${templates.map(x=>`<button data-template="${x.id}" class="${x.id===t.id?'active':''}"><b>${esc(x.name)}</b><small>${esc(x.paper)} · ${x.fontSize}pt · ${x.sections.length} 个栏目</small></button>`).join('')}</div><form id="template-form" style="margin-top:24px">${field('模板名称','name',t.name)}${current?field('讲义名称','title',draft.title):''}<div class="field-row">${field('页眉','header',t.header)}${field('页脚','footer',t.footer)}</div><div class="field-row">${select('纸张','paper',['A4','B5'],t.paper)}${field('正文字号','fontSize',t.fontSize,'number')}</div><div class="field-row">${field('页边距（毫米）','marginMm',t.marginMm,'number')}${field('默认答题留白（行）','answerLines',t.answerLines,'number')}</div>${area('栏目顺序（每行一个）','sections',t.sections.join('\n'))}<label class="checkline"><input type="checkbox" name="cover" ${t.cover?'checked':''}>包含教材封面</label>${current?`${select('默认换题地区','region',regions,draft.region)}<h3>栏目正文</h3>${t.sections.map((s,i)=>area(esc(s),`note-${i}`,draft.notes[s]||'')).join('')}<p class="small-note">更改栏目后，已有题目仍保留原所属栏目，可在题目编辑中重新分配。原稿截图内的字体保持原样。</p>`:''}<div class="actions"><button type="submit" class="primary">${current?'应用并保存讲义':'保存为新模板'}</button>${current?'<button type="button" id="save-template">另存为常用模板</button>':''}</div></form>`);
    document.querySelectorAll('[data-template]').forEach(b=>b.onclick=()=>{t=structuredClone(templates.find(x=>x.id===b.dataset.template));render();});
    function values(){const f=Object.fromEntries(new FormData($('#template-form')));return {f,template:{id:t.id,name:f.name,header:f.header,footer:f.footer,paper:f.paper,fontSize:Number(f.fontSize),marginMm:Number(f.marginMm),answerLines:Number(f.answerLines),sections:f.sections.split('\n').map(x=>x.trim()).filter(Boolean),cover:f.cover==='on'}};}
    async function save(){const {template}=values();await api('research/templates',{method:'POST',body:template});templates=await api('research/templates');toast('模板已保存，可供下次填充');if(!current)$('#dialog').close();}
    bind('#save-template','click',save);bind('#template-form','submit',async e=>{e.preventDefault();if(!current)return save();const {f,template}=values();const notes={};t.sections.forEach((s,i)=>{if(template.sections.includes(s))notes[s]=f[`note-${i}`]||'';});await mutate({action:'settings',title:f.title,region:f.region,template,notes});$('#dialog').close();});
  }render();}
async function cropDialog(q){const blocks=q.blocks.filter(b=>b.canFrame);if(!blocks.length)throw Error('本题没有可框选的 PDF 图片，可用原稿修正后重新上传');const block=blocks[0],part=block.images[0],url=await imageUrl(part.id);let boxes=[],start=null,current=null;
  modal('框选拆题',`<p class="small-note">在原图上拖出每道题的完整区域，按题目顺序框选。仅保留选框内内容；请包含公共材料、图表和所有小问。</p>${blocks.length>1?'<div class="hint">当前编辑本题第一个可框选内容块，其他内容块会保留。</div>':''}<div class="crop-editor" id="crop-editor"><img src="${url}" alt="框选原稿"></div><p id="crop-count" class="small-note">尚未框选</p><label class="checkline"><input type="checkbox" id="crop-confirm">已确认选框覆盖全部题目内容，框外仅为无需保留的内容</label><div class="actions"><button id="crop-reset">清空选框</button><button id="crop-save" class="primary">确认拆成多题</button></div>`);
  const board=$('#crop-editor');function point(e){const rect=board.getBoundingClientRect(),[l,t,r,b]=part.bounds;return [Math.max(l,Math.min(r,(e.clientX-rect.left)/rect.width)),Math.max(t,Math.min(b,(e.clientY-rect.top)/rect.height))];}
  function draw(){board.querySelectorAll('.crop-box').forEach(e=>e.remove());[...boxes,...(current?[current]:[])].forEach((r,i)=>{const box=document.createElement('div');box.className='crop-box';Object.assign(box.style,{left:r.left*100+'%',top:r.top*100+'%',width:(r.right-r.left)*100+'%',height:(r.bottom-r.top)*100+'%'});box.textContent=i+1;board.append(box);});$('#crop-count').textContent=`已框选 ${boxes.length} 道题`;}
  board.onpointerdown=e=>{start=point(e);board.setPointerCapture(e.pointerId);};board.onpointermove=e=>{if(!start)return;const end=point(e);current={left:Math.min(start[0],end[0]),top:Math.min(start[1],end[1]),right:Math.max(start[0],end[0]),bottom:Math.max(start[1],end[1]),label:`题${boxes.length+1}`};draw();};board.onpointerup=()=>{if(current&&current.right-current.left>=.002&&current.bottom-current.top>=.002)boxes.push(current);current=null;start=null;draw();};bind('#crop-reset','click',()=>{boxes=[];draw();});bind('#crop-save','click',async()=>{if(!$('#crop-confirm').checked)throw Error('请先确认题目内容覆盖完整');if(!boxes.length)throw Error('请至少框选一道题');await mutate({action:'split',itemId:q.id,blockIndex:block.index,regions:boxes});$('#dialog').close();});
}
async function download(path,name){const blob=await api(path,{blob:true});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);}
function exportDialog(){const unreviewed=draft.items.filter(q=>!q.reviewed).length;modal('排版预览与导出',`<p>${draft.items.length} 道题 · ${esc(draft.template.name)} · ${esc(draft.template.paper)}</p>${unreviewed?`<div class="hint warning">还有 ${unreviewed} 道题待校对。可先预览排版，逐题确认后下载正式文件。</div>`:''}<p class="small-note">学生版会保留原稿题目中的内容。请在校对时检查原稿是否包含答案。</p><div class="field-row">${select('版本','export-version',['学生讲义','教师参考版'],'学生讲义')}${select('下载格式','export-format',['Word','PDF'],'Word')}</div><div class="export-options"><button id="preview-pdf">生成 PDF 预览</button><button id="download-file" class="primary" ${unreviewed?'disabled':''}>下载讲义</button></div><div id="preview-area"></div>`);
  const path=preview=>`research/drafts/${draft.id}/export?format=${preview?'pdf':$('[name=export-format]').value==='PDF'?'pdf':'docx'}&version=${$('[name=export-version]').value==='学生讲义'?'student':'teacher'}${preview?'&preview=true':''}`;
  bind('#preview-pdf','click',async e=>{e.target.disabled=true;$('#preview-area').innerHTML='<p class="muted">正在排版，请稍候…</p>';try{const blob=await api(path(true),{blob:true});const url=URL.createObjectURL(blob);$('#preview-area').innerHTML=`<iframe title="讲义PDF排版预览" class="preview-frame" src="${url}"></iframe>`;$('#dialog').addEventListener('close',()=>URL.revokeObjectURL(url),{once:true});}catch(e){$('#preview-area').innerHTML=`<p class="error-inline">${esc(e.message)}</p>`;}finally{e.target.disabled=false;}});
  bind('#download-file','click',async e=>{e.target.disabled=true;try{await download(path(false),draft.title+($('[name=export-version]').value==='学生讲义'?'-学生讲义':'-教师参考版')+($('[name=export-format]').value==='PDF'?'.pdf':'.docx'));toast('讲义已导出');}finally{e.target.disabled=false;}});
}
window.addEventListener('hashchange',()=>route().catch(e=>toast(e.message,true)));
window.addEventListener('pagehide',releaseImages);
watchBrowserSession(()=>void boot());
await boot();
