import {assertDoctorTestTargets} from './scripts/test-targets.mjs';
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
// @ts-expect-error shared runtime JS contract
import { validatePortalEndpoints } from './src/lib/nonProductionEndpoints.js'

// https://vite.dev/config/
export default defineConfig(({ mode, command }) => {
  const processEnv = Object.fromEntries(Object.entries(process.env).filter((entry): entry is [string, string] => entry[1] !== undefined))
  const env = { ...loadEnv(mode, process.cwd(), ''), ...processEnv }
  validatePortalEndpoints(env, command === 'serve' || mode !== 'production' || process.env.NODE_ENV === 'test')
  assertDoctorTestTargets(mode, env);
  const proxyTarget = env.VITE_API_PROXY_TARGET || 'http://127.0.0.1:3991'

  return {
    plugins: [react()],
    envPrefix: ['VITE_', 'NEXT_PUBLIC_'],
    server: {
      headers: ['development','staging','isolated'].includes(mode)?{'Content-Security-Policy':"default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: http://127.0.0.1:*; font-src 'self' data:; connect-src 'self' http://127.0.0.1:* ws://127.0.0.1:* http://localhost:* ws://localhost:*; frame-src http://127.0.0.1:3995 http://127.0.0.1:3997; form-action 'self' http://127.0.0.1:3997"}:{},
      proxy: proxyTarget
        ? {
            '/api': {
              target: proxyTarget,
              changeOrigin: true,
              followRedirects: false,
              headers: {
                'ngrok-skip-browser-warning': 'true',
              },
              rewrite: (path) => path.replace(/^\/api/, ''),
            },
          }
        : undefined,
    },
    preview: {
      allowedHosts: true,
    },
  }
})
