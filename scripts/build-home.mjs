#!/usr/bin/env node
// build-home.mjs -- dist/home/{index.html,home.js}: the main page as one script. The site adds its facts and the player.
import { copyFileSync, mkdirSync, statSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..'), OUT = join(ROOT, 'dist/home')
const esbuild = createRequire(import.meta.url)(process.env.ESBUILD ?? 'esbuild')
mkdirSync(OUT, { recursive: true })
const env = JSON.stringify({ VITE_CHAT_API_BASE: process.env.VITE_CHAT_API_BASE, VITE_CHAT_OFFLINE: process.env.VITE_CHAT_OFFLINE })
await esbuild.build({ entryPoints: [join(ROOT, 'src/home.tsx')], outfile: join(OUT, 'home.js'), bundle: true, format: 'esm', jsx: 'automatic', minify: true, legalComments: 'none', target: 'es2022', nodePaths: process.env.NODE_PATH?.split(':') ?? [],
  define: { 'process.env.NODE_ENV': '"production"', 'import.meta.env': env } })
copyFileSync(join(ROOT, 'home/index.html'), join(OUT, 'index.html'))
console.log(`build-home: home.js ${(statSync(join(OUT, 'home.js')).size / 1024).toFixed(0)} KB`)
