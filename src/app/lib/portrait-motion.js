import { easeBlend } from './portrait-grid.js'

// Measure from the eyes in the neutral sketch. The two sides of the hero have
// different amounts of travel, especially when the portrait sits on the right.
function axis(pointer, origin, extent, radius) {
  const delta = pointer - origin
  const before = Math.atan(Math.max(.5, origin / radius))
  const after = Math.atan(Math.max(.5, (extent - origin) / radius))
  const reach = delta < 0 ? before : after
  const t = Math.min(1, Math.atan(Math.abs(delta) / radius) / reach)
  // Match the sensitivity on either side of the eyes, even when the
  // portrait is near the right edge of a wide screen.
  const slope = 2 * reach / (before + after)
  return Math.sign(delta) * t * (slope + (1 - slope) * t)
}

export function aimAt(clientX, clientY, face, viewport) {
  return {
    yaw: axis(clientX, face.left + face.width * .5, viewport.width, face.width * .92),
    pitch: axis(clientY, face.top + face.height * .356, viewport.height, face.height * .65),
  }
}

// A pointer re-entering from browser chrome can be a full screen away
// from the last sample. Ease in from the visible pose, even on reversal.
export function approachAim(from, to, elapsedMs) {
  const t = Math.min(1, Math.max(0, elapsedMs / 240))
  if (t === 1) return to
  const mix = t * t * (3 - 2 * t)
  return {
    yaw: from.yaw + (to.yaw - from.yaw) * mix,
    pitch: from.pitch + (to.pitch - from.pitch) * mix,
  }
}

// At the lower right, a full nod and a full turn together put the chin
// against the raised collar. Let the eyes take the last part of the turn.
export function headAim(look) {
  const { yaw, pitch } = look
  if (yaw <= 0 || pitch <= 0 || yaw * pitch <= .2) return look
  const t = Math.min(1, (yaw * pitch - .2) / .65)
  const reach = 1 - .12 * t * t * (3 - 2 * t)
  return { yaw: yaw * reach, pitch: pitch * reach }
}

// Exact critically damped response. Carry velocity across pointer events so
// a fast reversal brakes the turn instead of snapping in the other direction.
export function advance(axis, target, elapsedMs, responseMs = 64) {
  const t = elapsedMs / responseMs
  const decay = Math.exp(-t)
  const offset = axis.value - target
  const travel = (axis.velocity + offset) * t
  const remaining = (offset + travel) * decay
  axis.velocity = (axis.velocity - travel) * decay
  axis.value = target + remaining
  if (Math.abs(remaining) < .0002 && Math.abs(axis.velocity) < .0002) {
    axis.value = target
    axis.velocity = 0
  }
}

// Limit the distance the neck is trying to cover at once. Use one limit
// for both axes so a diagonal stays on course. Substeps keep acceleration
// consistent at different refresh rates without drawing invisible frames.
export function advanceHead(yaw, pitch, target, elapsedMs) {
  const steps = Math.max(1, Math.ceil(elapsedMs / (1000 / 240)))
  // Give the edge-on ear more display frames on a fast sweep. Ramp the
  // limit in and out smoothly, leaving small moves and vertical nods alone.
  for (let i = 0; i < steps; i++) {
    const x = target.yaw - yaw.value, y = target.pitch - pitch.value
    const distance = Math.hypot(x, y)
    const band = easeBlend((.39 - Math.abs(Math.abs(yaw.value) - .5)) / .24)
    const reach = .36 - .17 * band * Math.abs(x) / Math.max(.001, distance)
    advance(yaw, distance > reach ? yaw.value + x * reach / distance : target.yaw, elapsedMs / steps)
    advance(pitch, distance > reach ? pitch.value + y * reach / distance : target.pitch, elapsedMs / steps)
  }
}

// The eyes acquire a new target before the head catches up. The side
// drawings already look into the turn, so subtract the rotation they supply.
export function gazeOffset(lookX, lookY, yaw, pitch) {
  return {
    x: 4.8 * Math.tanh(2.6 * lookX - .5 * yaw) - 2.8 * yaw,
    y: 2.4 * Math.tanh(2.8 * lookY - .6 * pitch) - 1.7 * pitch,
  }
}

// A deliberate wink belongs to the forward pose. Check the destination
// too, so crossing the center during a turn still yields a normal blink.
export function shouldWink(yaw, pitch, target) {
  return Math.hypot(yaw, pitch) < .045 && Math.hypot(target.yaw, target.pitch) < .045
}

// The portrait faces us, so the subject's left eye is on screen right.
export function lidAmounts(phase, wink) {
  // Hold the wink a little longer before relaxing the eyelids.
  const amount = blinkAmount(phase, wink ? .56 : .43)
  // The brow reaches its deepest bend just after the eyelid closes.
  const brow = wink ? easeBlend(1 - Math.abs(2 * phase - 1)) : 0
  return { screenLeft: wink ? 0 : amount, screenRight: amount, brow }
}

// Count the turn back to center as part of the 1.2 seconds after pointer exit.
// Subsequent winks are timed from the start of the previous wink.
export function planWink(elapsed = 0, onReturn = false) {
  const interval = 2500
  const idleDelay = elapsed < interval ? interval - elapsed : interval
  return { delay: onReturn ? Math.max(0, 1200 - elapsed) : idleDelay, duration: 320, repeat: false }
}

// Times are in milliseconds from the previous blink reopening. A pair
// ends with a slightly quicker blink and always returns to a full pause.
export function planBlink(followUp = false, random = Math.random) {
  return {
    delay: followUp ? 110 + random() * 80 : 2000 + random() * 3000,
    duration: followUp ? 150 + random() * 30 : 180 + random() * 65,
    repeat: !followUp && random() < .15,
  }
}

// Fast closure, a brief contact, then a softer, slower release.
export function blinkAmount(phase, reopen = .43) {
  return easeBlend(Math.min(phase / .32, (1 - phase) / (1 - reopen)))
}
