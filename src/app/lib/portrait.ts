import views from '../../assets/portrait-49.webp'
import drawings from '../../assets/portrait-turn-atlas.webp'
import landmarks from '../../assets/portrait-landmarks.bin?url'
import { createPortraitGL } from './portrait-gl'
import { createPortrait2D } from './portrait-software'
import { atlasSize, cellSize, centerView, chinStart, columns, cropX, downLeftView, frameSize, frontCrop, jacketStart, leftView, packedRow } from './portrait-grid.js'
import { createPortraitMesh } from './portrait-mesh'
import { prepareProfiles } from './portrait-profile'
import { createEarAtlas } from './portrait-ear'
import { createPortraitEyes } from './portrait-eyes'
import { advance, advanceHead, aimAt, approachAim, gazeOffset, headAim, lidAmounts, planBlink, planWink, shouldWink } from './portrait-motion.js'

const neutral = { yaw: 0, pitch: 0 }

// Copy an original drawing into a registered cell without resampling the
// eyes or temples of the 418px side views. Only the chin is packed vertically.
function drawCell(ctx: CanvasRenderingContext2D, source: HTMLImageElement, view: number,
  left: number, top: number, sx = 1, sy = 1) {
  const x = view % columns * cellSize
  const y = Math.floor(view / columns) * cellSize
  ctx.imageSmoothingQuality = 'high'
  ctx.clearRect(x, y, cellSize, cellSize)
  function band(start: number, end: number) {
    ctx.drawImage(source, left + cropX * sx, top + start * sy, cellSize * sx, (end - start) * sy,
      x, y + packedRow(start), cellSize, packedRow(end) - packedRow(start))
  }
  band(0, chinStart)
  band(chinStart, jacketStart + 3)
}

export function followCursor(hero: HTMLElement, still: HTMLImageElement) {
  const image = new Image()
  const originals = new Image()
  let project: ReturnType<typeof createPortraitMesh> | null = null
  let eyes: ReturnType<typeof createPortraitEyes> | null = null
  let canvas = document.createElement('canvas')
  let renderer: ReturnType<typeof createPortraitGL> | ReturnType<typeof createPortrait2D> = null
  let active = true
  let pointer: { x: number, y: number } | null = null
  let target = neutral
  let headTarget = neutral
  let returning = false
  let entry: { start: number, head: typeof neutral, eyes: typeof neutral } | null = null
  let dirty = false
  let resize = false, usingGL = false
  const yaw = { value: 0, velocity: 0 }
  const pitch = { value: 0, velocity: 0 }
  const lookX = { value: 0, velocity: 0 }
  const lookY = { value: 0, velocity: 0 }
  let raf = 0, lastTime = 0
  let idle = 0, nextView = 0
  let blinkTimer = 0, blinkStart = 0, blinkDuration = 0
  let repeatBlink = false, wink = false
  let returnStartedAt: number | null = null

  function settled() {
    return !entry && yaw.value === headTarget.yaw && pitch.value === headTarget.pitch &&
      lookX.value === target.yaw && lookY.value === target.pitch &&
      yaw.velocity === 0 && pitch.velocity === 0 &&
      lookX.velocity === 0 && lookY.velocity === 0
  }

  // Sleep between blinks, including when the cursor is stationary.
  function queueBlink(elapsedWink = 0) {
    // A turn can replace a pending gesture, but never interrupt one in progress.
    if (!eyes || blinkDuration) return
    const forward = shouldWink(yaw.value, pitch.value, headTarget)
    if (blinkTimer) {
      if (forward === wink) return
      window.clearTimeout(blinkTimer)
      blinkTimer = 0
    }
    // Let the turn finish before closing one eye. A pending ordinary
    // blink must not play over the return gesture.
    if (returnStartedAt !== null && !forward) return
    wink = forward
    const next = returnStartedAt !== null
      ? planWink(performance.now() - returnStartedAt, true)
      : wink ? planWink(elapsedWink) : planBlink(repeatBlink)
    returnStartedAt = null
    repeatBlink = false
    blinkTimer = window.setTimeout(() => {
      blinkTimer = 0
      blinkStart = performance.now()
      blinkDuration = next.duration
      repeatBlink = next.repeat
      schedule()
    }, next.delay)
  }

  function pause() {
    window.clearTimeout(blinkTimer)
    blinkTimer = 0
    repeatBlink = false
    returnStartedAt = null
    cancelAnimationFrame(raf)
    raf = 0
  }

  function visibilityChanged() {
    if (document.hidden) {
      pointer = null
      pause()
    } else {
      schedule()
    }
  }

  function aim(face: DOMRect) {
    if (!pointer) return neutral
    const bounds = hero.getBoundingClientRect()
    if (pointer.y < bounds.top || pointer.y > bounds.bottom) return neutral
    return aimAt(pointer.x, pointer.y, face, {
      width: window.innerWidth, height: window.innerHeight,
    })
  }

  function tick(now: number) {
    raf = 0
    if (!renderer || !project) return
    if (dirty) {
      // Check the drawing itself on input. The transparent still can be
      // reported outside the viewport even while the canvas is visible.
      const face = canvas.getBoundingClientRect()
      if (face.bottom <= 0 || face.top >= window.innerHeight) {
        pause()
        return
      }
      const next = aim(face)
      if ((returning && next !== neutral) || (target === neutral) !== (next === neutral)) {
        // Trigger once per exit, cancel on re-entry and avoid a double wink.
        window.clearTimeout(blinkTimer)
        blinkTimer = 0
        returnStartedAt = next === neutral && !(wink && blinkDuration > 0) ? now : null
        entry = {
          start: now,
          head: { yaw: yaw.value, pitch: pitch.value },
          eyes: { yaw: lookX.value, pitch: lookY.value },
        }
      }
      returning = false
      target = next
      headTarget = headAim(target)
      dirty = false
    }
    const redraw = resize
    if (resize) {
      sizeCanvas()
      resize = false
    }
    const elapsed = Math.min(40, Math.max(0, now - lastTime))
    lastTime = now
    queueBlink()
    if (!redraw && settled() && !blinkDuration) return
    const head = entry ? approachAim(entry.head, headTarget, now - entry.start) : headTarget
    const look = entry ? approachAim(entry.eyes, target, now - entry.start) : target
    if (head === headTarget) entry = null
    advanceHead(yaw, pitch, head, elapsed)
    advance(lookX, look.yaw, elapsed, 19)
    advance(lookY, look.pitch, elapsed, 19)
    const phase = blinkDuration ? (now - blinkStart) / blinkDuration : 0
    const lids = lidAmounts(phase, wink)
    const frame = project(yaw.value, pitch.value, yaw.velocity, pitch.velocity, lids.brow)
    const gaze = gazeOffset(lookX.value, lookY.value, yaw.value, pitch.value)
    eyes?.(frame.views, gaze.x, gaze.y, lids, renderer.updateEyes)
    const gazeMotion = Math.max(Math.abs(gaze.x), Math.abs(gaze.y))
    renderer.draw(frame, Math.min(1, Math.max(gazeMotion, lids.screenLeft * 4)),
      Math.min(1, Math.max(gazeMotion, lids.screenRight * 4)))
    if (phase >= 1) {
      blinkDuration = 0
      queueBlink(wink ? performance.now() - blinkStart : 0)
    }
    if (!settled() || blinkDuration) raf = requestAnimationFrame(tick)
  }

  // Coalesce high-frequency pointer events into one layout read per frame.
  function schedule() {
    dirty = true
    if (!renderer || raf || document.hidden) return
    lastTime = performance.now()
    raf = requestAnimationFrame(tick)
  }
  function move(event: PointerEvent) {
    if (event.pointerType === 'touch') return
    // Leave and re-entry can arrive before the same animation frame.
    if (!pointer) returning = true
    pointer = { x: event.clientX, y: event.clientY }
    schedule()
  }
  function onResize() {
    // The software renderer owns its fixed-size output buffer.
    resize = usingGL
    schedule()
  }
  function sizeCanvas() {
    // Render at least two samples per CSS pixel along each axis so fine
    // edges stay stable between display pixels, including after a resize.
    const pixels = Math.ceil(still.parentElement!.clientWidth * Math.max(2, window.devicePixelRatio))
    const resolution = Math.min(frameSize * 3, Math.max(512, pixels))
    if (canvas.width !== resolution) canvas.width = canvas.height = resolution
  }
  function center() {
    pointer = null
    schedule()
  }
  // Prepare the remaining view coordinates between frames. The first
  // sweep across the ears otherwise has to register two new views mid-turn.
  function prepareViews(deadline: IdleDeadline) {
    if (!active || !project || !renderer) return
    while (nextView < columns * columns && deadline.timeRemaining() > 5) {
      project.prepareView(nextView++)
    }
    idle = nextView < columns * columns
      ? requestIdleCallback(prepareViews)
      : 0
  }
  function showStill() {
    pause()
    if (idle) cancelIdleCallback(idle)
    document.removeEventListener('visibilitychange', visibilityChanged)
    still.style.removeProperty('opacity')
    canvas.remove()
    renderer?.dispose()
    renderer = null
  }

  function start(data: ArrayBuffer) {
    if (!active) return
    if (!still.naturalWidth || image.naturalWidth !== atlasSize || image.naturalHeight !== atlasSize) return
    const source = document.createElement('canvas')
    source.width = image.naturalWidth
    source.height = image.naturalHeight
    const ctx = source.getContext('2d', { willReadFrequently: true })
    const hasOriginals = !!ctx && originals.naturalWidth === 3 * frameSize && originals.naturalHeight === 3 * frameSize
    if (ctx) {
      ctx.drawImage(image, 0, 0)
      if (hasOriginals) {
        drawCell(ctx, originals, leftView, 0, frameSize)
        drawCell(ctx, originals, downLeftView, 0, 2 * frameSize)
      }
    }
    if (ctx) {
      drawCell(ctx, still, centerView, frontCrop.left, 0, frontCrop.width / frameSize, frontCrop.height / frameSize)
      prepareProfiles(ctx)
    }
    const contours = ctx ? createEarAtlas(ctx) : undefined
    project = createPortraitMesh(data, hasOriginals)
    sizeCanvas()
    renderer = createPortraitGL(canvas, ctx ? source : image, still, contours)
    usingGL = !!renderer
    if (ctx) {
      eyes = createPortraitEyes((x, y, w, h) => ctx.getImageData(x, y, w, h), hasOriginals)
    }
    if (!renderer && ctx) {
      // A failed GL setup can still own its canvas. Use a fresh 2D context.
      canvas = document.createElement('canvas')
      renderer = createPortrait2D(canvas, ctx, still, contours)
    }
    source.width = source.height = 0
    if (!renderer) return
    canvas.className = 'pointer-events-none absolute inset-0 size-full'
    canvas.setAttribute('aria-hidden', 'true')
    canvas.addEventListener('webglcontextlost', showStill)
    still.after(canvas)
    renderer.draw(project(yaw.value, pitch.value))
    still.style.opacity = '0'
    document.addEventListener('visibilitychange', visibilityChanged)
    if (typeof requestIdleCallback === 'function') idle = requestIdleCallback(prepareViews)
    schedule()
  }

  image.src = views
  originals.src = drawings
  const loading = new AbortController()
  const coordinates = fetch(landmarks, { signal: loading.signal }).then(response => {
    if (!response.ok) throw new Error('Portrait coordinates unavailable')
    return response.arrayBuffer()
  })
  Promise.all([image.decode(), coordinates, still.decode(), originals.decode().catch(() => undefined)]).then(([, data]) => start(data)).catch(() => {
    if (active) showStill()
  })
  window.addEventListener('pointermove', move)
  window.addEventListener('scroll', schedule, { passive: true })
  window.addEventListener('resize', onResize)
  document.documentElement.addEventListener('pointerleave', center)
  window.addEventListener('blur', center)
  return () => {
    active = false
    loading.abort()
    window.removeEventListener('pointermove', move)
    window.removeEventListener('scroll', schedule)
    window.removeEventListener('resize', onResize)
    document.documentElement.removeEventListener('pointerleave', center)
    window.removeEventListener('blur', center)
    canvas.removeEventListener('webglcontextlost', showStill)
    showStill()
  }
}
