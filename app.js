import {printingPath, teachingPath, resourcesPath, isTeachingResource, intakeRoutes} from './workspace-routes.mjs?v=20261212-my-handouts';
import {fetchSearchRequest} from './module-search-request.mjs';
import {readableQuestionText} from './question-text.mjs?v=20261118-printer-r2';
import {initialPasswordProof} from './initial-password-proof.mjs?v=20261118';
const initialProof=initialPasswordProof();
import {mountUsagePosters} from './usage-posters.mjs?v=20261115-heatmap-large';
import {browserSessionHeaders,logoutBrowserSession,restoreBrowserSession,updateBrowserSession,watchBrowserSession} from './platform-auth.mjs?v=20261115-polish';
import {renderLibraryCatalog,renderLibraryQuestions} from './library-workspace.mjs?v=20261118-printer-r2';
import {reviewModeMarkup,readReviewSelection,mountReviewDesk} from './handout-review-desk.mjs?v=20261107-r2';
import {renderMaterialQuestionBank} from './material-question-bank.mjs?v=20261212-184322-teaching-bank';
import {openBookReader} from './book-reader.mjs?v=20261130-reader-scroll';
import {handoutUploadHelp} from './handout-upload-help.mjs?v=20261105-handout-template';
import {fetchWithDeadline} from './request-timeout.mjs?v=20261105-browser-connection';
import {centralNavigation,centralApiPath,centralReturn} from './central-context.mjs?v=central-resolve-20261105?v=20261105-central-workbench';
import {renderCentralResearch} from './central-research.mjs?v=20261107-central-load';
import {mountBookPageSplit} from './book-page-split.mjs?v=20261105-book-page-split-v2';
import {printDropMarkup,printSourceAttrs,installPrintDrop} from './print-drop.mjs?v=20261115-polish';
import {openMaterialBook,openUploadBook,openMaterialLecture,openPublishedBook,openPublishedLecture,openCourseLecturePreview} from './shelf-preview.mjs?v=20261105-print-drop';
import {showCourseCreate,courseRelationshipMarkup} from './course-create.mjs?v=20261105-course-workflow';
import {renderMaterialLibrary} from './course-material-library.mjs?v=20261107-question-bank';
import {renderCourseMaterials,courseMaterialRows} from './course-materials.mjs?v=20261105-pages-simplify';
import {errorHelp} from './error-help.mjs?v=20261030-account-help';
import {printerStatus, printerLoad, recommendPrinter, printerDisplayName} from './printers.mjs?v=20261030-booklet-v11';
import {readClassroom, saveClassroom} from './context.mjs?v=20261028-context';
import {mountRegionEditor} from "./regions.mjs?v=20261128-question-regions";
import {readDownload} from './download.mjs';
import {renderHandoutLibrary,libraryState,libraryTarget} from './handout-library.mjs?v=20261105-print-drop';
import {formatQueueEstimate,queueActive} from './queue-estimate.mjs?v=20261104-queue-review-v4';
import {nextBookReview,nextClassReview} from './review-navigation.mjs?v=20261105-teacher-publish';
import {escapeHtml as e, labels, classCourses, marksFor, gradingPayload, printPayload, safeResource, canVerifyPdfIntegrity} from './core.mjs?v=20261128-question-regions';
const root=document.querySelector('#app'), dialog=document.querySelector('#dialog');
const inTeaching=document.body.dataset.workbench==='teaching-resources';
const openConnector=()=>location.assign(new URL('./workbuddy.html',import.meta.url));
const openTeaching=()=>location.assign(teachingPath);
let personalResearch=false;
const researchPath=new URL('../research/',import.meta.url);
function openPersonalResearch(){
 const target=new URL(researchPath);
 if(new URLSearchParams(location.search).get('return_research')==='class-analysis')target.hash='class-analysis';
 location.assign(target.href);
}
async function checkPersonalResearch(){
 const current=token();
 try{
  const response=await fetch(apiBase+'research/access',{headers:{Authorization:'Bearer '+current},cache:'no-store',signal:AbortSignal.timeout(2500)});
  return current===token()&&response.status===204;
 }catch{return false;}
}

const apiBase=new URL('../api/',import.meta.url).href;
const icons={"settings": "<path d=\"M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915\" />  <circle cx=\"12\" cy=\"12\" r=\"3\" />", "search": "<path d=\"m21 21-4.34-4.34\" />  <circle cx=\"11\" cy=\"11\" r=\"8\" />", "plus": "<path d=\"M5 12h14\" />  <path d=\"M12 5v14\" />", "back": "<path d=\"m15 18-6-6 6-6\" />", "next": "<path d=\"m9 18 6-6-6-6\" />", "edit": "<path d=\"M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z\" />  <path d=\"m15 5 4 4\" />", "close": "<path d=\"M18 6 6 18\" />  <path d=\"m6 6 12 12\" />", "file": "<path d=\"M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z\" />  <path d=\"M14 2v5a1 1 0 0 0 1 1h5\" />  <path d=\"M10 9H8\" />  <path d=\"M16 13H8\" />  <path d=\"M16 17H8\" />", "upload": "<path d=\"M12 3v12\" />  <path d=\"m17 8-5-5-5 5\" />  <path d=\"M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4\" />"};
icons.trash='<path d="M3 6h18M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M5 6l1 14a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1l1-14M10 10v7M14 10v7" />';
icons.refresh='<path d="M20 7v5h-5M4 17v-5h5M6.1 6.1A8 8 0 0 1 20 12M4 12a8 8 0 0 0 13.9 5.9" />';
icons.switch='<path d="M4 7h16m-4-4 4 4-4 4M20 17H4m4-4-4 4 4 4" />';
icons.download='<path d="M12 3v12m-5-5 5 5 5-5M5 17v3h14v-3" />';
icons.research='<path d="m2 8 10-5 10 5H2Zm3 3v7m5-7v7m4-7v7m5-7v7M3 21h18"/>';
icons.linkCourse='<path d="m10 13 4-4m-5 7-2 2a3.5 3.5 0 0 1-5-5l4-4a3.5 3.5 0 0 1 5 0m2-2 2-2a3.5 3.5 0 0 1 5 5l-4 4a3.5 3.5 0 0 1-5 0"/>';
const icon=name=>`<svg aria-hidden="true" viewBox="0 0 24 24">${icons[name]||icons.file}</svg>`;
let renderEpoch=0;
let bookSplitView=null;
function disposeBookSplit(){bookSplitView?.editor?.destroy();bookSplitView=null;document.body.classList.remove('book-split-page');}
let printTray;
let research=null, workspace=null, handlers=new Map(), counter=0, busy=false, poll=null, blobs=[], viewKey='', query='', renderedKey='', printCandidates=new Map();
const token=()=>sessionStorage.getItem('siyue_web_token')||'';
const canBrowseLibrary=()=>workspace?.user.role==='admin';
const currentClassroom=()=>workspace?readClassroom(sessionStorage,workspace.user.id,workspace.classes):null;
function rememberClassroom(next){if(route().p.central==='1')return;saveClassroom(sessionStorage,workspace.user.id,workspace.classes,next);const target=document.querySelector('#classroom-context');if(target)target.innerHTML=classroomLink();}
function resumeClassroom(){const c=currentClassroom();go(c?.sessionId?'session':c?'class':'home',{...(c?.sessionId?{id:c.sessionId}:c?{id:c.classId}:{choose:'1'}),central:'0'});}
function classroomLink(){const c=currentClassroom();return c?button(e(nameOf(workspace.classes,c.classId)+(c.lectureTitle?' · '+c.lectureTitle:'')),resumeClassroom,'quiet context-link'):'';}

const route=()=>{const [name,q='']=(location.hash.slice(1)||(inTeaching?'module-library':'home')).split('?');return {name,p:Object.fromEntries(new URLSearchParams(q))}};
function workspaceDestination(name,p){
 const isResource=isTeachingResource(name,p);
 return isResource===inTeaching?'':isResource?resourcesPath:printingPath;
}
function go(name,p={}){
 const current=route();
 if(inTeaching&&name==='home'&&current.p.central!=='1'&&p.central!=='0'){openTeaching();return;}
 if(inTeaching&&intakeRoutes.has(name)&&(current.name==='handout-intake'||current.p.from==='intake'))p={...p,from:'intake'};
 if(current.p.from==='my-handouts'&&intakeRoutes.has(name))p={...p,from:'my-handouts'};
 ({name,p}=centralNavigation(current,name,p));
 const next='#'+name+(Object.keys(p).length?'?'+new URLSearchParams(p):'');
 const destination=workspaceDestination(name,p);
 if(destination)location.assign(destination+next);
 else if(location.hash===next)void render();
 else location.hash=next;
}
const action=fn=>{const id=String(++counter);handlers.set(id,fn);return id;};
const button=(text,fn,cls='',disabled=false)=>`<button type="button" class="${cls}" data-click="${action(fn)}" ${disabled?'disabled':''}>${text}</button>`;
const iconButton=(name,label,fn,style='icon quiet')=>button(icon(name),fn,style).replace('<button ',`<button aria-label="${e(label)}" title="${e(label)}" `);
const editButton=(fn,bare=false)=>`<button type="button" class="icon ${bare?'bare':'quiet'}" aria-label="编辑" data-click="${action(fn)}">${icon('edit')}</button>`;
const badge=state=>`<span class="badge ${['correct','wrong'].includes(state)?state:''}">${e(labels[state]||state)}</span>`;
const nameOf=(items,id)=>items.find(x=>x.id===id)?.name||'';
const date=value=>value?new Date(value).toLocaleString('zh-CN',{hour12:false}):'—';
const options=(items,id)=>items.map(x=>`<option value="${e(x.id)}" ${x.id===id?'selected':''}>${e(x.name)}</option>`).join('');
const field=(label,name,value='',type='text',extra='')=>`<label class="field">${e(label)}<input name="${e(name)}" type="${type}" value="${e(value)}" ${extra}></label>`;
const select=(label,name,items,id)=>`<label class="field">${e(label)}<select name="${name}" required>${options(items,id)}</select></label>`;
function notice(message){const n=document.querySelector('#notice');n.textContent=message;n.classList.add('visible');clearTimeout(n.timer);n.timer=setTimeout(()=>n.classList.remove('visible'),4500);}
function showError(error){const message=error instanceof Error?error.message:String(error);const target=dialog.open?dialog:document.querySelector('main')||root;let box=target.querySelector(':scope > .error');if(!box){box=document.createElement('div');box.className='error';box.setAttribute('role','alert');target.append(box);}const h=errorHelp(error);box.innerHTML=`<strong>${e(h.title)}</strong><p>${e(h.message)}</p><p>${e(h.steps)}</p><div class="actions">${h.action==='jobs'?button('查看打印记录',()=>{dialog.close();go('jobs');}):h.action==='login'?button('重新登录',()=>{dialog.close();login();}):''}${button('复制问题信息',()=>navigator.clipboard.writeText(h.details).then(()=>notice('问题信息已复制')),'quiet')}</div>`;box.scrollIntoView({block:'nearest'});}
async function task(fn){if(busy)return;renderEpoch++;busy=true;root.inert=true;dialog.inert=true;try{await fn();}catch(error){showError(error);}finally{busy=false;root.inert=false;dialog.inert=false;}}
document.addEventListener('click',event=>{const b=event.target.closest('[data-click]');if(b&&!b.disabled){event.preventDefault();const fn=handlers.get(b.dataset.click);if(fn)void task(()=>fn(b));}});
function sameMaterialReviewView(before,after){const parse=value=>{const [name,query='']=value.replace(/^#/,'').split('?');return {name,p:new URLSearchParams(query)};};const a=parse(before),b=parse(after);return a.name==='material-edition'&&b.name===a.name&&a.p.get('id')===b.p.get('id')&&!!a.p.get('id')&&a.p.get('central')===b.p.get('central');}
async function api(path,method='GET',body,signal){const requestedRoute=location.hash,requestedEpoch=renderEpoch,requestedToken=token();const response=await (signal?fetchSearchRequest:fetchWithDeadline)(apiBase+centralApiPath(path,route()).replace(/^\//,''),{method,headers:{Authorization:'Bearer '+requestedToken,...(['/auth/password','/account/password'].includes(path)?browserSessionHeaders:{}),...(body instanceof FormData?{}:{'Content-Type':'application/json'})},body:body==null?undefined:body instanceof FormData?body:JSON.stringify(body),cache:'no-store',signal},path.startsWith('/module-library/search-index')?300000:body instanceof FormData||path.includes('/material-versions/')&&path.endsWith('/replace')?180000:(path.endsWith('/test')||path.startsWith('/module-library/books/')||path==='/module-library/documents')?150000:30000);if(path.startsWith('/module-library/')&&token()!==requestedToken)throw Error('stale-view');if(method==='GET'&&(requestedRoute!==location.hash&&!sameMaterialReviewView(requestedRoute,location.hash)||requestedEpoch!==renderEpoch))throw Error('stale-view');const data=response.status===204?null:await response.json().catch(()=>null);if(!response.ok){if(response.status===428){changePassword(true);return Promise.reject(Object.assign(Error(data?.message||'请先修改初始密码'),{status:428}));}if(response.status===401&&!path.startsWith('/auth/')){sessionStorage.removeItem('siyue_web_token');workspace=null;dialog.close();login();}throw Object.assign(Error(data?.message||`请求失败（${response.status}）`),{status:response.status,path,traceId:data?.traceId});}return data;}
function formData(form){return Object.fromEntries(new FormData(form));}
function bindForm(id,fn){document.getElementById(id).addEventListener('submit',event=>{event.preventDefault();const form=event.currentTarget;void task(()=>fn(formData(form),form));});}
function modal(title,html,wide=false){dialog.className=wide?'wide':'';dialog.innerHTML=`<div class="heading"><h2>${e(title)}</h2><div class="actions dialog-actions">${printDropMarkup()}${button(icon('close'),()=>dialog.close(),'icon bare')}</div></div>${html}`;dialog.querySelector('.icon').setAttribute('aria-label','关闭');if(!dialog.open)dialog.showModal();printTray?.refresh();}
function heading(title,back,actions='',titleActions=''){return `<div class="heading page-heading">${back?button(icon('back'),back,'icon bare').replace('<button ', '<button aria-label="返回" '):''}<h1>${e(title)}</h1>${titleActions?`<span class="title-actions">${titleActions}</span>`:''}<div class="actions">${actions}</div></div>`;}
function paint(html){
 if(viewKey!==location.hash)return;
 const main=document.querySelector('main'),same=renderedKey===viewKey,y=same?window.scrollY:0,x=same?window.scrollX:0;
 const cards=same?[...main.querySelectorAll('[data-question-id]')]:[];
 const anchor=cards.find(x=>x.getBoundingClientRect().bottom>100);
 const anchorId=anchor?.dataset.questionId,anchorTop=anchor?.getBoundingClientRect().top;
 const open=same?[...main.querySelectorAll('details')].map(x=>x.open):[];
 const fragment=document.createElement('template');fragment.innerHTML=html;const content=document.importNode(fragment.content,true);
 if(same){
  main.style.minHeight=main.getBoundingClientRect().height+'px';
  const existing=new Map(cards.map(x=>[x.dataset.questionId,x]));
  for(const next of content.querySelectorAll('[data-question-id]')){
   const old=existing.get(next.dataset.questionId);if(!old)continue;
   if(old.dataset.reviewState===next.dataset.reviewState){
    // Keep loaded images and expanded evidence, but bind actions to the latest revision.
    const buttons=next.querySelectorAll('[data-click]');old.querySelectorAll('[data-click]').forEach((x,i)=>{if(buttons[i])x.dataset.click=buttons[i].dataset.click;});next.replaceWith(old);
   }else if(old.dataset.previewState===next.dataset.previewState){
    const previous=old.querySelector('.question-preview'),target=next.querySelector('.question-preview');if(previous&&target){
      const newImages=target.querySelectorAll('img');
      previous.querySelectorAll('img').forEach((image,i)=>{if(newImages[i])image.alt=newImages[i].alt;});
      target.replaceWith(previous);
    }
   }
  }
 }
 main.replaceChildren(content);
 for(const row of main.querySelectorAll('.admin-list>.row,.roster-list>.row,.review-question>.question-toolbar')){
  const edit=row.querySelector(':scope > button[aria-label="编辑"],:scope > .actions > button[aria-label="编辑"]'),name=row.querySelector(':scope > .grow h2,:scope > .grow strong,:scope > h2');
  if(edit&&name){const line=document.createElement('div');line.className='name-with-actions';name.before(line);line.append(name,edit);const label='编辑'+name.textContent.trim();edit.setAttribute('aria-label',label);edit.title=label;}
 }

 const pageHeading=main.querySelector(':scope > .page-heading'),identity=document.querySelector('#page-identity');
 if(pageHeading&&identity){const title=pageHeading.querySelector('h1'),back=pageHeading.querySelector(':scope > [aria-label="返回"]');if(title){title.title=title.textContent;identity.replaceChildren(...[back,title,pageHeading.querySelector('.title-actions')].filter(Boolean));}if(!pageHeading.querySelector('.actions')?.children.length)pageHeading.remove();}

 if(same){main.querySelectorAll('details').forEach((x,i)=>{if(open[i]!==undefined)x.open=open[i]});
  const current=[...main.querySelectorAll('[data-question-id]')].find(x=>x.dataset.questionId===anchorId);
  window.scrollTo(x,current?window.scrollY+current.getBoundingClientRect().top-anchorTop:y);
  if(viewScrollGuard?.main!==main)main.style.minHeight='';
 }
 const printableRoute=route();if(['book','handout','grade'].includes(printableRoute.name)&&printableRoute.p.id){const title=document.querySelector('#page-identity h1');if(title){title.draggable=true;title.dataset.printSource=JSON.stringify({kind:printableRoute.name==='book'?'book':'handout',id:printableRoute.p.id});title.title='拖到打印区打印原稿';}}
 renderedKey=viewKey;
}

function empty(text,actions=''){return `<div class="empty"><p>${e(text)}</p>${actions}</div>`;}
function schedule(){clearTimeout(poll);const key=location.hash;poll=setTimeout(()=>{if(!busy&&!dialog.open&&key===location.hash)void render();else schedule();},3000);}
function shell(){root.innerHTML=`<header class="top"><div class="top-inner"><div id="page-identity" class="page-identity"></div><div class="search">${icon('search')}<input id="search" placeholder="${inTeaching?'查找讲义、题目或操作':route().name==='home'?'找班级':'查找班级或操作'}" aria-label="快速查找"><div id="search-results" class="search-results" hidden></div></div><button type="button" class="top-search-toggle icon bare" aria-label="快速查找" aria-controls="search" aria-expanded="false">${icon('search')}</button><span id="classroom-context">${classroomLink()}</span>${inTeaching?`<span class="account">${e(workspace.user.name)}</span>`:""}${printDropMarkup()}${button(icon('settings'),settings,'icon bare')}</div></header><main><div class="loading"><span class="spinner"></span>加载中</div></main>`;root.querySelector('.top-inner>button:last-child').setAttribute('aria-label','设置');
 const quick=root.querySelector('.top-search-toggle'),box=root.querySelector('.top .search'),input=box.querySelector('input');
 quick.onclick=()=>{const open=box.classList.toggle('quick-open');quick.setAttribute('aria-expanded',String(open));if(open)input.focus();};
 input.addEventListener('keydown',event=>{if(event.key==='Escape'){box.classList.remove('quick-open');quick.setAttribute('aria-expanded','false');quick.focus();}});
 document.querySelector('#search').addEventListener('input',event=>search(event.target.value));printTray?.refresh();}
const publicBankUrl = '/miniapp/workbench-next/library.html';
function search(value){
 const box=document.querySelector('#search-results'),q=value.trim();box.hidden=!q;if(!q)return;
 const connector=['WorkBuddy 接入 连接器',openConnector];
 const questionBank=['教研室公共题库',()=>{location.href=publicBankUrl;}];
 const commands=inTeaching
  ? [['讲义书架 模块',()=>go('module-library')],['共享讲义 下载 原文件夹',()=>go('material-library')],['可用原题 知识点组题',()=>go('question-bank')],questionBank,...(canBrowseLibrary()?[['讲义审核',()=>go('central-research')]]:[]),connector]
  : [['我的讲义',()=>go('my-handouts')],['课次总览',()=>go('sessions')],['操作手册',()=>go('manual')],['直接打印',()=>go('direct')],['打印记录',()=>go('jobs')],['生成记录',()=>go('exports')],questionBank,['添加班级',addClass],connector,...(workspace.user.role==='admin'?[['账号管理',()=>go('admin',{tab:'staff'})],['组织管理',()=>go('admin')],['使用统计',()=>go('usage-statistics')],['操作记录',()=>go('activity')],['AI 模型设置',modelSettings]]:[])];
 const classes=inTeaching?[]:workspace.classes.filter(x=>x.name.includes(q)).map(x=>[x.name,()=>openClass(x.id)]);
 const results=[...classes,...commands.filter(([label])=>label.includes(q))];
 box.innerHTML=results.length?results.map(([label,fn])=>button(e(label),fn)).join(''):'<p class="muted">没有匹配结果</p>';
}
function login(){
 document.querySelector('.platform-shell [data-module="central-research"]')?.setAttribute('hidden','');
 printTray?.reset();disposeBookSplit();clearTimeout(poll);root.innerHTML=`<div class="login"><div><h1>${inTeaching?'教研室':'错题打印'}</h1></div><form id="login"><h2>登录</h2>${field('账号','account','','text','autocomplete="username" required')}${field('密码','password','','password','autocomplete="current-password" required')}<button class="primary" type="submit">登录</button><div id="login-error" role="alert"></div></form></div>`;bindForm('login',async values=>{try{const result=await api('/auth/password','POST',values);updateBrowserSession(result.token);initialProof.remember(result,values.password);if(inTeaching||route().name==='my-handouts')await render();else go('home');}catch(error){const box=document.querySelector('#login-error');if(box){box.className='error';box.textContent=error.message;}else throw error;}});}
async function render(savedReview){
 const requested=route(),destination=workspaceDestination(requested.name,requested.p);
 if(destination){location.replace(destination+location.hash);return;}
 if(bookSplitView&&bookSplitView.route!==location.hash)disposeBookSplit();renderEpoch++;clearTimeout(poll);blobs.forEach(URL.revokeObjectURL);blobs=[];if(!token()){login();return;}viewKey=location.hash;const current=viewKey;const previous=renderedKey===current?document.querySelector('main')?.innerHTML:null;const previousHandlers=new Map(handlers);let scrollGuard=null;try{if(!workspace){const initial=await api('/workspace');research=initial.user.role==='admin'?await api('/central-research/me'):null;workspace=initial;
  if(inTeaching)document.querySelector('.platform-shell [data-module="central-research"]')?.toggleAttribute('hidden',!research?.canReview);
 const requestedReturn=new URLSearchParams(location.search).get('platform_return');
 if(requestedReturn){
  const destination=new URL(requestedReturn,location.origin);
  if(destination.origin===location.origin&&['/miniapp/collaboration/','/miniapp/question-bank/','/miniapp/academic-pilot/'].includes(destination.pathname)){
   location.replace(destination);return;
  }
 }
 personalResearch=await checkPersonalResearch();
 if(personalResearch&&(new URLSearchParams(location.search).get('return_research')==='class-analysis'||route().name==='research')){openPersonalResearch();return;}
  }if(current!==location.hash)return;
 const {name,p}=route();
 if(!canBrowseLibrary()&&name==='handout-library'){location.replace('#material-library');return;}
 if(!canBrowseLibrary()&&name==='central-research'){location.replace('#question-bank');return;}
 if(!canBrowseLibrary()&&p.central==='1'){
  delete p.central;delete p.centralTab;delete p.centralCategory;delete p.category;
  const params=new URLSearchParams(p).toString();location.replace('#'+name+(params?'?'+params:''));return;
 }
 if(!previous){handlers.clear();shell();}scrollGuard=beginViewScroll(current);if(p.central!=='1'&&p.classId)rememberClassroom({classId:p.classId});else if(p.central!=='1'&&['class','roster'].includes(name)&&p.id)rememberClassroom({classId:p.id});const pages={'module-library':moduleLibraryPage,'central-research':centralResearchPage,'book-pages':bookPagesPage,'material-edition':materialEditionPage,'material-library':materialLibraryPage,'question-bank':materialQuestionBankPage,courses:courseLibraryPage,course:sharedCoursePage,'course-materials':courseMaterialsPage,'my-handouts':myHandoutsPage,'handout-library':handoutLibraryPage,'handout-intake':handoutIntakePage,setup:classSetupPage,integrations:integrationsPage,manual:manualPage,sessions:sessionsPage,session:sessionPage,home:home,class:classPage,roster:rosterPage,book:bookPage,handout:handoutPage,grade:gradePage,direct:directPage,exports:exportsPage,preview:previewPage,jobs:jobsPage,history:historyPage,admin:adminPage,'usage-statistics':usageStatisticsPage,activity:activityPage};await (pages[name]||home)(p,name==='handout' && savedReview?.route===current?savedReview:undefined);const liveActions=new Set([...document.querySelectorAll('[data-click]')].map(x=>x.dataset.click));for(const key of handlers.keys())if(!liveActions.has(key))handlers.delete(key);}catch(error){if(error.status===428||error.message==='stale-view')return;if(workspace&&document.querySelector('main')){if(previous){handlers=new Map([...previousHandlers,...handlers]);if(document.querySelector('#setup-roster'))scheduleClassSetup();else paint(previous);}else paint(empty('暂时无法加载',button('重试',render)));showError(error);}else if(token()) {root.innerHTML=`<main>${empty('连接未完成',button('重试',render))}</main>`;showError(error);}}finally{finishViewScroll(scrollGuard);}}
window.addEventListener('hashchange',()=>{dialog.close();void render();});
async function openClass(id){
 const entryToken=token(),entryRoute=location.hash;
 let allowed=false;
 try{const response=await fetchWithDeadline(apiBase+'academic-pilot/me',{headers:{Authorization:'Bearer '+entryToken},cache:'no-store'},1200);allowed=response.ok&&(await response.json()).beta===true;}catch{/* Unavailable Beta keeps the normal class entry. */}
 if(entryToken!==token()||entryRoute!==location.hash)return;
 if(!allowed){go('class',{id,central:'0'});return;}
 modal(nameOf(workspace.classes,id),`<div class="stack">${button('记录错题',()=>{dialog.close();go('class',{id,central:'0'});})}${button('点名 <small>Beta</small>',()=>{sessionStorage.setItem('siyue.academic-pilot.session.v1',entryToken);const target=new URL('../academic-pilot/',apiBase);target.search=new URLSearchParams({classId:id,module:'attendance'});location.assign(target.href);})}</div>`);
}
function classCardAction(svg,label,c,fn){return `<button type="button" class="class-card-action ${svg==='trash'?'class-card-delete':''}" aria-label="${label}班级：${e(c.name)}" title="${label}班级" data-click="${action(fn)}">${icon(svg)}</button>`;}
function deleteClass(c){modal('删除班级',`<p>确认删除“${e(c.name)}”？</p><p class="muted">删除后，该班级将从所有老师的班级列表移除。学生、课次、讲义及历史记录仍会保留。</p><div class="actions">${button('取消',()=>dialog.close(),'quiet')}${button('确认删除',async()=>{await api('/classes/'+c.id+'?'+new URLSearchParams({expectedName:c.name,expectedCampusId:c.campusId}),'DELETE');workspace=await api('/workspace');dialog.close();await render();notice('已删除班级：'+c.name);},'primary')}</div>`);}
function classCreatorLabel(c){return workspace.user.role==='admin'?' · 创建人：'+e(workspace.classCreators?.[c.id]||'历史记录未注明'):'';}
function classCreatorFilter(){
 if(workspace.user.role!=='admin')return '';
 const groups=new Map();for(const c of workspace.classes){const id=workspace.classCreatorIds?.[c.id]||'unknown';if(!groups.has(id))groups.set(id,{id,name:workspace.classCreators?.[c.id]||'历史记录未注明',count:0});groups.get(id).count++;}
 const teachers=[...groups.values()].sort((a,b)=>a.name.localeCompare(b.name,'zh-CN')||a.id.localeCompare(b.id));const duplicates=new Map();
 const items=[{id:'',name:'全部老师'},...teachers.map(t=>{const same=teachers.filter(x=>x.name===t.name).length;const n=(duplicates.get(t.name)||0)+1;duplicates.set(t.name,n);return {id:t.id,name:t.name+(same>1?'（同名'+n+'）':'')+' · '+t.count+' 个班级'};})];
 return `<div class="class-creator-filter"><label for="class-creator-filter">创建老师</label><select id="class-creator-filter">${options(items,'')}</select><span id="class-filter-count" class="muted" role="status" aria-live="polite"></span></div>`;
}
function bindClassCreatorFilter(){
 const select=document.querySelector('#class-creator-filter');if(!select)return;
 const key='siyue.class-creator-filter:'+workspace.user.id;const saved=sessionStorage.getItem(key)||'';select.value=[...select.options].some(o=>o.value===saved)?saved:'';
 const cards=[...document.querySelectorAll('.class-card-managed[data-creator-id]')];const update=()=>{let count=0;for(const card of cards){card.hidden=!!select.value&&card.dataset.creatorId!==select.value;if(!card.hidden)count++;}sessionStorage.setItem(key,select.value);document.querySelector('#class-filter-count').textContent=`${count} / ${cards.length} 个班级`;};select.addEventListener('change',update);update();
}
async function home({choose}={}){workspace=await api('/workspace');const context=currentClassroom();if(choose!=='1'&&context){go('class',{id:context.classId});return}paint(heading('班级',null)+`<div class="home-toolbar">${classCreatorFilter()}</div><div class="grid">${workspace.classes.map(c=>`<article class="class-card class-card-managed" data-creator-id="${e(workspace.classCreatorIds?.[c.id]||'unknown')}"><div class="class-card-content"><div class="class-card-title"><h2><button type="button" class="class-card-open" data-click="${action(()=>openClass(c.id))}">${e(c.name)}</button></h2><span class="class-card-tools">${workspace.user.role==='admin'||workspace.user.role==='teacher'?classCardAction('edit','编辑',c,()=>editClass(c)):''}${workspace.user.role==='admin'||(workspace.user.role==='teacher'&&c.ownerStaffId===workspace.user.id)?classCardAction('trash','删除',c,()=>deleteClass(c)):''}</span></div><small>${e(nameOf(workspace.campuses,c.campusId))}${classCreatorLabel(c)}</small></div><span class="class-card-chevron" aria-hidden="true">${icon('next')}</span></article>`).join('')}<button class="class-card add" aria-label="新建班级" data-click="${action(addClass)}">${icon('plus')}<span>新建班级</span></button></div>`);bindClassCreatorFilter();}
function bookshelfUi(){return {api,apiBase,dialog,modal,button,go,openResource,safeResource:url=>safeResource(url,apiBase)};}
async function handoutLibraryPage(params){return renderHandoutLibrary(params,{role:workspace.user.role,api,apiBase,paint,heading,button,go,openResource,downloadCsv:downloadHandoutLibraryCsv,previewUpload:payload=>openUploadBook(payload,bookshelfUi())});}
async function myHandoutsPage({q='',status='',page='1'}){
 const filters={q:q.trim().slice(0,120),status:status==='review'?'review':'',page:String(Math.max(1,Math.min(1000000,parseInt(page,10)||1)))};
 const {items,pagination}=await api('/my-handouts?'+new URLSearchParams(filters));
 const change=next=>go('my-handouts',{...filters,...next});
 if(pagination.totalPages&&pagination.page>pagination.totalPages){change({page:pagination.totalPages});return;}
 const tabs=[['','全部'],['review','待拆分 / 校对']].map(([value,label])=>
  `<button type="button" class="${value===filters.status?'primary':'quiet'}" aria-pressed="${value===filters.status}" data-upload-status="${value}">${label}</button>`).join('');
 const cards=items.map(item=>{
  const target=libraryTarget(item.openUrl,apiBase);
  const needsSplit=item.kind==='book'&&item.state==='review';
  const publishedHandout=item.kind==='handout'&&item.state==='published';
  const action=needsSplit?'开始拆分':item.kind==='handout'&&item.state==='draft'?'继续校对':publishedHandout?'查看讲义':'打开讲义';
  const open=()=>publishedHandout?openCourseLecturePreview({handoutId:item.id,title:item.fileName},bookshelfUi())
   :go(target.name,{...target.p,from:'my-handouts'});
  const context=[item.className,item.courseName,new Date(item.createdAt).toLocaleDateString('zh-CN',{timeZone:'Asia/Shanghai'}),item.lectureCount?item.lectureCount+' 讲':''].filter(Boolean).join(' · ');
  const remove=()=>removePersonalHandout(item);
  return `<article class="card my-handout"><div class="row"><div class="grow my-handout-title"><h2>${e(item.fileName)}</h2><small>${e(context)}</small></div>
   <div class="actions"><span class="badge">${e(needsSplit?'待拆分':libraryState(item.status))}</span>${target?button(action,open,needsSplit||item.state==='draft'?'primary':'quiet'):'<small>仅可查看上传记录</small>'}${iconButton('trash','从我的讲义删除 '+item.fileName,remove,'class-card-action class-card-delete')}</div></div></article>`;
 }).join('');
 const pager=pagination.totalPages>1?`<div class="library-page-nav">${button('上一页',()=>change({page:pagination.page-1}),'quiet',pagination.page===1)}<span class="muted">${pagination.page} / ${pagination.totalPages}</span>${button('下一页',()=>change({page:pagination.page+1}),'quiet',pagination.page===pagination.totalPages)}</div>`:'';
 paint(heading('我的讲义',null)+`<section id="my-handouts" class="stack"><form id="my-handout-search" class="card">
  <div class="actions" role="group" aria-label="上传状态">${tabs}</div>
  <div class="library-search"><input name="q" type="search" value="${e(filters.q)}" maxlength="120" aria-label="搜索上传记录" placeholder="搜索文件名、班级或课程"><button type="submit">搜索</button></div>
  <p class="muted" role="status">${pagination.total} 份讲义</p></form>${cards||empty(filters.q?'没有找到符合条件的讲义':filters.status?'暂无待拆分或校对的讲义':'还没有上传讲义')}${pager}</section>`);
 bindForm('my-handout-search',v=>change({q:v.q.trim(),page:1}));
 for(const tab of document.querySelectorAll('[data-upload-status]'))tab.onclick=()=>change({status:tab.dataset.uploadStatus,page:1});
}

function removePersonalHandout(item){
 modal('从我的讲义删除',`<p>确认从个人列表移除「${e(item.fileName)}」？</p><p class="muted">班级讲义、共享资料和历史课次会保留。</p><div class="actions">${button('取消',()=>dialog.close(),'quiet')}${button('确认删除',async()=>{
  await api('/my-handouts/'+item.kind+'/'+item.id,'DELETE');
  dialog.close();
  await render();
  notice('已从我的讲义删除');
 },'primary')}</div>`);
}

function backToUploadScope(classId,courseId){
 if(route().p.from==='my-handouts')return go('my-handouts');
 return go(classId?'class':courseId?'course':'courses',classId||courseId?{id:classId||courseId}:{});
}
async function downloadHandoutLibraryCsv(query){
 const response=await fetchWithDeadline(apiBase+'handout-library/export.csv'+(query?'?'+query:''),{headers:{Authorization:'Bearer '+token()},cache:'no-store'},30000);
 if(!response.ok){const error=await response.json().catch(()=>null);throw Error(error?.message||'导出未完成，请重试');}
 if(!response.headers.get('content-type')?.includes('text/csv'))throw Error('未取得整理清单，请刷新后重试');
 const file=await response.blob(),url=URL.createObjectURL(file);blobs.push(url);const anchor=document.createElement('a');anchor.href=url;anchor.download='全部讲义-'+new Date().toISOString().slice(0,10)+'.csv';anchor.click();notice('整理清单已下载');
}
function bindRecognitionChoice(form){const mode=form.elements.recognitionMode,force=form.elements.forceReparse;if(mode&&force)mode.addEventListener('change',()=>{force.checked=true;});}
function changePassword(required=false){
const verified=required&&initialProof.current(token())!==undefined;
root.innerHTML=`<main><div class="card" style="max-width:460px;margin:64px auto"><h1>${required?'请先修改初始密码':'修改密码'}</h1><p class="muted">${verified?'请设置至少8位的新密码，不能与刚才的登录密码或初始密码相同。':'当前密码请填写刚才登录此账号时使用的密码，不是准备设置的新密码。新密码至少8位，且不能与当前密码或初始密码相同。忘记当前密码请联系管理员重置。'}</p><form id="change-password">${verified?'<p class="muted">刚才的登录密码已验证，请直接设置新密码。</p>':field('当前密码','currentPassword','','password','required autocomplete="current-password"')}${field('新密码','newPassword','','password','required minlength="8" maxlength="256" autocomplete="new-password"')}${field('再次输入新密码','confirmPassword','','password','required minlength="8" maxlength="256" autocomplete="new-password"')}<button class="primary">保存并进入</button></form></div></main>`;
root.querySelector('#change-password').insertAdjacentHTML('beforeend','<button type="button" id="password-signout" class="quiet">退出并重新登录</button>');root.querySelector('#password-signout').onclick=()=>task(async()=>{initialProof.clear();await logoutBrowserSession();workspace=null;login();});
bindForm('change-password',async v=>{if(verified){const current=initialProof.current(token());if(current===undefined){changePassword(required);throw Error('登录验证已超时，请填写当前密码后再试');}v.currentPassword=current;}if(v.newPassword!==v.confirmPassword)throw Error('两次新密码不一致，请重新输入');const r=await api('/account/password','POST',v);initialProof.clear();updateBrowserSession(r.token);workspace=null;await render();});
}
function resetPassword(staff){modal('重置密码',`<p>确认重置“${e(staff.name)}”的密码？重置后须用初始密码登录并立即改密，原登录将失效。</p><div class="actions">${button('取消',()=>dialog.close(),'quiet')}${button('确认重置',async()=>{await api('/admin/accounts/'+staff.id+'/reset-password','POST',{password:'sikejiaoyu'});dialog.close();notice('密码已重置，下次登录须改密');})}</div>`);}
function settings(){const admin=workspace.user.role==='admin';modal('设置',`<div class="settings-grid">${button('WorkBuddy 接入',openConnector)}${button('我的课程',()=>{dialog.close();go('courses');})}${button('返回当前课堂',()=>{dialog.close();resumeClassroom();})}${button('切换班级',()=>{dialog.close();go('home',{choose:'1',central:'0'});})}${button('课次总览',()=>{dialog.close();go('sessions');})+button('打印记录',()=>{dialog.close();go('jobs');})}${button('生成记录',()=>{dialog.close();go('exports');})}${button('修改密码',()=>{dialog.close();changePassword();})}${button('操作手册',()=>{dialog.close();go('manual');})}${admin?button('账号管理',()=>{dialog.close();go('admin',{tab:'staff'});})+button('帮助老师打印',()=>{dialog.close();go('home',{choose:'1',central:'0'});})+button('组织管理',()=>{dialog.close();go('admin');})+button('使用统计',()=>{dialog.close();go('usage-statistics');})+button('操作记录',()=>{dialog.close();go('activity');})+button('打印助手',installer)+button('AI 模型设置',modelSettings):''}</div><div class="row"><span class="grow muted">${e(workspace.user.name)} · ${admin?'管理员':'教师'}</span>${button('退出登录',async()=>{initialProof.clear();await logoutBrowserSession();workspace=null;printCandidates.clear();dialog.close();login();},'quiet')}</div>`);}
function addClass(draft={}){
 const requestId=draft.requestId||crypto.randomUUID();
 modal('添加班级',`<form id="add-class">${field('班级名称','name',draft.name||'','text','required maxlength="120" placeholder="例如：初二数学A+上午班"')}<p class="muted">命名建议：年级＋科目＋等级＋上课时间，例如“初二数学A+上午班”。</p><label class="field">搜索校区<input id="campus-search" placeholder="输入校区名称或城市" autocomplete="off"></label>${select('校区','campusId',[{id:'',name:'请选择校区'},...workspace.campuses.map(c=>({...c,name:(c.city?c.city+' · ':'')+c.name}))],draft.campusId||'')}<p id="campus-search-hint" class="muted"></p>${button('找不到校区？新建校区',()=>{const form=document.querySelector('#add-class');newClassCampus({...formData(form),requestId},document.querySelector('#campus-search').value);},'quiet')}<label class="field">课程（可选）<select name="courseId">${options([{id:'',name:'暂不绑定课程'},...workspace.courses],draft.courseId||'')}</select></label><p class="muted">默认不绑定课程，上传的讲义会自动归入当前班级。</p><button type="submit" class="primary">添加班级</button></form>`);
 const search=document.querySelector('#campus-search'),campus=document.querySelector('#add-class select[name=campusId]');
 search.addEventListener('input',()=>{const q=search.value.trim().toLocaleLowerCase(),selected=campus.value;const matches=workspace.campuses.filter(c=>(c.name+' '+(c.city||'')).toLocaleLowerCase().includes(q));campus.innerHTML=options([{id:'',name:matches.length?'请选择校区':'未找到校区，请新建'},...matches.map(c=>({...c,name:(c.city?c.city+' · ':'')+c.name}))],matches.some(c=>c.id===selected)?selected:'');document.querySelector('#campus-search-hint').textContent=matches.length?'':'没有匹配校区，可点击下方按钮新建。';});
 bindForm('add-class',async values=>{const c=await api('/classes','POST',{...values,courseId:values.courseId||null,requestId});workspace=await api('/workspace');dialog.close();beginClassSetup(c.id);});
}
function newClassCampus(draft,name){
 modal('新建校区',`<form id="new-class-campus">${field('校区名称','name',name||'','text','required maxlength="120" placeholder="例如：历下校区"')}${field('所在城市','city','','text','required maxlength="120" placeholder="例如：济南"')}<p class="muted">请填写正式名称；同城市、同名称的已有校区会直接选用。</p><div class="actions">${button('返回填写班级',()=>addClass(draft),'quiet')}<button type="submit" class="primary">创建并选择此校区</button></div></form>`);
 bindForm('new-class-campus',async values=>{const campus=await api('/campuses','POST',values);workspace=await api('/workspace');addClass({...draft,campusId:campus.id});});
}

function classCourseEntry(schoolClass){
 const linked=classCourses(workspace,schoolClass.id),canLink=workspace.user.role==='admin'||schoolClass.ownerStaffId===workspace.user.id;
 const openCourse=c=>go('course',{id:c.id,classId:schoolClass.id});
 const choose=()=>{
   if(linked.length===1)return openCourse(linked[0]);
   modal('已关联课程','<div class="course-choice-list">'+linked.map(c=>button(e(c.name),()=>{dialog.close();openCourse(c);},'name-link')).join('')+'</div>');
 };
 const names=linked.length?button('<span>'+e(linked[0].name)+'</span>'+(linked.length>1?'<small>等 '+linked.length+' 门</small>':'')+icon('next'),choose,'linked-course-name'):'<span class="unlinked-course">尚未关联</span>';
 const link=canLink?button(icon('linkCourse'),()=>linkClassCourse(schoolClass),'icon bare').replace('<button ','<button aria-label="关联课程" title="关联课程" '):'';
 return '<section class="linked-course-strip" aria-label="班级关联课程"><strong>关联课程</strong>'+names+link+'</section>';

}
function linkClassCourse(schoolClass){
 const linked=new Set(classCourses(workspace,schoolClass.id).map(c=>c.id));
 const available=workspace.courses.filter(c=>!linked.has(c.id));
 modal('关联课程',`<form id="link-class-course"><p>为“${e(schoolClass.name)}”选择课程。已关联的课程会继续保留。</p>${courseRelationshipMarkup()}<label class="field">查找课程<input id="class-course-search" type="search" placeholder="输入课程名称、年级或学期" autocomplete="off"></label><label class="field">选择课程<select name="courseId" id="class-course-select" required></select></label><p id="class-course-hint" class="muted" role="status"></p><div class="actions"><button type="submit" class="primary" disabled>确认关联</button>${button('新建课程并关联',()=>createCourse(schoolClass),'quiet')}${button('取消',()=>dialog.close(),'quiet')}</div></form>`);
 const form=document.querySelector('#link-class-course'),search=form.querySelector('#class-course-search'),pick=form.querySelector('#class-course-select'),submit=form.querySelector('[type="submit"]');
 const update=()=>{const q=search.value.trim().toLocaleLowerCase(),selected=pick.value,found=available.filter(c=>c.name.toLocaleLowerCase().includes(q));pick.innerHTML=options([{id:'',name:'请选择课程'},...found],found.some(c=>c.id===selected)?selected:'');submit.disabled=!pick.value;form.querySelector('#class-course-hint').textContent=found.length?`${found.length} 门课程可选`:(available.length?'没有匹配的课程，请换个关键词。':'当前可用课程均已关联。');};
 search.addEventListener('input',update);pick.addEventListener('change',()=>{submit.disabled=!pick.value;});update();
 bindForm('link-class-course',async v=>{const course=available.find(c=>c.id===v.courseId);if(!course)throw Error('请选择要关联的课程');await api(`/classes/${encodeURIComponent(schoolClass.id)}/courses`,'POST',{courseId:course.id});workspace=await api('/workspace');dialog.close();await render();notice('已关联课程：'+course.name);});
}
function editClass(c){modal('编辑班级',`<form id="edit-class">${field('班级名称','name',c.name,'text','required maxlength="120"')}${select('校区','campusId',workspace.campuses,c.campusId)}<button class="primary">保存</button></form>`);bindForm('edit-class',async v=>{await api('/classes/'+c.id,'PUT',{...v,expectedName:c.name,expectedCampusId:c.campusId});workspace=await api('/workspace');dialog.close();await render();notice('班级信息已更新');});}
async function classPage({id,handouts:showHandouts,next}){const d=await classLessonDetail(id);const sessions=await synchronizedClassSessions(id,d);const courses=classCourses(workspace,id);const allowedCourses=courses.length?courses:d.courses;let books=[];for(const c of allowedCourses){try{books.push(...await api(`/classes/${id}/books?courseId=${c.id}`));}catch(error){if(error.status===401||error.message==='stale-view')throw error;showError(error);}}const viewData={d,sessions,books,showHandouts,next},queueEntries=[...books.map(b=>['book:'+b.id,b.queue,b.state]),...d.handouts.map(h=>['handout:'+h.id,h.queue,h.state])],pending=books.some(b=>queueActive(b.queue,b.state))||d.handouts.some(h=>queueActive(h.queue,h.state));if(queueViewUnchanged('class:'+id,viewData,queueEntries)){if(pending)schedule();return;}rememberClassroom({classId:id,className:d.schoolClass.name});const titleActions=button(icon('edit'),()=>editClass(d.schoolClass),'class-card-action').replace('<button ','<button aria-label="编辑班级" title="编辑班级" ')+button(icon('switch'),()=>go('home',{choose:'1'}),'class-card-action').replace('<button ','<button aria-label="切换班级" title="切换班级" ');paint(heading(d.schoolClass.name,()=>go('home',{choose:'1'}),'',titleActions)+classCourseEntry(d.schoolClass)+

 `<div class="stack"><section class="class-section" aria-label="课次"><div class="class-section-heading"><h2>课次</h2><div class="row-actions">${!d.students.length||!d.handouts.some(h=>h.state==='published')?button('班级准备',()=>beginClassSetup(id),'quiet'):''}${button('新建课次',()=>newClassSession(d,id,allowedCourses),'quiet')}${button('上传讲义',()=>uploadBooks(id,allowedCourses),'quiet')}</div></div>${classLectureRows(d,id,sessions,next)}</section>
 <section class="card class-roster" aria-label="学生名单"><div class="class-section-heading"><h2>学生名单 <small>${d.students.length} 人</small></h2>${button(icon('edit'),()=>go('roster',{id}),'icon quiet').replace('<button ','<button aria-label="管理学生名单" title="管理学生名单" ')}</div><div class="class-student-names">${d.students.map(s=>`<span>${e(s.name)}</span>`).join('')||'<p class="muted">还没有学生，点击右侧编辑图标添加或导入名单。</p>'}</div></section><div id="imports"></div></div>`);
 const target=document.querySelector('#imports');if(target&&books.length){target.innerHTML=`<h2 style="margin:16px 0">导入记录</h2><div class="card">${books.map(b=>`<div class="row" ${printSourceAttrs({kind:'book',id:b.id})}><div class="grow">${e(b.fileName)}<small>${b.error?'<br>'+e(b.error):''}</small>${bookImportProgress(b)}</div>${badge(b.state)}${button('查看',()=>go('book',{id:b.id,classId:id}),'quiet')}</div>`).join('')}</div>`;}rememberQueueView('class:'+id,viewData);if(pending)schedule();}
async function classLessonDetail(id){
 const detail=await api('/classes/'+encodeURIComponent(id));
 const courseIds=[...new Set(detail.lectures.filter(l=>!l.classId).map(l=>l.courseId))];
 const sources=await Promise.all(courseIds.map(courseId=>api('/courses/'+encodeURIComponent(courseId)+'/materials')));
 detail.courseMaterials=sources.flatMap(source=>source.materials||[]);return detail;
}
function lectureActions(l,canManage){if(!canManage)return '';const label='第'+l.sequence+'讲 · '+l.title;return `<span class="lecture-tools">${button(icon('edit'),()=>editLecture(l),'class-card-action').replace('<button ','<button type="button" aria-label="编辑讲次：'+e(label)+'" title="编辑讲次" ')}${button(icon('trash'),()=>deleteLecture(l),'class-card-action class-card-delete').replace('<button ','<button type="button" aria-label="删除讲次：'+e(label)+'" title="删除讲次" ')}</span>`;}
function lectureScopeNote(l){return l.classId?'仅修改当前班级的讲次。':'这是课程共享讲次，修改会同步影响所有关联班级。';}
function editLecture(l){modal('编辑讲次',`<form id="edit-lecture"><p class="muted">${lectureScopeNote(l)}</p>${field('讲次序号','sequence',l.sequence,'number','required min="1" max="10000" step="1"')}${field('讲次标题','title',l.title,'text','required maxlength="120"')}<button class="primary">保存</button></form>`);bindForm('edit-lecture',async v=>{await api('/lectures/'+l.id,'PUT',{title:v.title,sequence:Number(v.sequence),expectedTitle:l.title,expectedSequence:l.sequence});dialog.close();await render();notice('讲次信息已更新');});}
function deleteLecture(l){modal('删除讲次',`<p>确认删除“第${e(l.sequence)}讲 · ${e(l.title)}”？</p><p class="muted">${l.classId?'该讲次将从本班列表移除。':'这是课程共享讲次，删除会从所有关联班级的讲次列表移除。'}讲义原稿及历史记录保留。</p><div class="actions">${button('取消',()=>dialog.close(),'quiet')}${button('确认删除',async()=>{await api('/lectures/'+l.id+'?'+new URLSearchParams({expectedTitle:l.title,expectedSequence:l.sequence}),'DELETE');dialog.close();await render();notice('讲次已删除');},'primary')}</div>`);}
function lectureDateBadge(sequence,sessions){
 const date=sessions.map(s=>s.lessonDate||'').find(s=>/^\d{4}-\d{2}-\d{2}$/.test(s));
 if(date)return '<span class="lecture-date" aria-label="'+e(date)+'"><small>'+Number(date.slice(5,7))+' 月</small><b>'+Number(date.slice(8))+'</b></span>';
 return '<span class="lecture-index" aria-hidden="true"><small>讲次</small><b>'+e(sequence)+'</b></span>';
}
function classLectureRows(d,classId,sessions=[],next=''){
 const rows=[...d.lectures].sort((a,b)=>String(a.courseId).localeCompare(String(b.courseId))||Number(a.sequence)-Number(b.sequence));
 const multipleCourses=new Set(rows.map(l=>l.courseId)).size>1;let previousCourse='';
 const assignedSessions=new Set();
 const rendered=rows.map(l=>{
  const handouts=d.handouts.filter(h=>h.lectureId===l.id).sort((a,b)=>b.version-a.version);
  const current=handouts.find(h=>h.id===next)||handouts.find(h=>h.state==='published')||handouts[0];
  const lessons=sessions.filter(session=>handouts.some(h=>h.id===session.handoutId));lessons.forEach(session=>assignedSessions.add(session.id));
  const sources=(d.courseMaterials||[]).filter(m=>m.lectureIds.includes(l.id));
  const source=sources.find(m=>m.role==='handout'&&m.audience!=='teacher')||sources.find(m=>m.audience!=='teacher')||sources[0];
  const preview=()=>current?(current.state==='published'?openCourseLecturePreview({handoutId:current.id,title:l.title},bookshelfUi()):go('handout',{id:current.id,classId})):source?previewClassSource(source,l,sources):go('course-materials',{id:l.courseId,classId,lectureId:l.id});
  const caption=(current?.id===next?'下一讲 · ':'')+'第'+l.sequence+'讲 · '+l.title;
  const lectureTitle=button(e(caption),preview,'lecture-open name-link');
  const detailName=current?'v'+current.version:source?'课程共享资料':'待备课';
  const versions=button(e(detailName),()=>lectureMaterials(d,l,classId),'lecture-version bare')
    .replace('<button ','<button aria-label="第'+e(l.sequence)+'讲资料与版本" title="讲次资料与版本" ');

  const group=multipleCourses&&previousCourse!==l.courseId?`<h3 class="lecture-course-label">${e(nameOf(d.courses,l.courseId))}</h3>`:'';previousCourse=l.courseId;
  return `${group}<div class="lecture-item" data-class-lecture="${e(l.id)}"><div class="lecture-main-row">${lectureDateBadge(l.sequence,lessons)}<div class="grow"><div class="lecture-title"><h2>${lectureTitle}</h2>${lectureActions(l,workspace.user.role==='admin'||(l.classId&&workspace.user.role==='teacher')||workspace.courses.some(c=>c.id===l.courseId&&c.canManage))}</div><small class="lecture-meta">${versions}</small>${current?badge(current.state):''}${current?queueInfo(current.queue,current.state,'handout:'+current.id):''}</div></div>${lessons.map(session=>`<div class="row"><small class="grow">${e(session.lessonDate||'待安排上课')} · ${session.reviewed}/${session.total} 人已标记</small>${button('课堂标记',()=>go('session',{id:session.id}))}</div>`).join('')}</div>`;
 }).join('');
 const history=sessions.filter(session=>!assignedSessions.has(session.id)).map(session=>`<div class="card row"><div class="grow"><h2>第${e(session.sequence)}讲 · ${e(session.title)}</h2><small>${e(session.lessonDate||'待安排上课')}</small></div>${button('课堂标记',()=>go('session',{id:session.id}))}</div>`).join('');
 return rendered||history?`<div class="class-lecture-list">${rendered}</div>${history?'<h3>历史课次</h3>'+history:''}`:empty('此班尚无讲次，关联已有课程后会自动显示，也可上传自己的讲义');
}
async function previewClassSource(material,lecture,related){
 const sections=await api(`/course-material-library/${encodeURIComponent(material.courseId)}/${encodeURIComponent(material.id)}/sections`);
 const section=sections.lectures.find(item=>item.id===lecture.id);
 if(section?.previewAvailable)return openMaterialLecture({material,lecture:section,related,sourceEditionId:sections.sourceEditionId},bookshelfUi());
 return openMaterialBook({material,related},bookshelfUi());
}

function bookImportProgress(book){
 if(['awaiting-approval','rejected','library-reused'].includes(book.state))return `<small class="muted">${e(labels[book.state])}</small>`;
 if(!queueActive(book.queue,book.state))return '';
 return `<div class="import-progress" role="status"><progress aria-label="${e(book.fileName)}解析进度"></progress><small>${book.state==='queued'?'讲义已上传，正在排队解析':'正在解析讲义，Word 会自动转换为页面预览，疑难页保留供人工框选'}；完成后自动更新。</small>${queueInfo(book.queue,book.state,'book:'+book.id)}</div>`;
}
function queueInfo(queue,state,key){const text=formatQueueEstimate(queue,state);return `<small class="muted queue-estimate" data-queue-key="${e(key)}" ${text?'':'hidden style="display:none"'}>${e(text)}</small>`;}
function refreshQueueInfo(entries){
 const main=document.querySelector('main');if(!main)return;
 const nodes=new Map([...main.querySelectorAll('[data-queue-key]')].map(node=>[node.dataset.queueKey,node]));
 for(const [key,queue,state] of entries){const node=nodes.get(key);if(!node)continue;const text=formatQueueEstimate(queue,state);if(node.textContent!==text)node.textContent=text;node.hidden=!text;if(node.style)node.style.display=text?'':'none';}
}
function queueViewUnchanged(key,data,entries){const main=document.querySelector('main');if(!main||main.dataset.queueView!==key||main.dataset.queueSignature!==JSON.stringify(data,(key,value)=>key==='queue'?undefined:value))return false;refreshQueueInfo(entries);return true;}
function rememberQueueView(key,data){const main=document.querySelector('main');if(main){main.dataset.queueView=key;main.dataset.queueSignature=JSON.stringify(data,(key,value)=>key==='queue'?undefined:value);}}
async function synchronizedClassSessions(classId,detail){
 const seen=synchronizedClassSessions.seen||(synchronizedClassSessions.seen=new Map());
 const signature=JSON.stringify([workspace.user.id,detail.lectures.map(l=>[l.id,l.courseId,l.sequence]),detail.handouts.filter(h=>h.state==='published').map(h=>[h.id,h.version]),(detail.students||[]).map(s=>s.id).sort()]);
 if(seen.get(classId)!==signature){await api('/classes/'+encodeURIComponent(classId)+'/sync-sessions','POST');seen.set(classId,signature);}
 const sessions=await api('/class-sessions?classId='+encodeURIComponent(classId));
 return sessions.slice().sort((a,b)=>Number(a.sequence)-Number(b.sequence));
}
async function continueHandoutReview(detail,classId,bookId,advance=true){
 if(route().p.central==='1'&&!bookId){go('central-research',centralReturn(route()));return;}
 classId=detail.classId||classId;
 if(!classId&&!bookId&&detail.lecture?.courseId){go('course',{id:detail.lecture.courseId});return;}
 const context={classId,courseId:detail.lecture?.courseId,currentId:detail.handout.id,lectureId:detail.lecture?.id||detail.handout.lectureId};
 try{
  const result=bookId?nextBookReview(await api('/books/'+encodeURIComponent(bookId)),context):nextClassReview(await api('/classes/'+encodeURIComponent(classId)),context);
  if(!advance&&bookId&&result.name!=='class')go('book',{id:bookId,...(classId?{classId}:{courseId:context.courseId})});else go(result.name,result.p);
 }catch(error){go(bookId?'book':classId?'class':'course',bookId?{id:bookId,...(classId?{classId}:{courseId:context.courseId})}:{id:classId||context.courseId,...(classId?{handouts:'1'}:{})});notice('本讲已完成，请在讲义列表继续校对。');}
}

function newClassSession(d,classId,courses,onCreated){const lessons=d.lectures.flatMap(l=>{const h=d.handouts.filter(h=>h.lectureId===l.id&&h.state==='published').sort((a,b)=>b.version-a.version)[0];return h?[{id:h.id,name:'第'+l.sequence+'讲 · '+l.title}]:[]});if(!lessons.length){modal('新建课次',empty('请先上传讲义并完成校对发布',button('上传讲义',()=>uploadBooks(classId,courses))));return;}modal('新建课次',`<form id="new-class-session">${select('讲次','handoutId',lessons,currentClassroom()?.classId===classId?currentClassroom()?.handoutId:undefined)}${field('上课日期','lessonDate',new Date(Date.now()+8*3600000).toISOString().slice(0,10),'date','required')}<p class="muted">${e(d.schoolClass.name)} · ${d.students.length} 名学生</p><button class="primary" ${d.students.length?'':'disabled'}>确认名单并开课</button></form>`);const key=crypto.randomUUID();bindForm('new-class-session',async v=>{const result=await api('/class-sessions','POST',{classId,handoutId:v.handoutId,lessonDate:v.lessonDate,requestKey:key});dialog.close();if(onCreated)onCreated();go('session',{id:result.id});});}


function recognitionModeField(){return select('题号识别方式','recognitionMode',[{id:'named',name:'例、练、测（默认）'},{id:'legacy',name:'通用题号（含数字编号）'}],'named')+'<p class="muted">Word 会自动转换为页面预览，与 PDF 一样拆讲、拆题和校对，原始 Word 文件保留。按页面文字坐标和题号规则切分，公式、图形保留原图。默认只识别例、练、测；无法可靠拆分的页面会保留原页，供人工框选。</p><small>优先匹配可访问课程中的同一文件；其余讲义进入解析，完成题目校对后可发布。</small>'; }
function handoutIntakePage(){
 const classrooms=workspace.classes;
 const current=currentClassroom()?.classId;
 const back=()=>location.assign(teachingPath+'upload.html');
 if(!classrooms.length){
  paint(heading('上传讲义',back)+empty('请先建立一个班级，再上传讲义',button('添加班级',addClass,'primary')));
  return;
 }
 const choices=classrooms.map(c=>({id:c.id,name:c.name}));
 paint(heading('上传讲义',back)+`<section class="card"><form id="handout-intake">
  ${select('使用讲义的班级','classId',choices,current||choices[0].id)}
  <p class="muted">上传 Word 或 PDF 后，可在解析结果中拆讲、校对和发布。</p>
  <button class="primary" type="submit">选择讲义文件</button>
 </form></section>`);
 bindForm('handout-intake',({classId})=>uploadBooks(classId,classCourses(workspace,classId),()=>{
  dialog.close();go('class',{id:classId,handouts:'1'});
 }));
}
function uploadBooks(classId,courses,onComplete,initialFiles){
 modal('上传讲义',`<form id="books-upload">${handoutUploadHelp()}<input type="hidden" name="courseId" value="${e(courses.length===1?courses[0].id:'')}"><div class="file-drop"><p>选择单讲或合订讲义</p>${filePicker('files','.pdf,.doc,.docx',true,'点击选择或拖入讲义')}<small>支持拖入多份 Word（.doc/.docx）或 PDF · 每份不超过50MB</small></div><p class="muted">先匹配可访问课程中的同一文件；有可用拆分结果则复用，其余讲义进入解析。</p><details style="margin:16px 0"><summary>更多设置</summary>${select('分讲方式','splitMode',[{id:'pages',name:'看原稿，点击页间分割（推荐）'},{id:'blocks',name:'按原稿讲次标题自动识别'}],'pages')}${recognitionModeField()}</details><div id="upload-results" aria-live="polite"></div><button class="primary" type="submit">提交讲义</button></form>`);
 const uploaded=new Map();
 bindForm('books-upload',async(v,form)=>{
  const files=[...form.elements.files.files];if(!files.length)throw Error('请先选择讲义');
  let success=0,reusedLectures=0,reusedQuestions=0,reusedFiles=0;const results=document.querySelector('#upload-results');results.innerHTML='';
  const showUploaded=(file,book)=>results.insertAdjacentHTML('beforeend',`<div class="row"><div class="grow">${e(file.name)}<small>${book.sharedMatch?'讲义库已有相同文件，可直接查看拆分结果':'已进入解析队列，可查看进度并继续拆讲、校对。'}</small></div>${button(book.sharedMatch?'查看已有结果':'查看解析进度',async()=>{dialog.close();if(book.sharedMatch)await openSharedResult(book.sharedMatch,()=>go('book',{id:book.id,classId}));else go('book',{id:book.id,classId});})}</div>`);
  for(const file of files){const previous=uploaded.get(file.name+':'+file.size+':'+file.lastModified);if(previous)showUploaded(file,previous);}
  const pending=files.filter(file=>!uploaded.has(file.name+':'+file.size+':'+file.lastModified));
  const uploadNext=async()=>{while(pending.length){const file=pending.shift(),key=file.name+':'+file.size+':'+file.lastModified;
   try{checkFile(file);if(!/\.(pdf|docx?)$/i.test(file.name))throw Error('请选择 Word（.doc/.docx）或 PDF 讲义');
    const fd=new FormData();fd.append('file',file);fd.append('splitMode',v.splitMode||'pages');fd.append('recognitionMode',v.recognitionMode||'named');fd.append('forceReparse',form.elements.forceReparse?.checked?'true':'false');
    const b=await api(`/classes/${classId}/books${v.courseId?'?courseId='+encodeURIComponent(v.courseId):''}`,'POST',fd);uploaded.set(key,b);success++;if(b.sharedMatch)reusedFiles++;
    showUploaded(file,b);
   }catch(error){results.insertAdjacentHTML('beforeend',`<p class="error">${e(file.name)}：${e(error.message)}</p>`);}
  }};
  await Promise.all([uploadNext(),uploadNext()]);if(success)workspace=await api('/workspace');if(success)notice(reusedFiles?`${reusedFiles} 份讲义已有拆分结果${success>reusedFiles?'；其他讲义已进入解析队列':''}`:`已上传 ${success} 份讲义，正在安排解析`);
  const complete=files.every(file=>uploaded.has(file.name+':'+file.size+':'+file.lastModified));form.querySelector('button[type=submit]').textContent=complete?'已全部提交':'重试未成功文件';form.querySelector('button[type=submit]').disabled=complete;if(complete&&files.length===1){const only=files[0],result=uploaded.get(only.name+':'+only.size+':'+only.lastModified);dialog.close();if(result.sharedMatch)await openSharedResult(result.sharedMatch,()=>go('book',{id:result.id,classId}));else go('book',{id:result.id,classId});}else if(complete&&onComplete)onComplete();
 });
 const form=document.querySelector('#books-upload');bindRecognitionChoice(form);
 form.elements.files.addEventListener('change',()=>{const submit=form.querySelector('button[type=submit]');submit.disabled=false;submit.textContent='提交讲义';dialog.querySelector(':scope > .error')?.remove();});
 bindBookDrop(form.querySelector('.file-picker'),files=>setBookFiles(form,files));
 if(initialFiles)setBookFiles(form,initialFiles);else{dialog.inert=false;}
}
function filePicker(name,accept,multiple=false,label='选择文件'){return `<label class="file-picker">${icon('upload')}<strong>${e(label)}</strong><span class="file-name muted">点击选择电脑中的文件${multiple?'，可多选':''}</span><input type="file" name="${name}" accept="${accept}" ${multiple?'multiple':''} aria-label="${e(label)}" required></label>`;}
document.addEventListener('change',event=>{const input=event.target;if(input.type==='file'){const label=input.closest('.file-picker');if(label)label.querySelector('.file-name').textContent=[...input.files].map(f=>f.name).join('、')||'点击选择电脑中的文件';}});
function checkFile(file){if(!file||file.size===0||file.size>52428800)throw Error('请选择非空且不超过50MB的文件');}
function replaceHandout(lectureId,classId,courseId){modal('上传新版本',`<form id="replace">${handoutUploadHelp({singleLecture:true})}${recognitionModeField()}${filePicker('file','.pdf,.doc,.docx',false,'选择新讲义')}<p class="muted" style="margin:16px 0">上传后先匹配可访问课程中的同一文件，其余讲义进入解析。已发布版本及历史错题会保留。</p><button class="primary">上传</button></form>`);bindRecognitionChoice(document.querySelector('#replace'));bindForm('replace',async(v,form)=>{const file=form.elements.file.files[0];checkFile(file);const fd=new FormData();fd.append('file',file);fd.append('recognitionMode',v.recognitionMode);fd.append('forceReparse',form.elements.forceReparse?.checked?'true':'false');const r=await api(`/lectures/${lectureId}/handouts`,'POST',fd);dialog.close();const openUpload=()=>go('handout',{id:r.id,...(classId?{classId}:{}),...(courseId?{courseId}:{})});if(r.sharedMatch)await openSharedResult(r.sharedMatch,openUpload);else{openUpload();notice('讲义已上传，开始解析');}});}
function lectureMaterials(d,l,classId){const hs=d.handouts.filter(h=>h.lectureId===l.id).sort((a,b)=>b.version-a.version);const materials=(d.materials||[]).filter(x=>x.lectureId===l.id);modal('讲次资料',`<div class="actions">${button('课程配套资料',()=>{dialog.close();go('course-materials',{id:l.courseId,classId,lectureId:l.id});},'quiet')}${button('上传新讲义',()=>replaceHandout(l.id,classId))}${button('上传作业',()=>fileUpload({classId,courseId:l.courseId,lectureId:l.id,materialKind:'homework'}))}</div><div class="stack" style="margin-top:20px">${hs.map(h=>`<div class="row" ${printSourceAttrs({kind:'handout',id:h.id})}><span class="grow">v${h.version} · ${e(h.fileName)}</span>${badge(h.state)}${button('打开',()=>{dialog.close();go(h.state==='published'?'grade':'handout',{id:h.id,classId});},'quiet')}</div>`).join('')}${materials.map(m=>`<div class="row"><span class="grow">${e(m.sourceFileName)}</span>${button('预览',()=>{dialog.close();go('preview',{id:m.id});},'quiet')}</div>`).join('')}</div>`);}
async function rosterPage({id}){const d=await api('/classes/'+id);paint(heading(d.schoolClass.name+' · 学生名单',()=>go('class',{id}),button('导入表格',()=>importRoster(id))+button('添加学生',()=>addStudents(id)),iconButton('switch','切换班级',()=>go('home',{choose:'1'})))+`<div class="card roster-list">${d.students.map(s=>`<div class="row"><div class="grow"><strong>${e(s.name)}</strong></div>${button('历史错题',()=>historyChooser(id,s.id),'quiet')}${editButton(()=>editStudent(id,s))}</div>`).join('')||empty('上传名单表格或直接填写姓名')}</div>`);}
function addStudents(id){modal('添加学生',`<form id="students"><label class="field">姓名之间用空格或换行分隔<textarea name="names" required placeholder="张同学 李同学&#10;王同学"></textarea></label><button class="primary">保存名单</button></form>`);const requestId=crypto.randomUUID();bindForm('students',async v=>{await api(`/classes/${id}/students/batch`,'POST',{names:v.names.split(/\s+/).map(x=>x.trim()).filter(Boolean),requestId});dialog.close();go('roster',{id});});}
function editStudent(id,s){modal('编辑学生',`<form id="student">${field('姓名','name',s.name,'text','required')}<button class="primary">保存</button></form>`);bindForm('student',async v=>{await api(`/classes/${id}/students/${s.id}`,'PUT',v);dialog.close();await render();});}
function importRoster(id,onComplete){modal('导入班级名单',`<form id="roster-import"><p class="muted">Excel（.xlsx），第一列姓名，第二列编号（可留空）。先预览，再确认导入。</p><p><a href="./roster-template.xlsx" download="学生名单模板.xlsx">下载 Excel 模板</a></p>${filePicker('file','.xlsx',false,'选择名单表格')}<button class="primary">预览名单</button></form><div id="roster-preview"></div>`);bindForm('roster-import',async(v,form)=>{const file=form.elements.file.files[0];checkFile(file);const fd=new FormData();fd.append('file',file);const r=await api(`/classes/${id}/students/import`,'POST',fd);document.querySelector('#roster-preview').innerHTML=`<div class="card" style="margin:20px 0">${r.rows.map(x=>`<p>${e(x.name)}</p>`).join('')}</div>${button(`确认导入 ${r.rows.length} 人`,async()=>{fd.set('commit','true');await api(`/classes/${id}/students/import`,'POST',fd);dialog.close();if(onComplete)onComplete();else go('roster',{id});},'primary')}`;});}
async function bookPagesPage({id,detail}){
 const d=detail||await api('/books/'+encodeURIComponent(id)),b=d.book,currentRoute=location.hash,scope=b.classId?{classId:b.classId}:b.courseId?{courseId:b.courseId}:{};
 if(showSubmission(d,b,()=>backToUploadScope(b.classId,b.courseId))){disposeBookSplit();return;}
 if(bookSplitView?.id===id&&bookSplitView.route===currentRoute&&document.querySelector('#book-page-editor'))return;
 disposeBookSplit();document.body.classList.add('book-split-page');
 paint(heading('划分讲次',()=>backToUploadScope(b.classId,b.courseId),
  button('查看讲次结果',()=>go('book',{id,...scope,view:'results'}),'quiet')+
  (d.sourceUrl?button('下载原稿',()=>openResource(d.sourceUrl,b.fileName),'quiet'):''))+
  `<p class="book-split-source">${e(b.fileName)}</p><div id="book-page-editor"></div>`);
 const host=document.querySelector('#book-page-editor');if(!host)return;
 const alive=()=>location.hash===currentRoute&&host.isConnected;
 const editor=mountBookPageSplit(host,{
  bookId:id,revision:b.revision,apiBase,
  loadPreview:async({start}={})=>{const data=await api(`/books/${encodeURIComponent(id)}/page-preview`,start?'POST':'GET');if(!alive())throw Error('stale-view');return data;},
  submit:payload=>api(`/books/${encodeURIComponent(id)}/page-split`,'POST',payload),
  onSubmitted:()=>{if(!alive())return;notice('讲次已按页码顺序建立，正在拆题');disposeBookSplit();go('book',{id,...scope,view:'results'});},
  onError:error=>{if(alive()&&error.message!=='stale-view')showError(error);}
 });
 bookSplitView={id,route:currentRoute,editor};
}

async function bookPage({id,classId,courseId,next,view}){
 const d=await api('/books/'+id),b=d.book,sections=d.sections||[],handouts=d.handouts||[];classId=b.classId;courseId=b.courseId;const scope=classId?{classId}:{courseId};
 if(showSubmission(d,b,()=>backToUploadScope(classId,courseId)))return;
 if(view!=='results'&&!sections.some(section=>section.handoutId)&&!['split','splitting'].includes(b.state))return bookPagesPage({id,detail:d});
 if(bookSplitView)disposeBookSplit();
 const queueEntries=[['book:'+id,d.queue,b.state],...handouts.map(h=>['handout:'+h.id,h.queue,h.state])],pending=queueActive(d.queue,b.state)||handouts.some(h=>queueActive(h.queue,h.state));
 const viewKey='book:'+id+':'+(next||'');if(queueViewUnchanged(viewKey,d,queueEntries)){if(pending)schedule();return;}
 const count=value=>Number.isInteger(value)&&value>=0?value:null;
 const rows=sections.map(s=>{
  const h=handouts.find(h=>h.id===s.handoutId),kind=s.kind||(s.handoutId?'lesson':'unassigned');
  const stateName=kind==='reference'?'答案参考，保留原稿':kind==='exclude'?'已确认排除':kind!=='lesson'?'待确认归属':h?({queued:h.error?'处理失败':'排队拆题',processing:'正在拆题',draft:!classId&&h.readyToPublish?'已完成校对':'待老师核对',published:classId?'已发布':'已完成校对',failed:'处理失败'}[h.state]||'正在读取状态'):b.state==='failed'?'未完成，请重试':b.state==='review'?'待确认讲次':b.state==='split'?'尚未生成讲义':'等待拆题';
  const metrics=[];if(h){if(count(h.questionCount)!==null)metrics.push(h.questionCount+' 道题');if(count(h.reviewCount)!==null)metrics.push(h.reviewCount+' 道疑点需核对');if(count(h.previewCount)!==null)metrics.push(h.previewCount+' 道已有预览');}
  return {s,h,kind,stateName,metrics:metrics.join(' · ')};
 });
 const lessons=rows.filter(r=>r.kind==='lesson'),published=lessons.filter(r=>r.h?.state==='published'||!classId&&r.h?.readyToPublish).length,review=lessons.filter(r=>r.h?.state==='draft'&&(classId||!r.h?.readyToPublish)).length;
 const source=button('预览原稿',()=>go('book-pages',{id,...(classId?{classId}:b.courseId?{courseId:b.courseId}:{})}),'quiet')+(d.sourceUrl?button('下载原稿',()=>openResource(d.sourceUrl,b.fileName),'quiet'):'');
 const retry=b.state==='failed'?button(sections.some(s=>s.handoutId)?'重试未完成讲次':'重新处理',async()=>{await api(`/books/${id}/retry`,'POST');await render();}):'';
 const stageNames={queued:'等待处理',processing:'按规则识别讲次与正文',outline:'识别讲次标题','outline-fallback':'逐页核对讲次',splitting:'建立各讲识题任务',review:'有讲次范围需要核对',split:'查看各讲处理结果',failed:'有内容处理失败',recognizing:'按规则识别讲次与题目',fallback:'按题号规则识别',detecting:'识别讲次',questions:'拆分题目',previews:'生成题目预览',completed:'拆分完成，待老师核对'};
 const progress=d.progress||{},progressLabel=stageNames[['review','split','failed'].includes(b.state)?b.state:progress.stage]||stageNames[b.state]||'查看处理结果';
 const progressMessage=progress.stage==='fallback'?progress.message:({split:'讲次已拆分，请查看下方每讲处理结果。',review:'请核对讲次范围后继续拆分。',failed:'请查看处理原因后重试。'}[b.state]||progress.message);
 const current=count(progress.current),total=count(progress.total),fraction=current!==null&&total!==null&&total>0&&current<=total?`${current} / ${total}`:'';
 const progressHtml=`<div class="card" role="status"><div class="row"><strong class="grow">${e(progressLabel)}</strong>${fraction?`<span>${fraction}</span>`:''}</div>${queueInfo(d.queue,b.state,'book:'+id)}${progressMessage?`<p class="muted">${e(progressMessage)}</p>`:''}${fraction?`<progress value="${current}" max="${total}" aria-label="${e(progressLabel)}"></progress>`:''}<p class="muted">${lessons.length?`共 ${lessons.length} 讲 · ${published} 讲${classId?'已发布':'已完成校对'} · ${review} 讲待核对`:b.state==='failed'?'尚未生成讲次，请查看原因后重试。':b.state==='review'?'尚未确认讲次，请核对原稿内容。':b.state==='split'?'未找到讲次，请核对原稿。':'正在整理讲次，识别结果会自动更新。'}${['queued','processing','splitting'].includes(b.state)?' 可离开后返回查看。':''}</p><p class="muted">拆分结果需要老师核对；确认发布后才可用于课堂。</p></div>`;
 const editing=b.state==='review'&&!sections.some(s=>s.handoutId);
 let content='';
 if(editing){
  const editor=(s,i)=>`<details class="card" ${s.kind==='unassigned'?'open':''}><summary>${e(s.kind==='lesson'?'第'+s.sequence+'讲 · '+s.title:s.title||'待确认内容')} · 调整归属与范围</summary><div class="section-edit"><label>讲次<input type="number" min="0" name="seq${i}" value="${s.sequence||0}"></label><label>标题<input name="title${i}" value="${e(s.title||'')}" required></label><label>起始段<input type="number" min="0" name="start${i}" value="${s.start??''}" required></label><label>结束段<input type="number" min="1" name="end${i}" value="${s.end??''}" required></label><label>归属<select name="kind${i}">${['unassigned','lesson','reference','exclude'].map(k=>`<option value="${k}" ${s.kind===k?'selected':''}>${{unassigned:'待分配',lesson:'讲次正文',reference:'参考答案',exclude:'排除（封面目录）'}[k]}</option>`).join('')}</select></label></div></details>`;
  content=`${d.blockError?`<p class="error">${e(d.blockError)}${button('重新加载段落',render)}</p>`:''}${d.reviewBlocks?.length?`<details class="card" open><summary>待核对内容 · ${d.reviewBlocks.length} 处</summary>${d.reviewBlocks.map(x=>`<p class="prose gap"><strong>段落 ${x.index}</strong>　${e(x.text)}</p>`).join('')}</details>`:''}<form id="book-review"><p class="muted">核对讲次清单；仅需调整不准确的归属或范围。封面、目录应明确排除，正文不得遗漏。</p><div id="sections" class="stack gap">${sections.map(editor).join('')}</div><div class="actions" style="margin:20px 0">${button('增加分段',()=>{const i=sections.length;sections.push({sequence:1,title:'',start:'',end:'',kind:'lesson'});document.querySelector('#sections').insertAdjacentHTML('beforeend',editor(sections[i],i));},'quiet')}<button type="submit" class="primary">确认讲次并继续拆题</button></div></form><details class="card"><summary>查看原稿内容与段落编号</summary><p class="muted">段落从0开始，结束段不包含在内。</p><div id="blocks">${(d.blocks||[]).map(x=>`<p class="prose ${x.needsReview?'error':''}" style="margin:12px 0"><small>${x.index}</small>　${e(x.text)}${x.images?' [含图片]':''}</p>`).join('')}</div><div id="more-blocks"></div></details>`;
 }else{
  content=`<div class="card"><h2>全部分段 · ${rows.length}</h2>${rows.map(({s,h,kind,stateName,metrics})=>`<div class="row" ${s.handoutId?printSourceAttrs({kind:'handout',id:s.handoutId}):''}><div class="grow"><strong>${next&&(s.handoutId===next||'seq-'+s.sequence===next)?'下一讲 · ':''}${kind==='lesson'?'第'+e(s.sequence)+'讲 · ':''}${e(s.title||'待确认内容')}</strong><small>${e(stateName)}${metrics?' · '+e(metrics):''}</small>${h?queueInfo(h.queue,h.state,'handout:'+h.id):''}${h?.error?`<p class="error">${e(h.error)}</p>`:''}</div>${s.handoutId?button(h?.state==='published'?'查看已发布讲义':h?.state==='draft'?'校对题目':'查看处理',()=>!classId&&h?.state==='published'?openCourseLecturePreview({handoutId:h.id,title:s.title},bookshelfUi()):go('handout',{id:s.handoutId,...scope,bookId:id}),'quiet'):''}</div>`).join('')||'<p class="muted">尚未生成分段，原文件已保留。</p>'}</div>`;
 }
 const publication=!classId?`<section class="card"><h2>${d.publication?.published?'已发布到共享书架':'发布讲义'}</h2><p class="muted">${d.publication?.published?'发布：'+e(d.publication.publisherName||''):'完成各讲校对后可发布。绑定此课程的老师可在课程下使用讲义，已校对题目可用于题库。'}</p>${d.publication?.published?(canBrowseLibrary()?button('查看共享书架',()=>go('material-library',{course:courseId,book:id,bookSource:'published-book'}),'quiet'):''):button('发布讲义',async()=>{await api('/books/'+id+'/publish-library','POST',{revision:b.revision});await render();notice('讲义已发布，可在已绑定的课程中使用');},'primary',!d.publication?.canPublish)}</section>`:'';
 paint(heading(b.fileName,()=>backToUploadScope(classId,courseId),(classId&&route().p.central!=='1'?button('继续班级准备',()=>go('setup',{id:classId}),'quiet'):'')+source+retry)+`<div class="stack">${publication}${progressHtml}${b.error?`<p class="error">${e(b.error)}</p>`:''}${content}</div>`);
 if(editing){
  let offset=d.blockNextOffset;
  const more=()=>{document.querySelector('#more-blocks').innerHTML=button('加载后续段落',async()=>{const next=await api(`/books/${id}?blockOffset=${offset}`);offset=next.blockNextOffset;document.querySelector('#blocks').insertAdjacentHTML('beforeend',next.blocks.map(x=>`<p class="prose"><small>${x.index}</small>　${e(x.text)}</p>`).join(''));if(next.blockHasMore)more();else document.querySelector('#more-blocks').innerHTML='';},'quiet');};if(d.blockHasMore)more();
  bindForm('book-review',async v=>{await api(`/books/${id}/confirm`,'POST',{revision:b.revision,sections:sections.map((_,i)=>({sequence:Number(v['seq'+i]),title:v['title'+i],start:Number(v['start'+i]),end:Number(v['end'+i]),kind:v['kind'+i]}))});await render();});
 }
 rememberQueueView(viewKey,d);if(pending)schedule();
}
function questionHtml(q){return `<div class="question-preview">${q.previews?.length?q.previews.map(url=>`<img src="${e(safeResource(url,apiBase))}" alt="${e(q.label)}题干" loading="lazy">`).join(''):`<pre>${e(readableQuestionText(q.text||q.blocks?.map(b=>b.text).join('\n')||'题干预览生成中，请稍后刷新'))}</pre>`}</div>`;}
function reviewTools(label,actions){
  return '<details class="review-more"><summary>'+e(label)+'</summary><div class="review-more-items">'+actions+'</div></details>';
}
function editQuestionLabel(question,edit){
 const verifyIntegrity=canVerifyPdfIntegrity(question);
 const hasPreview=question.previews.length>0;
 const canConfirm=hasPreview && (verifyIntegrity || !question.issues.some(issue=>issue.blocking));
 const hint=!hasPreview?'预览就绪后可确认，当前可先保存题号。'
   :!canConfirm?'本题还有待修复的问题，当前可先保存题号。'
   :verifyIntegrity?'点“保存并确认”表示已对照原稿核对题号、图文和跨页内容。':'题面图保留原有编号。';
 modal('编辑题号',`<form id="label-edit">${field('题号','label',question.label,'text','required maxlength="120"')}
   <small>${e(hint)}</small><div class="actions label-edit-actions">
   <button type="submit" value="label" class="quiet">保存</button>
   <button type="submit" value="label-confirm" class="primary" ${canConfirm?'':'disabled'}>保存并确认</button></div></form>`);
 const form=document.getElementById('label-edit');
 form.onsubmit=event=>{
   event.preventDefault();
   const confirm=event.submitter?.value==='label-confirm';
   if(confirm&&!canConfirm)return;
   void task(()=>edit(question,{action:confirm?'label-confirm':'label',label:form.elements.label.value,
     ...(confirm&&verifyIntegrity?{confirmIntegrity:true}:{})}));
 };
 form.elements.label.focus();form.elements.label.select();
}
function advanceQuestionReview(questions,currentId,routeKey){
 const at=questions.findIndex(q=>q.id===currentId);
 const next=[...questions.slice(at+1),...questions.slice(0,at)].find(q=>!q.confirmed);
 if(!next){notice('本讲题目已全部确认');return;}
 // The task temporarily makes the main view inert. Move focus after it is released.
 requestAnimationFrame(()=>{
   if(location.hash!==routeKey||dialog.open)return;
   const card=document.querySelector('.review-question[data-question-id="'+CSS.escape(next.id)+'"]');
   if(!card)return;
   document.querySelector('.review-question.is-review-target')?.classList.remove('is-review-target');
   card.classList.add('is-review-target');
   const heading=card.querySelector('h2');heading.tabIndex=-1;heading.focus({preventScroll:true});
   card.scrollIntoView({block:'start',behavior:'instant'});
 });
}
async function handoutPage({id,classId,bookId,courseId},savedReview){const d=savedReview?.data ?? await api(`/handouts/${id}${classId?'?classId='+encodeURIComponent(classId):''}`);if(d.handout.state==='superseded'){paint(heading('历史讲义',()=>go('central-research',centralReturn(route())))+`<section class="card"><h2>此稿已由完整版本替代</h2><p>原稿与处理记录已保留，请使用已恢复的讲义。</p>${d.replacementHandoutId?button('查看完整讲义',()=>go('handout',{id:d.replacementHandoutId,...(classId?{classId}:{}),...(courseId?{courseId}:{})}),'primary'):''}</section>`);return;}if(showSubmission(d,d.handout,()=>bookId?go('book',{id:bookId,...(classId?{classId}:{courseId})}):backToUploadScope(classId,courseId||d.lecture?.courseId)))return;if(d.handout.state==='published'&&route().p.central==='1'){paint(heading('讲义预览',()=>go('central-research',centralReturn(route())),button('上传修订讲义',()=>replaceHandout(d.lecture.id,d.lecture.classId,d.lecture.courseId),'quiet'))+`<div class="stack">${d.questions.map(q=>`<article class="card"><h2>${e(q.label)}</h2>${questionHtml(q)}</article>`).join('')||empty('暂无题目预览')}</div>`);return;}if(d.handout.state==='published'){if(courseId&&!d.classId){if(bookId){await continueHandoutReview(d,classId,bookId,false);return;}go('course',{id:courseId});return;}if(bookId){await continueHandoutReview(d,classId,bookId,false);return;}go('grade',{id,classId:d.classId});return;}const regionHistory=savedReview?.history ?? await api(`/handouts/${id}/regions/history`);const needsPolling=()=>queueActive(d.queue,d.handout.state)||(d.handout.state==='draft'&&!d.handout.error&&d.questions.some(q=>!q.previews.length));const signature=JSON.stringify({handout:d.handout,regionHistory,questions:d.questions.map(({previews,...q})=>({...q,previewCount:previews.length}))});if(document.querySelector('main').dataset.reviewSignature===signature){refreshQueueInfo([['handout:'+id,d.queue,d.handout.state]]);if(needsPolling())schedule();return;}const priorBatch=readReviewSelection(id,d.handout.revision);const reviewRoute=location.hash;
 const edit=async(q,body)=>{
   if(body.action==='label' && body.label.trim()===q.label){dialog.close();return;}
   const previousRevision=d.handout.revision;
   const saved=await api('/handouts/'+id+'/edit','POST',{revision:previousRevision,questionId:q.id,...body});
   if(location.hash!==reviewRoute)return;
   dialog.close();
   const patch=saved?.question;
   if(['label','confirm','label-confirm'].includes(body.action) && saved.revision===previousRevision+1 &&
      patch?.id===q.id && typeof patch.label==='string' && typeof patch.confirmed==='boolean' && Number.isInteger(patch.revision)){
     const renamed=q.label!==patch.label;
     Object.assign(q,{label:patch.label,confirmed:patch.confirmed,revision:patch.revision});
     if(saved.verifiedIssues?.length)q.issues=q.issues.filter(issue=>!saved.verifiedIssues.includes(issue.code));
     d.handout.revision=saved.revision;
     const history={...regionHistory,revision:saved.revision,checkOnUndo:regionHistory.checkOnUndo||Boolean(renamed&&regionHistory.last)};
     await render({route:reviewRoute,data:d,history});
   }else{
     await render();
   }
   if(['confirm','verify-integrity','label-confirm'].includes(body.action))advanceQuestionReview(d.questions,q.id,reviewRoute);
 };paint(heading('校对题目',()=>bookId?go('book',{id:bookId,...(classId?{classId}:{courseId})}):route().p.from==='my-handouts'?go('my-handouts'):courseId&&!classId?go('course',{id:courseId}):go('class',{id:classId,handouts:'1'}),reviewModeMarkup(id,d.handout.revision)+reviewTools('更多',button('刷新',()=>{delete document.querySelector('main').dataset.reviewSignature;return render();},'quiet')+(regionHistory.last?button('撤销上次框选',async()=>{const latest=regionHistory.checkOnUndo?await api('/handouts/'+id+'/regions/history'):regionHistory;if(!latest.last?.canUndo){notice(latest.last?.reason||'当前没有可撤销的框选');return;}undoLastRegion(id,d,latest.last);},'quiet',!regionHistory.checkOnUndo&&!regionHistory.last.canUndo):'')+button('确认全部可校对题',()=>modal('确认全部可校对题',`<p>将确认本讲所有预览完整且没有阻断问题的题目。</p>${button('确认全部可校对题',async()=>{const r=await api(`/handouts/${id}/confirm-all`,'POST',{revision:d.handout.revision});dialog.close();await render();notice(`已确认 ${r.confirmed} 题${r.remaining?'，另有 '+r.remaining+' 题需处理':''}`);},'primary')}`),'quiet',d.handout.state!=='draft'||!d.questions.some(q=>!q.confirmed&&q.previews.length&&!q.issues.some(i=>i.blocking))))+((d.handout.state==='failed'||d.handout.state==='draft'&&d.handout.error)?button('重试未完成内容',async()=>{await api(`/handouts/${id}/retry`,'POST');await render();}):'')+(d.sourceUrl?button('原稿',()=>go('preview',{kind:'handout',id,...(classId?{classId}:{}),...(courseId?{courseId}:{})}),'quiet'):'')+button(bookId&&courseId&&!classId?'完成本讲':'发布讲义',async()=>{if(bookId&&courseId&&!classId){await continueHandoutReview(d,classId,bookId);return;}await api(`/handouts/${id}/publish`,'POST',{revision:d.handout.revision});await continueHandoutReview(d,classId,bookId);},'primary',d.handout.state!=='draft'||!d.questions.length||d.questions.some(q=>!q.confirmed||q.issues.some(i=>i.blocking))))+`<div class="stack review-pages">${queueInfo(d.queue,d.handout.state,'handout:'+id)}${regionHistory.last&&!regionHistory.checkOnUndo&&!regionHistory.last.canUndo?`<p class="muted">${e(regionHistory.last.reason)}</p>`:''}${d.questions.some(q=>q.issues.some(x=>x.code==='pdf-layout'))?'<p class="muted review-notice">PDF 原版面题目，请核对讲次、题号、图文归属和跨页内容；复杂排版请修改源文件。</p>':''}${d.handout.error?`<p class="error">${e(d.handout.error)}</p>`:''}${d.questions.map((q,i)=>`<article class="card review-question" data-question-id="${e(q.id)}" data-preview-state="${e(JSON.stringify([q.revision,q.previews.length]))}" data-review-state="${encodeURIComponent(JSON.stringify([q.revision,q.confirmed,q.label,q.issues,q.blocks,q.previews.length,i===d.questions.length-1]))}"><div class="heading question-toolbar"><h2>${e(q.label)}</h2><div class="actions">${editButton(()=>editQuestionLabel(q,edit))}${reviewTools('修正题目',`${i<d.questions.length-1?button('合并下一题',()=>{modal('合并题目',`<p>将“${e(q.label)}”与下一题合并。</p><div class="actions" style="margin-top:20px">${button('确认合并',()=>edit(q,{action:'merge',otherQuestionId:d.questions[i+1].id}),'primary')}</div>`);},'quiet'):''}${button('按段落拆分',()=>{modal('拆分题目',`<form id="split-question">${select('从此段落开始成为下一题','blockIndex',q.blocks.slice(1).map(x=>({id:String(x.index),name:`${x.index} · ${x.text.slice(0,60)||'图片或公式'}`})))}${field('新题号','label','','text','required')}<button class="primary">确认拆分</button></form>`);bindForm('split-question',v=>edit(q,{action:'split',blockIndex:Number(v.blockIndex),label:v.label}));},'quiet',q.blocks.length<2)}${button('删除误识别题目',()=>{modal('删除误识别题目',`<p>将“${e(q.label)}”从本讲题目中移除，原讲义文件仍保留。请确认这部分是知识点或其他非题目内容。</p>${button('确认删除',()=>edit(q,{action:'remove-question'}),'primary')}`);},'quiet')}${button('排除干扰块',()=>excludeInterference(id,q,d.handout.revision,edit),'quiet')}${q.blocks.some(b=>b.canFrame)?button(q.blocks.every(b=>b.canFrame)?'框选题干和插图':'框选拆题',()=>frameQuestion(id,q,d.handout.revision),'quiet'):''}`)}${!q.confirmed&&canVerifyPdfIntegrity(q)?button('已对照原稿，确认完整',()=>{modal('确认题目完整',`<p>请确认题号、图片、小问和跨页条件均完整；跳号确实与原稿一致。此操作只确认当前题目。</p>${button('确认已核对',()=>edit(q,{action:'verify-integrity'}),'primary')}`);},'primary'):button(q.confirmed?'已确认':'确认此题',()=>edit(q,{action:'confirm'}),'primary',q.confirmed||!q.previews.length||q.issues.some(x=>x.blocking))}</div></div>${q.issues.filter(x=>x.code!=='pdf-layout').map(x=>`<p class="${x.blocking?'error':'muted'}">${e(x.message)}</p>`).join('')}${questionHtml(q)}${formulaEvidenceHtml(q)}</article>`).join('')||empty(labels[d.handout.state]||'等待拆题')}</div>`);const reviewMain=document.querySelector('main');
  reviewMain.dataset.reviewSignature=signature;
  mountReviewDesk({main:reviewMain,questions:d.questions,restored:priorBatch,run:task,
    eligible:d.questions.filter(q=>d.handout.state==='draft'&&!q.confirmed&&q.previews.length&&(!q.issues.some(i=>i.blocking)||canVerifyPdfIntegrity(q))),
    submit:async questionIds=>{
      const result=await api('/handouts/'+id+'/verify-selected','POST',{revision:d.handout.revision,questionIds});
      await render();notice('已确认 '+result.confirmed+' 题');
    }});
  if(needsPolling())schedule();}
async function sessionsPage(){const sessions=await api('/class-sessions');paint(heading('课次',()=>go('home'))+`<div class="stack">${sessions.map(s=>`<div class="card row"><div class="grow"><h2>${e(s.className)}</h2><p>第${s.sequence}讲 · ${e(s.title)}</p><small>${e(s.lessonDate||'待安排上课')} · ${s.reviewed}/${s.total} 人已标记</small></div>${button('课堂标记',()=>go('session',{id:s.id}),'quiet')}</div>`).join('')||empty('还没有课次，请从班级中选择已发布讲次开课')}</div>`);}
async function gradePage({id,classId}){const d=await api(`/handouts/${id}${classId?'?classId='+encodeURIComponent(classId):''}`);rememberClassroom({classId:d.classId});const key=crypto.randomUUID();paint(heading('新建课次',()=>go('class',{id:classId}))+`<form id="session-start" class="card"><h2>第${d.lecture.sequence}讲 · ${e(d.lecture.title)}</h2><p class="muted">名单 ${d.students.length} 人 · ${e(d.students.map(s=>s.name).join('、'))}</p>${field('上课日期','lessonDate',new Date(Date.now()+8*3600000).toISOString().slice(0,10),'date','required')}<button class="primary">确认名单并开课</button></form>`);bindForm('session-start',async v=>{const s=await api('/class-sessions','POST',{classId:d.classId,handoutId:id,lessonDate:v.lessonDate,requestKey:key});go('session',{id:s.id});});}
async function sessionPage({id}){
 const d=await api('/class-sessions/'+id),pageKey=location.hash;rememberClassroom({classId:d.session.classId,className:d.className,sessionId:id,courseId:d.session.courseId,handoutId:d.session.handoutId,lectureTitle:'第'+d.lecture.sequence+'讲 · '+d.lecture.title});let active='',mark=null,current=null,serial=0,dirty=false,flight=null,timer=null,error='',conflict=false;
 const key=studentId=>'siyue-web-session:'+workspace.user.id+':'+id+':'+studentId;
 const draw=()=>{if(location.hash!==pageKey)return;const focus=document.activeElement?.id==='session-note'?{start:document.activeElement.selectionStart,end:document.activeElement.selectionEnd}:null;paint(heading('第'+d.lecture.sequence+'讲 · '+d.lecture.title,()=>go('class',{id:d.session.classId}),button('批量打印',async()=>{await flush();await sessionPrint(d);},'primary'))+`<p class="muted">${e(d.className)} · ${e(d.session.lessonDate||'待安排上课')} · ${d.marks.filter(m=>m.reviewed).length}/${d.students.length} 人已标记</p><div class="session-students">${d.students.map(s=>{const m=s.id===active?mark:d.marks.find(m=>m.studentId===s.id);return button(`<strong>${e(s.name)}</strong><span class="${m.questionIds.length?'red':'muted'}">${m.questionIds.length} 道错题</span><small>${m.reviewed?'已标记，可修改':'待标记'}</small>`,()=>selectStudent(s.id),`student ${m.reviewed?'completed':''} ${s.id===active?'active':''}`);}).join('')}</div>${active?`<div class="card"><div class="heading"><h2>${e(d.students.find(s=>s.id===active).name)}</h2><div class="actions">${button('历史错题',async()=>{await flush();go('history',{classId:d.session.classId,courseId:d.session.courseId,studentId:active});},'quiet')}${button('查看错题并打印',async()=>{await flush();await sessionPrint(d,active);},'quiet')}</div></div><p class="muted">点题号标错，再点取消。</p><div class="question-grid">${d.questions.map(q=>`<div class="question ${mark.questionIds.includes(q.id)?'wrong':''}"><div class="q-title"><span>${e(q.label)}</span></div>${button(mark.questionIds.includes(q.id)?'× 错题':'＋ 标错',()=>{const yes=!mark.questionIds.includes(q.id);mark.questionIds=yes?[...mark.questionIds,q.id]:mark.questionIds.filter(x=>x!==q.id);if(!yes)delete mark.notes[q.id];current=q;changed();draw();},'q-mark')}</div>`).join('')}</div>${current&&mark.questionIds.includes(current.id)?`<label class="field">一句错因（可选）<input id="session-note" maxlength="200" value="${e(mark.notes[current.id]||'')}" placeholder="例如：漏掉定义域条件"></label>`:''}<div class="row"><span id="save-state" class="grow ${error?'error':'muted'}">${e(error||(dirty?'正在保存…':'修改已保存'))}</span>${error?button('重试保存',retrySave,'quiet'):''}${button('完成本学生标记',async()=>{mark.reviewed=true;changed();await flush();active='';mark=null;current=null;draw();},'quiet')}</div></div>`:empty('点击学生卡片开始标记')}</div>`);const input=document.querySelector('#session-note');if(input)input.addEventListener('input',()=>{mark.notes[current.id]=input.value;changed();});if(focus&&input){input.focus({preventScroll:true});input.setSelectionRange(focus.start,focus.end);}};
 function changed(){serial++;dirty=true;error='';mark.reviewed=true;sessionStorage.setItem(key(active),JSON.stringify({revision:mark.revision,questionIds:mark.questionIds,notes:mark.notes}));clearTimeout(timer);timer=setTimeout(()=>void save().catch(()=>{}),250);}
 async function save(){if(flight)return flight;if(!dirty||!mark)return;const studentId=active,version=serial,payload={revision:mark.revision,questionIds:[...mark.questionIds],notes:{...mark.notes}};
  flight=(async()=>{try{const saved=await api(`/class-sessions/${id}/students/${studentId}`,'PUT',payload);d.marks=d.marks.map(m=>m.studentId===studentId?saved:m);mark.revision=saved.revision;if(version===serial){mark=saved;dirty=false;sessionStorage.removeItem(key(studentId));}if(!dirty)draw();}catch(e){error=e.message;conflict=e.status===409;draw();throw e;}finally{flight=null;if(dirty&&!error){clearTimeout(timer);timer=setTimeout(()=>void save().catch(()=>{}),250);}}})();return flight;
 }
 async function retrySave(){if(conflict){if(!window.confirm('该学生在其他设备上也有修改。是否用当前页面标记替换服务器标记？'))return;const latest=await api('/class-sessions/'+id);mark.revision=latest.marks.find(m=>m.studentId===active).revision;conflict=false;}return save();}
 async function flush(){clearTimeout(timer);if(flight)await flight;if(dirty)await save();if(dirty)throw Error('请先保存当前标记');}
 async function selectStudent(studentId){await flush();active=studentId;current=null;error='';const m=d.marks.find(m=>m.studentId===active);mark={...m,questionIds:[...m.questionIds],notes:{...m.notes}};const draft=sessionStorage.getItem(key(active));if(draft){Object.assign(mark,JSON.parse(draft));changed();}draw();}
 draw();
}
async function sessionPrint(d,studentId,saved){
 const id=d.session.id,students=d.students.filter(s=>(!studentId||s.id===studentId)&&d.marks.find(m=>m.studentId===s.id).questionIds.length);
 if(!students.length)throw Error('暂无已登记错题');
 const mark=studentId?d.marks.find(m=>m.studentId===studentId):null,questions=mark?d.questions.filter(q=>mark.questionIds.includes(q.id)):[];
 const selected=saved?.studentIds||students.map(s=>s.id),selectedQuestions=saved?.questionIds||questions.map(q=>q.id);
 modal('错题清单与打印',`<form id="session-export">${select('打印版本','layout',[{id:'similar',name:'相似题练习 · 自动匹配与补题'},{id:'analysis',name:'错题本版 · 错因分析与正解留白'},{id:'compilation',name:'错题汇编版 · 纯题目与做题留白'}],saved?.layout||'similar')}<div class="print-section-heading"><h3>${studentId?'选择错题':'选择学生'}</h3>${!studentId?button('全选 / 取消全选',()=>{const boxes=[...document.querySelectorAll('#session-export [name=students]')],all=boxes.every(x=>x.checked);boxes.forEach(x=>x.checked=!all);dialog.querySelector(':scope > .error')?.remove();},'quiet'):''}</div><div class="print-student-grid">${students.map(s=>`<label class="print-choice"><input type="checkbox" name="students" value="${e(s.id)}" ${selected.includes(s.id)?'checked':''}><span>${e(s.name)}<small>${d.marks.find(m=>m.studentId===s.id).questionIds.length} 道错题</small></span></label>`).join('')}</div>${questions.length?`<div class="print-question-grid">${questions.map(q=>`<label class="print-choice"><input type="checkbox" name="questions" value="${e(q.id)}" ${selectedQuestions.includes(q.id)?'checked':''}>${e(q.label)}</label>`).join('')}</div>`:''}<div class="print-actions"><button type="submit" class="primary">${studentId?'直接打印':'全部打印'}</button>${button('生成并预览（可选）',()=>submit('preview'),'quiet')}</div><p class="muted" data-similar-hint>优先匹配有依据的相似题。班级缺题会合并生成草稿，同一道错题只需审核一次。</p></form>`,true);
 async function submit(mode){
  const form=document.querySelector('#session-export');if(!form.reportValidity())return;
  const f=new FormData(form),studentIds=f.getAll('students'),questionIds=studentId?f.getAll('questions'):undefined,layout=f.get('layout');
  if(!studentIds.length)throw Error('请选择有错题的学生');if(questionIds&&!questionIds.length)throw Error('请选择错题');
  const back=()=>sessionPrint(d,studentId,{studentIds,questionIds,layout});
  const run=selectionVersion=>exportSelection(mode,{studentIds,questionIds,layout,selectionVersion});
  if(layout==='similar')return classSimilarPlan(id,{studentIds,questionIds},mode,run,back);
  await run();
 }
 async function exportSelection(mode,{studentIds,questionIds,layout,selectionVersion}){
  const key='siyue-web-session-export:'+workspace.user.id+':'+JSON.stringify([id,studentIds,questionIds,layout,d.marks.map(m=>[m.studentId,m.revision]),selectionVersion]);
  const requestKey=sessionStorage.getItem(key)||crypto.randomUUID();sessionStorage.setItem(key,requestKey);
  const r=await api('/class-sessions/'+id+'/exports','POST',{studentIds,questionIds,layout,requestKey});
  const unmatched=r.documents.reduce((count,doc)=>count+(doc.unmatched||0),0);
  const omitted=r.omittedStudents||0;
  const resultNote=[unmatched?`${unmatched} 道错题暂无可靠匹配，已跳过`:'',omitted?`${omitted} 位学生暂无可打印的相似题`:''].filter(Boolean).join('，');
  if(resultNote)notice(resultNote);
  if(mode==='preview'){sessionStorage.removeItem(key);dialog.close();go('preview',{id:r.documents[0].id,batchId:r.batchId});return;}
  await printDialog(r.documents.map(x=>x.id),{resultNote,campusId:workspace.classes.find(c=>c.id===d.session.classId)?.campusId,students:r.documents.map(doc=>doc.studentName),back:()=>sessionPrint(d,studentId,{studentIds,questionIds,layout}),onSubmitted:()=>sessionStorage.removeItem(key)});
 }
 const exportForm=document.querySelector('#session-export');
 const updateHint=()=>{exportForm.querySelector('[data-similar-hint]').hidden=exportForm.elements.layout.value!=='similar';};
 exportForm.addEventListener('change',()=>{dialog.querySelector(':scope > .error')?.remove();updateHint();});
 updateHint();
 bindForm('session-export',()=>submit('print'));
}

async function classSimilarPlan(id,selection,mode,complete,back){
 const base='/class-sessions/'+id+'/similar-drafts';
 const routeKey=location.hash;
 async function refresh(enqueue=false,anchor=null){
  const result=await api(base,'POST',{...selection,enqueue});
  if(anchor&&(!anchor.isConnected||!dialog.open||location.hash!==routeKey))return;
  const pending=result.missing.some(x=>x.state==='queued'||x.state==='processing');
  const waiting=result.missing.some(x=>x.state==='missing')&&!pending;
  if(anchor&&waiting&&!enqueue)return refresh(true,anchor);
  const exportReady=()=>complete(result.selectionVersion);
  if(!result.missing.length)return exportReady();
  modal('本班相似题',`<div data-class-similar-plan><p>尚有 ${result.missing.length} 道不同的错题需补题。同一道错题在本班只需审核一次。</p>
   <div class="stack">${result.missing.map(row=>{
    const status={missing:'等待继续补题',unconfirmed:'需先确认原题',draft:'待审核',failed:'可重试或手动录入'}[row.state];
    return `<div class="row"><div class="grow"><strong>${e(row.label)}</strong><small> · ${row.affectedStudents} 位学生</small></div>
     ${status?`<span class="muted">${e(status)}</span>`:badge(row.state)}
     ${row.state==='draft'||row.state==='failed'?button('核对补题',()=>classSimilarReview(base,row.draftId,()=>refresh(true)),'quiet'):''}</div>`;
   }).join('')}</div>
   <div class="actions">${waiting?button('继续补题',()=>refresh(true),'primary'):''}
    ${result.availableStudents?button(`${mode==='preview'?'预览':'打印'}已配题的 ${result.availableStudents} 份`,exportReady,'quiet'):''}
    ${button('返回选择',back,'quiet')}</div></div>`,true);
  if(pending){
   const view=dialog.querySelector('[data-class-similar-plan]');
   setTimeout(()=>{
    if(!view.isConnected||!dialog.open||location.hash!==routeKey)return;
    refresh(false,view).catch(error=>{if(view.isConnected&&dialog.open)showError(error);});
   },4000);
  }
 }
 await refresh(true);
}

async function classSimilarReview(base,id,onApproved){
 const path=base+'/'+id,d=await api(path);
 if(d.state==='approved')return onApproved();
 if(d.state==='queued'||d.state==='processing')return onApproved();
 const item=d.item||{sourceQuestionId:d.original.id,question:'',answer:'',explanation:'',knowledgePoint:'',method:'',difficulty:'同等'};
 modal('核对本班补题',`<form id="class-similar-review">
  <h3>${e(d.original.label)}原题</h3>${questionHtml(d.original)}
  ${d.error?`<p class="muted">${e(d.error)}。可在下方录入同考点的题目。</p>`:''}
  ${d.needsAnswerCheck?'<p class="muted">模型复核未通过，请核对考点、题干、答案和解析。</p>':''}
  <label class="field">变式题<textarea name="question" maxlength="2000" required>${e(item.question)}</textarea></label>
  <label class="field">答案<textarea name="answer" maxlength="4000" required>${e(item.answer)}</textarea></label>
  <label class="field">解析<textarea name="explanation" maxlength="8000" required>${e(item.explanation)}</textarea></label>
  ${field('知识点','knowledgePoint',item.knowledgePoint,'text','maxlength="200" required')}
  <label class="check"><input name="reviewed" type="checkbox" required>已核对考点、题干和答案，供本班同一道错题使用。</label>
  <div class="actions"><button type="submit" class="primary">确认本班补题</button>
  ${d.state==='failed'?button('重新生成',async()=>{await api(path+'/retry','POST');await onApproved();},'quiet'):''}
  ${button('返回补题列表',onApproved,'quiet')}</div></form>`,true);
 bindForm('class-similar-review',async v=>{
  const edited={...item,question:v.question.trim(),answer:v.answer.trim(),explanation:v.explanation.trim(),
   knowledgePoint:v.knowledgePoint.trim(),method:item.method||v.knowledgePoint.trim()};
  await api(path,'PUT',{revision:d.revision,item:edited,reviewed:!!v.reviewed});
  await onApproved();
 });
}

async function directPage(){paint(heading('直接打印',()=>go('home'))+`<div class="card" style="max-width:800px;margin:auto"><h2>选择文件</h2><p class="muted" style="margin:8px 0 24px">Word、PDF 或图片 · 上传后先预览，再选择校区打印机。</p><div id="direct-upload"></div></div>`);fileUpload({},true);}
function fileUpload(context={},inline=false){const html=`<form id="file-upload">${filePicker('file','.doc,.docx,.pdf,.jpg,.jpeg,.png')}<small>每份不超过50MB</small><div style="margin-top:24px"><button class="primary" type="submit">上传并预览</button></div></form>`;if(inline)document.querySelector('#direct-upload').innerHTML=html;else modal('上传资料',html);bindForm('file-upload',async(v,form)=>{const file=form.elements.file.files[0];checkFile(file);const fd=new FormData();fd.append('file',file);for(const [k,value]of Object.entries(context))fd.append(k,value);const r=await api('/print-files','POST',fd);dialog.close();go('preview',{id:r.id});});}
async function exportsPage(p){const docs=await api('/exports'+(p.batchId?'?batchId='+encodeURIComponent(p.batchId):''));let selected=new Set([...document.querySelectorAll('[data-document]:checked')].map(el=>el.dataset.document));paint(heading('生成记录',()=>go('home'),button('打印所选',()=>printDialog([...selected])),iconButton('refresh','刷新生成记录',render))+`<div class="card">${docs.map(d=>`<div class="row"><input aria-label="选择${e(d.studentName)}" type="checkbox" data-document="${e(d.id)}" ${selected.has(d.id)?'checked':''} ${['ready','queued','processing'].includes(d.state)?'':'disabled'}><div class="grow"><h2>${e(d.studentName)}</h2><small>${date(d.createdAt)}${d.error?' · '+e(d.error):''}</small></div>${badge(d.state)}${button('预览',()=>go('preview',{id:d.id}),'quiet')}${d.canDownloadWord&&d.state==='ready'?downloadButton(d.id,'docx'):''}</div>`).join('')||empty('还没有生成记录')}</div>`);document.querySelectorAll('[data-document]').forEach(el=>el.addEventListener('change',()=>el.checked?selected.add(el.dataset.document):selected.delete(el.dataset.document)));if(docs.some(d=>['queued','processing'].includes(d.state)))schedule();}
async function fetchResource(url){const r=await fetchWithDeadline(safeResource(url,apiBase),{cache:'no-store'},120000);if(!r.ok)throw Error('文件链接已过期，请重新打开');return r.blob();}
function downloadButton(id,format,disabled=false){return button(`<span class="download-fill" aria-hidden="true"></span><span class="download-label">下载 ${format.toUpperCase()}</span>`,b=>downloadDocument(id,format,b),'download-progress',disabled);}
async function downloadDocument(id,format,b){
 const fill=b.querySelector('.download-fill'),label=b.querySelector('.download-label');
 const update=(percent,text)=>{b.classList.toggle('indeterminate',percent==null);fill.style.width=(percent==null?35:percent)+'%';label.textContent=text;b.setAttribute('aria-label',text);};
 b.disabled=true;b.setAttribute('aria-busy','true');update(null,'准备下载…');
 try{
  const r=await api(`/exports/${id}/download?format=${format}`);
  const response=await fetchWithDeadline(safeResource(r.url,apiBase),{cache:'no-store'},120000);
  const blob=await readDownload(response,(percent,received)=>update(percent,percent==null?'下载中 '+Math.ceil(received/1024)+' KB':'下载 '+percent+'%'));
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=r.fileName||('错题本.'+format);a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
  update(100,'已下载 '+format.toUpperCase());notice('已交给浏览器保存：'+a.download);
 }catch(error){update(0,'重试下载 '+format.toUpperCase());throw error;}
 finally{b.disabled=false;b.setAttribute('aria-busy','false');}
}

async function openResource(url,title){const blob=await fetchResource(url);const object=URL.createObjectURL(blob);blobs.push(object);const a=document.createElement('a');a.href=object;a.download=title;a.click();}

async function previewPage({id,batchId,kind='export',classId,courseId}){
 const pageKey=location.hash;
 let title='讲义原稿',actions='',back=()=>courseId?go('course',{id:courseId}):go('class',{id:classId}),state='ready',error='';
 if(kind==='export'){
  const docs=await api('/exports?'+(batchId?'batchId='+encodeURIComponent(batchId):'documentId='+encodeURIComponent(id))),d=docs.find(x=>x.id===id);
  if(!d)throw Error('文档不存在或无权访问');
  if(d.needsReflow){paint(heading(d.studentName,back)+empty('正在按新版版式重新生成…'));const next=await api(`/exports/${id}/reflow`,'POST');if(pageKey===location.hash)go('preview',{id:next.id,...(batchId?{batchId}:{})});return;}
  title=d.studentName;state=d.state;error=d.error;back=()=>go('exports',batchId?{batchId}:{});
  actions=downloadButton(id,'pdf',state!=='ready')+(d.canDownloadWord?downloadButton(id,'docx',state!=='ready'):'')+button('选择打印机',()=>printDialog([id]),'',state!=='ready');
  paint(heading(title,back,actions)+(docs.length>1?`<div class="pill-nav">${docs.map(x=>button(e(x.studentName),()=>go('preview',{id:x.id,batchId}),x.id===id?'active':'quiet')).join('')}</div>`:'')+`<div id="document-view">${empty(error||'正在生成预览，完成后会自动显示')}</div>`);
  if(['queued','processing'].includes(state)){schedule();return;}
  if(state!=='ready'){document.querySelector('#document-view').innerHTML=empty(error||'生成失败',button('重试生成',async()=>{await api(`/exports/${id}/retry`,'POST');await render();}));return;}
 }else paint(heading(title,back)+`<div id="document-view">${empty('正在加载原稿预览')}</div>`);
 if(pageKey!==location.hash)return;
 const mount=document.querySelector('#document-view');
 const reader=openBookReader({title,mount,load:async()=>{
  const file=await api(`/previews/${kind}/${id}/file`);
  return {title:file.title||title,file,note:'与下载和打印使用同一份 PDF',actions:[],sections:[],sources:[],versions:[]};
 }},bookshelfUi());
 await reader.ready;
}

async function refreshPrintDocuments(ids,context={}){
 const replacements=new Map();
 // Resolve historic booklets once before printer selection. Pending exports already
 // use the current worker; reprints retain their original immutable document.
 for(const id of [...new Set(ids)]){
  const rows=await api('/exports?documentId='+encodeURIComponent(id));
  const document=rows.find(d=>d.id===id);
  if(!document)throw Error('文档不存在或无权访问，请刷新后重试');
  const next=document.kind==='booklet'&&document.state==='ready'&&document.needsReflow
   ?await api(`/exports/${id}/reflow`,'POST'):document;
  replacements.set(id,next.id);
 }
 if(context.documents)context={...context,documents:context.documents.map(d=>({...d,id:replacements.get(d.id)||d.id}))};
 return {ids:[...new Set(ids.map(id=>replacements.get(id)))],context};
}
async function printDialog(ids,context={}){
 if(!ids.length)throw Error('请选择要打印的文档');
 ({ids,context}=await refreshPrintDocuments(ids,context));
 const [w,initial]=await Promise.all([api('/workspace'),api('/printers')]);let printers=initial;
 if(!printers.length)throw Error('当前账号没有可用打印机');
 const campuses=(w.printCampuses||w.campuses).filter(c=>printers.some(p=>p.campusId===c.id));
 const home=context.campusId||w.classes.find(c=>c.id===currentClassroom()?.classId)?.campusId||w.campuses[0]?.id;
 const state={campusId:campuses.find(c=>c.id===home)?.id||campuses[0]?.id,printerId:'',manual:false,copies:1,duplex:false,duplexPreference:true};
 function changePassword(required=false){
const verified=required&&initialProof.current(token())!==undefined;
root.innerHTML=`<main><div class="card" style="max-width:460px;margin:64px auto"><h1>${required?'请先修改初始密码':'修改密码'}</h1><p class="muted">${verified?'请设置至少8位的新密码，不能与刚才的登录密码或初始密码相同。':'当前密码请填写刚才登录此账号时使用的密码，不是准备设置的新密码。新密码至少8位，且不能与当前密码或初始密码相同。忘记当前密码请联系管理员重置。'}</p><form id="change-password">${verified?'<p class="muted">刚才的登录密码已验证，请直接设置新密码。</p>':field('当前密码','currentPassword','','password','required autocomplete="current-password"')}${field('新密码','newPassword','','password','required minlength="8" maxlength="256" autocomplete="new-password"')}${field('再次输入新密码','confirmPassword','','password','required minlength="8" maxlength="256" autocomplete="new-password"')}<button class="primary">保存并进入</button></form></div></main>`;
root.querySelector('#change-password').insertAdjacentHTML('beforeend','<button type="button" id="password-signout" class="quiet">退出并重新登录</button>');root.querySelector('#password-signout').onclick=()=>task(async()=>{initialProof.clear();await logoutBrowserSession();workspace=null;login();});
bindForm('change-password',async v=>{if(verified){const current=initialProof.current(token());if(current===undefined){changePassword(required);throw Error('登录验证已超时，请填写当前密码后再试');}v.currentPassword=current;}if(v.newPassword!==v.confirmPassword)throw Error('两次新密码不一致，请重新输入');const r=await api('/account/password','POST',v);updateBrowserSession(r.token);workspace=null;await render();});
}
function resetPassword(staff){modal('重置密码',`<p>确认重置“${e(staff.name)}”的密码？重置后须用初始密码登录并立即改密，原登录将失效。</p><div class="actions">${button('取消',()=>dialog.close(),'quiet')}${button('确认重置',async()=>{await api('/admin/accounts/'+staff.id+'/reset-password','POST',{password:'sikejiaoyu'});dialog.close();notice('密码已重置，下次登录须改密');})}</div>`);}
function settings(){
  modal('打印设置',`<form id="print"><p class="muted">已选 ${ids.length} 份文档${context.students?' · '+context.students.map(e).join('、'):''}</p>${context.resultNote?`<p class="muted">${e(context.resultNote)}</p>`:''}${context.documents?`<div class="print-drop-documents">${context.documents.map(d=>`<div class="row"><span class="grow">${e(d.name)}</span>${button('预览',()=>{dialog.close();go('preview',{id:d.id});},'quiet')}</div>`).join('')}</div>`:''}${select('校区','campusId',campuses.map(c=>({...c,name:c.city?c.city+' · '+c.name:c.name})),state.campusId)}${select('打印机','printerId',[])}<div class="print-device-status"><p id="printer-status"></p><small id="printer-load"></small></div>${field('每份文档份数 · A4','copies',state.copies,'number','min="1" max="99" required')}<label class="check"><input name="duplex" type="checkbox" ${state.duplex?'checked':''}>长边双面（默认）</label><p id="duplex-hint" class="muted"></p><p class="muted print-help">后台生成完成后逐份打印，可退出页面。设备离线时任务排队。</p><div class="print-actions">${context.back?button('返回选择学生',context.back,'quiet'):''}<button class="primary" type="submit">${context.trayGroup?'核对打印信息':'提交打印（'+ids.length+'份文档）'}</button></div></form>`);
  const form=document.querySelector('#print');let timer,stopped=false;
  const live=()=>dialog.open&&form.isConnected;
  function stop(){stopped=true;clearTimeout(timer);dialog.removeEventListener('close',stop)}
  dialog.addEventListener('close',stop);
  function sync(){
   const list=printers.filter(p=>p.campusId===state.campusId),recommended=recommendPrinter(list,state.printerId,state.duplexPreference)||recommendPrinter(list,state.printerId,false);
   if(!state.manual)state.printerId=recommended;
   if(!list.some(p=>p.id===state.printerId))state.printerId='';
   form.elements.printerId.innerHTML=options([{id:'',name:'请选择打印机'},...list.map(p=>({id:p.id,name:printerDisplayName(p)+' · '+printerLoad(p).label+(p.id===recommended?' · 推荐':'')}))],state.printerId);
   const p=list.find(p=>p.id===state.printerId);form.elements.duplex.disabled=!p?.duplex;state.duplex=!!p?.duplex&&state.duplexPreference;form.elements.duplex.checked=state.duplex;form.querySelector('#duplex-hint').textContent=p&&!p.duplex?'当前打印机不支持双面，已使用单面打印。':'';
   form.querySelector('#printer-status').textContent=p?printerStatus(p):'请选择设备；离线设备可手动选择并排队。';
   form.querySelector('#printer-load').textContent=p?printerLoad(p).detail:'每 10 秒刷新设备状态';
   form.querySelector('button[type=submit]').disabled=!p;
  }
  form.elements.campusId.addEventListener('change',()=>{state.campusId=form.elements.campusId.value;state.manual=false;state.printerId='';state.duplexPreference=true;sync()});
  form.elements.printerId.addEventListener('change',()=>{state.printerId=form.elements.printerId.value;state.manual=true;state.duplexPreference=true;sync()});
  form.elements.copies.addEventListener('input',()=>state.copies=Number(form.elements.copies.value));
  form.elements.duplex.addEventListener('change',()=>{state.duplexPreference=form.elements.duplex.checked;sync()});sync();
  async function refresh(){if(stopped||!live()){stop();return}try{if(!busy){const next=await api('/printers');if(!live()){stop();return}printers=next;sync()}}catch{if(live())form.querySelector('#printer-status').textContent='状态刷新失败，请稍后重试。'}finally{if(!stopped)timer=setTimeout(refresh,10000)}}timer=setTimeout(refresh,10000);
  bindForm('print',()=>{const p=printers.find(x=>x.id===state.printerId&&x.campusId===state.campusId);printPayload(ids,p,state.copies,state.duplex,'validate');stop();confirmation(p)});
 }
 function confirmation(printer){
  const copies=state.copies,duplex=state.duplex,campusId=state.campusId;
  modal('确认打印',`<div class="print-confirm"><p>校区：${e(nameOf(campuses,campusId))}</p><p>打印机：${e(printerDisplayName(printer))}</p><p>文档：${ids.length} 份${context.students?'（'+context.students.map(e).join('、')+'）':''}</p><p>每份：${copies} 份 · A4 · ${duplex?'长边双面':'单面'}</p><p class="muted">后台生成完成后自动打印，无需等待预览。</p>${!printerLoad(printer).eligible?'<p class="muted">当前设备状态不可确认或异常，任务可能需要等待。</p>':''}</div><div class="print-actions">${button('返回修改',settings,'quiet')}${button('确认提交打印',async()=>{
   const latest=(await api('/printers')).find(p=>p.id===printer.id&&p.campusId===campusId);if(!latest)throw Error('打印设备已调整，请返回重新选择');
   const key='siyue-web-print:'+JSON.stringify([workspace.user.id,[...ids].sort(),printer.id,copies,duplex,...(context.trayGroup?[context.trayGroup]:[])]);
   const requestKey=sessionStorage.getItem(key)||crypto.randomUUID();const payload={...printPayload(ids,latest,copies,duplex,requestKey),waitForDocuments:true};sessionStorage.setItem(key,requestKey);
   await api('/print-jobs','POST',payload);if(context.trayGroup)sessionStorage.removeItem(key);context.onSubmitted?.();dialog.close();go('jobs');notice('已提交，后台生成完成后自动打印');
  },'primary')}</div>`);
 }
 settings();
}
async function jobsPage(){const jobs=await api('/print-jobs');paint(heading('打印记录',()=>go('home'),'',iconButton('refresh','刷新打印记录',render))+`<div class="card"><p class="muted" style="margin-bottom:12px">“已提交打印机”不表示已经出纸。结果待核实的任务不会自动重打。</p>${jobs.map(j=>`<div class="row"><div class="grow"><h2>${e(j.studentName)}</h2><small>${e(j.printerName)} · ${j.copies}份 · ${j.duplex?'双面':'单面'} · ${date(j.createdAt)}</small>${j.detail?`<p class="muted">${e(j.detail)}</p>`:''}</div>${badge(j.state)}${button('查看文档',()=>go('preview',{id:j.documentId}),'quiet')}${['submitted','failed','uncertain'].includes(j.state)?button('补打',()=>{modal('确认补打',`<p>请先核实现场出纸情况。补打会新建任务，不会覆盖原记录。</p><div style="margin-top:20px">${button('确认需要补打',async()=>{const key='siyue-web-reprint:'+workspace.user.id+':'+j.id;const requestKey=sessionStorage.getItem(key)||crypto.randomUUID();sessionStorage.setItem(key,requestKey);await api(`/print-jobs/${j.id}/reprint`,'POST',{requestKey,acknowledgeUncertain:true});sessionStorage.removeItem(key);dialog.close();await render();},'primary')}</div>`);},'quiet'):''}</div>`).join('')||empty('暂无打印任务')}</div>`);}
async function historyChooser(classId,studentId){const cs=classCourses(workspace,classId);if(cs.length===1){go('history',{classId,studentId,courseId:cs[0].id});return;}modal('选择课程',`<div class="stack">${cs.map(c=>button(e(c.name),()=>{dialog.close();go('history',{classId,studentId,courseId:c.id});})).join('')}</div>`);}
async function historyPage({classId,studentId,courseId,page='1',q='',state='all',from='',to=''}){const params=new URLSearchParams({courseId,page,query:q,state});if(from)params.set('from',from+'T00:00:00+08:00');if(to)params.set('to',to+'T23:59:59.999+08:00');const d=await api(`/students/${studentId}/history?${params}`);let selected=new Set();const base={classId,studentId,courseId,q,state,from,to};
 async function exportSelected(layout){
  if(!selected.size)throw Error('请勾选错题');
  let r;
  try {
   r=await api(`/students/${studentId}/history/export`,'POST',{courseId,questionIds:[...selected],layout});
  } catch(error) {
   if(layout==='similar'&&error.status===422&&error.message==='所选错题暂无可靠的相似题'){
    if(selected.size<=3)return startSimilarDraft(studentId,courseId,[...selected]);
    return similarDraftOffer(studentId,courseId,d.items.filter(q=>selected.has(q.questionId)));
   }
   throw error;
  }
  const preview=()=>{if(dialog.open)dialog.close();go('preview',{id:r.id});};
  if(r.unmatched){
   return modal('部分错题已匹配',`<p>已生成相似题练习。${r.unmatched} 道错题暂无可靠匹配。</p><div class="actions">${button('预览已匹配题目',preview,'primary')}${button('为剩余错题补题',()=>similarDraftOffer(studentId,courseId,d.items.filter(q=>r.unmatchedIds.includes(q.questionId))),'quiet')}</div>`);
  }
  preview();
 }
 paint(heading(d.student.name+' · 历史错题',()=>go('roster',{id:classId}),button('阶段报告',()=>supportList(studentId,courseId))+button('补题草稿',()=>similarDraftList(studentId,courseId),'quiet')+button('生成相似题',()=>exportSelected('similar'),'primary')+button('汇编原题',()=>exportSelected('analysis'),'quiet'))+`<form id="history-filter" class="card actions" style="margin-bottom:20px"><input style="flex:2;min-width:180px" name="q" placeholder="题号、讲次或题干关键词" value="${e(q)}"><select name="state" style="flex:1">${['all','wrong','correct','unfinished'].map(s=>`<option value="${s}" ${state===s?'selected':''}>${s==='all'?'全部状态':labels[s]}</option>`).join('')}</select><input aria-label="开始日期" name="from" type="date" value="${e(from)}" style="flex:1"><input aria-label="结束日期" name="to" type="date" value="${e(to)}" style="flex:1"><button>查找</button></form><div class="card"><div class="row"><span class="grow muted">共 ${d.total} 道 · 第 ${page} 页</span>${button('选择本页全部',()=>{document.querySelectorAll('[data-history]').forEach(el=>{el.checked=true;selected.add(el.dataset.history);});},'quiet')}</div>${d.items.map(x=>`<div class="row"><input type="checkbox" aria-label="选择${e(x.label)}" data-history="${e(x.questionId)}"><div class="grow"><h2>${x.sourceKind==='assessment'?'诊断 · '+e(x.title):'第'+x.sequence+'讲'} · ${e(x.label)}</h2><p class="muted">${e(x.text)}</p><small>首次错题 ${date(x.firstWrongAt)} · 复测 ${x.retests} 次</small></div>${badge(x.state)}${button('查看',async()=>{const detail=await api(`/students/${studentId}/history/${x.questionId}?courseId=${courseId}`);modal(x.label,questionHtml({...detail,label:x.label})+`<div class="grade-tools">${['correct','wrong','unfinished'].map(s=>button('复测'+labels[s],async()=>{await api(`/students/${studentId}/retests`,'POST',{courseId,questionId:x.questionId,state:s,requestKey:crypto.randomUUID()});dialog.close();await render();},s)).join('')}</div>`,true);},'quiet')}</div>`).join('')||empty('当前范围暂无历史错题')}</div><div class="actions" style="margin-top:20px">${button('上一页',()=>go('history',{...base,page:String(Number(page)-1)}),'quiet',Number(page)<=1)}${button('下一页',()=>go('history',{...base,page:String(Number(page)+1)}),'quiet',!d.hasMore)}</div>`);bindForm('history-filter',v=>go('history',{classId,studentId,courseId,...v,page:'1'}));document.querySelectorAll('[data-history]').forEach(el=>el.addEventListener('change',()=>el.checked?selected.add(el.dataset.history):selected.delete(el.dataset.history)));}
async function similarDraftOffer(studentId,courseId,questions,back){
 const items=questions.map(x=>({id:x.questionId||x.id,label:(x.sequence?'第'+x.sequence+'讲 · ':'')+x.label}));
 modal('补充相似题',`<form id="similar-draft"><p class="muted">每次可为 1–3 道错题补题。核对草稿后即可打印。</p><div class="print-question-grid">${items.map((item,i)=>`<label class="print-choice"><input name="questions" type="checkbox" value="${e(item.id)}" ${i<3?'checked':''}>${e(item.label)}</label>`).join('')}</div><div class="actions"><button class="primary" type="submit">生成补题草稿</button>${back?button('返回',back,'quiet'):''}</div></form>`);
 bindForm('similar-draft',async(_,form)=>{
  const questionIds=new FormData(form).getAll('questions').sort();
  if(!questionIds.length||questionIds.length>3)throw Error('请选择 1–3 道错题');
  await startSimilarDraft(studentId,courseId,questionIds);
 });
}

async function startSimilarDraft(studentId,courseId,questionIds){
 const r=await api(`/students/${studentId}/variants`,'POST',{courseId,questionIds,perQuestion:1,requestKey:crypto.randomUUID(),fromWrongPrint:true});
 await similarDraftDetail(r.id);
}

async function similarDraftList(studentId,courseId){
 const result=await api(`/students/${studentId}/learning-support?courseId=${courseId}`);
 const drafts=result.items.filter(x=>x.kind==='variants'&&x.fromWrongPrint);
 modal('补题草稿',drafts.map(x=>`<div class="row"><span class="grow">${date(x.createdAt)}</span>${badge(x.state)}${button('查看',()=>similarDraftDetail(x.id),'quiet')}</div>`).join('')||empty('暂无补题草稿'));
}

async function similarDraftDetail(id){
 const d=await api('/learning-support/'+id), base='/learning-support/'+id;
 const preview=doc=>{dialog.close();go('preview',{id:doc});};
 if(d.state==='approved')return modal('相似题已确认',button('预览并打印',()=>preview(d.documentId),'primary'));
 if(d.state==='failed'){
  return modal('补题未完成',`<p class="error">${e(d.error||'未取得可用草稿')}</p>${button('重新生成',async()=>{await api(base+'/retry','POST');await similarDraftDetail(id);},'primary')}`);
 }
 if(d.state!=='draft'){
  modal('正在生成相似题',`<p data-similar-pending role="status">生成后可核对原题、变式和答案。</p>${button('刷新',()=>similarDraftDetail(id),'quiet')}`);
  const pending=dialog.querySelector('[data-similar-pending]');
  const routeKey=location.hash;
  const poll=()=>setTimeout(async()=>{
   if(!pending.isConnected||!dialog.open||location.hash!==routeKey)return;
   try{
    const current=await api(base+'?summary=true');
    if(!pending.isConnected||!dialog.open||location.hash!==routeKey)return;
    if(current.state==='queued'||current.state==='processing')poll();
    else await similarDraftDetail(id);
   }catch(error){if(pending.isConnected)pending.textContent=error.message;}
  },3000);
  poll();
  return;
 }
 const items=d.payload.items;
 const originals=new Map(d.sourceQuestions.map(q=>[q.questionId,q]));
 modal('核对相似题',`<form id="similar-review"><p class="muted">请核对题目考查同一方法、题干完整、答案正确。确认后生成学生练习。</p>
  ${items.map((item,i)=>{const original=originals.get(item.sourceQuestionId);return `<section class="card"><h3>${e(original?.label||'原题')}</h3>${original?questionHtml(original):''}
   <label class="field">变式题<textarea name="question-${i}" maxlength="2000" required>${e(item.question)}</textarea></label>
   <label class="field">答案<textarea name="answer-${i}" maxlength="4000" required>${e(item.answer)}</textarea></label>
   <label class="field">解析<textarea name="explanation-${i}" maxlength="8000" required>${e(item.explanation)}</textarea></label>
   ${field('知识点','topic-'+i,item.knowledgePoint,'text','maxlength="200" required')}
  </section>`;}).join('')}
  ${d.payload.needsAnswerCheck?'<label class="check"><input name="checkedAnswers" type="checkbox" required>模型复核未通过。我已逐题验算并校正答案和解析。</label>':''}
  <div class="actions"><button class="primary" type="submit">确认并预览</button></div></form>`,true);
 let revision=d.revision;
 bindForm('similar-review',async v=>{
  if(!items.length)throw Error('草稿没有可审核的相似题');
  const edits=items.map((item,i)=>({...item,question:v['question-'+i].trim(),answer:v['answer-'+i].trim(),explanation:v['explanation-'+i].trim(),knowledgePoint:v['topic-'+i].trim()}));
  const saved=await api(base,'PUT',{revision,items:edits,checkedAnswers:!!v.checkedAnswers});revision=saved.revision;
  const result=await api(base+'/approve','POST',{revision});
  preview(result.id);
 });
}

async function adminPage({tab='classes'}){if(workspace.user.role!=='admin')throw Error('无权访问管理功能');const d=await api('/admin/catalog');const tabs={classes:'班级',courses:'课程',staff:'账号与人员',assignments:'任课关系',campuses:'校区',printers:'打印设备'};const nav=Object.entries(tabs).map(([k,v])=>button(v,()=>go('admin',{tab:k}),k===tab?'active':'quiet')).join('');let rows='';const remove=(kind,item)=>`<button type="button" class="icon bare" aria-label="删除${e(item.name)}" title="删除" data-click="${action(()=>{modal(kind==='printers'?'删除打印设备':'删除校区',`<p>确认删除“${e(item.name)}”？</p><p class="muted">${kind==='printers'?'删除后不再显示或接收新任务，设备自动上报也不会恢复。历史打印记录保留；未完成或结果待核实的任务会阻止删除。':'有班级或打印设备关联时不能删除。删除后该校区的旧绑定码失效，历史记录保留。'}</p><div class="actions">${button('取消',()=>dialog.close(),'quiet')}${button('确认删除',async()=>{await api(kind==='printers'?'/admin/printers/'+item.id:'/admin/catalog/campuses/'+item.id,'DELETE');workspace=await api('/workspace');dialog.close();await render();notice('已删除'+item.name);},'primary')}</div>`);})}">${icon('trash')}</button>`;const edit=async(kind,item)=>{if(kind==='courses'&&!item)return createCourse();const known=!!item;item=item||{};let inputs=field('名称','name',item.name||'','text','required');if(kind==='campuses')inputs+=select('城市','city',[{id:'济南',name:'济南'},{id:'广州',name:'广州'}],item.city||'广州');if(kind==='classes')inputs+=select('校区','campusId',d.campuses,item.campusId);if(kind==='staff')inputs+=select('身份','role',[{id:'teacher',name:'教师'},{id:'admin',name:'管理员（含店长）'}],item.role||'teacher')+`<label class="check"><input name="enabled" type="checkbox" ${item.enabled!==false?'checked':''}>启用账号</label>`;if(kind==='assignments')inputs=select('教师','staffId',d.staff.filter(x=>x.enabled),item.staffId)+select('班级','classId',d.classes,item.classId)+select('课程','courseId',d.courses,item.courseId);modal((known?'编辑':'添加')+(tabs[kind]||''),`<form id="catalog-edit">${inputs}<button class="primary" style="margin-top:20px">保存</button></form>`);bindForm('catalog-edit',async v=>{await api('/admin/catalog/'+kind+(known?'/'+item.id:''),known?'PUT':'POST',{...v,...(kind==='staff'?{role:v.role||'teacher',enabled:!!v.enabled}:{})});workspace=await api('/workspace');dialog.close();await render();});};
if(tab==='assignments')rows=d.assignments.map(a=>`<div class="row"><div class="grow"><h2>${e(nameOf(d.classes,a.classId))}</h2><small>${e(nameOf(d.courses,a.courseId))} · ${e(nameOf(d.staff,a.staffId))}</small></div>${button('解除任课',()=>{modal('解除任课',`<p>解除后，该教师将不能继续访问这个班级课程。</p><div style="margin-top:20px">${button('确认解除',async()=>{await api('/admin/assignments/'+a.id,'DELETE');workspace=await api('/workspace');dialog.close();await render();})}</div>`);},'quiet')}</div>`).join('');
else if(tab==='printers')rows=d.printers.map(p=>`<div class="row"><div class="grow"><h2>${e(p.name)}</h2><small>${e(nameOf(d.campuses,p.campusId))} · ${p.enabled?'启用':'停用'} · ${e(nameOf(d.devices,p.deviceId))}</small><p class="muted">${e((d.printerHealth||[]).find(h=>h.printerId===p.id)?.message||'等待设备状态')}</p></div>${editButton(()=>{modal('编辑打印机',`<form id="printer-edit">${field('名称','name',p.name,'text','required')}<label class="check"><input type="checkbox" name="enabled" ${p.enabled?'checked':''}>启用</label><button class="primary" style="margin-top:20px">保存</button></form>`);bindForm('printer-edit',async v=>{await api('/admin/printers/'+p.id,'PUT',{name:v.name,enabled:!!v.enabled});dialog.close();await render();});},true)}${remove('printers',p)}</div>`).join('');
else rows=(d[tab]||[]).map(x=>`<div class="row"><div class="grow"><h2>${tab==='classes'?button(e(x.name),()=>go('class',{id:x.id}),'name-link'):tab==='courses'?button(e(x.name),()=>go('course',{id:x.id}),'name-link'):e(x.name)}</h2><small>${tab==='classes'?e(nameOf(d.campuses,x.campusId))+classCreatorLabel(x):tab==='campuses'?e(x.city||'未设置城市'):tab==='staff'?(x.role==='admin'?'管理员（含店长）':'教师')+' · '+e(x.account||'微信绑定')+' · '+(x.enabled?'启用':'停用'):''}</small></div>${editButton(()=>edit(tab,x),tab==='campuses')}${tab==='staff'&&x.account?button('重置密码',()=>resetPassword(x),'quiet'):''}${tab==='campuses'?remove(tab,x):''}</div>`).join('');
paint(heading('组织管理',()=>go('home'),tab==='printers'?button('打印助手',installer)+button('广州交接版接入',()=>{modal('广州交接版接入',`<form id="gz-binding">${select('校区','campusId',d.campuses)}${field('打印机名称','name','','text','required')}<p class="muted">生成专用接入码后，由现场人员在广州交接版助手中绑定当前平台。每台电脑只能启用一个当前队列；请先核实旧队列已经收尾。</p><button class="primary">生成接入码</button></form>`);bindForm('gz-binding',async v=>{const r=await api('/admin/guangzhou-bindings','POST',v);modal('广州交接版接入码',`<p class="prose">${e(r.code)}</p><p>10分钟有效，一次使用。广州交接版助手站点填写 https://www.siyuejn.com 。</p>`);});})+button('设备绑定码',async()=>{modal('生成绑定码',`<form id="binding">${select('校区','campusId',d.campuses)}<button class="primary">生成</button></form>`);bindForm('binding',async v=>{const r=await api('/admin/device-bindings','POST',{campusId:v.campusId});modal('设备绑定码',`<p class="prose">${e(r.code)}</p><p class="muted">${r.expiresInMinutes}分钟内在校区打印助手中输入，不要转发给无关人员。</p>`);});}):button('添加'+tabs[tab],()=>tab==='staff'?teacherAccount():edit(tab)))+`<div class="pill-nav">${nav}</div><div class="admin-search"><label class="sr-only" for="admin-filter">查找当前列表</label><input id="admin-filter" type="search" placeholder="查找姓名、账号或名称" autocomplete="off"><span id="admin-filter-count" class="muted" role="status"></span></div><div class="card admin-list" data-admin-tab="${e(tab)}">${rows||empty('暂无记录')}</div><p id="admin-filter-empty" class="muted" hidden>没有匹配记录，请换个关键词。</p>`);
 const filter=document.querySelector('#admin-filter'),items=[...document.querySelectorAll('.admin-list>.row')];
 const update=()=>{const q=filter.value.trim().toLocaleLowerCase();let count=0;for(const row of items){row.hidden=!row.textContent.toLocaleLowerCase().includes(q);if(!row.hidden)count++;}document.querySelector('#admin-filter-count').textContent=`${count} / ${items.length} 条`;document.querySelector('#admin-filter-empty').hidden=count>0||items.length===0;};filter.addEventListener('input',update);update();
}
function teacherAccount(){modal('创建账号',`<form id="teacher-account">${select('身份','role',[{id:'teacher',name:'教师'},{id:'admin',name:'管理员（含店长）'}])}${field('姓名','name','','text','required')}${field('账号','account','','text','required minlength="2" maxlength="50" autocomplete="off"')}${field('初始密码','password','','password','required minlength="8" autocomplete="new-password"')}<button class="primary">创建账号</button></form>`);bindForm('teacher-account',async v=>{await api('/admin/accounts','POST',v);dialog.close();await render();notice(v.role==='admin'?'管理员账号已创建，可管理账号和协助教师打印':'教师账号已创建，请分配任课关系');});}
async function activityPage({page='0'}){if(workspace.user.role!=='admin')throw Error('无权查看操作记录');const r=await api('/admin/activity?page='+Number(page));const actionNames={'printer.auto-repair-campus':'自动修复打印机校区关联','print.auto-repair-preparation':'自动恢复打印准备','identity.password-login':'账号登录','classes.create':'添加班级','student.create':'添加学生','student.update':'修改学生','book.upload':'上传合订讲义','book.split':'确认讲次','book.page-split':'按页确认讲次','handout.upload':'上传讲义','handout.publish':'发布讲义','handout.confirm-all':'一键确认题目','wrong-questions.save':'保存错题','export.create':'生成错题本','file.upload':'直接打印文件上传','roster.import.students':'导入名单','print.create':'提交打印','history.export':'汇编历史错题','student.retest':'记录复测'};paint(heading('操作记录',()=>go('home'))+`<div class="card table-wrap"><table><thead><tr><th>时间</th><th>操作人</th><th>操作</th><th>对象</th></tr></thead><tbody>${r.items.map(x=>`<tr><td>${date(x.createdAt)}</td><td>${e(x.actorName)}</td><td>${e(actionNames[x.action]||x.action)}</td><td>${e(x.targetName)}</td></tr>`).join('')}</tbody></table></div><div class="actions" style="margin-top:20px">${button('上一页',()=>go('activity',{page:String(Number(page)-1)}),'quiet',Number(page)<=0)}${button('下一页',()=>go('activity',{page:String(Number(page)+1)}),'quiet',!r.hasMore)}</div>`);}
async function installer(){if(workspace.user.role!=='admin')throw Error('仅管理员可下载打印助手');const r=await api('/admin/installer-download','POST');modal('校区打印助手',`<p>Windows 10 / 11 x64 · ${e(r.version)}</p><p class="muted" style="margin:14px 0">其他校区：安装此助手，填写实际校区、打印机名称后接入。控制电脑需保持开机、联网并登录。</p><div class="card"><p>命名：校区名称＋楼层或位置＋打印机</p><p>例：银座晶都12B西侧打印机。广州交接版使用专用接入码。</p></div><a class="download-link" href="${e(safeResource(r.url,apiBase))}" download="${e(r.fileName)}">下载 ${e(r.fileName)}（${(r.size/1024/1024).toFixed(1)} MB）</a>`);}
function modelSettings(){dialog.close();go('integrations');}
async function mountFormulaSettings(){
 if(route().name!=='integrations')return;
 const main=document.querySelector('main');main.insertAdjacentHTML('beforeend',`<section class="card integration-form" style="margin-top:24px"><div class="row"><h2 class="grow">公式转写</h2><span class="badge">讲义解析中已停用</span></div><p class="muted">公式与图形直接保留原图，不调用 OCR、SimpleTex 或视觉模型转写。已有接入配置保留，历史识别对照仍可查看。</p></section>`);
}

function formulaEvidenceHtml(question){return (question.formulaReviews||[]).map(r=>`<details class="formula-evidence"><summary>公式识别对照 · ${r.status==='skipped-limit'?'本次未调用，保留原图':r.disagreement?'待核对差异':'仍需核对原图'}</summary><p class="muted">以下是候选文字，不替换上方原题图片。LaTeX 中的分式、根式和上下标范围请逐项核对。</p><strong>OCR</strong><pre>${e(r.ocr||'未取得结果')}</pre><strong>SimpleTex${r.confidence==null?'':' · 置信度 '+Math.round(r.confidence*100)+'%'}</strong><pre>${e(r.latex||'未取得结果')}</pre><strong>AI 读取</strong><pre>${e(r.aiLatex||'未取得可靠结果')}</pre></details>`).join('');}

async function integrationsPage(){
 if(workspace.user.role!=='admin')throw Error('仅管理员可管理 AI 模型设置');
 const d=await api('/admin/learning-model');
 paint(heading('AI 模型设置',()=>go('home'))+`<form id="integration" class="integration-form"><section class="card"><div class="row"><h2 class="grow">AI 模型</h2><span class="badge">${d.enabled&&d.configured?'已启用':'未启用'}</span></div><p class="muted">${d.managed?'学情诊断、讲义拆解、错题推荐和变式题共用平台 MiMo 配置。':'用于变式题生成等模型功能。'}</p><div class="integration-fields">${select('服务商','provider',[{id:'moonshot',name:'Moonshot · Kimi'},{id:'mimo',name:'Xiaomi · MiMo'},{id:'custom',name:'其他兼容服务'}],d.provider)}${select('接口类型','protocol',[{id:'chat-completions',name:'标准模型接口'},{id:'structured',name:'专用中转接口'}],d.protocol)}${field('接口地址','endpoint',d.endpoint,'url','placeholder="https://api.moonshot.cn/v1" autocomplete="off"')}${field('模型名称','model',d.model,'text','list="integration-models" autocomplete="off"')}<datalist id="integration-models"></datalist>${field(d.hasApiKey?'密钥（已保存，留空保留）':'API 密钥','apiKey','','password','autocomplete="new-password" maxlength="4096"')}${select('推理强度','reasoningEffort',[{id:'default',name:'服务商默认'},{id:'low',name:'低'},{id:'high',name:'高'},{id:'max',name:'最高'}],d.reasoningEffort||'default')}${field('模型单次超时（秒）','timeoutSeconds',d.timeoutSeconds||45,'number','min="10" max="120" required')}</div><div class="integration-toggles"><label class="check"><input type="checkbox" name="enabled" ${d.enabled?'checked':''}>启用模型接入</label><label class="check"><input type="checkbox" name="vision" ${d.vision?'checked':''}>支持图片</label><label class="check"><input type="checkbox" name="jsonMode" ${d.jsonMode?'checked':''}>结构化输出</label><label class="check"><input type="checkbox" name="clearApiKey">清除已有密钥</label></div><small>${d.managed?'共享配置由平台统一管理，密钥已安全保存。':'密钥加密保存且不回显。更换接口地址后需填写新密钥。'}</small></section><section class="card"><div class="row"><h2 class="grow">PDF 解析</h2><span class="badge">固定策略</span></div><p class="muted">优先按文字坐标和题号规则切分。疑难页由 MiMo 辅助定位，定位结果经过校验后裁切原稿。</p><small>复核后仍无法确定边界的页面保留原页，供老师框选。</small></section><div class="integration-actions"><button type="submit">保存配置</button>${button('获取模型列表',async b=>probe('models',b),'integration-probe')}${button('测试连接',async b=>probe('test',b),'integration-probe')}</div><p id="integration-status" role="status" class="muted">测试使用系统样例，可能产生少量调用费用；保存本身不调用模型。</p></form>`);
 const form=document.querySelector('#integration'),status=document.querySelector('#integration-status');let dirty=false;if(d.managed){for(const control of form.querySelectorAll('input,select,button[type=submit]'))control.disabled=true;form.querySelector('button[type=submit]').remove();}
 function changed(){dirty=true;status.textContent='配置已修改，请先保存。';form.querySelectorAll('.integration-probe').forEach(b=>b.disabled=true);}
 form.addEventListener('input',changed);form.addEventListener('change',changed);
 form.elements.provider.addEventListener('change',()=>{if(form.elements.provider.value==='moonshot'){form.elements.endpoint.value='https://api.moonshot.cn/v1';form.elements.protocol.value='chat-completions';form.elements.model.value='kimi-k3.1-pro';form.elements.vision.checked=true;form.elements.jsonMode.checked=true;form.elements.reasoningEffort.value='low';}else{form.elements.endpoint.value='';form.elements.model.value='';form.elements.reasoningEffort.value='default';}form.elements.apiKey.value='';changed();});
 async function probe(kind,b){if(dirty)return;const label=b.textContent;b.textContent=kind==='models'?'正在获取…':'正在测试…';status.textContent=kind==='models'?'正在获取可用模型…':'正在验证连接与输出格式…';try{const result=await api('/admin/learning-model/'+kind,'POST',{revision:d.revision});if(kind==='models'){document.querySelector('#integration-models').innerHTML=result.models.map(m=>`<option value="${e(m)}">`).join('');status.textContent=`已获取 ${result.models.length} 个模型${d.managed?'。当前使用平台统一模型。':'，点击模型名称输入框选择。'}`;}else status.textContent=result.message+` · ${(result.milliseconds/1000).toFixed(1)} 秒`;}catch(err){status.textContent=err.message;throw err;}finally{b.textContent=label;}}
 bindForm('integration',async v=>{await api('/admin/learning-model','PUT',{revision:d.revision,endpoint:v.endpoint,model:v.model,protocol:v.protocol,enabled:!!v.enabled,vision:!!v.vision,jsonMode:!!v.jsonMode,apiKey:v.apiKey||null,clearApiKey:!!v.clearApiKey,pdfAssistEnabled:false,pdfAssistMaxPages:Math.max(1,Math.min(100,Number(d.pdfAssistMaxPages)||20)),timeoutSeconds:Number(v.timeoutSeconds),reasoningEffort:v.reasoningEffort});form.elements.apiKey.value='';await integrationsPage();notice('AI 模型设置已保存');});
 await mountFormulaSettings();
}
async function supportList(studentId,courseId){const d=await api(`/students/${studentId}/learning-support?courseId=${courseId}`);modal('阶段学情报告',`<form id="report-new">${field('阶段名称','stage','阶段学习反馈','text','required')}${field('开始日期（可选）','from','','date')}${field('结束日期（可选）','to','','date')}<button class="primary">生成报告草稿</button></form><div style="margin-top:20px">${d.items.filter(x=>x.kind==='report').map(x=>`<div class="row"><span class="grow">${date(x.createdAt)}</span>${badge(x.state)}${button('查看',()=>reportDetail(x.id),'quiet')}</div>`).join('')}</div>`);bindForm('report-new',async v=>{const r=await api(`/students/${studentId}/reports`,'POST',{courseId,stage:v.stage,from:v.from?v.from+'T00:00:00+08:00':null,to:v.to?v.to+'T23:59:59.999+08:00':null});await reportDetail(r.id);});}
async function reportDetail(id){const d=await api('/learning-support/'+id),p=d.payload;modal('学情报告',`<p>${e(p.studentName)} · ${e(p.courseName)} · ${e(p.stage)}</p><div class="card" style="margin:20px 0"><p>已批改 ${p.markedQuestions} 题 · 错题 ${p.wrongQuestions} 题</p><p>已复测 ${p.retestedQuestions} 题 · 最近复测正确 ${p.latestRetestCorrect} 题</p>${(p.lectureSummaries||[]).map(x=>`<p>${e(x)}</p>`).join('')}${(p.suggestions||[]).map(x=>`<p class="muted">${e(x)}</p>`).join('')}</div>${d.state==='approved'?button('预览报告',()=>{dialog.close();go('preview',{id:d.documentId});}):`<form id="report-review"><label class="field">教师反馈<textarea name="teacherNote">${e(p.teacherNote||'')}</textarea></label><p class="muted">核对数据及反馈后确认，生成可下载和打印的报告。</p><button class="primary" style="margin-top:16px">确认并生成报告</button></form>`}`,true);if(d.state!=='approved')bindForm('report-review',async v=>{const saved=await api('/learning-support/'+id,'PUT',{revision:d.revision,teacherNote:v.teacherNote});const result=await api('/learning-support/'+id+'/approve','POST',{revision:saved.revision});dialog.close();go('preview',{id:result.id});});}
void restoreBrowserSession().then(()=>render());
watchBrowserSession(()=>{workspace=null;research=null;printCandidates.clear();if(dialog.open)dialog.close();void render();});

const manualUrl=new URL('./manuals/siyue-v1.2-20261104.pdf',import.meta.url).href;
function manualPage(){
 paint(heading('操作手册',()=>go('home'),`<a class="download-link download-icon" href="${e(manualUrl)}" download="思跃操作手册-电脑端与小程序端-20261104.pdf" aria-label="下载PDF" title="下载PDF">${icon('download')}</a>`)+`<p class="muted" style="margin-bottom:20px">V1.2 · 电脑端与小程序端 · 28 页 · 更新于 2026-11-04</p><div class="pdf-pages">${Array.from({length:28},(_,i)=>`<figure class="pdf-page"><img src="${e(new URL('./manuals/v1.2-20261104/page-'+String(i+1).padStart(2,'0')+'.jpg',import.meta.url).href)}" alt="操作手册第 ${i+1} 页" loading="lazy"><figcaption>${i+1} / 28</figcaption></figure>`).join('')}</div>`);
}

function excludeInterference(id,q,revision,edit){
 const remove=block=>{modal('排除干扰段落',`<form id="exclude-block"><p class="muted">将排除以下整个段落，请核对其中没有题目正文。</p><pre class="prose">${e(block.text||'图片或公式')}</pre><button class="primary">确认排除并重新预览</button></form>`);bindForm('exclude-block',()=>edit(q,{action:'remove-block',blockIndex:block.index}));};
 const open=block=>block.canFrame?frameQuestion(id,q,revision,'trim',block.index):remove(block);
 if(q.blocks.length===1)return open(q.blocks[0]);
 modal('选择需要清理的内容',`<p class="muted">PDF 内容请框选要保留的正文，框外的页眉、页脚和空白才会被排除；其他内容块会保留。</p>${q.blocks.map(b=>button(`${b.canFrame?'框选保留正文':'查看干扰段落'} · ${e(b.text.slice(0,50)||'图片或公式')}`,()=>open(b),'quiet')).join('')}`);
}

function undoLastRegion(id,d,last){
 modal('撤销上次框选',`<p>恢复“${e(last.label)}”框选前的完整内容，并重新生成预览。其他题目的确认状态保留。</p><div class="actions">${button('暂不撤销',()=>dialog.close(),'quiet')}${button('撤销并恢复原内容',async()=>{await api(`/handouts/${id}/regions/undo`,'POST',{revision:d.handout.revision,editRevision:last.editRevision});dialog.close();await render();notice('已恢复框选前的完整内容，正在生成预览。');},'primary')}</div>`);
}
async function groupQuestionRegions(id,q,revision){
 const results=new Map();
 const blocks=q.blocks;
 const firstLabel=/待校对|待核对/.test(q.label)?'':q.label;
 const sources=new Map();
 async function open(step){
   const index=blocks[step].index;
   if(!sources.has(index))sources.set(index,await api(`/handouts/${id}/regions/${q.id}/${index}`));
   const source=sources.get(index);
   if(source.revision!==revision)throw Error('讲义已被修改，请关闭框选并刷新');
   const last=step===blocks.length-1;
   modal('框选题干和插图',`${step?button('返回上一块',()=>open(step-1),'quiet'):''}<p class="muted">原稿内容 ${step+1} / ${blocks.length}${source.origin?.page?' · 原稿第 '+e(source.origin.page)+' 页':''}</p><div id="region-editor"></div>`,true);
   dialog.classList.add('region-workspace');
   mountRegionEditor(document.querySelector('#region-editor'),{
     mode:'group',url:safeResource(source.url,apiBase),bounds:source.bounds,label:firstLabel,
     initialRegions:results.get(index),knownLabels:[firstLabel,...Array.from(results.values()).flat().map(r=>r.label)],
     saveLabel:last?'保存全部框选并生成预览':'确认本块，继续下一块',onError:showError,
     onSave:async({regions})=>{
       results.set(index,regions);
       if(!last){await open(step+1);return;}
       const parts=blocks.map(block=>({blockIndex:block.index,regions:results.get(block.index)}));
       if(parts.reduce((total,part)=>total+part.regions.length,0)>60)throw Error('最多可保存 60 个选框');
       await api(`/handouts/${id}/regions`,'POST',{revision,questionId:q.id,mode:'group',parts});
       dialog.close();await render();
     }
   });
 }
 await open(0);
}
async function frameQuestion(id,q,revision,mode='split',blockIndex=null){
 const choices=q.blocks.filter(b=>b.canFrame);
 if(mode==='split'&&choices.length&&choices.length===q.blocks.length)return groupQuestionRegions(id,q,revision);
 const open=async index=>{const d=await api(`/handouts/${id}/regions/${q.id}/${index}`);modal(mode==='trim'?'框选保留正文，排除页眉页脚':'框选拆题','<div id="region-editor"></div>',true);dialog.classList.add('region-workspace');mountRegionEditor(document.querySelector('#region-editor'),{mode,url:safeResource(d.url,apiBase),bounds:d.bounds,label:mode==='trim'?q.label:q.label.includes('待校对')?'':q.label,onError:showError,onSave:async value=>{await api(`/handouts/${id}/regions`,'POST',{revision:d.revision,questionId:q.id,blockIndex:index,...value,mode});dialog.close();await render();}});};
 if(blockIndex!=null){await open(blockIndex);return;}
 if(choices.length===1){await open(choices[0].index);return;}
 modal('选择需要调整的内容',`<p class="muted">每次调整一个内容块，其他块会保留。</p>${choices.map(b=>button(`内容块 ${b.index+1} · ${e(b.text.slice(0,30))}`,()=>open(b.index),'quiet')).join('')}`);
}

function setupKey(id){return 'siyue-class-setup:'+workspace.user.id+':'+id;}
function isClassSetup(id){return !!id&&sessionStorage.getItem(setupKey(id))==='active';}
function beginClassSetup(id){sessionStorage.setItem(setupKey(id),'active');go('setup',{id});}
async function classSetupPage({id}){
 const d=await classLessonDetail(id);
 const courses=classCourses(workspace,id);const allowedCourses=courses.length?courses:d.courses;
 const books=(await Promise.all(allowedCourses.map(c=>api(`/classes/${id}/books?courseId=${encodeURIComponent(c.id)}`)))).flat();
 const handouts=d.handouts||[],students=d.students||[];
 // Do not replace an active textarea, including when focus began during a progress request.
 if(document.activeElement?.matches('#setup-roster textarea')){refreshQueueInfo([...books.map(b=>['book:'+b.id,b.queue,b.state]),...handouts.map(h=>['handout:'+h.id,h.queue,h.state])]);scheduleClassSetup();return;}
 const processing=books.some(b=>queueActive(b.queue,b.state))||handouts.some(h=>queueActive(h.queue,h.state));
 const queueEntries=[...books.map(b=>['book:'+b.id,b.queue,b.state]),...handouts.map(h=>['handout:'+h.id,h.queue,h.state])],viewData={d,books};
 if(queueViewUnchanged('setup:'+id,viewData,queueEntries)){if(processing)scheduleClassSetup();return;}
 const published=handouts.filter(h=>h.state==='published');
 const hasMaterials=books.length>0||handouts.length>0||d.courseMaterials.length>0;
 const step=!hasMaterials?0:!published.length?1:!students.length?2:3;
 sessionStorage.setItem(setupKey(id),'active');rememberClassroom({classId:id,className:d.schoolClass.name});
 const titles=['准备讲义','审核与讲次校对','填写学生名单','开始错题记录与打印'];
 const completed=[hasMaterials,published.length>0,students.length>0,false];
 const steps=`<ol class="setup-steps">${titles.map((title,i)=>`<li class="${i===step?'current':completed[i]?'done':''}" ${i===step?'aria-current="step"':''}><span>${completed[i]?'✓':i+1}</span>${title}</li>`).join('')}</ol>`;
 let content='';
 if(step===0){content=`<h2>选择课程讲义或上传自己的讲义</h2><p>选择自己的 PDF 单讲或合订讲义，先匹配可访问课程中的同一文件；新讲义可预览原稿，划分讲次后继续拆题与校对。</p><p class="muted">每份不超过50MB；可以一次上传多份。处理进度会保存在班级中，下次打开可继续。</p>${bookUploadEntry(()=>uploadBooks(id,allowedCourses,()=>{dialog.close();go('setup',{id});}))}`;}
 if(step===1){content=`<h2>${processing?'讲义正在解析，可同时准备学生名单':'查看审核进度与讲次结果'}</h2>${processing?'<p class="setup-processing-note" role="status">正在解析讲义，Word 会自动转换为页面预览，疑难页保留供人工框选。您可以同时填写或导入下方的学生名单，无需等解析结束。</p>':''}<p>新讲义上传后直接开始解析；库中已有的可直接查看结果。拆分完成后，打开对应讲次核对题目并发布。讲义和名单都准备好后，即可开始记录错题。</p><div class="stack">${books.map(b=>`<div class="row"><div class="grow"><strong>${e(b.fileName)}</strong><small>${e({queued:'等待按规则拆分',processing:'正在识别讲次标题',splitting:'正在拆分题目',review:'讲次范围需要核对',split:'讲次已拆出，请核对题目',failed:'处理遇到问题，可查看后重试'}[b.state]||labels[b.state]||b.state)}</small>${bookImportProgress(b)}${b.error?`<p class="error">${e(b.error)}</p>`:''}</div>${button(b.state==='failed'?'查看原因并重试':'查看拆分结果',()=>go('book',{id:b.id,classId:id}),'secondary')}</div>`).join('')}</div>`;}
 if(step<=1&&d.lectures.length){content+=`<div class="stack gap">${classLectureRows(d,id)}</div>`;}

 if(step===1||step===2){
  const roster=students.length?`<h2>学生名单已准备好</h2><p>已保存 <strong>${students.length} 位学生</strong>：${e(students.slice(0,8).map(s=>s.name).join('、'))}${students.length>8?'等':''}。</p><p class="muted">讲义完成核对并发布后，就可以选择讲次开课。</p>${button('查看或调整学生名单',()=>go('roster',{id}),'quiet')}`:`<h2>${step===1?'先填写本班学生名单':'讲义已准备好，接着填写本班学生'}</h2><p>姓名之间用空格或换行分隔，也可粘贴名单或从 Excel 导入。${step===1?'保存名单不会影响讲义解析。':''}</p><form id="setup-roster"><label class="field">学生姓名<textarea name="names" rows="8" required maxlength="20000" placeholder="张同学 李同学&#10;王同学">${e(sessionStorage.getItem(setupKey(id)+':roster')||'')}</textarea></label><div class="actions"><button type="submit" class="primary">${step===1?'保存学生名单':'保存名单，进入下一步'}</button>${button('从 Excel 导入',()=>importRoster(id,()=>go('setup',{id})),'quiet')}</div></form>`;
  if(step===1)content+=`<div class="setup-roster-panel">${roster}</div>`;else content=roster;
 }

 if(step===3){content=`<h2>准备完成，可以开始记录错题了</h2><p>本班已有 <strong>${students.length} 位学生</strong>、<strong>${published.length} 份已发布讲义</strong>。选择本次讲次和上课日期，即可逐个学生标记错题，再生成和打印。</p><div class="actions">${button('选择讲次，开始记录错题',()=>newClassSession(d,id,allowedCourses,()=>sessionStorage.removeItem(setupKey(id))),'primary')}${button('查看或调整学生名单',()=>go('roster',{id}),'quiet')}${button('继续上传讲义',()=>uploadBooks(id,allowedCourses,()=>{dialog.close();go('setup',{id});}),'quiet')}</div><p class="muted">进入课堂后：点选学生 → 点题号标错 → 查看错题并打印。打印时再选择校区、打印机和份数。</p>`;}
 paint(heading(d.schoolClass.name+' · 班级准备',()=>go('home',{choose:'1'}),button('返回班级',()=>go('class',{id}),'quiet')+button('刷新进度',render,'quiet'))+classCourseEntry(d.schoolClass)+steps+`<section class="card setup-panel">${content}</section>`);
 if(step===0)bindBookDrop(document.querySelector('[data-setup-book-drop]'),files=>uploadBooks(id,allowedCourses,()=>{dialog.close();go('setup',{id});},files));
 const textarea=document.querySelector('#setup-roster textarea');
 if(textarea){const draftKey=setupKey(id)+':roster',requestKey=draftKey+'-request';textarea.addEventListener('input',()=>sessionStorage.setItem(draftKey,textarea.value));bindForm('setup-roster',async v=>{const names=v.names.split(/\s+/).map(x=>x.trim()).filter(Boolean);if(!names.length)throw Error('请至少填写一位学生姓名');const requestId=sessionStorage.getItem(requestKey)||crypto.randomUUID();sessionStorage.setItem(requestKey,requestId);await api(`/classes/${id}/students/batch`,'POST',{names,requestId});sessionStorage.removeItem(draftKey);sessionStorage.removeItem(requestKey);await render();});}
 rememberQueueView('setup:'+id,viewData);if(step===1&&processing)scheduleClassSetup();
}

function scheduleClassSetup(){clearTimeout(poll);const key=location.hash;poll=setTimeout(()=>{if(key!==location.hash)return;if(!busy&&!dialog.open&&!document.activeElement?.matches('#setup-roster textarea'))void render();else scheduleClassSetup();},3000);}

function bookUploadEntry(open){return button(`${icon('upload')}<strong>选择讲义并上传</strong><small>点击选择，或将 Word / PDF 讲义拖到这里</small>`,open,'book-upload-drop').replace('<button ','<button aria-label="选择讲义并上传" data-setup-book-drop ');}
function validateBookFiles(files){if(!files.length)throw Error('请拖入电脑中的 Word 或 PDF 讲义文件');for(const file of files){checkFile(file);if(!/\.(pdf|docx?)$/i.test(file.name))throw Error('请选择 Word（.doc/.docx）或 PDF 讲义，再拖入上传区域');}}
function setBookFiles(form,files){validateBookFiles(files);const transfer=new DataTransfer();files.forEach(file=>transfer.items.add(file));form.elements.files.files=transfer.files;form.elements.files.dispatchEvent(new Event('change',{bubbles:true}));}
function bindBookDrop(zone,receive){
 if(!zone)return;let depth=0;
 const isFiles=event=>Array.from(event.dataTransfer?.types||[]).includes('Files');
 zone.addEventListener('dragenter',event=>{if(!isFiles(event))return;event.preventDefault();depth++;zone.classList.add('drag-active');});
 zone.addEventListener('dragover',event=>{if(!isFiles(event))return;event.preventDefault();event.dataTransfer.dropEffect=busy?'none':'copy';});
 zone.addEventListener('dragleave',()=>{depth=Math.max(0,depth-1);if(!depth)zone.classList.remove('drag-active');});
 zone.addEventListener('drop',event=>{if(!isFiles(event))return;event.preventDefault();event.stopPropagation();depth=0;zone.classList.remove('drag-active');const files=[...event.dataTransfer.files];void task(()=>{validateBookFiles(files);receive(files);});});
}
for(const type of ['dragover','drop'])document.addEventListener(type,event=>{if((dialog.open&&document.querySelector('#books-upload')||document.querySelector('[data-setup-book-drop]'))&&Array.from(event.dataTransfer?.types||[]).includes('Files')){event.preventDefault();if(type==='drop')notice('请将讲义拖到虚线上传区域内');}});

// Keep list refreshes from collapsing the page while later API requests are still loading.
let viewScrollGuard=null;
function scrollPositionKey(key){return workspace?'siyue-view-position:'+workspace.user.id+':'+key:null;}
function saveViewPosition(){
 if(!workspace||viewScrollGuard||renderedKey!==location.hash)return;
 const main=document.querySelector('main'),key=scrollPositionKey(renderedKey);if(!main||!key)return;
 try{sessionStorage.setItem(key,JSON.stringify({x:window.scrollX,y:window.scrollY,height:Math.ceil(main.getBoundingClientRect().height)}));}catch{}
}
function beginViewScroll(key){
 const main=document.querySelector('main');if(!main)return null;const same=renderedKey===key;let saved=null;
 if(!same){try{saved=JSON.parse(sessionStorage.getItem(scrollPositionKey(key))||'null');}catch{}}
 const valid=saved&&[saved.x,saved.y,saved.height].every(n=>Number.isFinite(n)&&n>=0);
 const guard={key,main,restore:!same?(valid?saved:{x:0,y:0,height:0}):null,userMoved:false};
 if(same)main.style.minHeight=Math.ceil(main.getBoundingClientRect().height)+'px';
 else if(valid)main.style.minHeight=saved.height+'px';
 viewScrollGuard=guard;return guard;
}
function finishViewScroll(guard){
 if(!guard||viewScrollGuard!==guard)return;
 if(location.hash!==guard.key||!guard.main.isConnected){viewScrollGuard=null;return;}
 const position=guard.restore&&!guard.userMoved?guard.restore:{x:window.scrollX,y:window.scrollY};
 guard.main.style.minHeight='';window.scrollTo(position.x,position.y);viewScrollGuard=null;saveViewPosition();
}
window.addEventListener('scroll',saveViewPosition,{passive:true});
window.addEventListener('pagehide',saveViewPosition);
for(const event of ['wheel','touchstart','pointerdown'])window.addEventListener(event,()=>{if(viewScrollGuard)viewScrollGuard.userMoved=true;},{passive:true});
window.addEventListener('keydown',event=>{if(viewScrollGuard&&['PageDown','PageUp','Home','End','ArrowDown','ArrowUp','ArrowLeft','ArrowRight',' '].includes(event.key))viewScrollGuard.userMoved=true;});

async function createCourse(schoolClass){
 return showCourseCreate({api,modal,button,bindForm,className:schoolClass?.name||'',onCancel:()=>schoolClass?linkClassCourse(schoolClass):dialog.close(),onSave:async course=>{
  workspace=await api('/workspace');
  if(schoolClass){await api(`/classes/${encodeURIComponent(schoolClass.id)}/courses`,'POST',{courseId:course.id});workspace=await api('/workspace');dialog.close();await render();notice('已关联课程：'+course.name);}
  else {dialog.close();const saved=workspace.courses.find(c=>c.id===course.id);const canOpen=canBrowseLibrary()||saved?.canManage||workspace.assignments.some(a=>a.courseId===course.id);go(canOpen?'course':'courses',canOpen?{id:course.id}:{});notice(canOpen?'课程已保存：'+course.name:'同名课程已存在，可在班级中关联使用');}
 }});
}
async function courseLibraryPage({q=''}={}){
 workspace=await api('/workspace');const assigned=new Set(workspace.assignments.map(a=>a.courseId)),owned=workspace.courses.filter(c=>workspace.user.role==='admin'||c.canManage||assigned.has(c.id)),items=owned.filter(c=>c.name.toLocaleLowerCase().includes(q.trim().toLocaleLowerCase()));
 const courseTools=iconButton('plus','创建课程',()=>createCourse());
 paint(heading(workspace.user.role==='admin'?'课程库':'我的课程',()=>go('home',{choose:'1'}),'',courseTools)+`<form id="course-library-search" class="course-library-search"><input type="search" name="q" value="${e(q)}" aria-label="搜索课程" placeholder="课程名称、年级或学期"><button type="submit" aria-label="查找课程" class="icon bare">${icon('search')}</button></form><div class="course-directory">${items.map(c=>button('<span><strong>'+e(c.name)+'</strong><small>'+(c.canManage?'可管理':'已关联')+'</small></span>'+icon('next'),()=>go('course',{id:c.id}),'course-directory-entry')).join('')||'<p class="muted">没有匹配的课程</p>'}</div>`);
 bindForm('course-library-search',values=>go('courses',values.q?{q:values.q}:{}));
}

async function materialEditionPage({id,editionId,questionId,reviewSaved,path='',q='',course='',book=''}){
 paint(heading('教材版本',()=>{if(!canBrowseLibrary()){go('question-bank');return;}if(route().p.central==='1')go('central-research',centralReturn(route()));else go('material-library',{path,q,course,book});})+`<div id="material-edition-mount"></div>`);
 const {renderMaterialEdition}=await import('./material-edition.mjs?v=20261107-review-r2');
 await renderMaterialEdition({materialId:id,editionId,questionId,reviewSaved},{mount:document.getElementById('material-edition-mount'),readerUi:bookshelfUi(),api:(url,options={})=>api(url.replace(/^\/api(?=\/)/,''),options.method||'GET',options.body),onReviewProgress:next=>{const current=route();if(current.name!=='material-edition'||current.p.id!==id)return;const hash='#material-edition?'+new URLSearchParams({...current.p,...next});window.history.replaceState(null,'',hash);viewKey=renderedKey=hash;saveViewPosition();},onNavigate:next=>go('material-edition',{id,path,q,course,book,...next})});
}
function libraryWorkspaceContext(){return {api,paint,heading,button,go,modal,dialog,openResource,userId:workspace.user.id,role:workspace.user.role,safeResource:url=>safeResource(url,apiBase)};}
async function materialQuestionBankPage(params){if(!canBrowseLibrary()||params.legacy!=='1')return renderLibraryQuestions(params,libraryWorkspaceContext());return renderMaterialQuestionBank(params,{api,paint,heading,button,go,modal,dialog,openResource,userId:workspace.user.id,safeResource:url=>safeResource(url,apiBase)});}
async function teacherMaterialsPage({q='',course='',book=''}){
 const {courses}=await api('/course-material-library');
 const query=q.trim().toLocaleLowerCase();
 const sections=courses.filter(c=>!course||c.courseId===course).map(c=>{
  const matches=c.materials.filter(m=>(!book||m.id===book)&&[c.courseName,m.title,m.fileName].some(v=>(v||'').toLocaleLowerCase().includes(query)));
  if(!matches.length)return '';
  const rows=matches.map(m=>`<li>${button(e(m.fileName),async()=>{
   const file=await api('/course-material-library/'+encodeURIComponent(c.courseId)+'/'+encodeURIComponent(m.id)+'/file');
   await openResource(file.url,file.fileName);
  },'quiet')}</li>`).join('');
  return `<section class="card"><h2>${e(c.courseName)}</h2><ul>${rows}</ul></section>`;
 }).join('');
 paint(heading('共享讲义目录',()=>go('home'))+`<form id="teacher-material-search" class="card"><label>搜索课程或讲义 <input name="q" type="search" value="${e(q)}"></label><button type="submit">搜索</button>${(q||course||book)?button('查看全部可见讲义',()=>go('material-library'),'quiet'):''}</form>`+
  (sections||`<p class="muted">${q||course||book?'没有匹配的讲义。':'暂无讲义。绑定课程或上传讲义后可在这里查看。'}</p>`));
 bindForm('teacher-material-search',v=>go('material-library',{q:v.q.trim()}));
}
async function moduleLibraryPage(params){
 const {renderModuleLibrary}=await import('./module-library.mjs?v=20261213-regional-shelf-v1');
 const objectUrl=blob=>{const url=URL.createObjectURL(blob);blobs.push(url);return url;};
 const actorKey=workspace.user.id;
 async function referenceMedia(draft,item,field,index){
   const path='research/drafts/'+encodeURIComponent(draft)+'/media?'+new URLSearchParams({itemId:item,field,index});
   const result=await fetchWithDeadline(apiBase+path,{headers:{Authorization:'Bearer '+token()},redirect:'error',cache:'no-store'},30000);
   if(!result.ok)throw Error('图片未载入');
   return result.blob();
 }
 return renderModuleLibrary(params,{api,apiBase,paint,heading,go,e,fetchResource,referenceMedia,objectUrl,actorKey,isCurrentActor:()=>workspace?.user?.id===actorKey,showError});
}
async function materialLibraryPage(params){if(!canBrowseLibrary())return teacherMaterialsPage(params);if(params.legacy!=='1')return renderLibraryCatalog(params,libraryWorkspaceContext());return renderMaterialLibrary(params,{api,paint,heading,button,go:(name,p)=>go(name,name==='material-library'?{...p,legacy:'1'}:p),openResource,createCourse:()=>createCourse(),linkCourse:linkCourseClasses,previewPublishedBook:payload=>openPublishedBook(payload,bookshelfUi()),previewPublishedLecture:payload=>openPublishedLecture(payload,bookshelfUi()),courseHelp:courseRelationshipMarkup(),previewMaterial:payload=>openMaterialBook(payload,bookshelfUi()),previewLecture:payload=>openMaterialLecture(payload,bookshelfUi())});}
async function courseMaterialsPage(params){return renderCourseMaterials(params,{api,paint,heading,button,go,openResource,courseHelp:courseRelationshipMarkup(),previewMaterial:payload=>openMaterialBook(payload,bookshelfUi()),previewLecture:payload=>openMaterialLecture(payload,bookshelfUi())});}
function chooseCourseMaterials(courses,classId){
 if(courses.length===1){go('course-materials',{id:courses[0].id,classId});return;}
 modal('选择课程',courses.length?`<div class="stack">${courses.map(c=>button(e(c.name),()=>{dialog.close();go('course-materials',{id:c.id,classId});},'quiet')).join('')}</div>`:empty('此班级尚未绑定课程'));
}
function newSharedLecture(course,lectures){
 const next=Math.max(0,...lectures.map(l=>Number(l.sequence)||0))+1,requestId=crypto.randomUUID();
 modal('添加课程讲次',`<form id="shared-lecture-create"><p>${e(course.name)}</p>${field('讲次序号','sequence',next,'number','required min="1" step="1"')}${field('讲次标题','title','','text','required maxlength="120" placeholder="例如：平行线与角"')}<button type="submit" class="primary">添加讲次</button></form>`);
 bindForm('shared-lecture-create',async values=>{const sequence=Number(values.sequence);if(!Number.isSafeInteger(sequence)||sequence<1)throw Error('请填写有效的讲次序号');if(lectures.some(l=>l.sequence===sequence))throw Error('此讲次序号已存在，请使用其他序号');await api('/lectures','POST',{courseId:course.id,classId:null,title:values.title,sequence,requestId});dialog.close();await render();notice('已添加课程讲次，可继续上传讲义');});
}
async function sharedCoursePage({id,classId}){
 const [d,materialResult]=await Promise.all([api('/courses/'+id+'/lectures'),api('/courses/'+id+'/materials').then(data=>({data}),error=>{if(error.status===401||error.message==='stale-view')throw error;return {error};})]),canManage=d.canManage===true;
 const books=canManage?await api('/courses/'+id+'/books'):[];
 const bookFor=handoutId=>books.find(b=>(b.handoutIds||[]).includes(handoutId));
 const actions=button('关联班级',()=>linkCourseClasses(id,d.course.name),'quiet')+(canManage?button('上传讲义',()=>uploadCourseBook(d.course),'primary')+button('添加讲次',()=>newSharedLecture(d.course,d.lectures),'quiet'):'');
 const imports=books.length?`<section class="card"><h2>上传与发布</h2>${books.map(b=>`<div class="row" ${printSourceAttrs({kind:'book',id:b.id})}><div class="grow"><strong>${e(b.fileName)}</strong>${bookImportProgress(b)}<small>${e(b.error||labels[b.state]||'拆讲、校对完成后，发布到共享书架')}</small></div>${button(['awaiting-approval','rejected'].includes(b.state)?'查看审核状态':b.state==='library-reused'?'查看已有结果':'查看拆分与发布',()=>go('book',{id:b.id,courseId:id}),'quiet')}</div>`).join('')}</section>`:'';
 const materials=materialResult.data;const materialSection=`<section class="card course-inline-materials"><h2>课程配套资料</h2>${materials?courseMaterialRows(materials.materials,materials,{button,download:async m=>{const f=await api(`/courses/${id}/materials/${m.id}/file`);await openResource(f.url,f.fileName);}}):`<p class="muted">资料暂时无法加载，讲次与讲义仍可使用。</p>${button('重试资料',()=>go('course-materials',{id}),'quiet')}`}</section>`;
 paint(heading(d.course.name,()=>classId?go('class',{id:classId}):go('courses'),actions,iconButton('switch','切换课程',()=>go('courses')))+`<div class="stack course-lesson-list">${imports}${d.lectures.map(l=>`<div class="card"><div class="row"><div class="grow course-lesson-name"><span class="lecture-index" aria-hidden="true"><small>讲次</small><b>${e(l.sequence)}</b></span><h2>${e(l.title)}</h2>${lectureActions(l,canManage)}</div>${canManage?button('上传本讲',()=>replaceHandout(l.id,undefined,id),'quiet'):''}</div>${d.handouts.filter(h=>h.lectureId===l.id).sort((a,b)=>b.version-a.version).map(h=>`<div class="row" ${printSourceAttrs({kind:'handout',id:h.id})}><span class="grow">v${e(h.version)} · ${e(h.fileName)}</span>${badge(h.state)}${button(h.state==='draft'&&canManage?'校对讲义':'查看讲义',()=>h.state==='published'||!canManage?openCourseLecturePreview({handoutId:h.id,title:l.title},bookshelfUi()):go('handout',{id:h.id,courseId:id,...(bookFor(h.id)?{bookId:bookFor(h.id).id}:{})}),'quiet')}</div>`).join('')||'<p class="muted">暂无主讲义</p>'}</div>`).join('')||empty('上传讲义后自动识别讲次')}${materialSection}</div>`);
 if(books.some(b=>queueActive(b.queue,b.state))||d.handouts.some(h=>queueActive(h.queue,h.state)))schedule();
}
async function linkCourseClasses(courseId,courseName){
 workspace=await api('/workspace');
 const owned=workspace.classes.filter(c=>workspace.user.role==='admin'||c.ownerStaffId===workspace.user.id);
 const linked=new Set(owned.filter(c=>classCourses(workspace,c.id).some(x=>x.id===courseId)).map(c=>c.id));
 const available=owned.filter(c=>!linked.has(c.id));
 modal('关联班级',`<form id="course-class-link"><p>${e(courseName)}</p>${courseRelationshipMarkup()}${linked.size?`<p class="muted">已关联：${owned.filter(c=>linked.has(c.id)).map(c=>e(c.name)).join('、')}</p>`:''}${available.length?select('选择我的班级','classId',[{id:'',name:'请选择班级'},...available],''):'<p class="muted">暂无可关联的班级，可新建班级并使用此课程。</p>'}<div class="actions">${available.length?'<button type="submit" class="primary">确认关联</button>':''}${button('新建班级',()=>addClass({courseId}),'quiet')}</div></form>`);
 bindForm('course-class-link',async v=>{if(!available.some(c=>c.id===v.classId))throw Error('请选择要关联的班级');await api('/classes/'+encodeURIComponent(v.classId)+'/courses','POST',{courseId});workspace=await api('/workspace');dialog.close();notice('课程已关联班级');await render();});
}
function uploadCourseBook(course){
 modal('上传课程讲义',`<form id="course-book-upload"><p>${e(course.name)}</p>${handoutUploadHelp()}${filePicker('file','.pdf,.doc,.docx',false,'选择讲义')}<p class="muted">优先匹配可访问课程中的同一文件，新讲义进入解析，完成校对后可发布。</p><details><summary>识别设置</summary>${select('分讲方式','splitMode',[{id:'pages',name:'看原稿，点击页间分割（推荐）'},{id:'blocks',name:'按原稿讲次标题自动识别'}],'pages')}${recognitionModeField()}</details><button class="primary" type="submit">提交讲义</button></form>`);
 bindRecognitionChoice(document.querySelector('#course-book-upload'));
 bindForm('course-book-upload',async(v,form)=>{const file=form.elements.file.files[0];checkFile(file);const fd=new FormData();fd.append('file',file);fd.append('splitMode',v.splitMode||'pages');fd.append('recognitionMode',v.recognitionMode||'named');if(v.forceReparse)fd.append('forceReparse','true');const book=await api('/courses/'+course.id+'/books','POST',fd);dialog.close();const openUpload=()=>go('book',{id:book.id,courseId:course.id});if(book.sharedMatch)await openSharedResult(book.sharedMatch,openUpload);else{openUpload();notice('讲义已上传，开始解析');}});
}

async function centralResearchPage(params){
 return renderCentralResearch(params,{api,paint,heading,button,iconButton,go,modal,dialog,bindForm,notice,openResource,apiBase,createCourse:()=>createCourse(),safeResource:url=>safeResource(url,apiBase)});
}
function canOpenResolvedCourse(courseId){
 return Boolean(courseId)&&(workspace.assignments.some(a=>a.courseId===courseId)||workspace.courses.some(c=>c.id===courseId&&c.canManage));
}
async function openSharedResult(match,openUpload){
 const p=match?.routeParameters||{};
 const course=p.course||match?.courseId,book=p.book||match?.bookId||match?.materialId;
 const published=p.bookSource==='published-book'||match?.kind==='published-book'||match?.sourceKind==='published-book';
 if(!canBrowseLibrary()){
  dialog.close();
  if(!book||!canOpenResolvedCourse(course)){openUpload?.();return;}
  if(published){
   const material={id:book,title:match.title,fileName:match.fileName,courseId:course};
   return openPublishedBook({material},bookshelfUi());
  }
  const data=await api('/courses/'+encodeURIComponent(course)+'/materials');
  const material=data.materials.find(m=>m.id===book);
  if(!material){go('course-materials',{id:course});return;}
  return openMaterialBook({material,related:data.materials},bookshelfUi());
 }
 if(!course||!book)throw Error('共享讲义信息已更新，请在讲义库重新查找');
 dialog.close();go('material-library',{course,book,...(published?{bookSource:'published-book'}:{})});
 notice('讲义库已有相同文件，已打开现有拆分结果');
}
function showSubmission(detail,target,back){
 const state=detail.review?.state||({'awaiting-approval':'pending','rejected':'rejected','library-reused':'reused'}[target.state]);
 if(!['pending','rejected','reused'].includes(state))return false;
 const title={pending:'待中央教研室审核',rejected:'讲义已退回',reused:'讲义库已有拆分结果'}[state];
 const match=detail.sharedMatch||detail.review?.sharedMatch;
 const matchedCourse=match?.routeParameters?.course||match?.courseId;
 const canOpenMatch=match&&(canBrowseLibrary()||canOpenResolvedCourse(matchedCourse));
 const text=state==='pending'?'原文件已收到，审核通过后开始解析。':state==='rejected'?'请根据审核意见调整讲义，再重新上传。':canOpenMatch?(canBrowseLibrary()?'这份讲义无需重复解析，可以直接查看讲义库中的结果。':'这份讲义已有拆分结果，可打开已关联课程查看。'):'这份讲义的上传记录已保留。课程资料需绑定相应课程后查看。';
 paint(heading(target.fileName||'讲义审核',back)+`<section class="card"><h2>${title}</h2><p>${text}</p>${detail.review?.reviewerName?`<p class="muted">审核：${e(detail.review.reviewerName)}</p>`:''}${detail.review?.note?`<p>${e(detail.review.note)}</p>`:''}<div class="actions">${state==='reused'&&canOpenMatch?button(canBrowseLibrary()?'查看已有拆分结果':'查看课程讲义',()=>openSharedResult(match),'primary'):''}${detail.sourceUrl?button('查看原稿',()=>openResource(detail.sourceUrl,target.fileName),'quiet'):''}${button('刷新状态',render,'quiet')}${canBrowseLibrary()&&research?.canReview&&state==='pending'?button('进入审核',()=>go('central-research'),'quiet'):''}</div></section>`);
 return true;
}

printTray=installPrintDrop({
  api,fetchResource,modal,run:task,isBusy:()=>busy,owner:()=>workspace?.user?.id,
  notify:notice,onError:showError,
  ready:(documents,trayGroup,onSubmitted)=>printDialog(documents.map(d=>d.id),{documents,trayGroup,onSubmitted})
});
// The embedded feedback form is served separately on the same site.
document.addEventListener('load',event=>{
  const frame=event.target;
  if(!frame.matches?.('#siyue-feedback-panel iframe'))return;
  const child=frame.contentDocument;
  if(!child?.body || !child.URL.startsWith(location.origin+'/miniapp/support/'))return;
  child.body.classList.add('classic-support');
  if(!child.getElementById('workbench-appearance')){
    const sheet=child.createElement('link');
    sheet.id='workbench-appearance';sheet.rel='stylesheet';
    sheet.href=new URL('./workbench-classic.css?v=20261107-classic',import.meta.url).href;
    child.head.append(sheet);
  }
},true);

function usageDay(offset=0){return new Date(Date.now()+8*3600000+offset*86400000).toISOString().slice(0,10);}
function usageTime(value){return value?new Date(value).toLocaleString('zh-CN',{hour12:false,timeZone:'Asia/Shanghai'}):'—';}
function usageFilter(rows,p){return rows.filter(x=>(p.accounts==='all'||x.enabled&&!x.archived)&&(!p.q||x.name.includes(p.q.trim()))&&(!p.campus||x.campuses.includes(p.campus))&&(!p.status||x.status===p.status));}
const usageSources={unattributed:'业务操作（来源未区分）',login:'账号登录（来源未区分）',account:'账号维护',miniapp:'正式小程序访问'};
const usageStates={submitted:'已交给打印机',failed:'失败',uncertain:'结果待核实',queued:'排队中',preparing:'准备文档',claimed:'打印助手已领取',submitting:'正在提交',cancelled:'已取消'};
async function usageRecordsPage(p={}){
 if(workspace.user.role!=='admin')throw Error('无权查看使用统计');
 const start=p.start||usageDay(-29),end=p.end||usageDay(),params={...p,start,end};
 const qs=new URLSearchParams({start,end});
 const context=`${e(start)} 至 ${e(end)}（北京时间）`;
 const note='<p class="muted">业务操作按原始业务日志计数，小程序访问单独列出，二者可能来自同一次操作，不相加。历史日志无法完整区分网页与小程序；“无使用记录”仅表示所选日期内没有记录。打印“已交给打印机”不是现场出纸确认。</p>';
 if(p.id){
  if(p.day)qs.set('day',p.day);
  const r=await api('/admin/usage-statistics/'+encodeURIComponent(p.id)+'?'+qs+'&page='+Math.max(0,Number(p.page)||0));
  const back={...params};delete back.id;delete back.page;delete back.day;
  paint(heading('使用统计 · '+r.staff.name,()=>go('usage-statistics',back))+`<p>${context}</p>${note}
   <section class="card table-wrap"><h2>使用日期与操作</h2><p class="muted">选择日期，查看这位老师当天的逐条操作记录。</p>${r.daily.length?`<table style="min-width:760px"><thead><tr><th style="min-width:140px">日期</th><th style="min-width:80px;white-space:nowrap">业务操作</th><th style="min-width:65px">登录</th><th style="min-width:110px;white-space:nowrap">小程序访问</th><th>具体操作</th><th style="min-width:95px">当天记录</th></tr></thead><tbody>${r.daily.map(d=>`<tr><td>${e(d.day)}${d.day===r.selectedDay?'（当前）':''}</td><td>${d.business}</td><td>${d.logins}</td><td>${d.miniapp}</td><td style="min-width:240px;white-space:normal">${d.actions.map(a=>`${e(a.action)} × ${a.count}${a.source==='miniapp'?'（小程序）':''}`).join('；')||'打印任务记录'}</td><td>${button('查看当天',()=>go('usage-statistics',{...params,day:d.day,page:'0'}),'quiet')}</td></tr>`).join('')}</tbody></table>`:'<p class="muted">所选日期内暂无操作记录</p>'}</section>
   <section class="card table-wrap" id="usage-daily-records"><h2>当天操作明细${r.selectedDay?' · '+e(r.selectedDay):''}（${r.total} 条）</h2><table style="min-width:760px"><thead><tr><th>时间</th><th>操作</th><th>对应对象</th><th>记录类型</th></tr></thead><tbody>${r.items.map(x=>`<tr><td>${usageTime(x.createdAt)}</td><td>${e(x.action)}</td><td style="min-width:200px;white-space:normal" title="${e(x.targetId)}">${e(x.targetName)}</td><td>${e(usageSources[x.source]||x.source)}</td></tr>`).join('')||'<tr><td colspan="4">当天暂无操作记录</td></tr>'}</tbody></table></section>
   <section class="card table-wrap"><h2>当天打印任务${r.selectedDay?' · '+e(r.selectedDay):''}（${r.jobs.length}）</h2>${r.jobs.length?`<table style="min-width:760px"><thead><tr><th>提交时间</th><th>打印机</th><th>份数</th><th>当前状态</th><th>说明</th></tr></thead><tbody>${r.jobs.map(j=>`<tr><td>${usageTime(j.createdAt)}</td><td>${e(j.printer)}</td><td>${j.copies}</td><td>${e(usageStates[j.state]||j.state)}</td><td style="min-width:220px;white-space:normal">${e(j.detail||'—')}</td></tr>`).join('')}</tbody></table>`:'<p class="muted">当天未提交打印任务</p>'}</section>
   <div class="actions">${button('上一页',()=>go('usage-statistics',{...params,page:String(r.page-1)}),'quiet',r.page<=0)}<span>第 ${r.page+1} 页</span>${button('下一页',()=>go('usage-statistics',{...params,page:String(r.page+1)}),'quiet',!r.hasMore)}</div>`);
  return;
 }
 const r=await api('/admin/usage-statistics?'+qs),rows=usageFilter(r.rows,p),active=rows.filter(x=>x.status==='有使用记录').length,none=rows.filter(x=>x.status==='无使用记录').length;
 const campuses=[...new Set(r.rows.flatMap(x=>x.campuses))].sort().map(x=>({id:x,name:x}));
 paint(heading('使用统计',()=>go('home'),button('刷新',()=>render(),'quiet'))+`
  <form id="usage-filters" class="card"><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px">
  ${field('开始日期','start',start,'date','required')}${field('结束日期','end',end,'date','required')}${field('老师姓名','q',p.q||'','text','placeholder="按姓名搜索"')}
  ${select('任教校区','campus',[{id:'',name:'全部校区'},...campuses],p.campus||'')}
  ${select('使用情况','status',[{id:'',name:'全部情况'},...['有使用记录','仅登录或改密','无使用记录'].map(x=>({id:x,name:x}))],p.status||'')}
  ${select('账号范围','accounts',[{id:'active',name:'当前启用老师'},{id:'all',name:'包括停用及归档'}],p.accounts||'active')}</div>
  <div class="actions"><button type="submit" class="primary">查询</button>${button('近7天',()=>go('usage-statistics',{...params,start:usageDay(-6),end:usageDay()}),'quiet')}${button('近30天',()=>go('usage-statistics',{...params,start:usageDay(-29),end:usageDay()}),'quiet')}</div></form>
  <p>${context}，统计更新于 ${usageTime(r.snapshotAt)}</p>
  <p id="usage-total">当前筛选 ${rows.length} 位老师：有使用记录 ${active} 位，仅登录或改密 ${rows.length-active-none} 位，无使用记录 ${none} 位。打印任务 ${rows.reduce((n,x)=>n+x.printCount,0)} 个。</p>${note}
  <div class="card table-wrap"><table id="usage-table" style="min-width:1360px"><thead><tr><th>老师</th><th>任教校区</th><th>使用情况</th><th>使用天数</th><th>登录次数</th><th>业务操作次数</th><th>小程序访问次数</th><th>打印任务</th><th>已交给打印机</th><th>待处理 / 失败 / 待核实</th><th>最近使用</th><th>明细</th></tr></thead><tbody>
  ${rows.map(x=>`<tr><td>${e(x.name)}${!x.enabled||x.archived?'<small>（停用或归档）</small>':''}</td><td style="min-width:120px;white-space:normal">${e(x.campuses.join('、')||'未绑定班级')}</td><td>${e(x.status)}</td><td>${x.activeDays}</td><td>${x.loginCount}</td><td>${x.businessCount}</td><td>${x.miniappCount}</td><td>${x.printCount}</td><td>${x.submitted}</td><td>${x.pending} / ${x.failed} / ${x.uncertain}</td><td>${x.lastAt?usageTime(x.lastAt):'—'}</td><td>${button('查看',()=>go('usage-statistics',{...params,id:x.id}),'quiet')}</td></tr>`).join('')||'<tr><td colspan="12">没有符合筛选条件的老师</td></tr>'}</tbody></table></div>`);
 const form=document.querySelector('#usage-filters');form.querySelectorAll('select').forEach(x=>x.removeAttribute('required'));form.addEventListener('submit',ev=>{ev.preventDefault();go('usage-statistics',formData(form));});
}

function usageCompareNav(p){const common={start:p.start||usageDay(-29),end:p.end||usageDay()};return `<div class="actions" style="margin-bottom:16px;flex-wrap:wrap">${[['collective','集体使用对比'],['teachers','个人使用表现'],['records','老师逐日记录'],['organization','组织与应使用名单']].map(([view,label])=>button(label,()=>go('usage-statistics',{...common,view}),(!p.view&&view==='collective'||p.view===view)?'primary':'quiet')).join('')}</div>`;}
function usageCompareFilter(rows,p){return rows.filter(x=>[{id:x.campusId||x.id,city:x.city,region:x.region},...(x.activityCampuses||[])].some(c=>(!p.city||c.city===p.city)&&(!p.region||c.region===p.region)&&(!p.campusId||c.id===p.campusId)));}
function usageCompareGroups(rows,level){const map=new Map();for(const c of rows){const key=level==='city'?c.city:c.city+'\u001f'+c.region;let g=map.get(key);if(!g){g={id:key,name:level==='city'?c.city:c.region,city:c.city,region:level==='city'?'全部区域':c.region,rosterConfirmed:true,expectedTeachers:0,activeTeachers:0,printTasks:0,exportBatches:0,readyDocuments:0,uncertain:0,failed:0,pending:0,campusCount:0,confirmedCount:0,classReadyDocuments:0,observedTeacherIds:[]};map.set(key,g);}g.observedTeacherIds=[...new Set([...g.observedTeacherIds,...(c.observedTeacherIds||[])])];g.classReadyDocuments+=c.classReadyDocuments||0;g.rosterConfirmed&&=c.rosterConfirmed;g.campusCount++;g.confirmedCount+=c.rosterConfirmed?1:0;for(const k of ['expectedTeachers','activeTeachers','printTasks','exportBatches','readyDocuments','uncertain','failed','pending'])g[k]+=c[k];}return [...map.values()].map(g=>({...g,usageRate:g.rosterConfirmed&&g.expectedTeachers>0?g.activeTeachers/g.expectedTeachers:null}));}
function usageCompareRate(x){return x.usageRate==null?`<span class="muted">${x.rosterConfirmed?'无应使用教师':'名单待核对'}</span>`:`<strong>${(x.usageRate*100).toFixed(1)}%</strong><div style="height:6px;background:#e3eaf0;border-radius:3px;width:100px;margin-top:5px"><div style="height:6px;border-radius:3px;background:#517f9c;width:${Math.max(0,Math.min(100,x.usageRate*100))}%"></div></div>`;}
function usageCompareSortTeachers(rows,sort){return [...rows].sort((a,b)=>sort==='students'?b.studentsCovered-a.studentsCovered||b.teachingDays-a.teachingDays:sort==='exports'?b.exportBatches-a.exportBatches||b.teachingDays-a.teachingDays:b.teachingDays-a.teachingDays||b.studentsCovered-a.studentsCovered||b.exportBatches-a.exportBatches);}
async function usageLegacyStatisticsPage(p={}){
 if(workspace.user.role!=='admin')throw Error('无权查看使用统计');
 if(p.id||p.view==='records'){await usageRecordsPage(p);if(!p.id)document.querySelector('main')?.insertAdjacentHTML('afterbegin',usageCompareNav({...p,view:'records'}));return;}
 if(p.view==='organization'){await usageOrganizationPage(p);return;}
 const start=p.start||usageDay(-29),end=p.end||usageDay(),params={...p,start,end};
 const r=await api('/admin/usage-comparison?'+new URLSearchParams({start,end}));
 const org=usageCompareFilter(r.campuses,p),mode=p.view==='teachers'?'teachers':'collective';
 const cities=[...new Set(r.campuses.map(x=>x.city))].sort(),regions=[...new Set(r.campuses.filter(x=>!p.city||x.city===p.city).map(x=>x.region))].sort();
 const picks=r.campuses.filter(x=>(!p.city||x.city===p.city)&&(!p.region||x.region===p.region)).map(x=>({id:x.id,name:x.name}));
 const fields=`${field('开始日期','start',start,'date','required')}${field('结束日期','end',end,'date','required')}${select('城市','city',[{id:'',name:'全部城市'},...cities.map(x=>({id:x,name:x}))],p.city||'')}${select('内部区域','region',[{id:'',name:'全部区域'},...regions.map(x=>({id:x,name:x}))],p.region||'')}${select('门店 / 校区','campusId',[{id:'',name:'全部校区'},...picks],p.campusId||'')}`;
 const filter=`<form id="usage-compare-filter" class="card"><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(155px,1fr));gap:12px">${fields}${mode==='teachers'?field('老师姓名','q',p.q||'','text','placeholder="搜索老师"')+select('排序依据','sort',[{id:'days',name:'教学使用天数'},{id:'students',name:'覆盖学生人数'},{id:'exports',name:'错题本生成批次'}],p.sort||'days'):select('对比层级','group',[{id:'campus',name:'门店 / 校区'},{id:'region',name:'内部业务区域'},{id:'city',name:'城市'}],p.group||'campus')}</div><div class="actions"><button type="submit" class="primary">查询</button>${button('近7天',()=>go('usage-statistics',{...params,start:usageDay(-6),end:usageDay()}),'quiet')}${button('近30天',()=>go('usage-statistics',{...params,start:usageDay(-29),end:usageDay()}),'quiet')}</div></form>`;
 let body='';
 if(mode==='collective'){
  const rows=(p.group&&p.group!=='campus'?usageCompareGroups(org,p.group):org).sort((a,b)=>(b.usageRate!=null)-(a.usageRate!=null)||(b.usageRate??0)-(a.usageRate??0)||a.city.localeCompare(b.city,'zh-CN')||a.region.localeCompare(b.region,'zh-CN')||a.name.localeCompare(b.name,'zh-CN'));
  const known=org.reduce((n,x)=>n+x.expectedTeachers,0),active=org.reduce((n,x)=>n+x.activeTeachers,0),complete=org.every(x=>x.rosterConfirmed);
  body=`<div class="card"><h2>集体使用对比</h2><p id="comparison-summary">${org.length} 个登记校区，已核对 ${org.filter(x=>x.rosterConfirmed).length} 个；已录入应使用教师 ${known} 人，其中实质使用 ${active} 人。${complete&&known>0?'使用率 '+(100*active/known).toFixed(1)+'%。':'整体使用率待名单核对完整后计算。'}</p><p class="muted">使用率＝所选日期内有实质使用的在岗教师人数 ÷ 当前核对名单中的应使用教师人数。仅登录、打开页面和改密不计入；每位教师只归入一个主属校区，城市和区域按人数汇总，不平均各店百分比。</p><p class="muted">实际操作账号按操作对象的班级或打印机归属统计，跨店账号在城市、区域内去重；班级错题本按文档所属班级统计。本店打印任务按实际打印机所在校区归集。“已交给打印机”不代表现场出纸完成。</p></div>
  <div class="card table-wrap"><table data-group="${e(p.group||'campus')}" id="usage-comparison-table" style="min-width:1160px"><thead><tr><th>对比对象</th><th>城市</th><th>内部区域</th><th>实际操作账号</th><th>应使用教师</th><th>实质使用教师</th><th>使用率</th><th>班级错题本（份）</th><th>本店打印任务</th><th>待核实 / 失败 / 排队</th><th>查看</th></tr></thead><tbody>${rows.map(x=>`<tr><td>${e(x.name)}${x.campusCount?`<small>（${x.confirmedCount}/${x.campusCount} 店名单已核对）</small>`:''}</td><td>${e(x.city)}</td><td>${e(x.region)}</td><td>${(x.observedTeacherIds||[]).length}</td><td>${x.rosterConfirmed?x.expectedTeachers:x.expectedTeachers>0?x.expectedTeachers+'（待核对）':'待录入'}</td><td>${x.rosterConfirmed||x.expectedTeachers>0?x.activeTeachers:'—'}</td><td>${usageCompareRate(x)}</td><td>${x.classReadyDocuments}</td><td>${x.printTasks}</td><td>${x.uncertain} / ${x.failed} / ${x.pending}</td><td>${button('看老师',()=>go('usage-statistics',{start,end,view:'teachers',city:x.city,...(p.group==='city'?{}:p.group==='region'?{region:x.region}:{region:x.region,campusId:x.id})}),'quiet')}</td></tr>`).join('')||'<tr><td colspan="10">没有符合条件的校区</td></tr>'}</tbody></table></div>`;
 }else{
  const rows=usageCompareSortTeachers(usageCompareFilter(r.teachers,p).filter(x=>x.included!==false&&x.teachingDays>0&&(!p.q||x.name.includes(p.q.trim()))),p.sort);
  body=`<div class="card"><h2>个人使用表现</h2><p id="teacher-performance-summary">${rows.length} 位老师有实质使用记录；其中 ${rows.filter(x=>x.workflowUsed&&x.teachingDays>=2).length} 位跨天使用，且有错题登记和生成记录。</p><p class="muted">默认按教学使用天数、覆盖学生人数、错题本生成批次排序，可切换排序依据。登录和页面访问不加分；同一天反复操作只算一个使用日。这里反映平台使用表现，不把它当作教学效果或成绩提升。</p><p class="muted">覆盖学生取当期课次批改登记与已生成文档中的学生去重；生成量按提交日期统计已完成文档，重复读取日志不增加生成量。校区筛选同时匹配主属或实际操作校区。岗位未核对的账号保留展示并标注，暂不计入校区使用率。</p></div>
  <div class="card table-wrap"><table data-sort="${e(p.sort||'days')}" id="usage-performance-table" style="min-width:1260px"><thead><tr><th>序号</th><th>老师</th><th>主属 / 操作校区</th><th>教学使用天数</th><th>覆盖学生</th><th>错题登记</th><th>生成错题本</th><th>个人打印任务</th><th>使用特征</th><th>证据</th></tr></thead><tbody>${rows.map((x,i)=>`<tr><td>${i+1}</td><td>${e(x.name)}<small style="display:block">${x.included===true?'名单已纳入':'岗位待核对'}</small></td><td style="min-width:180px;white-space:normal">${e([x.city,x.region,x.campus].join(' / '))}<small style="display:block">操作校区：${e((x.activityCampuses||[]).map(c=>c.name).join('、')||'暂未识别')} </small></td><td>${x.teachingDays}</td><td>${x.studentsCovered} 人</td><td>${x.markCount} 次</td><td>${x.exportBatches} 批 / ${x.readyDocuments} 份</td><td>${x.printTasks} 个</td><td style="min-width:145px;white-space:normal">${x.workflowUsed?(x.teachingDays>=2?'跨天使用，有登记和生成记录':'有登记和生成记录'):'可查看具体使用记录'}</td><td>${button('查看逐日记录',()=>go('usage-statistics',{...params,view:'teachers',id:x.id}),'quiet')}</td></tr>`).join('')||'<tr><td colspan="10">所选范围内暂无实质使用记录；可在“老师逐日记录”查看仅登录和未使用人员。</td></tr>'}</tbody></table></div>`;
 }
 paint(heading('使用统计',()=>go('home'),button('刷新',()=>render(),'quiet'))+usageCompareNav({...params,view:mode})+`<p>${e(start)} 至 ${e(end)}（北京时间），更新于 ${usageTime(r.snapshotAt)}</p>`+`<div class="card"><p>组织名单：已纳入 ${r.coverage.expected} 人，明确不纳入 ${r.coverage.excluded} 人，岗位或归属待核对 ${r.coverage.pending} 人。</p>${button('维护城市、区域和应使用名单',()=>go('usage-statistics',{start,end,view:'organization'}),'quiet')}</div>`+filter+body);
 const form=document.querySelector('#usage-compare-filter');form.querySelectorAll('select').forEach(s=>s.removeAttribute('required'));form.addEventListener('submit',ev=>{ev.preventDefault();go('usage-statistics',{...formData(form),view:mode});});
}
function usageParseRoster(text,teachers,campuses){
 const seen=new Set();return text.split(/\r?\n/).filter(x=>x.trim()).map((line,index)=>{
  const cells=line.split('\t').map(x=>x.trim());if(cells.length!==3)throw Error(`第 ${index+1} 行需要三列：老师姓名、主属校区、是否应使用`);
  const [name,campus,value]=cells;const matches=teachers.filter(x=>x.id===name||x.name===name);if(matches.length!==1)throw Error(`第 ${index+1} 行老师未找到或同名，请使用人员编号`);
  if(seen.has(matches[0].id))throw Error(`第 ${index+1} 行老师重复`);seen.add(matches[0].id);
  if(!['是','否'].includes(value))throw Error(`第 ${index+1} 行是否应使用只能填“是”或“否”`);
  const cs=campuses.filter(x=>x.id===campus||x.name===campus);if(value==='是'&&cs.length!==1)throw Error(`第 ${index+1} 行校区未找到或重名，请使用校区编号`);
  return {id:matches[0].id,included:value==='是',campusId:value==='是'?cs[0].id:null};
 });
}
async function usageOrganizationPage(p){
 p={...p,start:p.start||usageDay(-29),end:p.end||usageDay()};
 const r=await api('/admin/usage-organization'),settings=r.settings,config=new Map(settings.campuses.map(x=>[x.id,x])),members=new Map(settings.teachers.map(x=>[x.id,x])),names=new Map(r.campuses.map(x=>[x.id,x.name]));
 const all=r.teachers.filter(t=>(!p.orgq||t.name.includes(p.orgq.trim()))&&(!p.member||p.member==='pending'&&members.get(t.id)?.included==null||p.member==='included'&&members.get(t.id)?.included===true||p.member==='excluded'&&members.get(t.id)?.included===false));
 const page=Math.max(0,Number(p.orgPage)||0),rows=all.slice(page*40,(page+1)*40);
 paint(heading('使用统计 · 组织名单',()=>go('usage-statistics',{start:p.start,end:p.end}))+usageCompareNav({...p,view:'organization'})+`
 <div class="card"><h2>按内部区域和应使用教师统计</h2><p>先维护教师的主属校区及是否应使用，再核对每个校区的完整名单。仅有任教关联的账号不会自动当作应使用教师；跨店任教也只设一个主属校区用于人员使用率。</p><p class="muted">人员归属或应使用资格变更后，相关校区会恢复为“名单待核对”。当前名单版本 ${settings.revision}。</p></div>
 <form id="usage-members-filter" class="card"><div class="actions">${field('搜索老师','orgq',p.orgq||'')}${select('核对状态','member',[{id:'',name:'全部人员'},{id:'pending',name:'待核对'},{id:'included',name:'应使用教师'},{id:'excluded',name:'不纳入统计'}],p.member||'')}<button class="primary" type="submit">筛选人员</button></div></form>
 <form id="usage-members" class="card table-wrap"><h2>应使用教师名单（筛选 ${all.length} 人）</h2><table style="min-width:850px"><thead><tr><th>老师</th><th>是否应使用</th><th>主属校区</th><th>现有任教关联，仅供核对</th></tr></thead><tbody>${rows.map(t=>{const m=members.get(t.id);return `<tr data-member-id="${e(t.id)}"><td>${e(t.name)}<small style="display:block" title="人员编号">${e(t.id)}</small></td><td><select aria-label="${e(t.name)}是否应使用" data-field="included">${options([{id:'',name:'待核对'},{id:'yes',name:'是，在岗应使用教师'},{id:'no',name:'否，不纳入统计'}],m?.included===true?'yes':m?.included===false?'no':'')}</select></td><td><select aria-label="${e(t.name)}主属校区" data-field="campusId">${options([{id:'',name:'请选择主属校区'},...r.campuses.map(c=>({id:c.id,name:c.name}))],m?.campusId||'')}</select></td><td style="white-space:normal">${e(t.suggestedCampusIds.map(id=>names.get(id)).filter(Boolean).join('、')||'暂无任教关联')}</td></tr>`;}).join('')}</tbody></table><div class="actions"><button type="submit" class="primary">保存本页人员名单</button>${button('上一页',()=>go('usage-statistics',{...p,orgPage:String(page-1)}),'quiet',page===0)}<span>第 ${page+1} 页</span>${button('下一页',()=>go('usage-statistics',{...p,orgPage:String(page+1)}),'quiet',(page+1)*40>=all.length)}</div></form>
 <form id="usage-roster-bulk" class="card"><h2>批量维护名单</h2><p>从表格复制三列粘贴：老师姓名或编号、主属校区名称或编号、是否应使用（是/否）。不含表头；同名人员须使用编号。只更新粘贴的人员。</p><textarea id="usage-roster-text" rows="5" style="width:100%" aria-label="批量教师名单" placeholder="老师姓名&#9;主属校区&#9;是"></textarea><button type="submit" class="primary">检查并保存这些人员</button></form>
 <form id="usage-campus-org" class="card table-wrap"><h2>城市、内部区域与完整名单核对</h2><p class="muted">“名单完整”表示该校区所有应使用的在岗教师均已列入上方名单；未核对完整不计算正式使用率。应使用教师为零时显示无应使用教师。</p><table style="min-width:850px"><thead><tr><th>校区</th><th>城市</th><th>内部业务区域 / 片区</th><th>已纳入教师</th><th>名单完整</th></tr></thead><tbody>${r.campuses.map(c=>{const v=config.get(c.id),count=settings.teachers.filter(t=>t.included&&t.campusId===c.id&&r.teachers.some(a=>a.id===t.id)).length;return `<tr data-campus-id="${e(c.id)}"><td>${e(c.name)}</td><td><input data-field="city" aria-label="${e(c.name)}城市" maxlength="80" value="${e(v?.city??c.city)}"></td><td><input data-field="region" aria-label="${e(c.name)}内部区域" maxlength="80" value="${e(v?.region||'')}" placeholder="填写内部业务片区"></td><td>${count} 人</td><td><label><input type="checkbox" data-field="confirmed" ${v?.rosterConfirmed?'checked':''}>已核对完整</label></td></tr>`;}).join('')}</tbody></table><button type="submit" class="primary">保存校区归属与核对状态</button></form>`);
 const filter=document.querySelector('#usage-members-filter');filter.querySelectorAll('select').forEach(x=>x.removeAttribute('required'));filter.addEventListener('submit',ev=>{ev.preventDefault();go('usage-statistics',{...p,...formData(filter),orgPage:'0'});});
 let saving=false;async function save(next,form){if(saving)return;saving=true;const submit=form.querySelector('button[type=submit]');if(submit)submit.disabled=true;try{await api('/admin/usage-organization','PUT',next);await render();}catch(err){showError(err);}finally{saving=false;if(submit)submit.disabled=false;}}
 const memberForm=document.querySelector('#usage-members');memberForm.addEventListener('submit',ev=>{ev.preventDefault();const next=new Map(members);for(const row of memberForm.querySelectorAll('[data-member-id]')){const value=row.querySelector('[data-field=included]').value,campus=row.querySelector('[data-field=campusId]').value;next.set(row.dataset.memberId,{id:row.dataset.memberId,included:value==='yes'?true:value==='no'?false:null,campusId:campus||null});}void save({...settings,teachers:[...next.values()]},memberForm);});
 const bulk=document.querySelector('#usage-roster-bulk');bulk.addEventListener('submit',ev=>{ev.preventDefault();try{const parsed=usageParseRoster(document.querySelector('#usage-roster-text').value,r.teachers,r.campuses);if(!parsed.length)throw Error('请先粘贴名单');const next=new Map(members);parsed.forEach(x=>next.set(x.id,x));void save({...settings,teachers:[...next.values()]},bulk);}catch(err){showError(err);}});
 const campusForm=document.querySelector('#usage-campus-org');campusForm.addEventListener('submit',ev=>{ev.preventDefault();const next=new Map(config);for(const row of campusForm.querySelectorAll('[data-campus-id]'))next.set(row.dataset.campusId,{id:row.dataset.campusId,city:row.querySelector('[data-field=city]').value.trim(),region:row.querySelector('[data-field=region]').value.trim(),rosterConfirmed:row.querySelector('[data-field=confirmed]').checked});void save({...settings,campuses:[...next.values()]},campusForm);});
}

function usageDashboardNav(p){return `<div class="actions usage-tabs">${[['collective','校区仪表盘'],['teachers','老师使用表现'],['records','老师逐日记录'],['posters','数据海报']].map(([view,label])=>button(label,()=>go('usage-statistics',view==='posters'?{view}:{start:p.start,end:p.end,view}),p.view===view?'primary':'quiet')).join('')}</div>`;}
function usageDashboardMetric(row,key){const m=row.metrics;return key==='rate'?m.usageRate:key==='documents'?m.readyDocuments:key==='perTeacher'?(m.teachers?m.readyDocuments/m.teachers:null):m.activeTeachers;}
function usageDashboardSort(rows,key){return [...rows].sort((a,b)=>(usageDashboardMetric(b,key)??-1)-(usageDashboardMetric(a,key)??-1)||b.metrics.activeTeachers-a.metrics.activeTeachers||a.name.localeCompare(b.name,'zh-CN'));}
function usageHeatLevel(n){return n===0?0:n===1?1:n<=3?2:n<=6?3:4;}
function usageDashboardValue(n,key){return n==null?'—':key==='rate'?(n*100).toFixed(0)+'%':key==='perTeacher'?n.toFixed(1):String(n);}
const usageDashboardCss=`<style>
.usage-tabs{margin:8px 0 18px;flex-wrap:wrap}.usage-dashboard{--ink:#244255;--accent:#186c72;--pale:#e7f1ef;color:var(--ink)}.usage-dashboard h2{margin:0 0 8px}.usage-dashboard h3{font-size:16px;margin:0}.usage-dashboard .ud-muted{color:#5d7383;font-size:13px;line-height:1.65}.ud-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px;margin-bottom:18px}.ud-kpi{background:linear-gradient(135deg,#fff,#f2f7f8);border:1px solid #bdcdd6;border-radius:12px;padding:20px}.ud-kpi b{font-size:34px;display:block;line-height:1.5;color:#155f68}.ud-grid{display:grid;grid-template-columns:1.1fr 1fr;gap:16px;margin:18px 0}.ud-grid>.card{margin:0;min-width:0}.ud-bars{display:grid;gap:15px;margin-top:20px}.ud-bar{display:grid;grid-template-columns:minmax(110px,1fr) 2fr 72px;gap:12px;align-items:center}.ud-bar button{min-height:0;padding:0;text-align:left;border:0;background:none;box-shadow:none;color:#214f63}.ud-track{height:17px;border-radius:5px;background:#e7edf1;overflow:hidden}.ud-fill{height:100%;background:linear-gradient(90deg,#68a6a4,#216c75);border-radius:5px}.ud-heat{border-collapse:separate;border-spacing:4px;width:max-content;min-width:100%;margin-top:12px}.ud-heat th{font-size:12px;text-align:center;padding:5px;background:transparent;border:0;white-space:nowrap}.ud-heat th:first-child{position:sticky;left:0;background:#fff;text-align:left;min-width:128px;z-index:1}.ud-heat td{padding:0;border:0}.ud-heat button{width:30px;min-width:30px;min-height:30px;padding:0;border:1px solid transparent;border-radius:4px;box-shadow:none;font-size:12px}.ud-heat button:hover,.ud-heat button:focus{outline:2px solid #143c51;outline-offset:1px}.heat-0{background:#edf1f4!important;color:#8194a1!important}.heat-1{background:#c9e5df!important;color:#244e4b!important}.heat-2{background:#80bfb2!important;color:#153f39!important}.heat-3{background:#397f79!important;color:#fff!important}.heat-4{background:#154f59!important;color:#fff!important}.ud-legend{display:flex;gap:12px;align-items:center;flex-wrap:wrap;font-size:12px;color:#526977}.ud-legend i{display:inline-block;width:14px;height:14px;border-radius:3px;vertical-align:middle;margin-right:4px}.ud-daily{height:150px;width:100%;display:block;margin-top:12px}.ud-insight{background:#edf5f4;padding:12px 16px;border-left:3px solid #4a8a83;margin:15px 0;border-radius:0 6px 6px 0}.ud-table{width:100%;min-width:900px}.ud-table small{display:block;color:#667f8c}.ud-alias{font-size:13px;color:#58707e;line-height:1.8}.ud-filter{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:12px}.ud-mini{font-size:12px;color:#607986}.ud-empty{padding:28px;color:#667c89;text-align:center}.ud-person-top{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin-bottom:18px}.ud-person-top>div{border:1px solid #b9cccf;background:linear-gradient(135deg,#fff,#eaf3f1);border-radius:10px;padding:18px}.ud-person-top strong{font-size:21px;display:block;margin:8px 0}.ud-person-top .rank{font-size:12px;color:#537e82;letter-spacing:1px}.ud-city{display:flex;gap:10px;flex-wrap:wrap;margin:12px 0}.ud-city button{background:#f3f8f8;border-color:#bdcfd2}.usage-dashboard details summary{cursor:pointer;font-weight:600;padding:8px 0}@media(max-width:760px){.ud-kpis{grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}.ud-kpi{padding:12px}.ud-kpi b{font-size:27px}.ud-grid{grid-template-columns:1fr}.ud-person-top{grid-template-columns:1fr}.ud-bar{grid-template-columns:105px 1fr 55px;gap:8px}.usage-dashboard .card{padding:16px}.ud-heat th:first-child{min-width:105px}}
</style>`;
async function usagePostersPage(p){
 const start=p.start||usageDay(-29),end=p.end||usageDay();
 const report=await api('/admin/usage-dashboard?'+new URLSearchParams({start,end,posters:'true'}));
 paint(heading('使用统计',()=>go('home'))+usageDashboardCss+usageDashboardNav({start,end,view:'posters'})+`
  <form class="card usage-poster-controls" id="usage-poster-period">
   ${field('开始日期','start',start,'date','required')}
   ${field('结束日期','end',end,'date','required')}
   <button type="submit" class="primary">更新数据</button>
   <p class="muted">${report.branches.map(branch=>e(branch.name)).join("、")} · 错题本任务记录 · 最多 31 天 · 更新于 ${e(usageTime(report.snapshotAt))}</p>
  </form>
  <div class="usage-poster-grid" id="usage-poster-grid"></div>`);
 const form=document.querySelector('#usage-poster-period');
 form.addEventListener('submit',event=>{
  event.preventDefault();
  const values=formData(form);
  const days=(Date.parse(values.end)-Date.parse(values.start))/86400000+1;
  if(days<1||days>31){notice('请选择 1 至 31 天，结束日期须晚于或等于开始日期。');return;}
  go('usage-statistics',{view:'posters',...values});
 });
 mountUsagePosters(document.querySelector('#usage-poster-grid'),report);
}
async function usageStatisticsPage(p={}){
 if(workspace.user.role!=='admin')throw Error('无权查看使用统计');
 if(p.view==='posters'){await usagePostersPage(p);return;}
 const start=p.start||usageDay(-29),end=p.end||usageDay(),mode=p.view==='teachers'?'teachers':p.view==='records'?'records':'collective',params={...p,start,end,view:mode};
 if(p.id||mode==='records'){await usageRecordsPage(params);if(!p.id)document.querySelector('main')?.insertAdjacentHTML('afterbegin',usageDashboardNav(params));return;}
 const query={start,end};if(p.city)query.city=p.city;if(p.campusId)query.campusId=p.campusId;
 const r=await api('/admin/usage-dashboard?'+new URLSearchParams(query)),m=r.summary;
 const cities=[...new Set(r.availableCampuses.map(c=>c.city))].sort(),picks=r.availableCampuses.filter(c=>!p.city||c.city===p.city);
 const metric=['active','rate','documents','perTeacher'].includes(p.metric)?p.metric:'active',labels={active:'实质使用老师',rate:'任课老师使用率',documents:'生成错题本份数',perTeacher:'每位任课老师生成份数'};
 const filter=`<form id="usage-compare-filter" class="card"><div class="ud-filter">${field('开始日期','start',start,'date','required')}${field('结束日期','end',end,'date','required')}${select('城市','city',[{id:'',name:'全部城市'},...cities.map(c=>({id:c,name:c}))],p.city||'')}${select('授课校区','campusId',[{id:'',name:'全部校区'},...picks.map(c=>({id:c.id,name:c.name}))],p.campusId||'')}${mode==='teachers'?field('老师姓名','q',p.q||'')+select('排序依据','sort',[{id:'days',name:'使用天数'},{id:'students',name:'覆盖学生'},{id:'exports',name:'生成批次'}],p.sort||'days'):select('比较指标','metric',Object.entries(labels).map(([id,name])=>({id,name})),metric)}</div><div class="actions"><button type="submit" class="primary">查询</button>${button('近7天',()=>go('usage-statistics',{...params,start:usageDay(-6),end:usageDay()}),'quiet')}${button('近30天',()=>go('usage-statistics',{...params,start:usageDay(-29),end:usageDay()}),'quiet')}${p.campusId||p.city?button('查看全部校区',()=>go('usage-statistics',{start,end,view:mode}),'quiet'):''}</div></form>`;
 const summary=`<div id="comparison-summary" class="ud-kpis"><div class="ud-kpi">有教学班级的校区<b>${r.campuses.length}</b><span class="ud-mini">按同一校区别名合并</span></div><div class="ud-kpi">实质使用 / 任课老师<b>${m.activeTeachers}<span style="font-size:18px"> / ${m.teachers}</span></b><span class="ud-mini">${usageDashboardValue(m.usageRate,'rate')} · 全部范围按老师去重</span></div><div class="ud-kpi">有使用记录 / 教学班级<b>${m.activeClasses}<span style="font-size:18px"> / ${m.classes}</span></b><span class="ud-mini">点击校区查看任课班级明细</span></div><div class="ud-kpi">生成错题本<b>${m.readyDocuments}<span style="font-size:18px"> 份</span></b><span class="ud-mini">${m.studentsCovered} 位学生 · ${m.exportBatches} 个生成批次</span></div></div>`;
 const scopeText=`按班级登记的校区统计；任课老师取当前班级任教关系及所选日期内的班级教学记录。跨校区老师分别计入实际授课校区，整体人数去重。登录、浏览不计使用；生成和打印均按文档所属班级归属，不按打印机位置。`;
 let body='';
 if(mode==='collective'){
  const rows=usageDashboardSort(r.campuses,metric),max=Math.max(1,...rows.map(c=>usageDashboardMetric(c,metric)||0)),best=rows.find(c=>(usageDashboardMetric(c,metric)||0)>0),zero=rows.filter(c=>c.metrics.teachers>0&&c.metrics.activeTeachers===0);
  const barMax=metric==='rate'?1:max;
  const bars=rows.map(c=>{const v=usageDashboardMetric(c,metric);return `<div class="ud-bar"><div>${button(c.name,()=>go('usage-statistics',{...params,campusId:c.id,city:c.city}),'quiet')}<div class="ud-mini">${e(c.city)} · ${c.metrics.activeTeachers}/${c.metrics.teachers} 位老师</div></div><div class="ud-track"><div class="ud-fill" style="width:${v==null?0:Math.min(100,100*v/barMax)}%"></div></div><strong>${usageDashboardValue(v,metric)}</strong></div>`;}).join('');
  const peak=Math.max(1,...r.daily.map(d=>d.activeTeachers)),w=660,h=116,bw=600/Math.max(1,r.daily.length);
  const trend=`<svg class="ud-daily" viewBox="0 0 660 155" role="img" aria-label="每日实质使用老师人数，按老师去重"><line x1="30" y1="${h}" x2="640" y2="${h}" stroke="#c1d1d7"/><text x="5" y="18" fill="#607984" font-size="11">${peak}人</text>${r.daily.map((d,i)=>{const bh=100*d.activeTeachers/peak;return `<rect x="${30+i*bw}" y="${h-bh}" width="${Math.max(1,bw-2)}" height="${Math.max(1,bh)}" rx="2" fill="${d.activeTeachers?'#468e89':'#e4ebee'}"><title>${e(d.day)}：${d.activeTeachers} 位老师，${d.readyDocuments} 份错题本</title></rect>`;}).join('')}<text x="30" y="142" font-size="12" fill="#607984">${e(start)}</text><text x="635" y="142" text-anchor="end" font-size="12" fill="#607984">${e(end)}</text></svg>`;
  body=`${summary}<div class="ud-grid"><section class="card"><h2>校区使用对比</h2><p class="ud-muted">${e(labels[metric])} · 从高到低排列，点击校区查看明细</p><div id="usage-campus-bars" class="ud-bars" data-metric="${metric}">${bars||'<p class="ud-empty">该范围暂无教学班级</p>'}</div></section><section class="card"><h2>每日使用趋势</h2><p class="ud-muted">同一天同一位老师只计算一次</p>${trend}<div class="ud-insight">${best?`${e(best.name)}的${e(labels[metric])}当前最高：<strong>${usageDashboardValue(usageDashboardMetric(best,metric),metric)}</strong>。`:'所选时间内暂无可归属班级的使用记录。'}${zero.length?`<br>${zero.length} 个校区有任课老师，但期间未记录到班级教学使用。`:''}</div><h3>城市快速切换</h3><div class="ud-city">${cities.map(city=>button(city,()=>go('usage-statistics',{start,end,city,metric}),'quiet')).join('')}</div><p class="ud-muted">使用率看普及程度，生成份数看使用量；可切换“每位任课老师生成份数”比较不同规模校区。</p><details class="ud-alias"><summary>统计口径与校区别名</summary><p>${scopeText}</p><p>万达相关校区统一归济南；保留不同楼栋、房号。${r.availableCampuses.filter(c=>c.aliases.length>1).map(c=>`${e(c.aliases.join('、'))} → ${e(c.name)}`).join('；')}。</p><p>明确测试/验收/演练班不纳入。无班级归属的全局操作不分摊到校区。班级名称与实际地址若不一致，需在班级管理中核对所属校区。</p></details></section></div>
  <section class="card"><h2>校区 × 日期使用热力图</h2><p class="ud-muted">最近日期在左，数字是当天实际使用的老师数。颜色越深，使用人数越多；点击格子查看当天老师，可横向滚动查看更多日期。</p><div class="ud-legend">${['0 人','1 人','2–3 人','4–6 人','7 人及以上'].map((s,i)=>`<span><i class="heat-${i}"></i>${s}</span>`).join('')}</div><div class="table-wrap" style="overflow:auto"><table id="usage-heatmap" class="ud-heat"><thead><tr><th>授课校区</th>${[...r.daily].reverse().map(d=>`<th>${e(d.day.slice(5))}</th>`).join('')}</tr></thead><tbody>${rows.map(c=>`<tr><th>${e(c.name)}</th>${[...c.daily].reverse().map(d=>`<td>${button(String(d.activeTeachers),()=>go('usage-statistics',{view:'teachers',start:d.day,end:d.day,campusId:c.id,city:c.city}),'heat-'+usageHeatLevel(d.activeTeachers)).replace('<button ',`<button title="${e(c.name+' · '+d.day+'：'+d.activeTeachers+' 位老师')}" aria-label="${e(c.name+' '+d.day+' '+d.activeTeachers+' 位使用老师，查看明细')}" `)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></section>
  <section class="card table-wrap"><h2>校区数据明细</h2><table id="usage-comparison-table" class="ud-table"><thead><tr><th>授课校区</th><th>使用老师 / 任课老师</th><th>使用率</th><th>有记录 / 班级数</th><th>使用天数</th><th>错题本</th><th>班级打印任务</th><th>查看</th></tr></thead><tbody>${rows.map(c=>`<tr><td>${e(c.name)}<small>${e(c.city)}</small></td><td>${c.metrics.activeTeachers} / ${c.metrics.teachers}</td><td>${usageDashboardValue(c.metrics.usageRate,'rate')}</td><td>${c.metrics.activeClasses} / ${c.metrics.classes}</td><td>${c.metrics.teachingDays}</td><td>${c.metrics.readyDocuments} 份</td><td>${c.metrics.printTasks}<small>待核实 ${c.metrics.uncertain} / 失败 ${c.metrics.failed}</small></td><td>${button('看老师',()=>go('usage-statistics',{start,end,view:'teachers',campusId:c.id,city:c.city}),'quiet')}</td></tr>`).join('')||'<tr><td colspan="8">暂无数据</td></tr>'}</tbody></table><p class="ud-muted">打印任务是提交记录，不等于现场出纸。不同校区老师人数不可直接相加；顶部汇总已去重。</p></section>`;
 }else{
  const mapped=r.teachers.filter(t=>!p.q||t.name.includes(p.q.trim())).map(t=>({...t,teachingDays:t.metrics.teachingDays,studentsCovered:t.metrics.studentsCovered,exportBatches:t.metrics.exportBatches}));
  const rows=usageCompareSortTeachers(mapped,p.sort),active=rows.filter(t=>t.teachingDays>0),tops=active.slice(0,3);
  body=`${summary}<div class="ud-person-top">${tops.map((t,i)=>`<div><span class="rank">当前排序 · ${i+1}</span><strong>${e(t.name)}</strong><p>${t.teachingDays} 个使用日 · 覆盖 ${t.studentsCovered} 位学生</p><p class="ud-mini">${t.exportBatches} 批错题本 · ${e(t.campuses.map(c=>c.name).join('、'))}</p></div>`).join('')}</div><section class="card table-wrap"><h2>老师使用表现</h2><p id="teacher-performance-summary" class="ud-muted">当前范围 ${rows.length} 位任课老师，${active.length} 位有班级使用记录。指标仅统计所选校区、日期；下方保留未使用老师。排序反映平台使用，不代表教学质量。</p><table id="usage-performance-table" class="ud-table" data-sort="${e(p.sort||'days')}"><thead><tr><th>老师</th><th>授课校区 / 班级</th><th>使用天数</th><th>覆盖学生</th><th>错题登记</th><th>生成错题本</th><th>班级打印</th><th>操作证据</th></tr></thead><tbody>${rows.map(t=>`<tr><td>${e(t.name)}${t.teachingDays===0?'<small>期间未使用</small>':''}</td><td style="min-width:180px;white-space:normal">${e(t.campuses.map(c=>c.name).join('、'))}<small>${e(t.classes.map(c=>c.name).join('、'))}</small></td><td>${t.teachingDays}</td><td>${t.studentsCovered}</td><td>${t.metrics.markCount}</td><td>${t.exportBatches} 批 / ${t.metrics.readyDocuments} 份</td><td>${t.metrics.printTasks}</td><td>${button('老师全部逐日记录',()=>go('usage-statistics',{...params,id:t.id}),'quiet')}</td></tr>`).join('')||'<tr><td colspan="8">没有符合筛选的任课老师</td></tr>'}</tbody></table><p class="ud-muted">“全部逐日记录”保留该老师在全平台的操作原始证据，包含其他校区和登录记录。</p></section>`;
 }
 const classDetails=`<section class="card"><details ${p.campusId?'open':''}><summary>授课班级依据（${r.classes.length} 个）</summary><div class="table-wrap"><table id="usage-class-evidence" class="ud-table"><thead><tr><th>班级</th><th>校区</th><th>任课老师</th><th>使用老师</th><th>使用天数</th><th>错题本</th></tr></thead><tbody>${r.classes.map(c=>`<tr><td>${e(c.name)}${c.archived?'<small>已归档，保留当期记录</small>':''}</td><td>${e(c.campus)}</td><td>${c.teachers}</td><td>${c.metrics.activeTeachers}</td><td>${c.metrics.teachingDays}</td><td>${c.metrics.readyDocuments}</td></tr>`).join('')}</tbody></table></div><p class="ud-muted">${scopeText} 此比例反映平台已登记班级的任课老师，不代表完整人事在岗名册。</p></details></section>`;
 paint(heading('使用统计',()=>go('home'),button('刷新',()=>render(),'quiet'))+usageDashboardCss+`<div class="usage-dashboard">${usageDashboardNav(params)}<p class="ud-muted">${e(start)} 至 ${e(end)} · 北京时间 · 更新于 ${usageTime(r.snapshotAt)}</p>${filter}${body}${classDetails}</div>`);
 const form=document.querySelector('#usage-compare-filter');form.querySelectorAll('select').forEach(s=>s.removeAttribute('required'));form.addEventListener('submit',ev=>{ev.preventDefault();go('usage-statistics',{...formData(form),view:mode});});
 form.querySelector('[name=city]').addEventListener('change',()=>{form.querySelector('[name=campusId]').value='';go('usage-statistics',{...formData(form),campusId:'',view:mode});});
}
