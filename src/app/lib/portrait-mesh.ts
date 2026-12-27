import { hairCoverage, scalpProjection } from './portrait-hair'
import { cellSize, collarTop, columns, cropX, downLeftView, earTurn, easeBlend, eyeLineAtPitch, frameSize, jacketStart, leftView, neckEnd, packedRow, viewCell, viewPose } from './portrait-grid.js'

// Position, four view UVs, two scalp samples, collar, face and neck.
export const stride = 25
export const collarOffset = 16, faceOffset = 17, neckOffset = 21
export type PortraitFrame = ReturnType<ReturnType<typeof createPortraitMesh>>
const side = 85
const verticesPerView = side * side
const coordinatesPerView = verticesPerView * 2
const pivotX = frameSize / 2, pivotY = 168
const turn = .61, up = -.24, down = .38
const collarCenter = 212

// The collar rises on either side of the neck. Keep its outline in jacket
// coordinates, but let the moving jaw occlude it during a downward turn.
function collarCoverage(x: number, y: number, belowJaw: number) {
  if (y <= collarTop - 3) return 0
  if (y >= jacketStart) return 1
  // Leave the neck opening clear above the V-neck so the front pose never
  // stamps onto a turned neck, then narrow inward along the collar folds.
  const base = easeBlend((y - 296) / 12)
  const open = 58.5 - 16.5 * easeBlend((y - 284) / 18)
  const rim = easeBlend((Math.abs(x - collarCenter) - open) / 4) * easeBlend((y - collarTop + 3) / 7)
  return base + (1 - base) * rim * belowJaw
}

// Keep the graphite on the same facial landmarks across view changes.
// Leave the lids, temples and silhouette to their own view-specific art.
function faceCoverage(x: number, y: number) {
  const width = Math.abs(x)
  const eye = easeBlend((Math.abs(width - 34) - 19) / 9)
  const lid = easeBlend((Math.abs(y - 149) - 9) / 10)
  const edge = easeBlend((67 - width) / 22)
  const chin = easeBlend((264 - .004 * width * width - y) / 13)
  return edge * chin * easeBlend((y - 70) / 32) * (eye + (1 - eye) * lid)
}

// Inverse-project a tapered neck. The upper rings turn with the skull,
// while the base of the throat and the two sides of the zipper stay put.
function projectNeck(out: Float32Array, i: number, x: number, y: number, belowJaw: number,
  yaw: number, pitch: number) {
  const offset = i + neckOffset
  out[offset] = x
  out[offset + 1] = y
  out[offset + 2] = 0
  out[offset + 3] = 1
  if (y < 255 || y >= neckEnd) return
  const base = easeBlend((neckEnd - y) / 87)
  const axis = collarCenter + (1 - base) * 4
  const u = (x - axis) / 61
  if (Math.abs(u) >= 1) return
  const z = Math.sqrt(1 - u * u)
  const angle = .36 * yaw * base
  const tilt = .16 * pitch * base
  const depth = u * Math.sin(angle) + z * Math.cos(angle)
  const sourceX = 61 * (u * Math.cos(angle) - z * Math.sin(angle))
  const sourceY = y - 61 * depth * Math.sin(tilt)
  // Keep both ends of the projection inside the V. A twist must never
  // bring a stroke of the jacket into the exposed part of the neck.
  const margin = 56 - Math.max(Math.abs(x - axis) + .91 * Math.max(0, y - 290),
    Math.abs(sourceX) + .91 * Math.max(0, sourceY - 290))
  const weight = easeBlend(margin / 15) * belowJaw * easeBlend((y - 262 - 15 * Math.max(0, pitch)) / 23)
  out[offset] = axis + sourceX
  out[offset + 1] = sourceY
  out[offset + 2] = weight * easeBlend((neckEnd - y) / 16)
  out[offset + 3] = 1 + .32 * (z - depth) - .11 * pitch * base * z
}

// Orthographic camera. Pitch in head space first, then turn the resulting
// depth toward the camera. The drawings show more of a nod than a lift.
function rotation(yaw: number, pitch: number) {
  const a = yaw * turn
  const b = pitch * ((down - up) + pitch * (down + up)) / 2
  return [
    Math.cos(a), -Math.sin(a) * Math.sin(b), Math.sin(a) * Math.cos(b),
    Math.cos(b), Math.sin(b),
  ]
}

// Recover depth from corresponding features in the opposing sketches. The
// nose has much more disparity than the temples. Weight each observation
// by its baseline for a least-squares fit, in the drawing's pixel units.
function fitHead(coordinates: Uint16Array) {
  const head = new Float32Array(verticesPerView * 3)
  const depth = new Float32Array(verticesPerView)
  const corrections = new Float32Array(coordinates.length)
  const anchors = Array.from({ length: 9 }, (_, i) => rotation(i % 3 - 1, Math.floor(i / 3) - 1))
  const dx = 2 * Math.sin(turn), dy = Math.sin(down) - Math.sin(up)
  for (let i = 0; i < verticesPerView; i++) {
    const coord = (view: number, axis: number) => coordinates[view * coordinatesPerView + 2 * i + axis] / 64
    const x = coord(4, 0) - pivotX, y = coord(4, 1) - pivotY
    const horizontal = coord(5, 0) - coord(3, 0)
    const vertical = coord(7, 1) - coord(1, 1) - y * (Math.cos(down) - Math.cos(up))
    const z = (dx * horizontal + dy * vertical) / (dx * dx + dy * dy)
    depth[i] = z
    // The silhouette changes which surface is visible. Let the traced
    // contours take over there and keep the collar completely stationary.
    const rigid = easeBlend((83 - Math.abs(x)) / 55) * easeBlend((128 - y) / 55) *
      easeBlend((y + pivotY - 28) / 52)
    head[i * 3] = rigid * x
    head[i * 3 + 1] = rigid * y
    head[i * 3 + 2] = rigid * z
    for (let v = 0; v < 9; v++) {
      const m = anchors[v], k = v * coordinatesPerView + 2 * i
      corrections[k] = coord(v, 0) - rigid * (m[0] * x + m[1] * y + m[2] * z)
      corrections[k + 1] = coord(v, 1) - rigid * (m[3] * y + m[4] * z)
    }
  }
  return { head, depth, corrections }
}

// The final two bytes per grid row hold the first and past-the-last
// occupied column across the calibration poses, including a filtering margin.
function visibleTriangles(spans: Uint8Array) {
  const indices = new Uint16Array((side - 1) ** 2 * 6)
  let count = 0
  for (let row = 0; row < side - 1; row++) {
    for (let column = spans[row * 2]; column < spans[row * 2 + 1]; column++) {
      const top = row * side + column
      const bottom = top + side
      indices.set([top, top + 1, bottom, top + 1, bottom + 1, bottom], count)
      count += 6
    }
  }
  return indices.subarray(0, count)
}

// Give the two halves of a turn a common tangent at the front pose. Outside
// this small interval use the fitted view positions without extrapolating.
function shapeBasis(angle: number) {
  const t = Math.abs(angle)
  const curve = -.5 * t * Math.max(0, 1 - t / .3) ** 2
  return [Math.max(-angle, 0) + curve, 1 - t - 2 * curve, Math.max(angle, 0) + curve]
}

export function createPortraitMesh(landmarks: ArrayBuffer, hasOriginals = true) {
  // The nine depth calibration poses describe the underlying surface.
  // All 49 illustrations are registered to projections of that surface.
  const length = 9 * coordinatesPerView
  if (landmarks.byteLength !== 2 * (length + side - 1)) throw new Error('Invalid portrait coordinates')
  const coordinates = new Uint16Array(landmarks, 0, length)
  const { head, depth, corrections } = fitHead(coordinates)
  const indices = visibleTriangles(new Uint8Array(landmarks, 2 * length))
  const vertices = new Float32Array(verticesPerView * stride)
  const hair = new Float32Array(verticesPerView)
  const neck = new Float32Array(verticesPerView)
  const belowJaw = new Float32Array(verticesPerView)
  const skin = new Float32Array(verticesPerView)
  const nose = new Float32Array(verticesPerView)
  const rigidity = new Float32Array(verticesPerView)
  const leftBrow: { index: number, dx: number, dy: number }[] = []
  const weights = new Float64Array(9)
  let hairEnd = 0
  for (let i = 0; i < verticesPerView; i++) {
    const center = 4 * coordinatesPerView + 2 * i
    const x = coordinates[center] / 64 - pivotX
    const y = coordinates[center + 1] / 64
    vertices[i * stride + faceOffset] = x + pivotX
    vertices[i * stride + faceOffset + 1] = y
    // The subject's left brow is on screen right. Keep the arch nearly
    // still while the tail draws down and in over the winking eye.
    if (x > 3 && x < 80 && y > 111 && y < 145) {
      const inner = easeBlend(1 - Math.hypot((x - 19) / 16, (y - 128) / 16))
      const tail = easeBlend(1 - Math.hypot((x - 53) / 27, (y - 129) / 15))
      leftBrow.push({ index: i * stride, dx: -.65 * tail, dy: 1.15 * inner + 2.6 * tail })
    }
    // Fixed in the original drawing's coordinates. A positive weight
    // identifies the right side and a negative weight the left.
    vertices[i * stride + faceOffset + 3] = Math.sign(x) *
      easeBlend((Math.abs(x) - 53) / 15) * easeBlend((131 - Math.abs(x)) / 16) *
      easeBlend((y - 134) / 16) * easeBlend((233 - y) / 15)
    skin[i] = faceCoverage(x, y)
    nose[i] = easeBlend((35 - Math.abs(x)) / 14) * easeBlend((23 - Math.abs(y - 185)) / 13)
    rigidity[i] = .24 * easeBlend((61 - Math.abs(x)) / 40) *
      easeBlend((y - 72) / 39) * easeBlend((265 - y) / 27)
    hair[i] = hairCoverage(x, y)
    if (hair[i] > 0) hairEnd = (i + side + 2) * stride
    neck[i] = easeBlend((309 - y) / 81)
    // Trace the underside of the chin once on the neutral drawing.
    const jawY = 260 - .004 * Math.min(x * x, 65 * 65)
    belowJaw[i] = easeBlend((y - jawY) / 10)
  }

  function projectSurface(yaw: number, pitch: number, output: Float32Array, step: number,
    yawSpeed = 0, pitchSpeed = 0, originalDrawing = false) {
    const horizontal = shapeBasis(yaw), elevation = shapeBasis(pitch)
    for (let j = 0; j < 9; j++) weights[j] = elevation[Math.floor(j / 3)] * horizontal[j % 3]
    const m = rotation(yaw, pitch)
    const isFrame = output === vertices
    const projectHair = output === vertices ? scalpProjection(yaw, pitch, yawSpeed, pitchSpeed) : null
    const t = Math.abs(yaw)
    const nod = easeBlend(pitch / .9)
    const direction = yaw > 0 ? 1 : -1
    const rightProfile = isFrame && yaw > 0
    // The left and down-left drawings already contain the foreshortened
    // brow, jaw and ear. Fade out the front-pose corrections together.
    const frontal = isFrame
      ? 1 - easeBlend((-yaw - .5) * 2) * easeBlend(1 + pitch * 1.5)
      : 1
    const cheek = 72 + 31 * t + nod + 4 * t * t
    // The far ear disappears before full profile. Release the compression
    // once it is hidden so the outer eye and temple retain their volume.
    const tuck = easeBlend((t - .26) / .25)
    const occlusion = tuck * (.81 - .12 * easeBlend((t - .56) / .32)) * easeBlend(t / .53)
    const atlasSqueeze = (.52 + .24 * nod) * easeBlend(t / .64) * easeBlend((1 - t) / .31)
    const eyeLine = eyeLineAtPitch(pitch)
    // The lifted sketches have a ledge at the far lobe halfway through
    // a turn. Round it into the jaw only while that ear is receding.
    const lobe = isFrame ? (yaw < 0 ? 2.35 : 1.8) * easeBlend((.38 - pitch) / .85) *
      easeBlend((t - .30) / .19) * easeBlend((.71 - t) / .16) : 0
    const noseTurn = easeBlend(Math.max(0, pitch) * 1.2 + t * .32)
    // Only the interpolated drawings have the bank baked in. Remove it
    // in the projection as the head settles onto an original drawing.
    const bank = originalDrawing ? 0 : frontal * yaw * (.016 + pitch * .012)
    const cos = Math.cos(bank), sin = Math.sin(bank)
    // The exposed neck edge in the side sketches can miss the fixed
    // opening by up to seven pixels. Ease it into the corresponding tip.
    const leftEdge = yaw > 0 ? -yaw * yaw * (6 + pitch) * easeBlend((pitch + 1) / .95) : 0
    const rightEdge = yaw < 0 ? -yaw * (1 - 3 * pitch) : 0
    const identity = frontal * (.92 - .28 * t * t - .12 * pitch * pitch)
    for (let p = 0, i = 0; p < verticesPerView; p++, i += step) {
      const h = p * 3
      // Rotate the fitted surface and add view-dependent displacements.
      let px = m[0] * head[h] + m[1] * head[h + 1] + m[2] * head[h + 2]
      let py = m[3] * head[h + 1] + m[4] * head[h + 2]
      for (let v = 0, k = p * 2; v < 9; v++, k += coordinatesPerView) {
        px += weights[v] * corrections[k]
        py += weights[v] * corrections[k + 1]
      }
      // Pull the middle of the face toward its rigid 3D projection. Limit
      // the correction to 2.7 pixels and release it before the far cheek.
      if (isFrame && rigidity[p]) {
        const x = output[i + faceOffset] - pivotX, y = output[i + faceOffset + 1] - pivotY
        const dx = pivotX + m[0] * x + m[1] * y + m[2] * depth[p] - px
        const dy = pivotY + m[3] * y + m[4] * depth[p] - py
        const k = frontal * rigidity[p] / Math.sqrt(1 + (dx * dx + dy * dy) / 120)
        px += dx * k
        py += dy * k
      }
      if (!rightProfile) {
        // Follow the original registration at the receding cheek.
        const distance = direction * (px - pivotX) - (64 + t * (yaw > 0 ? 32 : 19))
        if (distance > 0) {
          const band = easeBlend((py - 100 - pitch * 22) / 60) * easeBlend((242 + pitch * 22 - py) / 40)
          px -= direction * atlasSqueeze * band * distance * distance / (distance + 8)
        }
      } else if (px - pivotX > cheek - 12) {
        // A continuous profile from temple through the eye socket to the
        // cheekbone. Compress only the surface receding behind that curve.
        const dy = py - eyeLine
        const socket = 2.5 * easeBlend(1 - Math.abs(dy) / 22)
        const cheekbone = 1.3 * easeBlend(1 - Math.abs(dy - 24) / 24)
        const jaw = 5 * easeBlend((dy - 36) / 38)
        const distance = px - pivotX - cheek + socket - cheekbone + jaw
        if (distance > 0) {
          const band = easeBlend((dy + 61) / 58) * easeBlend((103 - dy) / 56)
          px -= occlusion * band * distance * distance / (distance + 3)
        }
      }
      output[i] = px
      output[i + 1] = py
      if (projectHair && i < hairEnd) projectHair(output, i, hair[p] * frontal)
      if (neck[p]) {
        const x = px - pivotX, y = py - 214
        output[i] += neck[p] * ((cos - 1) * x - sin * y)
        output[i + 1] += neck[p] * (sin * x + (cos - 1) * y)
      }
      if (output === vertices) {
        output[i + faceOffset + 2] = skin[p] * identity * (1 - .9 * nose[p] * noseTurn)
        const y = output[i + 1]
        const x = output[i]
        if (lobe && y > 183 && y < 223) {
          const outer = easeBlend((direction * (x - pivotX) - 66) / 16)
          output[i] -= direction * lobe * outer * easeBlend((y - 183) / 28) * easeBlend((223 - y) / 13)
        }
        const edge = x < collarCenter ? leftEdge : rightEdge
        if (edge && y > 222 && y < 282) {
          const band = easeBlend((y - 222) / (collarTop - 222)) * easeBlend((282 - y) / (282 - collarTop))
          output[i] += edge * band * easeBlend((Math.abs(x - collarCenter) - 32) / 20)
        }
        output[i + collarOffset] = collarCoverage(output[i], y, belowJaw[p])
        projectNeck(output, i, output[i], y, belowJaw[p], yaw, pitch)
      }
    }
  }

  // Cache UVs on first use. Only four neighboring views need registration
  // for a frame, even on a diagonal turn.
  const uv: Float32Array[] = []
  function register(view: number) {
    if (uv[view]) return uv[view]
    const points = new Float32Array(coordinatesPerView)
    const { yaw, pitch } = viewPose(view)
    const original = hasOriginals && (view === leftView || view === downLeftView)
    projectSurface(yaw, pitch, points, 2, 0, 0, original)
    const u = cellSize * (view % columns), v = cellSize * Math.floor(view / columns)
    for (let i = 0; i < points.length; i += 2) {
      // Keep bilinear filtering inside the cropped cell at its edges.
      points[i] = u + Math.max(1, Math.min(cellSize - 1, points[i] - cropX))
      points[i + 1] = v + Math.max(1, Math.min(cellSize - 1, packedRow(points[i + 1])))
    }
    uv[view] = points
    return points
  }

  let previous = -1
  function project(yaw: number, pitch: number, yawSpeed = 0, pitchSpeed = 0, brow = 0) {
    const { views, yawMix, pitchMix } = viewCell(yaw, pitch)
    if (views[0] !== previous) {
      for (let corner = 0; corner < 4; corner++) {
        const points = register(views[corner])
        for (let i = 2 + 2 * corner, j = 0; i < vertices.length; i += stride) {
          vertices[i] = points[j++]
          vertices[i + 1] = points[j++]
        }
      }
    }
    previous = views[0]
    projectSurface(yaw, pitch, vertices, stride, yawSpeed, pitchSpeed)
    if (brow) {
      for (const { index, dx, dy } of leftBrow) {
        vertices[index] += dx * brow
        vertices[index + 1] += dy * brow
      }
    }
    return { vertices, indices, yawMix, pitchMix, views, turn: earTurn(views[0], yawMix, pitchMix) }
  }

  project.prepareView = register
  return project
}
