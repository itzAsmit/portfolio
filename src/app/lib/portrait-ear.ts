import { atlasSize, cellSize, columns } from './portrait-grid.js'

// Distance to the nearest contour, in eighths of a drawing pixel.
// A row can cross the lobe, open space and the jaw. A single x per row
// would bridge that gap and make a triangular flap when the head turns.
export function traceEarDistances(rgba: Uint8ClampedArray, width: number, height: number) {
  const step = width + 2
  const distances = new Uint8Array(step * (height + 2)).fill(127)
  const field = new Uint8Array(width * height)
  for (let y = 0; y < height; y++) {
    for (let x = 0, i = y * width; x < width; x++, i++) {
      const a = rgba[4 * i + 3]
      const inside = a >= 128
      const edge = (x > 0 && (rgba[4 * i - 1] >= 128) !== inside)
        || (x < width - 1 && (rgba[4 * i + 7] >= 128) !== inside)
        || (y > 0 && (rgba[4 * (i - width) + 3] >= 128) !== inside)
        || (y < height - 1 && (rgba[4 * (i + width) + 3] >= 128) !== inside)
      // Only seed true crossings. Faint hatching inside the portrait
      // shouldn't turn into an outline of its own.
      if (edge) distances[(y + 1) * step + x + 1] = Math.round(Math.abs(a / 255 - .5) * 8)
    }
  }

  // Two chamfer passes. The one-pixel border keeps neighbouring drawings
  // independent and 11 is the rounded length of a diagonal step.
  for (const dir of [1, -1]) {
    const dy = step * dir
    for (let row = 0; row < height; row++) {
      const y = dir > 0 ? row + 1 : height - row
      let k = y * step + (dir > 0 ? 1 : width)
      for (let x = 0; x < width; x++, k += dir) {
        distances[k] = Math.min(distances[k], distances[k - dir] + 8,
          distances[k - dy] + 8, distances[k - dy - 1] + 11, distances[k - dy + 1] + 11)
      }
    }
  }
  for (let i = 0; i < field.length; i++) {
    const d = distances[i + step + 1 + 2 * Math.floor(i / width)]
    field[i] = 128 + (rgba[4 * i + 3] >= 128 ? d : -d)
  }
  return field
}

export function createEarAtlas(ctx: CanvasRenderingContext2D) {
  const field = new Uint8Array(atlasSize ** 2).fill(255)
  const width = 100, height = 158
  for (let view = 0; view < columns ** 2; view++) {
    const y = Math.floor(view / columns) * cellSize + 105
    for (const offset of [0, cellSize - width]) {
      const x = (view % columns) * cellSize + offset
      const strip = ctx.getImageData(x, y, width, height)
      const edge = traceEarDistances(strip.data, width, height)
      for (let row = 0; row < height; row++) {
        field.set(edge.subarray(row * width, (row + 1) * width), (y + row) * atlasSize + x)
      }
    }
  }
  return field
}
