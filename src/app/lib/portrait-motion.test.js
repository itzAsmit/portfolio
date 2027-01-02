import test from 'node:test'
import assert from 'node:assert/strict'
import { aimAt, advance, advanceHead, approachAim, blinkAmount, gazeOffset, headAim, lidAmounts, planBlink, planWink, shouldWink } from './portrait-motion.js'
import { atlasSize, centerView, columns, earTurn, jacketStart, cellSize, packedRow, profileDetail, viewCell, viewPose } from './portrait-grid.js'
import { traceEarDistances } from './portrait-ear.ts'

const face = { left: 680, top: 118, width: 480, height: 480 }
const viewport = { width: 1275, height: 675 }

function contributions(yaw, pitch) {
  const { views, yawMix: x, pitchMix: y } = viewCell(yaw, pitch)
  const weights = [(1 - x) * (1 - y), x * (1 - y), (1 - x) * y, x * y]
  const amounts = new Float64Array(columns ** 2)
  views.forEach((view, i) => { amounts[view] = weights[i] })
  return amounts
}

test('every one of the 49 portrait drawings can be selected at full weight', () => {
  assert.equal(centerView, 24)
  assert.equal(columns ** 2, 49)
  for (let i = 0; i < 49; i++) {
    const { yaw, pitch } = viewPose(i)
    assert.equal(contributions(yaw, pitch)[i], 1)
    assert.ok(viewCell(yaw, pitch).views.every(v => v >= 0 && v < 49))
  }
  assert.ok(atlasSize <= 2048)
  assert.ok(packedRow(jacketStart) < cellSize - 1)
})

test('profile detail compensates for blending without a jump when crossing a drawing', () => {
  const gain = (yaw, pitch) => {
    const { views, yawMix, pitchMix } = viewCell(yaw, pitch)
    return profileDetail(views[0], yawMix, pitchMix)
  }
  assert.equal(gain(0, 0), 0)
  for (const y of [-1, -2 / 3, 2 / 3, 1]) {
    const mid = gain(-5 / 6, y)
    assert.ok(mid > gain(-2 / 3, y) && mid <= 1.4)
    assert.ok(Math.abs(mid - gain(5 / 6, y)) < 1e-6)
    assert.ok(Math.abs(gain(-2 / 3 - 1e-6, y) - gain(-2 / 3 + 1e-6, y)) < 1e-5)
  }
})

test('the same drawings carry a diagonal turn across every cell boundary', () => {
  for (let y = 1; y < columns - 1; y++) {
    for (let x = 1; x < columns - 1; x++) {
      const { yaw, pitch } = viewPose(y * columns + x)
      const a = contributions(yaw - 1e-6, pitch + 1e-6)
      const b = contributions(yaw + 1e-6, pitch - 1e-6)
      assert.ok(a.every((weight, i) => Math.abs(weight - b[i]) < 1e-5))
    }
  }
  const diagonal = contributions(.5, -.5)
  assert.equal(diagonal.filter(weight => weight === .25).length, 4)
})

function turnAt(yaw, pitch = 0) {
  const { views, yawMix, pitchMix } = viewCell(yaw, pitch)
  return earTurn(views[0], yawMix, pitchMix)
}

test('the lobe and cheek have separate edges even where the gap is only one pixel', () => {
  // Two solid shapes on the same row, with a curved undercut on the left.
  const rows = ['..######.', '.#######.', '.#######.', '..##.###.', '.....###.', '......##.']
  const width = rows[0].length
  function trace(chars) {
    const rgba = new Uint8ClampedArray(chars.length * 4)
    chars.forEach((value, i) => { rgba[i * 4 + 3] = value === '#' ? 255 : 0 })
    return traceEarDistances(rgba, width, rows.length)
  }
  const pixels = Array.from(rows.join(''))
  const field = trace(pixels)
  assert.deepEqual(trace(pixels.reverse()).reverse(), field)
  assert.deepEqual(Array.from(field.slice(width * 3 + 3, width * 3 + 6)), [132, 124, 132])
  assert.ok(field[width * 4 + 3] < 128)
  assert.ok(field[width * 2 + 3] > 128)
})

test('both ears narrow continuously and retrace the same path through a diagonal reversal', () => {
  const steps = 16384
  for (const side of [-1, 1]) {
    const widths = new Float64Array(steps + 1)
    let previous = 1
    for (let i = 1; i < steps; i++) {
      const yaw = side * (1 + i / steps) / 3
      const far = turnAt(yaw, 2 * i / steps - 1)
      assert.equal(far.side, side)
      assert.equal(far.strength, 1)
      assert.ok(far.scale >= 0 && far.scale <= previous)
      assert.ok(previous - far.scale < 1.1 / steps)
      if (i / steps < .92) assert.ok(far.scale < previous)
      else assert.equal(far.scale, 0)
      widths[i] = previous = far.scale
    }
    for (let i = steps - 1; i > 0; i--) {
      const far = turnAt(side * (1 + i / steps) / 3, 1 - 2 * i / steps)
      assert.equal(far.scale, widths[i])
    }
  }
})

test('small center reversals and crossing an atlas column keep the same contour weight', () => {
  assert.equal(turnAt(0, 0).strength, 0)
  for (const pitch of [-.83, -.1, 0, .5, .95]) {
    let previous = turnAt(-1, pitch)
    for (let i = -999; i <= 1000; i++) {
      const yaw = i / 1000
      const next = turnAt(yaw, pitch)
      assert.ok(Math.abs(next.strength - previous.strength) < .015)
      assert.ok(Math.abs(next.strength - turnAt(-yaw, pitch).strength) < 1e-8)
      if (Math.abs(yaw) < 1 / 3) assert.equal(next.scale, -1)
      previous = next
    }
  }
})

test('even a fast reversal spends at least 180 ms on each ear transition', () => {
  for (const hz of [30, 60, 120, 144]) {
    for (const side of [-1, 1]) {
      const yaw = { value: -side, velocity: 0 }
      const pitch = { value: -.85, velocity: 0 }
      const counts = [0, 0]
      for (let i = 0; i < 2 * hz; i++) {
        advanceHead(yaw, pitch, { yaw: side, pitch: -.85 }, 1000 / hz)
        const far = turnAt(yaw.value, pitch.value)
        if (far.scale > 0 && far.scale < 1) counts[far.side < 0 ? 0 : 1]++
      }
      assert.ok(counts.every(n => n >= Math.floor(.18 * hz)), `${hz} Hz: ${counts}`)
      assert.equal(yaw.value, side)
    }
  }
})

test('the eyes lead the head and stay directed toward the pointer as it settles', () => {
  const eye = { value: 0, velocity: 0 }, head = { ...eye }
  advance(eye, 1, 30, 19)
  advance(head, 1, 30)
  assert.ok(eye.value > head.value)
  for (const x of [-1, -.5, .5, 1]) {
    for (const y of [-1, -.5, .5, 1]) {
      const gaze = gazeOffset(x, y, x, y)
      assert.ok(gaze.x * x > 0 && gaze.y * y > 0)
    }
  }
  assert.deepEqual(gazeOffset(0, 0, 0, 0), { x: 0, y: 0 })
})

test('only deep down-right turns share the last stretch with the eyes', () => {
  for (const [yaw, pitch] of [[0, 0], [1, 0], [0, 1], [-1, 1], [1, -1], [-1, -1], [.4, .5]]) {
    assert.deepEqual(headAim({ yaw, pitch }), { yaw, pitch })
  }
  const look = { yaw: 1, pitch: 1 }
  const head = headAim(look)
  assert.deepEqual(look, { yaw: 1, pitch: 1 })
  assert.deepEqual(head, { yaw: .88, pitch: .88 })
  const eyes = gazeOffset(look.yaw, look.pitch, head.yaw, head.pitch)
  const fullTurn = gazeOffset(1, 1, 1, 1)
  assert.ok(eyes.x > fullTurn.x && eyes.y > fullTurn.y)
})

test('the head keeps moving toward the lower-right corner without a jump or reversal', () => {
  let previous = 0
  for (let i = 1; i <= 1000; i++) {
    const { yaw, pitch } = headAim({ yaw: i / 1000, pitch: i / 1000 })
    assert.equal(yaw, pitch)
    assert.ok(yaw > previous && yaw - previous <= .00101)
    previous = yaw
  }
})

test('only the subject’s left eye closes at rest, and both blink in a turn', () => {
  const center = { yaw: 0, pitch: 0 }
  assert.ok(shouldWink(0, 0, center))
  assert.ok(shouldWink(.008, -.002, center))
  for (const [yaw, pitch] of [[-.6, 0], [.2, -.5], [0, .6], [0, -.35]]) {
    assert.equal(shouldWink(yaw, pitch, center), false)
    assert.equal(shouldWink(0, 0, { yaw, pitch }), false)
  }
  assert.deepEqual(lidAmounts(.5, true), { screenLeft: 0, screenRight: 1, brow: 1 })
  assert.deepEqual(lidAmounts(.4, false), { screenLeft: 1, screenRight: 1, brow: 0 })
  for (const phase of [0, .1, .45, .8, 1]) {
    const both = lidAmounts(phase, false)
    assert.equal(both.screenLeft, both.screenRight)
    assert.equal(lidAmounts(phase, true).screenLeft, 0)
  }
  assert.equal(lidAmounts(1, true).screenRight, 0)
})

test('the brow follows the wink with a delay and settles without affecting normal blinks', () => {
  const closing = lidAmounts(.32, true)
  assert.equal(closing.screenRight, 1)
  assert.ok(closing.brow > 0 && closing.brow < 1)
  assert.equal(lidAmounts(.5, true).brow, 1)
  assert.ok(lidAmounts(.7, true).brow < 1)
  for (const t of [-.1, 0, 1, 1.1]) assert.equal(lidAmounts(t, true).brow, 0)
  for (const t of [.1, .35, .5, .8]) assert.equal(lidAmounts(t, false).brow, 0)
})

test('the first wink starts 1.2 seconds after pointer exit, including the turn back to center', () => {
  const center = { yaw: 0, pitch: 0 }
  for (const start of [{ yaw: 1, pitch: 0 }, { yaw: -.5, pitch: 0 }, { yaw: -1, pitch: 1 }]) {
    const yaw = { value: start.yaw, velocity: 0 }, pitch = { value: start.pitch, velocity: 0 }
    const dt = 1000 / 60
    let elapsed = 0
    while (!shouldWink(yaw.value, pitch.value, center) && elapsed < 1000) {
      advanceHead(yaw, pitch, approachAim(start, center, elapsed), dt)
      elapsed += dt
    }
    assert.ok(elapsed > 0 && elapsed < 800)
    assert.deepEqual(planWink(elapsed, true), { delay: 1200 - elapsed, duration: 320, repeat: false })
  }
  assert.equal(planWink(0, true).delay, 1200)
  assert.equal(planWink(950, true).delay, 250)
  assert.equal(planWink(1350, true).delay, 0)
})

test('idle winks start 2.5 seconds apart and skip missed intervals', () => {
  assert.deepEqual(planWink(), { delay: 2500, duration: 320, repeat: false })
  assert.equal(planWink(336).delay, 2164)
  assert.equal(planWink(5000).delay, 2500)
})

test('regular blinks wait two to five seconds and retain the original duration', () => {
  const earliest = planBlink(false, () => 0)
  const latest = planBlink(false, () => 1)
  assert.equal(earliest.delay, 2000)
  assert.equal(latest.delay, 5000)
  assert.equal(earliest.duration, 180)
  assert.equal(latest.duration, 245)
  assert.equal(planBlink(false, () => .15).repeat, false)
})

test('a double blink has a short gap, a faster second blink and no third blink', () => {
  const first = planBlink(false, () => .14)
  assert.equal(first.repeat, true)
  const second = planBlink(first.repeat, () => 0)
  assert.deepEqual(second, { delay: 110, duration: 150, repeat: false })
  assert.equal(planBlink(first.repeat, () => 1).delay, 190)
  assert.equal(planBlink(second.repeat, () => 0).delay, 2000)
})

test('a blink closes quickly, holds briefly and returns to fully open', () => {
  assert.equal(blinkAmount(-.1), 0)
  assert.equal(blinkAmount(0), 0)
  assert.equal(blinkAmount(.35), 1)
  assert.equal(blinkAmount(.42), 1)
  assert.ok(blinkAmount(.18) > blinkAmount(.82))
  assert.equal(blinkAmount(1), 0)
  assert.equal(blinkAmount(2), 0)
})
const aim = (dx, dy) => aimAt(face.left + face.width * .5 + dx, face.top + face.height * .356 + dy, face, viewport)

test('aim is neutral at the eyes and follows both axes and all four diagonals', () => {
  for (const dx of [-100, 0, 100]) {
    for (const dy of [-100, 0, 100]) {
      const { yaw, pitch } = aim(dx, dy)
      assert.ok(dx ? yaw * dx > 0 : Math.abs(yaw) < 1e-8)
      assert.ok(dy ? pitch * dy > 0 : Math.abs(pitch) < 1e-8)
    }
  }
})

test('aim responds to fine movements without stepping between fixed poses', () => {
  const a = aim(10, 10)
  const b = aim(10.25, 10.25)
  assert.ok(a.yaw > 0 && b.yaw > a.yaw && b.yaw - a.yaw < .01)
  assert.ok(a.pitch > 0 && b.pitch > a.pitch && b.pitch - a.pitch < .01)
})

test('even offscreen targets stay within the portrait’s rotation limits', () => {
  for (const dx of [-2000, 2000]) {
    for (const dy of [-2000, 2000]) {
      const { yaw, pitch } = aim(dx, dy)
      assert.ok(Math.abs(yaw) <= 1 && Math.abs(pitch) <= 1)
    }
  }
})

test('cursor re-entry eases from the visible pose toward the latest coordinates', () => {
  const start = { yaw: -.6, pitch: .4 }
  const target = { yaw: 1, pitch: -1 }
  assert.deepEqual(approachAim(start, target, 0), start)
  const first = approachAim(start, target, 16)
  assert.ok(first.yaw > start.yaw && first.yaw - start.yaw < .025)
  assert.ok(first.pitch < start.pitch && start.pitch - first.pitch < .025)
  const next = { yaw: .6, pitch: -.4 }
  assert.deepEqual(approachAim(start, next, 120), { yaw: 0, pitch: 0 })
  assert.equal(approachAim(start, next, 240), next)
  assert.equal(approachAim(start, next, 400), next)
})

test('after entering from a corner the eyes lead a smooth turn without overshooting', () => {
  const start = { yaw: 0, pitch: 0 }, target = { yaw: -1, pitch: 1 }
  const yaw = { value: 0, velocity: 0 }, pitch = { ...yaw }, gaze = { ...yaw }
  for (let i = 0; i < 90; i++) {
    const dt = 1000 / 60
    const aim = approachAim(start, target, i * dt)
    const x = yaw.value, y = pitch.value
    advanceHead(yaw, pitch, aim, dt)
    advance(gaze, aim.yaw, dt, 19)
    assert.ok(yaw.value <= x && pitch.value >= y)
    assert.ok(Math.hypot(yaw.value - x, pitch.value - y) < .072)
    if (i === 6) assert.ok(gaze.value < yaw.value && yaw.value < 0)
  }
  assert.equal(yaw.value, target.yaw)
  assert.equal(pitch.value, target.pitch)
})

test('a full reversal and a return to center ease to rest without overshoot', () => {
  const pose = { value: -1, velocity: 0 }
  for (const target of [1, -1, 0]) {
    const start = pose.value
    advance(pose, target, 1000 / 60)
    const first = Math.abs(pose.value - start)
    assert.ok(first > 0 && first < .05 * Math.abs(start - target))
    for (let i = 0; i < 180; i++) {
      const previous = pose.value
      advance(pose, target, 1000 / 60)
      assert.ok(pose.value >= Math.min(previous, target) && pose.value <= Math.max(previous, target))
    }
    assert.deepEqual(pose, { value: target, velocity: 0 })
  }
})

test('reversing mid-turn slows the current motion before turning back', () => {
  const pose = { value: 0, velocity: 0 }
  advance(pose, 1, 54)
  const previous = { ...pose }
  advance(pose, -1, 8)
  assert.ok(pose.value > previous.value && pose.velocity < previous.velocity)
  advance(pose, -1, 32)
  assert.ok(pose.velocity < 0)
})

test('aim sensitivity stays continuous as the cursor crosses the eyes', () => {
  assert.ok(Math.abs(aim(-.5, 0).yaw + aim(.5, 0).yaw) < .00001)
  assert.ok(Math.abs(aim(0, -.5).pitch + aim(0, .5).pitch) < .00001)
})

test('60 Hz and 120 Hz displays reach the same pose after 100 ms', () => {
  function sample(hz) {
    const yaw = { value: 0, velocity: 0 }, pitch = { ...yaw }
    const target = { yaw: 1, pitch: -.8 }
    for (let i = 0; i < hz / 10; i++) advanceHead(yaw, pitch, target, 1000 / hz)
    return { yaw: yaw.value, pitch: pitch.value }
  }
  const a = sample(60), b = sample(120)
  assert.ok(a.yaw > 0 && a.pitch < 0)
  assert.ok(Math.hypot(a.yaw - b.yaw, a.pitch - b.pitch) < .005)
})

test('a fast diagonal turn limits combined speed and settles on both axes', () => {
  const yaw = { value: -1, velocity: 0 }, pitch = { value: .8, velocity: 0 }
  const target = { yaw: 1, pitch: -.8 }
  for (let i = 0; i < 120; i++) {
    const x = yaw.value, y = pitch.value
    advanceHead(yaw, pitch, target, 1000 / 60)
    assert.ok(Math.hypot(yaw.value - x, pitch.value - y) * 60 < 4.3)
    assert.ok(Math.abs(pitch.value + yaw.value * .8) < .0003)
  }
  assert.deepEqual(yaw, { value: target.yaw, velocity: 0 })
  assert.deepEqual(pitch, { value: target.pitch, velocity: 0 })
})
