import { createHash } from 'node:crypto'
import { mkdir, readFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { basename, join } from 'node:path'
import sharp from 'sharp'

// Let Vite handle hashing, deployment base paths and single-file inlining.
export function responsiveImages(singleFile) {
  const dir = 'src/.responsive'
  return {
    name: 'responsive-images',
    enforce: 'pre',
    async load(id) {
      const fullSize = id.endsWith('?full-webp')
      if (!fullSize && !id.endsWith('?responsive')) return
      const file = id.slice(0, id.lastIndexOf('?'))
      this.addWatchFile(file)
      const input = await readFile(file)
      const { width, height } = await sharp(input).metadata()
      if (!width || !height) throw new Error(`Missing image dimensions for ${file}`)
      const poster = file.includes('/Designs/')
      const max = fullSize ? width : Math.min(width, poster ? 1600 : 2560)
      const options = { quality: 92, smartSubsample: true }
      const key = createHash('sha256').update(input).update(JSON.stringify(options))
        .update(sharp.versions.sharp).digest('hex').slice(0, 12)
      const sizes = poster ? [480, 768, 1120] : [640, 960, 1440, 1920]
      const widths = singleFile || fullSize ? [max] : [...sizes.filter(w => w < max * 0.9), max]
      const imports = []
      await mkdir(dir, { recursive: true })
      for (const w of widths) {
        const name = basename(file).replace(/\W+/g, '-') + `-${key}-${w}.webp`
        const out = join(dir, name)
        if (!existsSync(out)) {
          await sharp(input).resize({ width: w, withoutEnlargement: true }).webp(options).toFile(out)
        }
        imports.push(`import img${w} from "/${dir}/${name}"`)
      }
      if (fullSize) return imports[0] + `\nexport default img${max}`
      const candidates = widths.map(w => `img${w} + " ${w}w"`).join(', ')
      const srcSet = singleFile ? 'undefined' : `[${candidates}].join(", ")`
      return imports.join('\n') + `\nexport default {src: img${max}, thumbnail: img${widths[0]}, srcSet: ${srcSet}, aspectRatio: ${width / height}}`
    },
  }
}
