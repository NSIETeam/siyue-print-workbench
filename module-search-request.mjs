export async function fetchSearchRequest(url, options, timeoutMs) {
  const caller = options.signal;
  const controller = new AbortController();
  const cancel = () => controller.abort();
  if (caller.aborted) cancel();
  caller.addEventListener('abort', cancel, {once:true});
  let expired = false;
  const timeout = setTimeout(() => { expired = true; cancel(); }, timeoutMs);
  try {
    return await fetch(url,{...options,signal:controller.signal});
  } catch (error) {
    if (caller.aborted) throw error;
    if (expired) throw Error('正文检索超时，已完成的部分已保留。');
    throw error;
  } finally {
    clearTimeout(timeout);
    caller.removeEventListener('abort', cancel);
  }
}
