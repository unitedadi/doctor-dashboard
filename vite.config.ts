import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
// @ts-expect-error shared runtime JS contract
import { validatePortalEndpoints } from './src/lib/nonProductionEndpoints.js'

// https://vite.dev/config/
export default defineConfig(({ mode, command }) => {
  const env = { ...loadEnv(mode, process.cwd(), ''), ...process.env }
  validatePortalEndpoints(env, command === 'serve' || mode !== 'production' || process.env.NODE_ENV === 'test')
  const proxyTarget = env.VITE_API_PROXY_TARGET || 'http://127.0.0.1:3991'

  return {
    plugins: [react()],
    envPrefix: ['VITE_', 'NEXT_PUBLIC_'],
    server: {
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
