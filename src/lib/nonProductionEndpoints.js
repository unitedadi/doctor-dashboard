const localHosts = new Set(['localhost', '127.0.0.1', '[::1]']);
const stagingHosts = new Set(['api-staging.dardoc.com']);

/** Fail closed: an unknown alias is not evidence of a nonproduction backend. */
export function assertNonProductionEndpoint(raw, { relative = true } = {}) {
  if (typeof raw !== 'string' || !raw.trim()) throw new Error('A local or staging API endpoint is required');
  if (relative && /^\/(?!\/)/.test(raw) && !raw.includes('\\')) return raw;
  let url;
  try { url = new URL(raw); } catch { throw new Error('Invalid nonproduction API endpoint'); }
  if (url.username || url.password || !['http:', 'https:'].includes(url.protocol)
    || (!localHosts.has(url.hostname) && !(url.protocol === 'https:' && stagingHosts.has(url.hostname)))) {
    throw new Error('Development and test refuse production or unverified API endpoints');
  }
  return raw;
}

export function validatePortalEndpoints(env, nonProduction) {
  if (!nonProduction) return;
  assertNonProductionEndpoint(env.VITE_API_BASE || '/api');
  assertNonProductionEndpoint(env.VITE_API_PROXY_TARGET || 'http://127.0.0.1:3991', { relative: false });
  if (env.VITE_LAB_CATALOG_API_BASE) assertNonProductionEndpoint(env.VITE_LAB_CATALOG_API_BASE);
}
