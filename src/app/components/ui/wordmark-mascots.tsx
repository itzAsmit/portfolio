// Mascot drawings adapted from @kedhareswer's Doodle Crew Footer (21st.dev, MIT).
import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { prefersReducedMotion } from '@/lib/gsap'
import './wordmark-mascots.css'

type Ink = { hatch: string }

function Eye({ x, y, r = 0, pupil, travel }: {
  x: number, y: number, r?: number, pupil: number, travel: number
}) {
  return (
    <g data-eye="" transform={`translate(${x} ${y})`}>
      <g className="crew-blink">
        {r > 0 && <circle r={r} strokeWidth="1.8" />}
        <g data-pupil={travel} stroke="none">
          <circle r={pupil} fill="currentColor" />
          <circle cx={pupil * .35} cy={-pupil * .4} r={pupil * .32} />
        </g>
      </g>
    </g>
  )
}

function Yeti({ hatch }: Ink) {
  return (
    <>
      <ellipse fill="currentColor" opacity=".14" stroke="none" cy="2" rx="54" ry="5" />
      <path d="M-40 -92 C-62 -92 -70 -76 -68 -56 L-66 -30 C-64 -18 -54 -16 -44 -20 Z" />
      <path d="M-40 -92 C-62 -92 -70 -76 -68 -56 L-66 -30 C-64 -18 -54 -16 -44 -20 Z" fill={hatch} stroke="none" />
      <path fill="none" d="M-67 -64 C-58 -59 -50 -59 -43 -64" />
      <path d="M-30 -104 C-40 -112 -44 -124 -40 -138 C-32 -129 -22 -122 -13 -114 Z" />
      <path d="M18 -114 C26 -124 36 -130 47 -133 C45 -120 41 -110 32 -101 Z" />
      <path fill="none" d="M-38 -124 L-28 -119 M39 -125 L33 -116" />
      <path d="M-44 -2 C-54 -28 -54 -66 -42 -90 C-32 -110 -14 -118 2 -118 C22 -118 40 -108 48 -88 C58 -64 58 -28 48 -2 C30 4 -26 4 -44 -2 Z" />
      <path d="M40 -96 C54 -66 54 -30 46 -4 C40 -2 34 -1 30 0 C40 -30 42 -64 33 -101 Z" fill={hatch} stroke="none" />
      <path fill="none" d="M-7 -117 C-5 -126 1 -128 3 -120 C5 -127 11 -126 11 -116" />
      <path fill="none" strokeWidth="1.5" d="M-14 -24 l-3 4 M8 -40 l3 4 M14 -46 l3 3 M20 -30 l3 3" />
      <path fill="none" d="M-48 -62 C-22 -50 10 -32 49 -26 M-50 -52 C-24 -40 8 -22 49 -16" />
      <rect x="-12" y="-46" width="15" height="13" rx="2.5" transform="rotate(26 -4.5 -39.5)" />
      <path d="M-46 -60 C-62 -50 -63 -29 -51 -19 C-45 -15 -38 -19 -40 -28 C-43 -36 -40 -46 -36 -52" />
      <path d="M46 -58 C61 -46 61 -26 51 -18 C45 -14 38 -18 40 -26 C43 -34 41 -44 37 -50" />
      <path d="M-37 -2 C-41 -14 -23 -19 -16 -7 C-14 0 -26 4 -37 -2 Z M37 -2 C41 -14 23 -19 16 -7 C14 0 26 4 37 -2 Z" />
      <path fill="none" strokeWidth="1.5" d="M-30 -4 l1 -4 M-24 -3 l1 -4 M30 -4 l-1 -4 M24 -3 l-1 -4" />
      <path fill="none" d="M-23 -98 L-9 -96 M6 -98 L20 -100 M-12 -70 C-6 -64 6 -64 12 -71" />
      <path d="M3 -66.5 L5.5 -60 L8 -67.5 Z" />
      <Eye x={-15} y={-86} r={8} pupil={3.6} travel={3.6} />
      <Eye x={13} y={-88} r={8} pupil={3.6} travel={3.6} />
    </>
  )
}

function Bird({ hatch }: Ink) {
  return (
    <g className="crew-bird">
      <path fill="none" d="M-5 0 L-5 -7 M-9 0 L-1 0 M5 0 L5 -7 M1 0 L9 0" />
      <path d="M-17 -16 C-26 -18 -31 -14 -33 -9 C-26 -10 -20 -8 -15 -10 Z" />
      <path d="M-18 -14 C-20 -30 -10 -40 2 -40 C16 -40 22 -28 20 -16 C18 -6 8 -4 0 -4 C-10 -4 -17 -8 -18 -14 Z" />
      <path d="M-11 -25 C-3 -26 1 -18 -3 -13 C-9 -12 -15 -17 -11 -25 Z" fill={hatch} />
      <path fill="#ff9f1c" d="M19 -30 L29 -27 L19 -23 Z" />
      <path fill="#ff762c" d="M-3 -38 L4 -59 L12 -37 Z" />
      <path fill="none" strokeWidth="1.5" d="M-1 -44 L10 -46 M1 -51 L8 -52" />
      <circle cx="4" cy="-60" r="2.8" />
      <Eye x={3} y={-30} r={4.6} pupil={2.3} travel={2} />
      <Eye x={12} y={-31} r={4.6} pupil={2.3} travel={2} />
    </g>
  )
}

function Kid({ hatch }: Ink) {
  return (
    <>
      <path d="M-15 -6 L-3 -6 C-3 8 -5 20 -6 30 L-15 30 C-15 18 -16 6 -15 -6 Z" />
      <path d="M3 -6 L15 -6 C17 6 19 16 22 27 L12 30 C10 18 6 6 3 -6 Z" />
      <path d="M3 -6 L15 -6 C17 6 19 16 22 27 L12 30 C10 18 6 6 3 -6 Z" fill={hatch} stroke="none" />
      <path fill="currentColor" d="M-17 30 C-20 34 -20 40 -14 41 L-2 41 C2 40 0 34 -5 30 Z M11 29 C8 34 10 40 16 40 L26 38 C29 36 27 30 22 27 Z" />
      <path d="M-20 -4 C-22 -20 -18 -38 -10 -44 L10 -44 C18 -38 22 -20 20 -4 Z" />
      <path fill="none" strokeWidth="3.4" d="M-19.5 -14 L19.5 -14 M-18.5 -26 L18.5 -26 M-14 -36 L14 -36" />
      <path fill="none" d="M-18 -36 C-28 -28 -30 -14 -26 -5 M18 -36 C27 -30 30 -18 28 -7" />
      <circle cx="-26" cy="-3" r="4" />
      <circle cx="28" cy="-4" r="4" />
      <circle cx="-17" cy="-58" r="4" />
      <circle cx="17" cy="-58" r="4" />
      <circle cy="-60" r="17" />
      <path fill="none" strokeWidth="1.5" d="M-11 -52 l2 -2 M-8 -52 l2 -2 M8 -52 l2 -2 M11 -52 l2 -2" />
      <path fill="none" d="M-5 -50 C-2 -47 2 -47 5 -50" />
      <path d="M-15 -70 C-14 -87 14 -87 15 -70 Z" />
      <path d="M-27 -68 C-16 -75 16 -75 27 -68 C18 -63 -18 -63 -27 -68 Z" />
      <path fill="none" strokeWidth="3.4" d="M-14.5 -74 C-6 -77 6 -77 14.5 -74" />
      <Eye x={-6} y={-58} pupil={2.5} travel={1.8} />
      <Eye x={6.5} y={-58} pupil={2.5} travel={1.8} />
    </>
  )
}

function Ghost({ hatch }: Ink) {
  // Crop the sheet at the letter edge so only the face and gripping hands show.
  return (
    <g transform="translate(0 27)">
      <g className="crew-ghost">
        <path d="M-23 -24 L-23 -40 C-23 -59 -12 -67 0 -67 C12 -67 23 -59 23 -40 L23 -24 Q0 -28 -23 -24 Z" />
        <path d="M13 -61 C21 -54 23 -46 23 -36 L23 -25 L15 -26 L15 -36 C15 -46 15 -54 13 -61 Z" fill={hatch} stroke="none" />
        <path fill="none" strokeWidth="1.5" d="M-16 -56 C-12 -61 -6 -63 -2 -63" />
        <path fill="currentColor" d="M-5 -33 C-3 -27 4 -27 6 -33 Z" />
        <path fill="none" strokeWidth="1.5" d="M-17 -35 l3 -2 M-14 -34 l3 -2 M14 -35 l3 -2 M17 -34 l3 -2" />
        <Eye x={-8} y={-44} r={6.5} pupil={3.2} travel={3} />
        <Eye x={9} y={-44} r={6.5} pupil={3.2} travel={3} />
      </g>
      <g transform="translate(0 7)">
        <path d="M-25 -32 C-27 -38 -21 -42 -17 -38 C-15 -42 -10 -41 -10 -36 L-11 -30 C-15 -28 -22 -28 -25 -32 Z" />
        <path d="M25 -32 C27 -38 21 -42 17 -38 C15 -42 10 -41 10 -36 L11 -30 C15 -28 22 -28 25 -32 Z" />
      </g>
    </g>
  )
}

function Cat({ hatch }: Ink) {
  return (
    <>
      <ellipse fill="currentColor" opacity=".14" stroke="none" cx="4" cy="2" rx="32" ry="4" />
      <g className="crew-tail">
        <path d="M18 -4 C42 -4 52 -24 46 -44 C44 -51 36 -53 34 -46 C40 -30 34 -16 16 -14 Z" />
        <path fill="none" strokeWidth="1.5" d="M40 -16 l5 4 M45 -30 l6 1 M43 -42 l6 -3" />
      </g>
      <path d="M-22 0 C-28 -18 -24 -42 -14 -52 L14 -52 C24 -42 28 -18 22 0 C10 3 -10 3 -22 0 Z" />
      <path d="M14 -46 C24 -36 26 -16 22 0 C18 1 14 2 12 2 C16 -14 16 -32 10 -46 Z" fill={hatch} stroke="none" />
      <path fill="none" d="M-8 -30 L-9 -1 M8 -30 L9 -1" />
      <path d="M-16 1 C-16 -5 -3 -5 -3 1 Z M3 1 C3 -5 16 -5 16 1 Z" />
      <path fill="#ff762c" d="M-18 -55 C-6 -49 6 -49 18 -55 L17 -46 C6 -40 -6 -40 -17 -46 Z" />
      <path fill="#ff762c" d="M9 -45 L18 -32 L6 -37 Z" />
      <path d="M-22 -86 L-25 -107 L-7 -96 Z M8 -96 L23 -108 L22 -86 Z" />
      <path fill="none" strokeWidth="1.5" d="M-20 -92 L-21 -101 M18 -101 L18 -92" />
      <path d="M-26 -70 C-28 -88 -16 -98 0 -98 C16 -98 28 -88 26 -70 C24 -56 12 -50 0 -50 C-12 -50 -24 -56 -26 -70 Z" />
      <path fill="none" strokeWidth="1.5" d="M-4 -97 L-3 -90 M3 -97 L3 -91" />
      <path fill="none" d="M-26 -80 C-14 -83 4 -87 25 -93" />
      <ellipse fill="currentColor" cx="-10" cy="-76" rx="7.5" ry="6.5" />
      <path fill="currentColor" d="M-2.5 -68 L2.5 -68 L0 -64.5 Z" />
      <path fill="none" d="M0 -64.5 C-1 -60.5 -5 -60.5 -6 -62.5 M0 -64.5 C1 -60.5 5 -60.5 6 -62.5" />
      <path fill="none" strokeWidth="1.5" d="M-15 -66 L-29 -68 M-15 -63 L-28 -59 M15 -66 L29 -68 M15 -63 L28 -59" />
      <Eye x={10} y={-76} r={6} pupil={2.8} travel={2.6} />
    </>
  )
}

function Mushroom({ hatch }: Ink) {
  return (
    <g className="crew-mushroom">
      <ellipse fill="currentColor" opacity=".14" stroke="none" cy="2" rx="18" ry="3" />
      <path fill="none" d="M-10 -15 L-17 -9 M10 -15 L17 -11" />
      <path d="M-10 0 C-12 -10 -10 -22 -8 -28 L8 -28 C10 -22 12 -10 10 0 C4 2 -4 2 -10 0 Z" />
      <path d="M5 -27 C9 -20 11 -10 10 0 C8 1 6 1.5 4 1.5 C6 -8 6 -18 2 -27 Z" fill={hatch} stroke="none" />
      <path fill="#ff4d4d" d="M-25 -28 C-27 -45 -12 -55 0 -55 C12 -55 27 -45 25 -28 C14 -23 -14 -23 -25 -28 Z" />
      <circle cx="-12" cy="-40" r="4.2" />
      <circle cx="6" cy="-46" r="3.4" />
      <circle cx="15" cy="-34" r="3" />
      <circle cx="-2" cy="-33" r="2.4" />
      <path fill="none" d="M-2 -10 C-1 -8 1 -8 2 -10" />
      <Eye x={-4.5} y={-16} pupil={1.9} travel={1.3} />
      <Eye x={4.5} y={-16} pupil={1.9} travel={1.3} />
    </g>
  )
}

// Seats are in the marker's 1190 × 480 drawing. Hit boxes are in each
// character's own coordinates, including the kid's dangling legs.
export const seats = [
  { Art: Yeti, letter: 5, x: 104, y: 232, size: .98, box: [-70, -140, 130, 144],
    name: 'Bruno', says: 'Hungry. Got snacks?' },
  { Art: Bird, letter: 0, x: 303, y: 91, size: 1.27, box: [-35, -65, 68, 69],
    name: 'Pip', says: 'Tweet us! Seriously.' },
  { Art: Kid, letter: 1, x: 492, y: 101, size: 1.09, box: [-33, -84, 66, 128],
    name: 'Juno', says: 'Up here! Best seat in the house.' },
  { Art: Mushroom, letter: 9, x: 609, y: 452, size: 1.04, box: [-31, -60, 62, 66],
    name: 'Morel', says: "I'm a fun guy." },
  { Art: Ghost, letter: 4, x: 858, y: 93, size: 1.62, box: [-28, -44, 56, 52],
    name: 'Boo', says: 'Boo! …sorry. Hi.' },
  { Art: Cat, letter: 12, x: 1082, y: 232, size: 1.07, box: [-32, -112, 84, 116],
    name: 'Patch', says: 'Arr. Nice cursor.' },
]

type Speech = { anchor: SVGGElement, says: string }

// The lettering scales and tilts, but the bubble should stay upright and
// readable even in the small split layout. Track only while it is open.
function SpeechBubble({ speech, dismiss }: { speech: Speech, dismiss: (next: null) => void }) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = ref.current!
    const header = document.querySelector('.site-header')
    const hit = speech.anchor.querySelector(':scope > rect')!
    let frame = 0
    let below = false
    const place = () => {
      const rect = hit.getBoundingClientRect()
      const top = header?.getBoundingClientRect().bottom ?? 0
      if (rect.bottom < top || rect.top > window.innerHeight || getComputedStyle(speech.anchor).visibility === 'hidden') {
        dismiss(null)
        return
      }
      const center = rect.left + rect.width / 2
      const left = Math.max(12, Math.min(center - el.offsetWidth / 2, document.documentElement.clientWidth - el.offsetWidth - 12))
      // Leave some slack so the spring settling near the header doesn't
      // make the bubble jump back and forth across the character.
      below = rect.top < top + el.offsetHeight + (below ? 52 : 16)
      const y = below ? rect.bottom + 12 : rect.top - el.offsetHeight - 12
      el.classList.toggle('is-below', below)
      el.style.transform = `translate3d(${left}px, ${y}px, 0)`
      el.style.setProperty('--tip', `${center - left}px`)
      frame = requestAnimationFrame(place)
    }
    place()
    const timeout = window.setTimeout(() => dismiss(null), 2600)
    return () => {
      cancelAnimationFrame(frame)
      window.clearTimeout(timeout)
    }
  }, [speech, dismiss])

  return createPortal(
    <div ref={ref} className="crew-speech" role="status"><span key={speech.says}>{speech.says}</span></div>,
    document.body,
  )
}

export function WordmarkMascots({ letters, id }: { letters: { x: number, y: number }[], id: string }) {
  const [speech, setSpeech] = useState<Speech | null>(null)
  const speak = (anchor: SVGGElement, says: string) => {
    setSpeech({ anchor, says })
    if (!prefersReducedMotion()) {
      anchor.querySelector('[data-hop]')?.animate([
        { transform: 'none' },
        { transform: 'scale(1.1, .86)' },
        { transform: 'translateY(-20px) scale(.96, 1.05)' },
        { transform: 'scale(1.06, .93)' },
        { transform: 'none' },
      ], { duration: 480, easing: 'ease-out' })
    }
  }

  return (
    <g fill="var(--background)" stroke="currentColor" strokeWidth="2.5">
      <defs>
        <pattern id={`${id}-hatch`} width="4.6" height="4.6" patternUnits="userSpaceOnUse" patternTransform="rotate(38)">
          <path d="M0 0v4.6" strokeWidth="1.25" />
        </pattern>
      </defs>
      {seats.map(({ Art, letter, x, y, size, name, says, box }, i) => {
        const host = letters[letter]
        return (
          <g key={letter} transform={`translate(${host.x} ${host.y})`}>
            <g data-rider={letter}>
              <g transform={`translate(${x - host.x} ${y - host.y})`}>
                <g data-mascot="">
                  <g transform={`scale(${Art === Cat ? -size : size} ${size})`}>
                    <g className="crew-size" style={{ '--blink-period': `${3.6 + i * .51}s` } as CSSProperties}>
                      <g data-arrival={Art === Kid || Art === Bird ? 'drop' : 'rise'}>
                        <g data-hit={letters.length + i} className="crew-button" role="button" tabIndex={0}
                          aria-label={name} onClick={event => speak(event.currentTarget, says)}
                          onKeyDown={event => {
                            if (event.key === 'Escape' && speech) {
                              event.preventDefault()
                              setSpeech(null)
                            }
                            if (event.key === 'Enter' || event.key === ' ') {
                              event.preventDefault()
                              if (!event.repeat) speak(event.currentTarget, says)
                            }
                          }}>
                          <g data-hop="">
                            <Art hatch={`url(#${id}-hatch)`} />
                          </g>
                          <rect x={box[0]} y={box[1]} width={box[2]} height={box[3]} rx="10" fill="transparent" stroke="none" />
                        </g>
                      </g>
                    </g>
                  </g>
                </g>
              </g>
            </g>
          </g>
        )
      })}
      {speech && <SpeechBubble speech={speech} dismiss={setSpeech} />}
    </g>
  )
}

// Read each eye's unblinking coordinate space before writing any transforms.
// This accounts for the mirrored cat, letter rotation and the shrinking footer.
export function trackMascotGaze(svg: SVGSVGElement) {
  const eyes = Array.from(svg.querySelectorAll<SVGGElement>('[data-pupil]'), pupil => ({
    pupil,
    origin: pupil.closest<SVGGElement>('[data-eye]')!,
    travel: Number(pupil.dataset.pupil),
  }))
  const look = (point: DOMPoint | null) => {
    const offsets = eyes.map(({ origin, travel }) => {
      const matrix = point && origin.getScreenCTM()
      if (!matrix) return ''
      const { x, y } = point.matrixTransform(matrix.inverse())
      const k = travel / Math.max(95, Math.hypot(x, y))
      return `translate(${x * k}px, ${y * k}px)`
    })
    eyes.forEach(({ pupil }, i) => { pupil.style.transform = offsets[i] })
  }

  let pointer: DOMPoint | null = null
  let visible = false
  let raf = 0
  const schedule = () => {
    if (!visible || raf) return
    raf = requestAnimationFrame(() => {
      raf = 0
      look(pointer)
    })
  }
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    schedule()
  })
  observer.observe(svg)
  const track = (event: PointerEvent) => {
    if (!event.isPrimary) return
    pointer = new DOMPoint(event.clientX, event.clientY)
    schedule()
  }
  const reset = () => {
    pointer = null
    schedule()
  }
  const release = (event: PointerEvent) => {
    if (event.pointerType === 'touch') reset()
  }
  window.addEventListener('pointermove', track, { passive: true })
  window.addEventListener('pointerdown', track, { passive: true })
  window.addEventListener('pointerup', release)
  window.addEventListener('pointercancel', reset)
  document.documentElement.addEventListener('pointerleave', reset)
  window.addEventListener('blur', reset)
  window.addEventListener('scroll', schedule, { passive: true })
  window.addEventListener('resize', schedule)
  return () => {
    observer.disconnect()
    cancelAnimationFrame(raf)
    window.removeEventListener('pointermove', track)
    window.removeEventListener('pointerdown', track)
    window.removeEventListener('pointerup', release)
    window.removeEventListener('pointercancel', reset)
    document.documentElement.removeEventListener('pointerleave', reset)
    window.removeEventListener('blur', reset)
    window.removeEventListener('scroll', schedule)
    window.removeEventListener('resize', schedule)
    look(null)
  }
}
