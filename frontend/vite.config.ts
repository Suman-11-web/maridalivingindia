import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const gscVerification = (env.VITE_GOOGLE_SITE_VERIFICATION || '').trim()

  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'mrida-gsc-verification',
        transformIndexHtml(html) {
          if (!gscVerification) return html
          const safeToken = gscVerification.replace(/"/g, '&quot;')
          if (html.includes('name="google-site-verification"')) {
            return html.replace(
              /<meta\s+name="google-site-verification"\s+content="[^"]*"\s*\/?>/,
              `<meta name="google-site-verification" content="${safeToken}" />`
            )
          }
          return html.replace(
            '</head>',
            `    <meta name="google-site-verification" content="${safeToken}" />\n  </head>`
          )
        },
      },
    ],
    server: {
      port: 5173,
      proxy: {
        '/api': {
          target: 'http://localhost:8000',
          changeOrigin: true,
        },
        '/media': {
          target: 'http://localhost:8000',
          changeOrigin: true,
        },
      },
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks: {
            vendor: ['react', 'react-dom', 'react-router-dom', '@tanstack/react-query', 'zustand'],
            motion: ['framer-motion', 'gsap'],
            charts: ['recharts'],
          },
        },
      },
    },
  }
})
