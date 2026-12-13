import {restoreBrowserSession} from './platform-auth.mjs?v=20261115-polish';
import {printingPath, teachingPath, resourcesPath} from './workspace-routes.mjs?v=20261212-my-handouts';

const workbench = typeof location !== 'undefined' && location.pathname.startsWith('/workbench/')
  ? '/workbench/'
  : '/miniapp/workbench/';
const modules = [
  {id: 'printing', label: '错题打印', href: workbench + '#home'},
  {id: 'library', label: '讲义库（教研库）', href: workbench + '#module-library'},
  {id: 'research', label: '题库与教研', href: '/miniapp/workbench-next/library.html'},
  {id: 'lab', label: 'AI Lab', href: '/ai-lab/assignments/'},
  {id: 'collaboration', label: '项目协作平台', href: '/miniapp/collaboration/'},
];
const printingLinks = [
  {id: 'printing', label: '错题打印', href: printingPath + '#home'},
  {id: 'my-handouts', label: '我的讲义', href: printingPath + '#my-handouts'},
  {id: 'workbuddy', label: 'WorkBuddy 接入', href: printingPath + 'workbuddy.html'},
];
const teachingLinks = [
  {id: 'teaching-home', label: '返回教研室', href: teachingPath},
  {id: 'module-library', label: '讲义库', href: teachingPath + '?source=shared'},
  {id: 'material-library', label: '共享讲义目录', href: resourcesPath + '#material-library'},
  {id: 'question-bank', label: '原题与知识点组题', href: resourcesPath + '#question-bank'},
  {id: 'central-research', label: '讲义审核', href: resourcesPath + '#central-research', admin: true},
];

const researchRoutes = new Set([
  'material-library', 'question-bank', 'central-research', 'book-pages',
  'material-edition', 'handout-library', 'courses', 'course', 'course-materials',
]);

export function activeModule({pathname, hash, search}) {
  if (pathname.endsWith('/workbuddy.html')) return 'workbuddy';
  if (pathname.startsWith('/ai-lab/') || pathname.startsWith('/training/')) return 'lab';
  if (pathname.startsWith('/ip-workbench/operations') && new URLSearchParams(search).get('experience') === 'ip-studio') return 'lab';
  if (pathname.startsWith('/miniapp/collaboration/')) return 'collaboration';
  if (/^\/(?:miniapp\/)?(?:research|question-bank)\//.test(pathname)) return 'research';
  const [route, query] = hash.slice(1).split('?');
  if (route === 'module-library') return 'library';
  if (researchRoutes.has(route) || new URLSearchParams(query).get('central') === '1') {
    return 'research';
  }
  return 'printing';
}

function mountPlatformShell() {
  if (document.body.hasAttribute('data-siyue-platform')) return;
  const mode = document.body.dataset.workbench;
  const teaching = mode === 'teaching-resources';
  const navigation = teaching ? teachingLinks : mode ? printingLinks
    : [...modules, {id: 'workbuddy', label: 'WorkBuddy 接入', href: workbench + 'workbuddy.html'}];
  const stylesheet = document.createElement('link');
  stylesheet.rel = 'stylesheet';
  stylesheet.href = new URL('./platform-shell-sidebar.css?v=20261129-reader-library', import.meta.url).href;
  document.head.append(stylesheet);
  const shell = document.createElement('aside');
  shell.className = 'platform-shell';
  shell.innerHTML = `
    <div class="platform-shell-heading">
      <button type="button" class="platform-shell-toggle" aria-expanded="false"
        aria-controls="platform-shell-nav">
        <span class="platform-shell-menu-icon" aria-hidden="true"></span>模块
      </button>
      <div class="platform-shell-brand">${teaching ? '教研室' : '思跃工作台'}</div>
      <button type="button" class="platform-shell-collapse" aria-controls="platform-shell-nav${mode ? '' : ' platform-shell-inbox'}">
        <span class="platform-shell-chevron" aria-hidden="true"></span><span class="platform-shell-action"></span>
      </button>
      <span class="platform-shell-current" aria-hidden="true"></span>
    </div>
    <nav id="platform-shell-nav" aria-label="思跃工作台模块">
      <a href="/workspace.html">全部应用</a>
      ${navigation.map(({id, label, href, admin}) => `<a href="${href}" data-module="${id}"${admin ? ' hidden' : ''}${id === 'workbuddy' ? ' class="platform-shell-utility"' : ''}>${label}</a>`).join('')}
    </nav>
    ${mode ? '' : `<button type="button" id="platform-shell-inbox" class="platform-inbox-button" aria-haspopup="dialog">
      站内通知<span class="platform-inbox-badge" aria-hidden="true" hidden></span>
    </button>`}`;
  document.body.prepend(shell);
  document.body.setAttribute('data-siyue-platform', '');
  document.documentElement.setAttribute('data-siyue-theme', 'ios7');

  const toggle = shell.querySelector('.platform-shell-toggle');
  const collapse = shell.querySelector('.platform-shell-collapse');
  const action = collapse.querySelector('.platform-shell-action');
  const preference = 'siyue.platform.sidebar-collapsed';
  function showCollapsed(collapsed) {
    document.body.toggleAttribute('data-sidebar-collapsed', collapsed);
    collapse.setAttribute('aria-expanded', String(!collapsed));
    action.textContent = collapsed ? '展开' : '收起';
    collapse.title = action.textContent + '侧栏';
    collapse.setAttribute('aria-label', collapse.title);
  }
  let collapsed = false;
  try { collapsed = localStorage.getItem(preference) === '1'; } catch {}
  showCollapsed(collapsed);
  collapse.addEventListener('click', () => {
    const next = !document.body.hasAttribute('data-sidebar-collapsed');
    showCollapsed(next);
    try { localStorage.setItem(preference, next ? '1' : '0'); } catch {}
  });
  window.addEventListener('storage', event => {
    if (event.key === preference || event.key === null) showCollapsed(event.newValue === '1');
  });
  const title = shell.querySelector('.platform-shell-current');
  const links = [...shell.querySelectorAll('[data-module]')];
  const setOpen = open => {
    toggle.setAttribute('aria-expanded', String(open));
    shell.toggleAttribute('data-open', open);
  };
  function sync() {
    const [route, query] = location.hash.slice(1).split('?');
    const personalUpload = route === 'my-handouts' || new URLSearchParams(query).get('from') === 'my-handouts';
    const current = teaching ? (route || 'module-library') : mode === 'printing'
      ? (personalUpload ? 'my-handouts' : 'printing') : activeModule(location);
    document.body.dataset.siyuePlatform = teaching ? 'teaching-resources' : current;
    title.textContent = teaching ? '教研室' : '';
    for (const link of links) {
      if (link.dataset.module === current) {
        link.setAttribute('aria-current', 'page');
        title.textContent = link.textContent;
      } else {
        link.removeAttribute('aria-current');
      }
    }
    setOpen(false);
  }
  toggle.addEventListener('click', () => setOpen(toggle.getAttribute('aria-expanded') === 'false'));
  shell.querySelector('nav').addEventListener('click', event => {
    if (event.target.closest('a')) setOpen(false);
  });
  document.addEventListener('pointerdown', event => {
    if (!shell.contains(event.target)) setOpen(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
      setOpen(false);
      toggle.focus();
    }
  });
  window.matchMedia('(max-width: 760px)').addEventListener('change', () => setOpen(false));
  window.addEventListener('hashchange', sync);
  window.addEventListener('pageshow', sync);
  sync();
  if (!mode) {
    void Promise.all([restoreBrowserSession(), import('./platform-inbox.mjs?v=20261115-polish')])
      .then(([, {mountPlatformInbox}]) => mountPlatformInbox(shell.querySelector('.platform-inbox-button')));
  }
}

if (typeof window !== 'undefined') mountPlatformShell();

