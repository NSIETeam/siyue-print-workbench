// 旧入口继续供打印端引用，会话逻辑由各工作台共用。
export {browserSessionHeaders, currentBrowserToken, restoreBrowserSession,
  updateBrowserSession, logoutBrowserSession, watchBrowserSession} from '../shared/client.mjs';

export function returnToWorkbenchForPassword() {
  const workbench = new URL('./', import.meta.url);
  workbench.searchParams.set('platform_return', location.pathname + location.search + location.hash);
  workbench.hash = 'home';
  location.replace(workbench);
}
