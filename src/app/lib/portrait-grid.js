// Only the moving head is packed into each cell. The stationary part of
// the jacket comes from the full portrait, keeping the atlas under 2048².
export const frameSize = 418
export const cellSize = 292
export const cropX = (frameSize - cellSize) / 2
export const columns = 7
export const atlasSize = cellSize * columns
const radius = (columns - 1) / 2
export const centerView = radius * columns + radius
export const crownView = (columns - 1) * columns + radius
// The raw left-facing drawings have no baked-in head tilt.
export const leftView = centerView - radius
export const downLeftView = crownView - radius

// The full-size sketch has more margin than the atlas. Use the same
// framing for the still and both renderers to keep the eyes registered.
export const frontCrop = { size: 1254, left: 60, width: 1120, height: 1144 }

// Reserve the last 72 rows for the chin and collar. Packing three rows
// into two below the eyes leaves room for a full downward nod.
export const chinStart = 220
// Below the raised collar tips, the jacket gradually replaces the
// changing head views. Its zipper and shoulders remain stationary.
export const collarTop = 256
export const jacketStart = 310
// The exposed throat continues inside the V of the stationary jacket.
export const neckEnd = 350

// The sketches nod farther than they look up. Use the same eye line
// for the projected head and the contour traced in each drawing.
export function eyeLineAtPitch(pitch) {
  return 149 + pitch * (pitch > 0 ? 40 : 21)
}

export function easeBlend(amount) {
  amount = Math.max(0, Math.min(1, amount))
  return amount * amount * (3 - 2 * amount)
}

// Use the same contour on both sides of a drawing boundary. Crossing
// straight ahead must not turn a different lobe mask on at each side.
export function earTurn(firstView, yawMix, pitchMix) {
  const column = firstView % columns - radius
  const side = column < 0 ? -1 : 1
  const yaw = Math.abs(column + yawMix)
  const pitch = Math.floor(firstView / columns) - radius + pitchMix
  const strength = easeBlend(Math.hypot(yaw, pitch) / .32) * easeBlend((3 - yaw) / .75)
  const progress = side > 0 ? yawMix : 1 - yawMix
  // Ease the small changes in the attachment at the centre. A tiny
  // reversal should keep the same rounded lobe on either side of zero.
  const t = yaw < 1 ? easeBlend(progress) : progress
  // Negative scale means both ears are still fully in view. Once a
  // rim has turned edge-on, use the profile's own cheek for the rest.
  const scale = column === -2 || column === 1 ? Math.max(0, 1 - t / .92) : -1
  return { side, t, strength, scale, eyeLine: eyeLineAtPitch(pitch / radius) }
}

export function packedRow(y) {
  return y - Math.max(0, y - chinStart) / 3
}

export function viewPose(view) {
  return {
    yaw: (view % columns - radius) / radius,
    pitch: (Math.floor(view / columns) - radius) / radius,
  }
}

// Neighbouring pencil strokes soften most halfway between the drawings.
// Match the amount of detail to the blend, including while easing to rest.
export function profileDetail(firstView, yawMix, pitchMix) {
  const { yaw, pitch } = viewPose(firstView)
  const x = yaw + yawMix * 2 / (columns - 1)
  const y = pitch + pitchMix * 2 / (columns - 1)
  const blend = 1 - (1 - 4 * yawMix * (1 - yawMix)) * (1 - 4 * pitchMix * (1 - pitchMix))
  return easeBlend((Math.abs(x) - .18) / .43) * (.64 + .5 * blend + .23 * easeBlend(Math.abs(y) * 2))
}

export function viewCell(yaw, pitch) {
  const x = Math.max(0, Math.min(columns - 1, radius + yaw * radius))
  const y = Math.max(0, Math.min(columns - 1, radius + pitch * radius))
  const col = Math.min(columns - 2, Math.floor(x))
  const row = Math.min(columns - 2, Math.floor(y))
  const first = row * columns + col
  return {
    views: [first, first + 1, first + columns, first + columns + 1],
    yawMix: x - col,
    pitchMix: y - row,
  }
}
