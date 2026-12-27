import { cellSize, centerView, columns, crownView, easeBlend, frameSize } from './portrait-grid.js'

const crownX = (centerView % columns + .5) * cellSize
const frontY = Math.floor(centerView / columns) * cellSize
const downY = Math.floor(crownView / columns) * cellSize

// Ellipsoid fitted to the swept hair in the 418 px graphite drawings.
const radiusX = 110, radiusY = 115, centerY = 123
const downAngle = .347
const sinDown = Math.sin(downAngle), cosDown = Math.cos(downAngle)

// Feather inside the hairline, leaving the roots and fine stray hairs
// attached to the forehead in each drawing.
export function hairCoverage(centeredX: number, y: number) {
  const side = Math.abs(centeredX)
  const roots = 62 + 18 * (side / 58) ** 2 + 27 * easeBlend((side - 60) / 20)
  return easeBlend((Math.min(115, roots) - y) / 18)
}

// Reconstruct the visible point on the crown, then undo the head rotation
// to sample the same pencil strokes through the entire turn.
export function scalpProjection(yaw: number, pitch: number, yawSpeed: number, pitchSpeed: number) {
  const turn = yaw * .61
  // The downward pose exposes more of the crown than the upward pose.
  const tilt = pitch * (.255 + pitch * .092)
  const sinY = Math.sin(turn), cosY = Math.cos(turn)
  const sinP = Math.sin(tilt), cosP = Math.cos(tilt)
  const center = frameSize / 2 + yaw * (13 * pitch - 10)
  const reveal = easeBlend(pitch / .55)
  return (vertices: Float32Array, offset: number, coverage: number) => {
    const height = vertices[offset + 1]
    const x = (vertices[offset] - center) / radiusX
    const y = (height - centerY) / radiusY
    const z = Math.sqrt(Math.max(0, 1 - x * x - y * y))
    const depth = sinY * x + cosY * z
    const u = cosY * x - sinY * z
    const v = cosP * y - sinP * depth
    const facing = sinP * y + cosP * depth
    vertices[offset + 10] = crownX + u * radiusX
    vertices[offset + 11] = frontY + centerY + v * radiusY
    // Check both ends of the projection. On diagonals a point on the
    // crown can map to bare skin in the straight-on drawing, or vice versa.
    const sourceCoverage = hairCoverage(u * radiusX, centerY + v * radiusY)
    const temple = easeBlend((x * yaw - .23) / .30) * easeBlend((v + .78) / .30)
    const surface = coverage * sourceCoverage * (1 - temple) * easeBlend((.12 - v) / .32) * easeBlend((z - .12) / .31)
    const front = easeBlend((facing - .30) / .23)
    vertices[offset + 12] = surface * front

    // As pitch exposes the rear crown, project that same point into the
    // downward-looking sketch. Use it only beyond the visible front strands.
    const backV = cosDown * v + sinDown * facing
    const backDepth = cosDown * facing - sinDown * v
    vertices[offset + 13] = vertices[offset + 10]
    vertices[offset + 14] = downY + centerY + backV * radiusY
    vertices[offset + 15] = surface * (1 - front) * reveal * easeBlend((backDepth - .26) / .25)

    // The lifted tips trail a quick turn by a pixel or two. Pin the roots
    // and let the same damped velocity that moves the head bring them to rest.
    const lift = coverage * easeBlend((-.49 - v) / .36) * easeBlend(height / 16)
    vertices[offset] -= lift * yawSpeed * 2.2
    vertices[offset + 1] -= lift * pitchSpeed * 1.35
  }
}
