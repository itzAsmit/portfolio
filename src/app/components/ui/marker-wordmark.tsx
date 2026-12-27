import { useId, useRef } from 'react'
import { gsap, motionOk, useGSAP } from '@/lib/gsap'
import { seats, trackMascotGaze, WordmarkMascots } from './wordmark-mascots'

// Lettering and pointer springs adapted from @kedhareswer's Marker Wordmark Footer.
const strokes = {
  h: 'M12 -196 L5 0 M10 -66 C20 -104 44 -114 64 -114 C88 -114 98 -94 96 -58 L93 0',
  e: 'M12 -58 L96 -68 C96 -104 74 -116 52 -116 C26 -116 8 -92 8 -58 C8 -24 28 0 56 0 C78 0 92 -12 100 -28',
  l: 'M13 -196 Q2 -53 8 0',
  o: 'M62 -113 C32 -124 6 -92 7 -53 C8 -17 27 3 56 0 C87 -2 104 -30 101 -66 C99 -96 80 -114 59 -113',
  f: 'M79 -177 C50 -194 29 -177 29 -139 L23 0 M2 -98 L76 -108',
  r: 'M10 -112 L5 0 M10 -62 C18 -98 40 -114 72 -106',
  i: 'M12 -108 L7 0 M14 -156 L15 -159',
  n: 'M9 -111 L6 0 M9 -68 C22 -104 49 -120 71 -111 C97 -101 93 -59 91 0',
  d: 'M96 -60 C96 -98 76 -112 54 -112 C26 -112 8 -90 8 -56 C8 -22 26 0 54 0 C78 0 94 -16 96 -60 M100 -196 L94 0',
  s: 'M90 -98 C72 -120 26 -122 24 -86 C22 -56 88 -62 86 -28 C84 2 32 6 8 -16',
  '!': 'M13 -180 Q8 -112 10 -57 M9 -3 L9 0',
}

// Separate baselines and angles so the ascenders tuck into the top line.
function letter(key: keyof typeof strokes, x: number, y: number, angle: number, scale = 1.5) {
  const cx = key === 'l' || key === 'i' || key === '!' ? 10 : 48
  return { paths: strokes[key].split(/(?=M)/), x, y, angle, scale, cx }
}
const letters = [
  letter('h', 192, 222, -7, 1.75), letter('e', 398, 229, 7, 1.8),
  letter('l', 607, 239, -8, 1.8), letter('l', 695, 224, 6, 1.8), letter('o', 768, 221, -8, 1.8),
  letter('f', 40, 431, -8), letter('r', 185, 415, 7), letter('i', 308, 429, -6),
  letter('e', 367, 421, 8), letter('n', 533, 435, -7, 1.45), letter('d', 698, 422, 6, 1.45),
  letter('s', 856, 434, -8), letter('!', 1049, 422, 4), letter('!', 1120, 435, 12),
]

function spring() {
  let value = 0, speed = 0
  return {
    get speed() { return speed },
    kick(impulse: number) { speed += impulse },
    step(target: number, dt: number, held: boolean) {
      const k = held ? 210 : 70
      const damping = 2 * Math.sqrt(k) * (held ? .9 : .62)
      speed += (k * (target - value) - damping * speed) * dt
      value += speed * dt
      if (Math.abs(target - value) + Math.abs(speed) < .02) {
        speed = 0
        value = target
      }
      return value
    },
  }
}

function interact(svg: SVGSVGElement, groups: SVGGElement[], riders: (SVGGElement | null)[]) {
  const stopGaze = trackMascotGaze(svg)
  // A rider inherits its letter's spring. Its own spring sits above the
  // drawing's scale and flip so dragging always follows the pointer.
  const bodies = [
    ...groups.map((group, i) => {
      const { x, y, cx, scale } = letters[i]
      return { group, x, y, pivotX: cx * scale, pivotY: -60 }
    }),
    ...Array.from(svg.querySelectorAll<SVGGElement>('[data-mascot]'), (group, i) => {
      const { x, y, size, box } = seats[i]
      return { group, x, y, pivotX: 0, pivotY: (box[1] + box[3] / 2) * size }
    }),
  ]
  const springs = bodies.map(() => ({ x: spring(), y: spring(), r: spring() }))
  let pointer: DOMPoint | null = null
  let drag: { i: number, id: number, start: DOMPoint, clientX: number, clientY: number } | null = null
  let moved = false
  let raf = 0, last = 0
  const frame = (now: number) => {
    const dt = Math.min(.033, Math.max(.001, (now - last) / 1000))
    last = now
    let moving = false
    bodies.forEach(({ group, x: originX, y: originY, pivotX, pivotY }, i) => {
      const s = springs[i]
      const held = drag?.i === i
      let x = 0, y = 0, turn = 0
      if (pointer && drag && held) {
        x = gsap.utils.clamp(-320, 320, pointer.x - drag.start.x)
        y = gsap.utils.clamp(-260, 220, pointer.y - drag.start.y)
        turn = gsap.utils.clamp(-22, 22, s.x.speed * .03)
      } else if (pointer && !drag) {
        const mascot = i >= groups.length
        const dx = pointer.x - originX - pivotX
        const dy = pointer.y - originY - pivotY
        const reach = mascot ? 105 : 230
        const weight = Math.exp(-(dx * dx + dy * dy) / (2 * reach ** 2))
        const lean = gsap.utils.clamp(-1, 1, dx / (mascot ? 105 : 260)) * weight
        x = lean * 14
        y = -weight * (mascot ? 10 : 20)
        turn = lean * (mascot ? 12 : 9)
      }
      const tx = s.x.step(x, dt, held), ty = s.y.step(y, dt, held), r = s.r.step(turn, dt, held)
      const pose = `translate(${tx} ${ty}) rotate(${r} ${pivotX} ${pivotY})`
      group.setAttribute('transform', pose)
      riders[i]?.setAttribute('transform', pose)
      if (s.x.speed || s.y.speed || s.r.speed) moving = true
    })
    raf = moving ? requestAnimationFrame(frame) : 0
  }
  const wake = () => {
    if (raf) return
    last = performance.now()
    raf = requestAnimationFrame(frame)
  }
  const move = (event: PointerEvent) => {
    if (!event.isPrimary) return
    const matrix = svg.getScreenCTM()
    if (!matrix) return
    pointer = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse())
    if (drag && Math.hypot(event.clientX - drag.clientX, event.clientY - drag.clientY) > 6) moved = true
    wake()
  }
  const down = (event: PointerEvent) => {
    if (!event.isPrimary || event.button !== 0) return
    moved = false
    move(event)
    const start = pointer
    if (!start) return
    const target = event.target as Element
    const group = target.closest<SVGGraphicsElement>('[data-hit]')
    if (group) {
      const i = Number(group.dataset.hit)
      drag = { i, id: event.pointerId, start, clientX: event.clientX, clientY: event.clientY }
      const capture = i >= groups.length ? group : svg
      capture.setPointerCapture(event.pointerId)
    }
    letters.forEach((l, i) => {
      const dx = l.x + l.cx * l.scale - start.x, dy = l.y - 60 - start.y
      const weight = Math.exp(-(dx * dx + dy * dy) / (2 * 200 ** 2))
      springs[i].y.kick(420 * weight)
      springs[i].r.kick(Math.sign(dx) * 200 * weight)
    })
  }
  const leave = () => {
    if (drag) return
    pointer = null
    wake()
  }
  const preventDragClick = (event: MouseEvent) => {
    if (moved && event.detail) event.stopPropagation()
  }
  const up = (event: PointerEvent) => {
    if (drag && drag.id !== event.pointerId) return
    drag = null
    leave()
  }
  svg.addEventListener('pointermove', move)
  svg.addEventListener('pointerdown', down)
  svg.addEventListener('pointerleave', leave)
  svg.addEventListener('pointerup', up)
  svg.addEventListener('pointercancel', up)
  svg.addEventListener('lostpointercapture', up)
  svg.addEventListener('click', preventDragClick, true)
  return () => {
    cancelAnimationFrame(raf)
    svg.removeEventListener('pointermove', move)
    svg.removeEventListener('pointerdown', down)
    svg.removeEventListener('pointerleave', leave)
    svg.removeEventListener('pointerup', up)
    svg.removeEventListener('pointercancel', up)
    svg.removeEventListener('lostpointercapture', up)
    svg.removeEventListener('click', preventDragClick, true)
    bodies.forEach(({ group }) => group.removeAttribute('transform'))
    riders.forEach(g => g?.removeAttribute('transform'))
    stopGaze()
  }
}

export function MarkerWordmark() {
  const ref = useRef<SVGSVGElement>(null)
  const id = useId()
  useGSAP(() => {
    const svg = ref.current!
    const mm = gsap.matchMedia()
    mm.add(motionOk, () => {
      const groups = Array.from(svg.querySelectorAll<SVGGElement>('[data-letter]'))
      const riders = groups.map((_, i) => svg.querySelector<SVGGElement>(`[data-rider="${i}"]`))
      // Measure the footer, since the wordmark moves and scales when the
      // form opens. Finish writing before that split and retrace on the way up.
      const draw = gsap.timeline({
        scrollTrigger: {
          trigger: svg.closest('footer') ?? svg,
          start: 'top 70%',
          end: 'top 6%',
          scrub: 0.35,
        },
      })
      groups.forEach((g, i) => {
        draw.from(g.parentNode, { opacity: 0, y: 34, duration: .7 }, i * .095)
        g.querySelectorAll('path').forEach(path => {
          draw.fromTo(path, { strokeDasharray: '1 2', strokeDashoffset: 1.05 },
            { strokeDashoffset: 0, duration: .8, ease: 'power2.inOut' },
            i * .095 + Number(path.dataset.pen) * .17)
        })
      })
      // Keep arrivals inside the handwriting timeline so they also reverse.
      riders.forEach((rider, i) => {
        const art = rider?.querySelector<SVGGElement>('[data-arrival]')
        if (!art) return
        const drop = art.dataset.arrival === 'drop'
        draw.from(art, {
          autoAlpha: 0, y: drop ? -26 : 18, scale: drop ? .92 : .68,
          transformOrigin: '50% 100%', duration: .46, ease: 'back.out(1.6)',
        }, i * .095 + .57)
      })
      return interact(svg, groups, riders)
    })
    return () => mm.revert()
  }, { scope: ref })

  return (
    <svg ref={ref} role="group" aria-label="Meet the mascots" viewBox="0 0 1190 480" preserveAspectRatio="none"
      className="block aspect-[1.52] w-[calc(100%+1rem)] max-w-[min(90rem,145svh)] touch-pan-y select-none overflow-visible sm:aspect-[2.58] sm:w-full"
      fill="none" stroke="currentColor" strokeWidth="30" strokeLinecap="round" strokeLinejoin="round">
      {/* Cut the gaps out of the ink so the paper and rotating type show through. */}
      <mask id={id} maskUnits="userSpaceOnUse" x="-360" y="-310" width="1910" height="1080" stroke="white">
        {letters.map(({ x, y, paths, scale, cx, angle }, i) => (
          <g key={i} id={`${id}-letter-${i}`} transform={`translate(${x} ${y})`}>
            <g>
              <g data-letter="">
                <g transform={`rotate(${angle} ${cx * scale} -60) scale(${scale} 1)`}>
                  {paths.map((d, j) => (
                    <path key={`gap${j}`} data-pen={j} pathLength="1" d={d} stroke="black" strokeWidth="46" />
                  ))}
                  {paths.map((d, j) => <path key={j} data-pen={j} pathLength="1" d={d} />)}
                </g>
              </g>
            </g>
          </g>
        ))}
      </mask>
      <rect x="-360" y="-310" width="1910" height="1080" stroke="none" fill="currentColor"
        mask={`url(#${id})`} pointerEvents="none" />
      {/* The invisible hit areas follow the same moving paths as the mask. */}
      {letters.map((_, i) => (
        <use key={i} href={`#${id}-letter-${i}`} data-hit={i} opacity="0"
          className="motion-safe:cursor-grab active:cursor-grabbing" />
      ))}
      <WordmarkMascots id={id} letters={letters} />
    </svg>
  )
}
