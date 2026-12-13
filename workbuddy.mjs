import {currentBrowserToken, restoreBrowserSession, watchBrowserSession} from './platform-auth.mjs?v=20261115-polish';
import {buildMcpConfig, safeError, verifyMcp} from './workbuddy-client.mjs?v=20261116-workbuddy';

const apiRoot = new URL('../api/', import.meta.url);
const byId = id => document.getElementById('wb-' + id);
const modules = {
  collaboration: {
    label: '项目协作',
    path: 'collaboration/agent/grants',
    name: 'WorkBuddy · 项目协作',
    trial: '使用思跃项目协作连接器，列出我已授权的项目，并指出每个项目的下一节点。'
  },
  library: {
    label: '题库',
    path: 'automation/credentials',
    name: 'WorkBuddy · 思跃题库',
    trial: '使用思跃题库连接器，查找三道已校对的初一一元一次方程题目，给出题号和来源。'
  }
};
const moduleNames = Object.keys(modules);
const params = new URLSearchParams(location.search);
const projectParam = params.get('project')?.toLowerCase();
const selectedProjects = new Set();
const histories = new Map();
const issued = new Map();
const verification = new Map();
const busyModules = new Set();
let projectList;
let browserSession = '';
let staffId;
let applyProjectParam = true;
let signedIn = false;
let activeModule = params.get('module') === 'library' ? 'library' : 'collaboration';
let refreshing = false;
let verifying = false;
let expiryTimer;

const expiryFormat = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false
});

function status(node, text = '', tone = '') {
  node.textContent = text;
  node.dataset.tone = tone;
}

function element(tag, content, className) {
  const node = document.createElement(tag);
  if (content) node.textContent = content;
  if (className) node.className = className;
  return node;
}

function sessionProblem(code) {
  const message = {
    401: '请先登录思跃工作台，再回到本页重新检查。',
    403: '当前账号的访问范围受限，请检查项目成员身份或模块权限。',
    428: '请先在工作台修改初始密码，再回到本页重新检查。'
  }[code];
  if (!message) return;
  if (code === 401 || code === 428) {
    signedIn = false;
    clearConfigPreview();
  }
  byId('session').hidden = false;
  byId('session-link').hidden = code === 403;
  byId('session-link').textContent = code === 428 ? '打开工作台修改密码' : '打开工作台登录';
  byId('refresh').textContent = code === 403 ? '重新检查权限' : '重新检查登录状态';
  status(byId('session-message'), message, 'error');
  renderButtons();
}

function requestError(code) {
  const message = {
    400: '请检查所选项目和授权选项后重试。',
    401: '工作台登录已失效，请重新登录。',
    403: '当前账号无权访问此模块或项目。',
    404: '该授权已不存在，请刷新列表。',
    428: '请先在工作台修改初始密码。',
    429: '请求较多，请稍等后重试。'
  }[code] || '服务暂时无法响应，请稍后重试。';
  return Object.assign(new Error(message), {status: code});
}

async function request(path, {method = 'GET', body} = {}) {
  const token = currentBrowserToken();
  if (!token || path !== 'me' && token !== browserSession) throw requestError(401);
  const response = await fetch(new URL(path, apiRoot), {
    method, credentials: 'same-origin', cache: 'no-store', redirect: 'error',
    headers: {
      Authorization: 'Bearer ' + token,
      ...(body ? {'Content-Type': 'application/json'} : {})
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(12000)
  });
  if (!response.ok) throw requestError(response.status);
  const result = response.status === 204 ? null : await response.json();
  if (token !== currentBrowserToken()) throw requestError(401);
  return result;
}

function expiresAt(grant) { return new Date(grant.expiresAt).getTime(); }
function expired(grant) { return !(expiresAt(grant) > Date.now()); }
function heldModules() { return moduleNames.filter(name => issued.has(name) && !expired(issued.get(name))); }

function clearConfigPreview() {
  byId('config-manual').hidden = true;
  byId('config-json').value = '';
  byId('show-config').setAttribute('aria-expanded', 'false');
  byId('show-config').textContent = '查看配置';
}

function scheduleExpiry() {
  clearTimeout(expiryTimer);
  const next = Math.min(...heldModules().map(name => expiresAt(issued.get(name))));
  if (!Number.isFinite(next)) return;
  expiryTimer = setTimeout(() => {
    renderConfig();
    for (const name of moduleNames) renderHistory(name);
  }, next - Date.now() + 50);
}

function renderButtons() {
  byId('refresh').disabled = refreshing;
  byId('sign-collaboration').disabled = !signedIn || refreshing || busyModules.has('collaboration')
    || !selectedProjects.size || selectedProjects.size > 200;
  byId('projects-field').disabled = !signedIn || refreshing || busyModules.has('collaboration');
  byId('sign-library').disabled = !signedIn || refreshing || busyModules.has('library');
  const hasConfig = signedIn && !refreshing && heldModules().length > 0;
  byId('copy-config').disabled = !hasConfig;
  byId('show-config').disabled = !hasConfig;
  byId('verify').disabled = !hasConfig || verifying;
  byId('verify').textContent = verifying ? '正在验证服务器…' : '验证服务器连接';
}

function renderVerification() {
  byId('verify-results').replaceChildren(...moduleNames.flatMap(name => {
    const result = verification.get(name);
    if (!result) return [];
    const row = element('li', result.message, 'wb-status');
    row.dataset.tone = result.tone;
    return [row];
  }));
}

function renderConfig() {
  for (const [name, grant] of issued) {
    if (!expired(grant)) continue;
    issued.delete(name);
    verification.delete(name);
  }
  const ready = heldModules();
  const summary = !ready.length ? '生成授权后，这里会准备一份可复制的 JSON 配置。'
    : '已准备 ' + ready.map(name => modules[name].label).join('、') + '的接入配置。'
      + (signedIn ? '' : ' 验证工作台会话后可继续复制。');
  byId('config-summary').textContent = summary;
  clearConfigPreview();
  status(byId('copy-status'));
  renderVerification();
  renderButtons();
  scheduleExpiry();
}

function chooseModule(name) {
  activeModule = name;
  for (const next of moduleNames) {
    byId(next).hidden = next !== name;
    byId('choose-' + next).setAttribute('aria-pressed', String(next === name));
  }
  byId('trial-module').textContent = modules[name].label + '试用';
  byId('trial-text').textContent = modules[name].trial;
  status(byId('trial-status'));
}

function renderProjectCount() {
  const node = byId('project-picked');
  node.hidden = !projectList?.length;
  status(node, !projectList?.length ? '' : selectedProjects.size
    ? '已选择 ' + selectedProjects.size + ' 个项目' + (selectedProjects.size > 200 ? '，最多可授权 200 个' : '')
    : '请勾选要授权的项目。', selectedProjects.size > 200 ? 'error' : '');
  renderButtons();
}

function renderProjects() {
  const list = byId('projects');
  const rows = projectList || [];
  list.hidden = !rows.length;
  byId('project-link').hidden = rows.length > 0 || !projectList;
  if (projectList) status(byId('project-state'), rows.length ? '' : '当前没有可授权项目。参与或创建项目后即可授权。');
  const available = new Set(rows.map(project => project.id));
  if (projectList) {
    for (const id of selectedProjects) if (!available.has(id)) selectedProjects.delete(id);
  }
  list.replaceChildren(...rows.map(project => {
    const label = element('label', '', 'wb-project');
    const input = element('input');
    input.type = 'checkbox';
    input.name = 'projectIds';
    input.value = project.id;
    input.checked = selectedProjects.has(project.id);
    input.addEventListener('change', () => {
      if (input.checked) selectedProjects.add(project.id);
      else selectedProjects.delete(project.id);
      renderProjectCount();
    });
    label.append(input, element('span', project.name));
    return label;
  }));
  renderProjectCount();
}

function grantStatus(grant) {
  if (grant.revokedAt) return '已撤销';
  if (expired(grant)) return '已到期';
  return '未撤销且未到期';
}

function grantScope(name, grant) {
  if (name === 'collaboration') return grant.scope === 'contribute' ? '允许记录进展、评论' : '仅查看';
  const scope = grant.scopes?.includes('library:write') ? '允许保存本人的组题草稿' : '仅查看';
  const other = (grant.scopes || []).filter(value => !value.startsWith('library:'));
  return scope + (other.length ? ' · 另含其他权限（' + other.join('、') + '）；撤销将同时停用' : '');
}

function renderHistory(name) {
  const list = byId(name + '-rows');
  const grants = histories.get(name);
  byId(name + '-count').textContent = Array.isArray(grants) ? '（' + grants.length + '）' : '';
  if (!Array.isArray(grants)) {
    list.replaceChildren(element('li', grants || '正在读取授权记录…', 'wb-muted'));
    return;
  }
  if (!grants.length) {
    list.replaceChildren(element('li', '暂无历史授权。', 'wb-muted'));
    return;
  }
  list.replaceChildren(...grants.map(grant => {
    const row = element('li');
    const caption = element('div');
    const end = expiresAt(grant);
    const inConfig = issued.get(name)?.id === grant.id ? ' · 已加入本页配置' : '';
    caption.append(element('strong', grant.name || modules[name].name),
      element('p', grantScope(name, grant) + ' · ' + grantStatus(grant)
        + (Number.isFinite(end) ? ' · ' + expiryFormat.format(end) + ' 到期' : '') + inConfig, 'wb-row-state'));
    row.append(caption);
    if (!grant.revokedAt && !expired(grant)) {
      const combined = name === 'library' && (grant.scopes || []).some(value => !value.startsWith('library:'));
      const revoke = element('button', combined ? '撤销整条授权' : '撤销', 'wb-button');
      revoke.type = 'button';
      revoke.disabled = !signedIn || busyModules.has(name);
      revoke.setAttribute('aria-label', '撤销授权 ' + (grant.name || modules[name].name));
      revoke.addEventListener('click', () => void revokeGrant(name, grant, revoke));
      row.append(revoke);
    }
    return row;
  }));
}

async function readProjects() {
  try {
    const rows = await request('collaboration/projects');
    projectList = rows.filter(project => project.member && project.status !== 'archived');
    if (applyProjectParam && projectParam && projectList.some(project => project.id === projectParam)) selectedProjects.add(projectParam);
    applyProjectParam = false;
  } catch (error) {
    sessionProblem(error.status);
    projectList = undefined;
    status(byId('project-state'), requestError(error.status).message, 'error');
  }
  renderProjects();
}

async function readHistory(name) {
  try {
    const rows = await request(modules[name].path);
    const grants = name === 'library' ? rows.filter(row => row.scopes?.includes('library:read')) : rows;
    histories.set(name, grants);
    const held = issued.get(name);
    const listed = held && grants.find(grant => grant.id === held.id);
    if (listed?.revokedAt) {
      issued.delete(name);
      verification.delete(name);
      renderConfig();
    }
  } catch (error) {
    sessionProblem(error.status);
    histories.set(name, requestError(error.status).message);
  }
  renderHistory(name);
}

function showUnavailable(message) {
  projectList = undefined;
  status(byId('project-state'), message);
  renderProjects();
  for (const name of moduleNames) {
    histories.set(name, message);
    renderHistory(name);
  }
}

async function refreshAccount() {
  if (refreshing) return;
  refreshing = true;
  clearConfigPreview();
  renderButtons();
  try {
    const nextSession = await restoreBrowserSession();
    if (!nextSession) throw requestError(401);
    const user = await request('me');
    if (!user?.id) throw requestError();
    if (staffId && user.id !== staffId) {
      issued.clear();
      verification.clear();
      histories.clear();
      selectedProjects.clear();
      renderConfig();
    } else if (browserSession && browserSession !== nextSession && issued.has('collaboration')) {
      verification.set('collaboration', {message: '工作台会话已更新。请重新生成项目协作授权，或验证原授权是否仍可用。'});
      status(byId('collaboration-status'), '项目协作授权绑定原登录会话。请重新生成，或先验证原授权。');
    }
    staffId = user.id;
    browserSession = nextSession;
    if (user.mustChangePassword) throw requestError(428);
    signedIn = true;
    byId('library-admin').hidden = user.role !== 'admin';
    byId('session').hidden = true;
    await Promise.all([readProjects(), ...moduleNames.map(readHistory)]);
  } catch (error) {
    signedIn = false;
    byId('library-admin').hidden = true;
    sessionProblem(error.status);
    if (![401, 403, 428].includes(error.status)) {
      byId('session').hidden = false;
      byId('session-link').hidden = true;
      status(byId('session-message'), '暂时无法检查工作台会话，请稍后重试。', 'error');
    }
    showUnavailable(requestError(error.status).message);
  } finally {
    refreshing = false;
    renderConfig();
    renderButtons();
  }
}

function authorizationInput(name, form) {
  const values = new FormData(form);
  if (name === 'collaboration') return {
    name: modules[name].name, projectIds: [...selectedProjects],
    scope: values.get('scope'), hours: Number(values.get('hours'))
  };
  const scopes = ['library:read'];
  if (values.get('scope') === 'write') scopes.push('library:write');
  return {name: modules[name].name, scopes, expiresInDays: 7};
}

async function sign(name, form) {
  if (busyModules.has(name) || refreshing || !signedIn) return;
  if (name === 'collaboration' && (!selectedProjects.size || selectedProjects.size > 200)) return;
  const message = byId(name + '-status');
  const input = authorizationInput(name, form);
  const settings = JSON.stringify(input.projectIds ? {...input, projectIds: [...input.projectIds].sort()} : input);
  const originalSession = name === 'collaboration' ? browserSession : '';
  const previous = issued.get(name);
  if (previous && !expired(previous) && previous.settings === settings && previous.originalSession === originalSession
      && verification.get(name)?.status !== 401) {
    status(message, '已为这些选项生成授权，可直接使用本页配置。', 'success');
    return;
  }
  busyModules.add(name);
  status(message, '正在生成授权…');
  renderButtons();
  renderHistory(name);
  try {
    const grant = await request(modules[name].path, {method: 'POST', body: input});
    if (!grant?.token || !grant.id || expired(grant)) throw requestError();
    issued.set(name, {...grant, settings, originalSession});
    verification.delete(name);
    renderConfig();
    status(message, '已生成' + modules[name].label + '授权，可复制接入配置。'
      + (previous ? '旧授权可在历史授权中撤销。' : ''), 'success');
    await readHistory(name);
  } catch (error) {
    sessionProblem(error.status);
    status(message, requestError(error.status).message, 'error');
  } finally {
    busyModules.delete(name);
    renderHistory(name);
    renderButtons();
  }
}

async function revokeGrant(name, grant, button) {
  if (busyModules.has(name) || !signedIn) return;
  const message = byId(name + '-status');
  busyModules.add(name);
  button.disabled = true;
  renderButtons();
  try {
    await request(modules[name].path + '/' + encodeURIComponent(grant.id), {method: 'DELETE'});
    if (issued.get(name)?.id === grant.id) {
      issued.delete(name);
      verification.delete(name);
      renderConfig();
    }
    status(message, '已撤销此授权。', 'success');
    await readHistory(name);
  } catch (error) {
    sessionProblem(error.status);
    status(message, requestError(error.status).message, 'error');
  } finally {
    busyModules.delete(name);
    renderHistory(name);
    renderButtons();
  }
}

function configurationText() {
  if (!signedIn || refreshing || currentBrowserToken() !== browserSession) return '';
  const [collaboration, library] = moduleNames.map(name => {
    const grant = issued.get(name);
    return grant && !expired(grant) ? grant.token : undefined;
  });
  if (!collaboration && !library) return '';
  return JSON.stringify(buildMcpConfig({collaborationToken: collaboration, libraryToken: library}), null, 2);
}

function showConfig(text, select = false) {
  const input = byId('config-json');
  input.value = text;
  byId('config-manual').hidden = false;
  byId('show-config').setAttribute('aria-expanded', 'true');
  byId('show-config').textContent = '收起配置';
  if (select) {
    input.focus();
    input.select();
  }
}

async function copyConfig() {
  const text = configurationText();
  if (!text) { renderConfig(); return; }
  try {
    await navigator.clipboard.writeText(text);
    if (text !== configurationText()) return;
    status(byId('copy-status'), '已复制配置。请在 WorkBuddy 的「添加 MCP」中粘贴并保存。', 'success');
  } catch {
    if (text !== configurationText()) return;
    showConfig(text, true);
    status(byId('copy-status'), '浏览器未能自动复制。配置已选中，可以手动复制。', 'error');
  }
}

function toggleConfig() {
  if (!byId('config-manual').hidden) { clearConfigPreview(); return; }
  const text = configurationText();
  if (text) showConfig(text);
  else renderConfig();
}

async function copyTrial() {
  try {
    await navigator.clipboard.writeText(modules[activeModule].trial);
    status(byId('trial-status'), '已复制，切换到 WorkBuddy 的新任务发送。', 'success');
  } catch {
    status(byId('trial-status'), '浏览器未能自动复制，请手动选中上方语句。', 'error');
  }
}

async function verify() {
  if (verifying || !signedIn || refreshing || currentBrowserToken() !== browserSession) return;
  const names = heldModules();
  if (!names.length) { renderConfig(); return; }
  const verifiedFromSession = browserSession;
  verifying = true;
  for (const name of names) verification.set(name, {message: '正在验证' + modules[name].label + '…'});
  renderButtons();
  renderVerification();
  try {
    await Promise.all(names.map(async name => {
      const grant = issued.get(name);
      if (!grant) return;
      const label = modules[name].label;
      let result;
      try {
        const proof = await verifyMcp(name, grant.token);
        result = {tone: 'success', message: label + '服务器验证通过 · ' + proof.toolCount + ' 个工具。接着到 WorkBuddy 发送试用语句。'};
      } catch (error) {
        result = {tone: 'error', status: error?.status, message: label + '服务器验证失败。' + safeError(error, [grant.token])};
      }
      if (issued.get(name)?.id === grant.id && !expired(grant)
          && (name !== 'collaboration' || browserSession === verifiedFromSession)) {
        verification.set(name, result);
        renderVerification();
      }
    }));
  } finally {
    verifying = false;
    renderButtons();
  }
}

for (const name of moduleNames) {
  byId('choose-' + name).addEventListener('click', () => chooseModule(name));
  const form = byId(name + '-form');
  form.addEventListener('submit', event => {
    event.preventDefault();
    void sign(name, form);
  });
}
byId('refresh').addEventListener('click', () => void refreshAccount());
byId('copy-config').addEventListener('click', () => void copyConfig());
byId('show-config').addEventListener('click', toggleConfig);
byId('copy-trial').addEventListener('click', () => void copyTrial());
byId('verify').addEventListener('click', () => void verify());
window.addEventListener('siyue:session-change', () => void refreshAccount());
watchBrowserSession(() => void refreshAccount());

chooseModule(activeModule);
void refreshAccount();
