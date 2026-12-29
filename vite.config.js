import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { responsiveImages } from './scripts/responsive-images.mjs'
import { fileURLToPath } from 'node:url'
import { existsSync, readdirSync, statSync } from 'node:fs'

const entries = { production: './index.html', pages: './index.html' }
const outDirs = { production: 'dist', pages: 'dist' }
const sealedFile = fileURLToPath(new URL('./src/app/lib/sealed-case-studies.json', import.meta.url))
const protectedSource = fileURLToPath(new URL('./src/protected/', import.meta.url))

function checkSealed() {
  if (!existsSync(sealedFile)) throw new Error('The password-protected case study is not sealed. Add CASE_STUDY_PASSWORD to .env.local and run npm run seal.')
  if (!existsSync(protectedSource)) return
  const sealedAt = statSync(sealedFile).mtimeMs
  if (readdirSync(protectedSource, { recursive: true }).some((file) => statSync(protectedSource + file).mtimeMs > sealedAt)) {
    console.warn('src/protected changed after the last seal. Run npm run seal to include the update.')
  }
}

// The hosted build loads assets separately, so fetch the display font and (for the home page) the hero photographs
// with the HTML; the first render then matches the single-file build instead of flashing fallback type or an empty frame.
function preloadCritical() {
  return {
    name: 'preload-critical',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(_html, { bundle }) {
        const files = Object.keys(bundle ?? {})
        const asset = (pattern) => {
          const file = files.find((name) => pattern.test(name))
          if (!file) throw new Error(`No build asset matches ${pattern}; update preloadCritical in vite.config.js.`)
          return `./${file}`
        }
        // The home photo also supplies its wall mask.
        const hero = JSON.stringify([
          ['image', asset(/asmit-user-[\w-]+\.jpg$/)],
          ['image', asset(/asmit-cutout-[\w-]+\.webp$/)],
        ])
        return [
          { tag: 'link', attrs: { rel: 'preload', href: asset(/mona-sans-latin-wdth-normal-[\w-]+\.woff2$/), as: 'font', type: 'font/woff2', crossorigin: true }, injectTo: 'head' },
          // Mirrors parseRoute in src/app/lib/routes.js: these hashes open a page without the hero.
          { tag: 'script', children: `if (!/^#(?:work|about|resume)(?:\\/|$)|^#exhibition\\/(?:hello|vr)$/.test(location.hash)) for (const [as, href] of ${hero}) document.head.append(Object.assign(document.createElement('link'), { rel: 'preload', as, href }))`, injectTo: 'head' },
        ]
      },
    },
  }
}

export default defineConfig(({ command, mode }) => {
  // Keep large media out of the HTML on all hosts. Only inline for explicit offline exports.
  const singleFile = mode === 'singlefile'
  if (command === 'build') checkSealed()
  return {
    base: mode === 'pages' ? './' : '/',
    publicDir: 'public',
    plugins: [responsiveImages(singleFile), react(), tailwindcss(), singleFile ? viteSingleFile() : preloadCritical()],
    resolve: {
      alias: [{ find: /^@\//, replacement: fileURLToPath(new URL('./src/app/', import.meta.url)) }],
    },
    build: {
      assetsInlineLimit: singleFile ? 10000000 : undefined,
      outDir: outDirs[mode] ?? outDirs.production,
      rollupOptions: { input: fileURLToPath(new URL(entries[mode] ?? entries.production, import.meta.url)) },
    },
    server: { host: '127.0.0.1' },
  }
})
