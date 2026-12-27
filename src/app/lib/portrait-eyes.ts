import { cellSize, columns, cropX, downLeftView, easeBlend, leftView } from './portrait-grid.js'

// Lids in full portrait coordinates, from upper left to lower right. The ends
// of the lashes and the height of each lid differ with foreshortening.
type Eye = [left: number, leftY: number, right: number, rightY: number, upper: number, lower: number, iris: number]
const lids: [Eye, Eye][] = [
  [[134,134.3,158,130.2,125.3,133.3,143.7],[191,129.1,224,131.9,121,129,204.6]],
  [[140,134.1,168,130.7,124.8,132.9,151.3],[202,129.6,236,132.1,121.6,129.4,216.9]],
  [[149,133.3,179,131.4,124.4,132.4,161.7],[214,130.4,248,131.8,122.5,129.7,229.2]],
  [[159,133,192,132,124,132,174],[226,131,259,132,123,130,241]],
  [[173,132.6,208,131.3,123.4,131.3,190.5],[241,130.1,271,132,122.9,130.2,256.7]],
  [[188,132.3,223,130.7,122.7,130.7,207.5],[255,129.2,282,132.2,122.5,130.2,270.3]],
  [[203,132,237,130.1,122,130,224.3],[269,128.2,290,132.3,122.3,130.3,281.3]],
  [[129,140.8,155,135.8,131.4,139.1,139.3],[186,134.5,219,136.6,127.1,134.9,199.4]],
  [[137,140.3,166,136.2,130.8,138.6,148.5],[199,134.9,233,136.9,127.6,135.3,213.5]],
  [[147,139.1,178,136.7,130.2,138.1,160.5],[212,135.6,247,137,128.4,135.5,227.7]],
  [[159,138.5,192,137.2,129.7,137.6,174.4],[226,136.2,259,137.5,129,136,241.3]],
  [[175,137.8,210,136.4,128.9,136.8,192.7],[243,135.6,274,138.7,128.8,136,258.7]],
  [[191,137.3,227,135.7,128.2,136.1,211.7],[258,135,287,140.2,128.4,135.9,274]],
  [[209,136.8,243,135.1,127.5,135.4,230.4],[274,134.4,296,140,128.2,135.9,286.6]],
  [[125,147.9,152,142.7,138.9,146.6,135.1],[181,141.8,215,141.7,134.9,142.3,193.9]],
  [[133,147.1,165,143,138.3,145.9,145.7],[196,141.9,231,142.3,135.3,142.6,209.8]],
  [[144,145.6,178,143.4,137.6,145.3,159.2],[211,142.3,246,143.1,135.8,143,226.1]],
  [[158,144.8,193,143.7,137,144.7,174.6],[226,142.7,260,143.9,136.4,143.5,241.7]],
  [[176,143.8,212,142.9,135.9,143.7,194.9],[245,142.4,278,145.9,136.1,143.4,260.7]],
  [[195,143.1,231,142.1,135.1,142.9,215.8],[262,142.2,294,148.3,135.8,143.1,277.7]],
  [[214,142.4,249,141.5,134.3,142.1,236.3],[279,141.9,302,148,135.7,143,292]],
  [[121,154.4,149,151.9,148.2,155.7,131],[177,150.5,211,148,144.2,151.2,188.9]],
  [[130,153.5,163,151.9,147.4,154.9,143.1],[193,150.5,228,148.7,144.4,151.5,206.6]],
  [[143,152.5,177,152,146.7,154.1,158],[209,150.7,245,149.9,144.8,151.9,224.6]],
  [[158,152,193,152,146,153.5,175],[226,151,260,151,145.5,152.5,242]],
  [[178,150.8,214,151,144.7,152.3,197.1],[246,151,281,151.7,145.2,152.3,262.6]],
  [[198,149.9,234,150.3,143.7,151.3,219.8],[265,151.2,298,152.5,144.9,151.9,281.2]],
  [[219,149.2,254,149.7,142.9,150.4,242.1],[283,151.2,307,152.6,144.9,151.9,297.1]],
  [[121,167.5,147,163.9,160.6,167.7,129.8],[175,162.3,209,160.3,157.6,163.9,186.9]],
  [[130,165.9,162,163.5,159.8,166.8,142.9],[192,162.1,227,160.6,157.6,163.9,205.5]],
  [[143,163.9,178,163.4,159,166.1,158.7],[210,162.2,245,161.3,157.7,164.1,224.6]],
  [[160,162.7,194,163.2,158.4,165.6,176.7],[227,162.6,261,162,158.2,164.6,243]],
  [[180,162.4,216,163,158.2,165.4,199],[248,163,282,162.1,158.4,164.8,264.2]],
  [[201,162.3,237,163,158.4,165.5,222],[268,163.8,298,162.4,158.6,165.1,283.2]],
  [[222,162.5,258,163.3,158.7,165.8,244.5],[286,164.6,309,163.9,159.2,165.6,299.6]],
  [[120,181,146,177.1,174.7,181.4,129.5],[173,175.4,206,173.8,172.4,177.9,185.6]],
  [[130,178.8,162,176.5,173.8,180.5,143.3],[191,175.1,226,173.6,172.1,177.7,204.9]],
  [[144,176.1,178,176.1,173.1,179.8,159.7],[210,175.2,245,173.7,172.1,177.7,224.8]],
  [[161,174.3,196,175.9,172.6,179.3,178.3],[229,175.5,263,174.1,172.3,178,244]],
  [[182,174.8,218,176.3,173.4,180.1,200.6],[250,176.5,281,174.6,173,178.7,265.3]],
  [[203,175.4,240,177,174.7,181.3,223.6],[270,177.8,297,175.3,173.9,179.7,284.5]],
  [[224,176.6,261,178.1,176.2,182.7,246.1],[288,179.2,311,177.3,175.2,181,301]],
  [[120,192.5,146,191.7,190.1,196.1,130.4],[173,190,205,188.1,188.5,193.5,185.4]],
  [[130,190.4,162,190.9,189.1,195.1,144.4],[192,189.6,225,187.4,188,193,205.2]],
  [[144,188.5,179,190.3,188.5,194.4,161.2],[211,189.7,245,187,187.9,192.8,225.4]],
  [[163,187,197,190,188,194,180],[230,190,264,187,188,193,245]],
  [[184,188.2,219,191.1,189.9,195.8,201.9],[252,191.4,282,188.8,189.1,194.1,266.2]],
  [[204,189.5,241,192.6,192.3,198,224.4],[272,193.2,297,190.7,190.7,195.7,285.2]],
  [[226,191.5,263,194.5,195,200.5,246.5],[290,195.3,312,192.9,192.6,197.6,301.6]]
]

// Eye corners on the source drawings, before the tilt of the packed views.
const originalLids: Record<number, [Eye, Eye]> = {
  [leftView]: [[122,153,150,151,147,154.5,132],[178,150,212,148,143.9,150.9,190]],
  [downLeftView]: [[121,190,147,190,188,194,131],[174,189,206,188,187.9,192.9,186.1]],
}

// Keep profile cleanup outside the eyelid, even when the eye is seen edge-on.
export function outerLid(view: number, side: number) {
  const [left, , right, , upper, lower] = lids[view][side < 0 ? 0 : 1]
  return { x: side < 0 ? left : right, upper, lower }
}

type Upload = (x: number, y: number, pixels: ImageData) => void

function vertical(data: Uint8ClampedArray, row: number, x: number, y: number) {
  const floor = Math.floor(y)
  const offset = floor * row + 4 * x
  return data[offset] + (data[offset + row] - data[offset]) * (y - floor)
}

// Cache the original pencil strokes once. Only the narrow strips containing
// the two eyes in the four active drawings ever need to change.
export function createPortraitEyes(read: (x: number, y: number, w: number, h: number) => ImageData, hasOriginals = true) {
  const strips = lids.map((packed, i) => {
    const pair = hasOriginals ? originalLids[i] ?? packed : packed
    const left = pair[0][0] - 3
    const top = Math.floor(Math.min(pair[0][4], pair[1][4])) - 10
    const x = i % columns * cellSize + left - cropX, y = Math.floor(i / columns) * cellSize + top
    const pixels = read(x, y, pair[1][2] + 4 - left, 32)
    const source = pixels.data.slice()
    const eyes = pair.map(([x0, y0, x1, y1, upper, lower, iris]) => {
      const width = x1 - x0
      const columns = Array.from({ length: width + 1 }, (_, j) => {
        const t = j / width
        const line = y0 + (y1 - y0) * t
        const arch = 4 * t * (1 - t)
        const mid = (y0 + y1) / 2
        return {
          upper: line + (upper - mid) * arch - top,
          lower: line + (lower - mid) * arch - top,
          edge: easeBlend(Math.min(j, width - j) / 4),
        }
      })
      return { columns, start: x0 - left, iris: iris - x0 }
    })
    return { x, y, pixels, source, eyes }
  })

  return (views: number[], dx: number, dy: number, closure: { screenLeft: number, screenRight: number }, upload: Upload) => {
    // The lower lid lifts into a wink more than it does in a relaxed blink.
    const lowerShare = closure.screenLeft !== closure.screenRight ? .32 : .14
    for (const view of views) {
      const { pixels, source, eyes, x, y } = strips[view]
      const row = pixels.width * 4
      for (const [index, { columns, start, iris }] of eyes.entries()) {
        const blink = index === 0 ? closure.screenLeft : closure.screenRight
        const width = columns.length - 1
        const shift = Math.max(-5, Math.min(5, dx)) * Math.min(1, width / 34)
        for (let j = 1; j < width; j++) {
          const { upper, lower, edge } = columns[j]
          const aperture = lower - upper
          const travel = blink * aperture
          const lift = Math.max(-1.25, Math.min(1.25, .56 * dy)) * (1 - blink) * edge
          const lash = upper + (1 - lowerShare) * travel + lift
          const rim = lower - lowerShare * travel
          const falloff = easeBlend((13 - Math.abs(j - iris - shift)) / 7) * edge
          const u = j - shift * falloff
          const sx = Math.max(0, Math.min(width - .001, u))
          const a = Math.floor(sx), fx = sx - a
          const srcTop = columns[a].upper * (1 - fx) + columns[a + 1].upper * fx
          const srcBottom = columns[a].lower * (1 - fx) + columns[a + 1].lower * fx
          for (let k = Math.floor(upper - 7); k <= lower + 4; k++) {
            const index = k * row + (start + j) * 4
            // Stretch the existing lid down over the iris. The lower lid
            // rises only slightly. The mesh handles the brow separately.
            const above = easeBlend((lash + 1.5 - k) / 2)
            const below = easeBlend((k - rim + 1.5) / 2)
            const lidY = k - (lash - upper) * easeBlend((k - upper + 7) / (7 + lash - upper))
            const rimY = k + (lower - rim) * easeBlend((lower + 4 - k) / (4 + lower - rim))
            const lidInk = vertical(source, row, start + j, lidY)
            const rimInk = vertical(source, row, start + j, rimY)
            // Keep the moving graphite iris and its tiny highlight behind
            // the lashes, including the partial opening during a blink.
            const sy = Math.max(srcTop, Math.min(srcBottom, k - dy * falloff))
            const l = vertical(source, row, start + a, sy)
            const r = vertical(source, row, start + a + 1, sy)
            const eye = l + (r - l) * fx
            const iris = eye + (rimInk - eye) * below
            const contact = easeBlend(1 - Math.abs(k - lash) / 1.7) * blink * edge
            const ink = (iris + (lidInk - iris) * above) * (1 - .58 * contact)
            pixels.data[index] = pixels.data[index + 1] = pixels.data[index + 2] = ink
          }
        }
      }
      upload(x, y, pixels)
    }
  }
}
