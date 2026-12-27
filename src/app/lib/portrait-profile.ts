import { outerLid } from './portrait-eyes'
import { cellSize, centerView, chinStart, collarTop, columns, cropX, easeBlend, eyeLineAtPitch, packedRow, viewPose } from './portrait-grid.js'

const aboveEye = 39
const unpackRow = (y: number) => y + .5 * Math.max(0, y - chinStart)

// Trace the silhouette from the outside in. At two thirds of a turn there
// is a ledge from the lobe, so widen the filter below the eye in those views.
function traceEdge(strip: ImageData, side: number, radius: number, threshold = 128, smoothJaw = false) {
  const { data, width, height } = strip
  const edge = new Float32Array(height)
  for (let row = 0; row < height; row++) {
    const start = (row * width + (side < 0 ? 0 : width - 1)) * 4
    let x = 0
    while (x < width && data[start - 4 * side * x + 3] < threshold) x++
    const alpha = start - 4 * side * x + 3
    edge[row] = x > 0 && x < width - 1
      ? x + 2 - (data[alpha - 4] + data[alpha] + data[alpha + 4]) / 255 : x
  }
  return smoothTrace(edge, radius, smoothJaw)
}

function smoothTrace(edge: Float32Array, radius: number, smoothJaw = false) {
  const height = edge.length
  return edge.map((x, row) => {
    const span = smoothJaw ? Math.max(radius, Math.min(21, row - aboveEye - 3)) : radius
    const r = Math.min(row, height - 1 - row, span)
    let sum = x * (r + 1)
    for (let k = 1; k <= r; k++) sum += (edge[row - k] + edge[row + k]) * (r + 1 - k)
    return sum / (r + 1) ** 2
  })
}

// Both raised jaws include a translucent copy of the lit neck.
// Follow the darker underside of the chin until it meets the actual
// neck at the collar opening. Keep the shadow attached as the chin lifts.
function traceRaisedJaw(ctx: CanvasRenderingContext2D, view: number, side: number) {
  const top = chinStart, width = 64
  const left = side < 0 ? 96 : 258
  const x = view % columns * cellSize + left - cropX
  const y = Math.floor(view / columns) * cellSize + top
  const strip = ctx.getImageData(x, y, width, Math.ceil(packedRow(collarTop + 12)) - top)
  const { data } = strip
  const source = data.slice()
  const outer = traceEdge(strip, side, 2)
  // Match the neck to the inside of the stationary collar on each side.
  const neck = side < 0 ? 152 - left : left + width - 273
  const index = (row: number, j: number) => 4 * (row * width + (side < 0 ? j : width - 1 - j))
  const jaw = outer.map((edge, row) => {
    const end = Math.min(neck, edge + 11)
    for (let j = Math.floor(edge); j < end; j++) {
      const p = index(row, j)
      if (source[p + 3] > 210 && source[p] + source[p - 4 * side] < 232) return j
    }
    return end
  })
  smoothTrace(jaw, 3).forEach((edge, row) => {
    const v = unpackRow(top + row)
    const mix = easeBlend((v - 230) / 12) * easeBlend((collarTop + 10 - v) / 6)
    const cut = outer[row] + mix * Math.max(0, edge - outer[row])
    const insideTone = sampleGraphite(source, width, side, Math.min(width - 2, cut + 3), row)
    for (let j = Math.max(0, Math.floor(outer[row]) - 6); j < Math.min(width, cut + 6); j++) {
      const p = index(row, j)
      const d = j + .5 - cut
      const weight = mix * easeBlend((6 - d) / 5)
      if (!weight) continue
      data[p + 3] += weight * (255 * easeBlend(.5 + d / 1.6) - data[p + 3])
      const targetTone = Math.min(source[p], insideTone * (.85 + .15 * easeBlend(d / 3)))
      data[p] = data[p + 1] = data[p + 2] = data[p] + weight * (targetTone - data[p])
    }
  })
  ctx.putImageData(strip, x, y)
}

// Sample between pencil strokes without rounding to a whole pixel. The
// horizontal coordinate runs inward from the outer edge on either side.
function sampleGraphite(source: Uint8ClampedArray, width: number, side: number, u: number, v: number) {
  const x = Math.max(1, Math.min(width - 2, Math.floor(u))), fx = Math.max(0, Math.min(1, u - x))
  const y = Math.floor(v), fy = v - y
  const k = (y * width + (side < 0 ? x : width - 1 - x)) * 4
  const next = v === y ? k : k + 4 * width
  const a = source[k] + fx * (source[k - 4 * side] - source[k])
  const b = source[next] + fx * (source[next - 4 * side] - source[next])
  return a + fy * (b - a)
}

// Clean fuzzy semi-transparent outer paper fringe along the silhouette without
// carving into the temples, overwriting hair tapers, or drawing a pen rim.
// Both two-thirds downward drawings retain a crease where the ear used to be.
function cleanProfile(ctx: CanvasRenderingContext2D, view: number, eyeLine: number, offset: number) {
  const side = Math.sign(offset), angle = Math.abs(offset)
  const top = Math.floor(eyeLine - aboveEye)
  const bottom = Math.max(250, eyeLine + 86)
  const height = Math.ceil(packedRow(bottom)) - top
  const width = 96
  const left = side < 0 ? 14 : cellSize - 14 - width
  const x = (view % columns) * cellSize + left
  const y = Math.floor(view / columns) * cellSize + top
  const strip = ctx.getImageData(x, y, width, height)
  const { data } = strip
  const source = data.slice()
  const curve = traceEdge(strip, side, angle === 3 ? 6 : 5, angle === 3 ? 132 : 148, angle === 2)
  const step = -4 * side
  const lid = outerLid(view, side)
  const outside = cropX + left + (side < 0 ? 0 : width - 1)
  const lidStart = side * (outside - lid.x)
  const downEar = angle === 2 ? easeBlend((eyeLine - eyeLineAtPitch(1 / 3)) / 15) : 0
  for (let row = 0; row < height; row++) {
    const v = unpackRow(top + row)
    const dy = v - eyeLine
    const at = Math.floor(curve[row])
    if (at < 6 || at >= width - 14) continue
    const edge = (row * width + (side < 0 ? at : width - 1 - at)) * 4
    const lidBand = easeBlend((v - lid.upper + 12) / 7) * easeBlend((lid.lower + 11 - v) / 7)
    const topFade = angle === 1 ? easeBlend((top + row - 191) / 19) : easeBlend((dy + 28) / 14)
    const strength = (angle === 1 ? .76 : .94) * topFade * easeBlend((bottom - v) / 17)
    if (!strength) continue

    const insideTone = sampleGraphite(source, width, side, curve[row] + 2.5, row)
    const ear = downEar * easeBlend((dy + 19) / 10) * easeBlend((57 - dy) / 18)
    const cheekTone = ear ? Math.max(insideTone, sampleGraphite(source, width, side, curve[row] + 7, row)) : insideTone
    const maxJ = ear ? 7.5 : 4
    for (let j = -7; j < maxJ; j++) {
      const distance = at + j + .5 - curve[row]
      const p = edge + j * step
      const protect = lidBand * easeBlend((at + j - lidStart + 2) / 2)
      const weight = strength * (1 - protect) * easeBlend((3.5 - distance) / 3)
      if (weight) {
        data[p + 3] += weight * (255 * easeBlend(.5 + distance / 2.2) - data[p + 3])
      }
      if (ear && distance > .5 && distance < 7) {
        const earWeight = ear * (1 - protect) * easeBlend((7 - distance) / 2.5) * easeBlend((distance - .5) / 1.5)
        if (source[p] < cheekTone - 6) {
          data[p] = data[p + 1] = data[p + 2] = data[p] + earWeight * (cheekTone - data[p])
        }
      } else if (weight && distance > -1 && distance < 2.5 && source[p] > insideTone + 14) {
        const ink = insideTone + .45 * (source[p] - insideTone)
        data[p] = data[p + 1] = data[p + 2] = data[p] + weight * (ink - data[p])
      }
    }
  }
  ctx.putImageData(strip, x, y)
}

// Trim cloudy semi-transparent hair and neck haze along the near-ear nape
// edge in the shallow turn cells without shifting the outline toward the deep cell.
function cleanNapeEdge(ctx: CanvasRenderingContext2D, view: number, side: number) {
  const top = 140, width = 84, height = 112
  const left = side < 0 ? 12 : cellSize - 12 - width
  const x = (view % columns) * cellSize + left
  const y = Math.floor(view / columns) * cellSize + top
  const strip = ctx.getImageData(x, y, width, height)
  const { data } = strip
  const source = data.slice()
  const curve = traceEdge(strip, side, 4, 185)
  const step = -4 * side
  for (let row = 0; row < height; row++) {
    const v = unpackRow(top + row)
    const strength = easeBlend((v - 144) / 14) * easeBlend((250 - v) / 14)
    if (!strength) continue
    const at = Math.floor(curve[row])
    if (at < 6 || at >= width - 10) continue
    const edge = (row * width + (side < 0 ? at : width - 1 - at)) * 4
    const insideTone = sampleGraphite(source, width, side, curve[row] + 3, row)
    for (let j = -8; j < 4; j++) {
      const dist = at + j + .5 - curve[row]
      const k = edge + j * step
      const w = strength * easeBlend((3.5 - dist) / 3)
      if (!w) continue
      data[k + 3] += w * (255 * easeBlend(.5 + dist / 1.8) - data[k + 3])
      if (dist > -1 && dist < 3 && source[k] > insideTone + 10) {
        data[k] = data[k + 1] = data[k + 2] = data[k] + w * (insideTone + .25 * (source[k] - insideTone) - data[k])
      }
    }
  }
  ctx.putImageData(strip, x, y)
}

// In the two intermediate right-facing drawings the light outer fold sits
// inside a second, grey outline. Register the fold to the silhouette before
// interpolating the views. Keep the alpha, inner ear and sideburn fixed.
function alignEarRim(ctx: CanvasRenderingContext2D, view: number, pitch: number, deep: boolean) {
  const top = 135, width = 84
  const x = view % columns * cellSize + 12
  const y = Math.floor(view / columns) * cellSize + top
  const strip = ctx.getImageData(x, y, width, 101)
  const { data } = strip
  const source = data.slice()
  const edge = traceEdge(strip, -1, 3)
  const tilt = Math.max(0, -pitch)
  const rimTop = (deep ? 156 : 153) + 17 * tilt + 5 * Math.max(0, pitch)
  const lobe = 210 + 8 * Math.abs(pitch)
  const shift = (deep ? 6.5 : 3.8) * (1 - .8 * easeBlend((pitch - .3) / .7))
  for (let row = 0; row < edge.length; row++) {
    const v = top + row
    const weight = easeBlend((v - rimTop + 7) / 11) * easeBlend((lobe + 8 - v) / 10)
    if (!weight) continue
    for (let col = Math.floor(edge[row]); col < Math.min(edge[row] + 21, width); col++) {
      const i = (row * width + col) * 4
      if (!source[i + 3]) continue
      const amount = weight * easeBlend((edge[row] + 21 - col) / 17)
      const u = col + shift * amount
      const h = row - 2 * amount * easeBlend((v - lobe + 10) / 10)
      data[i] = data[i + 1] = data[i + 2] = sampleGraphite(source, width, -1, u, h)
    }
  }
  ctx.putImageData(strip, x, y)
}

export function prepareProfiles(ctx: CanvasRenderingContext2D) {
  const turns = [-3, -2, -1, 1, 2, 3]
  for (let center = centerView % columns; center < columns * columns; center += columns) {
    const { pitch } = viewPose(center)
    const eyeLine = eyeLineAtPitch(pitch)
    for (const offset of turns) {
      cleanProfile(ctx, center + offset, eyeLine, offset)
      if (pitch < 0) traceRaisedJaw(ctx, center + offset, Math.sign(offset))
    }
    if (pitch <= 0) {
      cleanNapeEdge(ctx, center + 1, -1)
      cleanNapeEdge(ctx, center - 1, 1)
    }
    alignEarRim(ctx, center + 1, pitch, false)
    alignEarRim(ctx, center + 2, pitch, true)
  }
}
