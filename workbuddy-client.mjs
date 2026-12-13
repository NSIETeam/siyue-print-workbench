const productionOrigin = 'https://www.siyuejn.com';
const modules = Object.freeze({
  collaboration: {name: 'siyue-collaboration', path: '/miniapp/api/collaboration/agent/mcp', protocol: '2025-06-18', tool: 'siyue_context'},
  library: {name: 'siyue-teaching-library', path: '/miniapp/api/library-workspace/mcp', protocol: '2024-11-05', tool: 'library_drafts'},
});
const protocols = new Set(['2024-11-05', '2025-03-26', '2025-06-18']);
const maxResponseSize = 1024 * 1024;

function serverOrigin(value) {
  let url;
  try { url = new URL(value ?? globalThis.location?.origin ?? productionOrigin); }
  catch { throw new Error('平台地址无效'); }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
    throw new Error('请使用平台的网址来源，不包含路径、账号或查询参数');
  }
  return url.origin;
}

function credential(value, required = false) {
  if (value == null && !required) return '';
  if (typeof value !== 'string' || /[\u0000-\u001f\u007f]/.test(value)) throw new Error('接入凭证格式无效');
  const token = value.trim();
  if (required && !token) throw new Error('请先生成接入凭证');
  return token;
}

/** One configuration, separate scoped credentials; never persist the returned secrets. */
export function buildMcpConfig({collaborationToken, libraryToken} = {}, origin) {
  const base = serverOrigin(origin);
  const mcpServers = {};
  for (const [key, value] of Object.entries({collaboration: collaborationToken, library: libraryToken})) {
    const token = credential(value);
    if (!token) continue;
    const module = modules[key];
    mcpServers[module.name] = {type: 'streamableHttp', url: base + module.path, headers: {Authorization: 'Bearer ' + token}};
  }
  return {mcpServers};
}

/** Return display text only. Callers must still render it as text, not HTML. */
export function safeError(error, tokens = []) {
  let text = typeof error === 'string' ? error : error?.message;
  if (typeof text !== 'string' || !text.trim()) text = '验证失败，请稍后重试';
  const secrets = (Array.isArray(tokens) ? tokens : [tokens]).filter(value => typeof value === 'string' && value.length);
  for (const token of secrets) {
    for (const variant of new Set([token, encodeURIComponent(token), JSON.stringify(token).slice(1, -1)])) {
      text = text.split(variant).join('[凭证已隐藏]');
    }
  }
  return text.replace(/Bearer\s+[^\s"',;<>]+/gi, 'Bearer [凭证已隐藏]')
    .replace(/\b(?:syagent_|sya_)[A-Za-z0-9._~-]+/g, '[凭证已隐藏]')
    .replace(/([?&](?:token|access_token|api_key)=)[^\s&#]*/gi, '$1[凭证已隐藏]')
    .replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, 360);
}

function failure(message, status) {
  const error = new Error(message);
  if (status != null) error.status = status;
  return error;
}

function checkHttp(response) {
  if (response.ok) return;
  const messages = {
    400: '接入请求或 MCP 协议不被服务器接受',
    401: '凭证无效、已过期或已撤销，请重新授权',
    403: '此凭证没有所选模块或操作的权限，请检查授权范围',
    404: '接入地址不存在，请检查所选模块和平台地址',
    405: '接入地址不支持 MCP 请求',
    408: '服务器处理超时，请稍后重试',
    428: '请先返回工作台修改初始密码，再重新授权',
    429: '请求过于频繁，请稍后重试',
  };
  throw failure(messages[response.status] || (response.status >= 500 ? '接入服务暂时不可用，请稍后重试' : '接入请求失败'), response.status);
}

function parseJson(text) {
  if (text.length > maxResponseSize) throw failure('接入响应过大，无法验证');
  try { return JSON.parse(text); }
  catch { throw failure('服务器未返回有效的 MCP JSON 响应'); }
}

// Streamable HTTP may return SSE without closing the stream. Stop at our response.
async function readSse(response, requestId) {
  let buffer = '', size = 0;
  function consume(final = false) {
    buffer = buffer.replace(/\r\n/g, '\n');
    if (final && buffer.trim()) buffer += '\n\n';
    let boundary;
    while ((boundary = buffer.indexOf('\n\n')) !== -1) {
      const event = buffer.slice(0, boundary); buffer = buffer.slice(boundary + 2);
      const data = event.split('\n').filter(line => line.startsWith('data:')).map(line => line.slice(5).replace(/^ /, '')).join('\n');
      if (!data.trim() || data.trim() === '[DONE]') continue;
      const value = parseJson(data);
      if (value && typeof value === 'object' && (value.id === requestId || (value.id == null && value.error))) return value;
    }
  }
  if (!response.body?.getReader) {
    buffer = await response.text();
    if (buffer.length > maxResponseSize) throw failure('接入响应过大，无法验证');
    const result = consume(true);
    if (result !== undefined) return result;
  } else {
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    try {
      while (true) {
        const {value, done} = await reader.read();
        if (value) { size += value.byteLength; buffer += decoder.decode(value, {stream: true}); }
        if (size > maxResponseSize) throw failure('接入响应过大，无法验证');
        if (done) buffer += decoder.decode();
        const result = consume(done);
        if (result !== undefined) return result;
        if (done) break;
      }
    } finally {
      try { await reader.cancel(); } catch {}
      reader.releaseLock();
    }
  }
  throw failure('MCP 事件流没有返回本次验证结果');
}

function checkBusiness(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return;
  const code = String(value.code ?? '');
  const failed = value.isError === true || value.ok === false || value.success === false ||
    (value.error != null && value.error !== false && value.error !== '') ||
    (typeof value.status === 'number' && value.status >= 400) ||
    (typeof value.statusCode === 'number' && value.statusCode >= 400) ||
    /^(error|failed|forbidden|unauthorized)$/i.test(String(value.status ?? '')) ||
    (/^(ERR|FORBIDDEN|UNAUTHORIZED|INVALID|DENIED|NOT_FOUND|SCOPE|EXPIRED|RATE_LIMITED)/i.test(code) && value.message);
  if (failed) throw failure('服务器返回工具执行错误，请检查凭证、权限范围和服务状态');
  // Inspect RPC wrappers, not arbitrary records inside business data.
  if (value.jsonrpc && value.result) checkBusiness(value.result);
}

function toolEvidence(module, result) {
  checkBusiness(result);
  const values = [];
  if (result?.structuredContent != null) values.push(result.structuredContent);
  for (const item of result?.content ?? []) {
    if (item.type !== 'text' || typeof item.text !== 'string') continue;
    try { values.push(JSON.parse(item.text)); } catch { /* Explanatory text is not successful business evidence. */ }
  }
  for (const value of values) {
    checkBusiness(value);
    if (module === 'library' && Array.isArray(value)) value.forEach(checkBusiness);
  }
  const valid = module === 'library'
    ? values.some(value => Array.isArray(value) && value.every(draft => draft && typeof draft.id === 'string'))
    : values.some(value => value && typeof value === 'object' && value.user && typeof value.user === 'object' && !Array.isArray(value.user) && Array.isArray(value.projects));
  if (!valid) throw failure('只读工具未返回预期业务数据，尚不能确认凭证可用');
}

/** Verify the server and credential. This is NOT evidence that WorkBuddy connected. */
export async function verifyMcp(module, rawToken, {origin, fetchImpl = globalThis.fetch, signal} = {}) {
  const descriptor = Object.hasOwn(modules, module) ? modules[module] : undefined;
  if (!descriptor) throw failure('请选择项目协作或题库模块');
  let token;
  const controller = new AbortController();
  let timedOut = false;
  const cancel = () => controller.abort();
  const timeout = setTimeout(() => { timedOut = true; controller.abort(); }, 35000);
  signal?.addEventListener('abort', cancel, {once: true});
  if (signal?.aborted) cancel();
  try {
    token = credential(rawToken, true);
    const url = serverOrigin(origin) + descriptor.path;
    if (typeof fetchImpl !== 'function') throw failure('当前环境无法发起接入验证');
    let negotiated, session;
    async function rpc(method, id, params) {
      if (controller.signal.aborted) throw failure('验证已取消');
      const headers = {'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', Authorization: 'Bearer ' + token};
      if (negotiated) headers['MCP-Protocol-Version'] = negotiated;
      if (session) headers['Mcp-Session-Id'] = session;
      const body = {jsonrpc: '2.0', method, ...(id === undefined ? {} : {id}), ...(params === undefined ? {} : {params})};
      const response = await fetchImpl(url, {method: 'POST', headers, body: JSON.stringify(body), credentials: 'omit', cache: 'no-store', redirect: 'error', signal: controller.signal});
      checkHttp(response);
      const returnedSession = response.headers?.get('Mcp-Session-Id');
      if (returnedSession) session = returnedSession;
      if (id === undefined && (response.status === 202 || response.status === 204)) return;
      let payload;
      if (response.headers?.get('Content-Type')?.toLowerCase().includes('text/event-stream')) payload = await readSse(response, id);
      else {
        const text = await response.text();
        if (id === undefined && !text.trim()) return;
        payload = parseJson(text);
      }
      if (payload?.error) throw failure('MCP 请求被拒绝，请检查协议、凭证和授权范围');
      if (id === undefined) { checkBusiness(payload); return; }
      if (payload?.jsonrpc !== '2.0' || payload.id !== id || !Object.hasOwn(payload, 'result')) throw failure('服务器返回的 MCP 响应与本次请求不匹配');
      checkBusiness(payload.result);
      return payload.result;
    }
    const initialized = await rpc('initialize', 1, {protocolVersion: descriptor.protocol, capabilities: {}, clientInfo: {name: 'siyue-workbuddy-access-check', version: '1.0.0'}});
    negotiated = initialized?.protocolVersion;
    if (!protocols.has(negotiated)) throw failure('服务器返回了当前验证器不支持的 MCP 协议版本');
    await rpc('notifications/initialized');
    const list = await rpc('tools/list', 2);
    if (!Array.isArray(list?.tools) || !list.tools.some(tool => tool.name === descriptor.tool)) throw failure('此接入地址未提供所选模块的只读验证工具');
    const result = await rpc('tools/call', 3, {name: descriptor.tool, arguments: {}});
    toolEvidence(module, result);
    return {module, serverName: descriptor.name, protocolVersion: negotiated, toolCount: list.tools.length, checkedTool: descriptor.tool, verifiedAt: new Date().toISOString(), evidence: 'server-verified', clientConnected: false};
  } catch (error) {
    const message = controller.signal.aborted ? (timedOut ? '接入验证超时，请稍后重试' : '验证已取消') : safeError(error, [rawToken, token]);
    throw failure(message, error?.status);
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener('abort', cancel);
  }
}
