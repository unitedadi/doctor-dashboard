export function devTestSignInEnabled(env, host) {
  if (env.VITE_DEVTEST_SIGN_IN !== 'true') return false;
  if (env.MODE !== 'development' || !['localhost','127.0.0.1','[::1]'].includes(host)) throw Error('devtest_frontend_environment_refused');
  const url = new URL(env.VITE_API_BASE);
  if (!['localhost','127.0.0.1','[::1]'].includes(url.hostname) || url.username || url.password || url.pathname !== '/' || url.search || url.hash) throw Error('devtest_frontend_backend_refused');
  return true;
}
