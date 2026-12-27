import { cellSize, cropX, collarTop, easeBlend, frameSize, frontCrop, jacketStart, neckEnd, profileDetail } from './portrait-grid.js'
import { collarOffset, faceOffset, neckOffset, stride, type PortraitFrame } from './portrait-mesh'

// Pack premultiplied graphite and coverage into separate 16-bit lanes.
// That leaves eight fractional bits in each lane for bilinear filtering.
export function packGraphite(data: Uint8ClampedArray, texture = new Uint32Array(data.length / 4),
  offset = 0, width = data.length / 4, stride = width) {
  let i = 0
  while (i < data.length) {
    for (let x = 0; x < width; x++, i += 4) {
      const alpha = data[i + 3]
      texture[offset + x] = (alpha << 16) | Math.round(data[i] * alpha / 255)
    }
    offset += stride
  }
  return texture
}

function sample(texture: Uint32Array, width: number, vertices: Float32Array, offset: number,
  a: number, b: number, c: number, h: number, j: number, k: number, shift = 0) {
  const u = shift + h * vertices[a + offset] + j * vertices[b + offset] + k * vertices[c + offset]
  const v = h * vertices[a + offset + 1] + j * vertices[b + offset + 1] + k * vertices[c + offset + 1]
  // Nearest subtexel, so an exact texel centre stays still under small
  // rounding errors in the moving mesh's barycentric coordinates.
  const x = (u * 16 - 7.5) | 0, y = (v * 16 - 7.5) | 0
  const index = (y >> 4) * width + (x >> 4)
  const fx = x & 15, fy = y & 15
  const top = texture[index] * (16 - fx) + texture[index + 1] * fx
  const bottom = texture[index + width] * (16 - fx) + texture[index + width + 1] * fx
  return ((top * (16 - fy) + bottom * fy + 0x800080) >>> 8) & 0xff00ff
}

// Read the two neighbouring elevations at the same mesh location.
function edgeAt(field: Uint8Array, width: number, vertices: Float32Array, offset: number,
  a: number, b: number, c: number, h: number, j: number, k: number, pitch: number) {
  let d = 0
  for (let row = 0; row < 2; row++, offset += 4) {
    const u = h * vertices[a + offset] + j * vertices[b + offset] + k * vertices[c + offset] - .5
    const v = h * vertices[a + offset + 1] + j * vertices[b + offset + 1] + k * vertices[c + offset + 1] - .5
    const x = Math.floor(u), y = Math.floor(v), i = y * width + x
    const top = field[i] + (u - x) * (field[i + 1] - field[i])
    const bottom = field[i + width] + (u - x) * (field[i + width + 1] - field[i + width])
    d += (row === 0 ? 1 - pitch : pitch) * (top + (v - y) * (bottom - top))
  }
  return (d - 128) / 8
}

export function rasterize(texture: Uint32Array, width: number, pixels: ImageData, vertices: Float32Array,
  indices: Uint16Array, yawMix: number, pitchMix: number, front: Uint32Array, gain: number,
  turn: PortraitFrame['turn'], contours?: Uint8Array) {
  const scale = pixels.width / frameSize
  const jacketRow = Math.round((collarTop - 3) * scale)
  const fixedRow = Math.round(jacketStart * scale)
  const out = pixels.data
  out.fill(0)
  for (let n = 0; n < indices.length; n += 3) {
    const a = indices[n] * stride, b = indices[n + 1] * stride, c = indices[n + 2] * stride
    const x0 = vertices[a] * scale - .5, y0 = vertices[a + 1] * scale - .5
    const x1 = vertices[b] * scale - .5, y1 = vertices[b + 1] * scale - .5
    const x2 = vertices[c] * scale - .5, y2 = vertices[c + 1] * scale - .5
    const dx = x1 - x0, dy = y1 - y0, ex = x2 - x0, ey = y2 - y0
    const inverse = 1 / (dx * ey - dy * ex)
    const top = Math.max(0, Math.ceil(Math.min(y0, y1, y2)))
    const bottom = Math.min(pixels.height - 1, Math.floor(Math.max(y0, y1, y2)))
    const left = Math.max(0, Math.ceil(Math.min(x0, x1, x2)))
    const right = Math.min(pixels.width - 1, Math.floor(Math.max(x0, x1, x2)))
    // Barycentric coordinates advance linearly across each scanline.
    const dj = ey * inverse, dk = -dy * inverse
    for (let y = top; y <= bottom; y++) {
      let i = 4 * (y * pixels.width + left)
      let j = (ey * (left - x0) - ex * (y - y0)) * inverse
      let k = (dx * (y - y0) - dy * (left - x0)) * inverse
      for (let x = left; x <= right; x++, i += 4, j += dj, k += dk) {
        const h = 1 - j - k
        if (j < -1e-6 || k < -1e-6 || h < -1e-6) continue
        const hair = h * vertices[a + 12] + j * vertices[b + 12] + k * vertices[c + 12]
        const rear = h * vertices[a + 15] + j * vertices[b + 15] + k * vertices[c + 15]
        const face = y >= fixedRow ? 0 : 1 - hair - rear
        // Keep the four face views and two hair samples explicit. This removes
        // corner selection and UV offset calculations from the inner loop.
        const leftFace = face * (1 - yawMix), rightFace = face * yawMix
        const w0 = leftFace * (1 - pitchMix), w1 = rightFace * (1 - pitchMix)
        const w2 = leftFace * pitchMix, w3 = rightFace * pitchMix
        const p0 = w0 >= .00001 ? sample(texture, width, vertices, 2, a, b, c, h, j, k) : 0
        const p1 = w1 >= .00001 ? sample(texture, width, vertices, 4, a, b, c, h, j, k) : 0
        const p2 = w2 >= .00001 ? sample(texture, width, vertices, 6, a, b, c, h, j, k) : 0
        const p3 = w3 >= .00001 ? sample(texture, width, vertices, 8, a, b, c, h, j, k) : 0
        const p4 = hair >= .00001 ? sample(texture, width, vertices, 10, a, b, c, h, j, k) : 0
        const p5 = rear >= .00001 ? sample(texture, width, vertices, 13, a, b, c, h, j, k) : 0
        let alpha = w0 * (p0 >>> 16) + w1 * (p1 >>> 16) + w2 * (p2 >>> 16) + w3 * (p3 >>> 16) +
          hair * (p4 >>> 16) + rear * (p5 >>> 16)
        let ink = w0 * (p0 & 255) + w1 * (p1 & 255) + w2 * (p2 & 255) + w3 * (p3 & 255) +
          hair * (p4 & 255) + rear * (p5 & 255)
        const skin = h * vertices[a + faceOffset + 2] + j * vertices[b + faceOffset + 2] + k * vertices[c + faceOffset + 2]
        if (skin > 0) {
          const detail = sample(front, frameSize, vertices, faceOffset, a, b, c, h, j, k)
          alpha += skin * ((detail >>> 16) - alpha)
          ink += skin * ((detail & 255) - ink)
        }
        let earCoverage = 0
        const earMask = h * vertices[a + faceOffset + 3] + j * vertices[b + faceOffset + 3] + k * vertices[c + faceOffset + 3]
        if (contours && Math.abs(earMask) * turn.strength > .001) {
          const side = Math.sign(earMask)
          const shallow = turn.side > 0 ? 2 : 4
          const deep = 6 - shallow
          const da = edgeAt(contours, width, vertices, shallow, a, b, c, h, j, k, pitchMix)
          const db = edgeAt(contours, width, vertices, deep, a, b, c, h, j, k, pitchMix)
          const far = turn.scale >= 0 && side === turn.side
          const v = Math.min(1, Math.abs((h * vertices[a + faceOffset + 1] + j * vertices[b + faceOffset + 1]
            + k * vertices[c + faceOffset + 1] - 181) / 32))
          const tuck = far ? turn.t * (1 - turn.t) * easeBlend((v - .32) / .64) : 0
          const d = da + (turn.t + tuck) * (db - da)
          earCoverage = Math.abs(earMask) * turn.strength
          const coverage = 255 * easeBlend(.5 + d / 1.8)
          let tone = ink / Math.max(2.55, alpha)
          if (far && coverage) {
            const x0 = h * vertices[a + shallow] + j * vertices[b + shallow] + k * vertices[c + shallow]
            const x1 = h * vertices[a + shallow + 4] + j * vertices[b + shallow + 4] + k * vertices[c + shallow + 4]
            const local = (x0 + (x1 - x0) * pitchMix) % cellSize + cropX
            const root = side < 0 ? 130 : 291
            const rim = Math.min(16, Math.max(1, side * (local - root) + da))
            const extent = Math.max(0, rim * turn.scale - 9 * v * v * (1 - turn.scale))
            // Match the temple protection in projectEar, including on a nod.
            const belowEye = (y + .5) / scale - turn.eyeLine
            const temple = (1 - easeBlend((belowEye - 6) / 15)) * easeBlend((d - 1.5) / 3)
            const band = (1 - temple) * easeBlend((side * (local - root) + 12) / 8)
              * easeBlend(turn.t / .24) * easeBlend((1 - turn.t) / .17)
            if (band) {
              // Filter the last thin sliver across a drawing pixel at 1x.
              const taps = extent > 0 && d < extent + 1 ? 5 : 1
              let projected = 0, opacity = 0
              for (let tap = 0; tap < taps; tap++) {
                const depth = Math.max(0, d + (tap + .5) / taps - .5)
                const shade = easeBlend(depth + 1 - extent)
                const ds = side * (da - Math.max(.65, depth / Math.max(.42, turn.scale)))
                const dd = side * (db - Math.max(.65, depth))
                const p = sample(texture, width, vertices, shallow, a, b, c, h, j, k, ds)
                const q = sample(texture, width, vertices, shallow + 4, a, b, c, h, j, k, ds)
                const r = sample(texture, width, vertices, deep, a, b, c, h, j, k, dd)
                const s = sample(texture, width, vertices, deep + 4, a, b, c, h, j, k, dd)
                const w = (1 - shade) * (1 - pitchMix), u = (1 - shade) * pitchMix
                const z = shade * (1 - pitchMix), f = shade * pitchMix
                opacity += w * (p >>> 16) + u * (q >>> 16) + z * (r >>> 16) + f * (s >>> 16)
                projected += w * (p & 255) + u * (q & 255) + z * (r & 255) + f * (s & 255)
              }
              const mix = band * easeBlend((opacity / (taps * 255) - .04) / .46)
              tone = (ink + mix * (projected / taps - ink)) / Math.max(2.55, alpha + mix * (opacity / taps - alpha))
            }
          }
          alpha += earCoverage * (coverage - alpha)
          ink += earCoverage * (tone * coverage - ink)
        }
        if (y >= jacketRow) {
          const t = h * vertices[a + collarOffset] + j * vertices[b + collarOffset] + k * vertices[c + collarOffset]
          const pixel = front[i >> 2]
          // Composite the stationary collar strictly by collar coverage, matching WebGL.
          const visible = 1 - t * (pixel >>> 16) / 255
          alpha = visible * alpha + t * (pixel >>> 16)
          ink = visible * ink + t * (pixel & 255)
          const neck = h * vertices[a + neckOffset + 2] + j * vertices[b + neckOffset + 2] + k * vertices[c + neckOffset + 2]
          if (neck > 0) {
            const detail = sample(front, frameSize, vertices, neckOffset, a, b, c, h, j, k)
            const shade = h * vertices[a + neckOffset + 3] + j * vertices[b + neckOffset + 3] + k * vertices[c + neckOffset + 3]
            alpha += neck * ((detail >>> 16) - alpha)
            ink += neck * ((detail & 255) * shade - ink)
          }
        }
        // The fallback has one sample per pixel, so keep a natural graphite
        // transition without painting a dark pen border.
        let coverage = alpha
        if (alpha > 0 && alpha < 255 && y >= 4 && y < 258) {
          const band = easeBlend((y - 4) / 34) * (.75 + .25 * easeBlend((y - 55) / 50)) * easeBlend((258 - y) / 16)
          // The projected ear already has a one-pixel antialiased edge.
          // Sharpening that coverage a second time makes a moving rim flicker.
          const detail = gain * easeBlend((y - 69) / 33) * easeBlend((254 - y) / 25)
          const sharp = alpha + band * (255 * easeBlend((alpha / 255 - .22) / .56) - alpha)
          const outline = sharp + Math.min(1, detail) * (255 * easeBlend((sharp / 255 - .24) / .52) - sharp)
          coverage += (1 - earCoverage) * (outline - alpha)
          ink *= 1 - .06 * band * (1 - alpha / 255)
        }
        out[i + 3] = coverage
        if (alpha > 0) out[i] = out[i + 1] = out[i + 2] = ink * 255 / alpha
      }
    }
  }
}

// At 1x resolution use the already mixed pixels for the detail pass. Keep
// the neighbourhood immutable so a stroke can't sharpen the next one.
function resolveStrokes(pixels: ImageData, source: Uint8ClampedArray, gain: number) {
  if (!gain) return
  const { data, width } = pixels
  const stride = 4 * width
  source.set(data.subarray(0, source.length))
  const offsets = [-stride - 4, -stride + 4, stride - 4, stride + 4]
  for (let y = 70; y < 254; y++) {
    const strength = gain * easeBlend((y - 69) / 33) * easeBlend((254 - y) / 25)
    for (const side of [-1, 1]) {
      let x = side < 0 ? 1 : width - 2
      while (side * (x - width / 2) > 0 && source[y * stride + 4 * x + 3] < 8) x -= side
      for (let j = 0; j < 24; j++, x -= side) {
        const i = y * stride + 4 * x, alpha = source[i + 3] / 255
        if (!alpha) continue
        let ink = 0, coverage = 0
        for (const delta of offsets) {
          const a = source[i + delta + 3]
          ink += source[i + delta] * a
          coverage += a
        }
        const amount = strength * easeBlend((24 - j) / 13)
        const contrast = source[i] - ink / Math.max(1, coverage)
        data[i] = data[i + 1] = data[i + 2] = source[i] + .55 * amount * Math.max(-18, Math.min(15, contrast))
      }
    }
  }
}

export function createPortrait2D(canvas: HTMLCanvasElement, atlas: CanvasRenderingContext2D,
  still: HTMLImageElement, contours?: Uint8Array) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  const { width, height } = atlas.canvas
  const texture = packGraphite(atlas.getImageData(0, 0, width, height).data)
  // The collar and shoulders below the moving grid are the same in every
  // view. Draw that part once, then update just the head and neck.
  canvas.width = canvas.height = frameSize
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(still, frontCrop.left, 0, frontCrop.width, frontCrop.height, 0, 0, frameSize, frameSize)
  const front = packGraphite(ctx.getImageData(0, 0, frameSize, frameSize).data)
  const pixels = ctx.createImageData(frameSize, neckEnd)
  const scratch = new Uint8ClampedArray(255 * frameSize * 4)
  return {
    updateEyes(x: number, y: number, patch: ImageData) {
      packGraphite(patch.data, texture, y * width + x, patch.width, width)
    },
    draw({ vertices, indices, yawMix, pitchMix, views, turn }: PortraitFrame, _screenLeft = 0, _screenRight = 0) {
      const gain = profileDetail(views[0], yawMix, pitchMix)
      rasterize(texture, width, pixels, vertices, indices, yawMix, pitchMix, front, gain, turn, contours)
      resolveStrokes(pixels, scratch, gain)
      ctx.putImageData(pixels, 0, 0)
    },
    dispose() { ctx.clearRect(0, 0, canvas.width, canvas.height) },
  }
}
