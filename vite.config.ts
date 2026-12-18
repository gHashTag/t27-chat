import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'node:path'

// t27-chat builds two artefacts from one source:
//   --mode embed  → dist/embed/t27-chat-embed.js  (self-contained iframe bundle)
//   --mode lib    → dist/lib/t27-chat.js          (React library for hosts)
// dev (no mode) serves embed.html at :5273 for local preview.
export default defineConfig(({ mode }) => {
  const isEmbed = mode === 'embed'
  const isLib = mode === 'lib'
  return {
    plugins: [react()],
    server: { port: 5273, host: '127.0.0.1' },
    build: isLib
      ? {
          outDir: 'dist/lib',
          lib: { entry: resolve(__dirname, 'src/index.tsx'), name: 'T27Chat', formats: ['es'], fileName: () => 't27-chat.js' },
          rollupOptions: { external: ['react', 'react-dom', 'react/jsx-runtime', 'react-dom/client'] },
        }
      : {
          outDir: isEmbed ? 'dist/embed' : 'dist',
          rollupOptions: { input: isEmbed ? resolve(__dirname, 'embed.html') : undefined },
        },
  }
})