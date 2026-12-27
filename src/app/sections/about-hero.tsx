import { useRef } from 'react'
import { about } from '@/lib/content'
import { gsap, motionOk, useGSAP } from '@/lib/gsap'
import { followCursor } from '@/lib/portrait'
import { frontCrop } from '@/lib/portrait-grid.js'
import portrait from '../../assets/portrait-front.webp'
import './about-hero.css'

const frontStyle = {
  left: `${-100 * frontCrop.left / frontCrop.width}%`,
  width: `${100 * frontCrop.size / frontCrop.width}%`,
  height: `${100 * frontCrop.size / frontCrop.height}%`,
}

// Pencil construction marks stay on the page as the head turns in front of them.
function SketchGuides() {
  return (
    <svg className="about-guides" viewBox="0 0 640 640" fill="none" stroke="currentColor" strokeLinecap="round" aria-hidden="true">
      <defs>
        <linearGradient id="sketch-horizontal">
          <stop stopColor="currentColor" stopOpacity="0" />
          <stop offset=".14" stopColor="currentColor" />
          <stop offset=".84" stopColor="currentColor" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      {/* Compass passes and the lightly retraced upper arc. */}
      <g strokeWidth="1.3">
        <circle cx="316" cy="230" r="256" opacity=".14" />
        <path d="M60 242 A256 256 0 0 1 572 226 M63 202 Q75 78 189 7 M274 -21 Q316 -31 358 -22" opacity=".38" />
        <path d="M55 260 Q56 113 167 20 M395 -10 Q530 33 568 169 M570 259 Q559 321 524 372" opacity=".2" />
      </g>
      {/* Center, temple and margin rules. */}
      <path d="M320 -57 L320 647 M60 44 L59 585 M114 -32 L115 348 M171 36 L170 391 M473 29 L474 298 M540 213 L541 606 M573 -31 L572 358" opacity=".36" strokeWidth="1.2" />
      <path d="M318 -50 L319 16 M62 128 L61 240 M112 18 L113 293 M170 34 L168 179 M542 234 L543 384 M575 -29 L574 286" opacity=".21" />
      {/* Hairline, brow, eyes, jaw and shoulder measurements. */}
      <g stroke="url(#sketch-horizontal)">
        <path d="M91 43 L567 44 M50 111 L452 110 M70 148 H529 M49 182 L593 183 M108 254 L575 255 M97 323 L573 324 M110 358 H595" opacity=".27" />
        <path d="M130 2 L521 3 M84 75 H549 M-14 226 L649 225 M-3 392 L630 393 M206 444 L662 443" strokeWidth="1.4" opacity=".48" />
        <path d="M109 39 H585 M47 113 L539 114 M-25 229 L630 228 M60 258 H560 M65 395 L607 394 M161 446 L657 447" opacity=".2" />
      </g>
      <g strokeWidth="1.45" opacity=".75">
        {[[320, -26], [171, 43], [540, 44], [60, 226], [114, 226], [540, 225], [572, 225], [59, 565], [603, 443]].map(([x, y]) => (
          <path key={x + '-' + y} transform={`translate(${x} ${y})`} d="M-5 .4 L5 -.3 M.3 -5 L-.4 5 M-1 -1 L1 1" />
        ))}
      </g>
    </svg>
  )
}

function Postmark() {
  return (
    <svg className="about-postmark" viewBox="0 0 218 144" aria-hidden="true">
      <defs>
        <path id="stamp-name" d="M 19,72 A 53,53 0 0,1 125,72" />
        <path id="stamp-place" d="M 9,72 A 63,63 0 0,0 135,72" />
        <filter id="stamp-ink">
          <feTurbulence type="fractalNoise" baseFrequency=".42" numOctaves="3" result="grain" />
          <feDisplacementMap in="SourceGraphic" in2="grain" scale="1.7" xChannelSelector="R" yChannelSelector="G" result="print" />
          <feColorMatrix in="grain" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 2 -0.7" result="flecks" />
          <feComposite in="print" in2="flecks" operator="out" />
        </filter>
      </defs>
      <g filter="url(#stamp-ink)">
        <g fill="none" stroke="currentColor" strokeWidth="3">
          <circle cx="72" cy="72" r="68" />
          <circle cx="72" cy="72" r="46" strokeWidth="2" />
          {[49, 60, 71, 82].map(y => (
            <path key={y} d={`M130 ${y} c30 24 53 -22 85 0`} />
          ))}
        </g>
        <g fill="currentColor" textAnchor="middle" fontWeight="bold" fontSize="17" letterSpacing="2">
          <text><textPath href="#stamp-name" startOffset="50%">ASMIT BISWAS</textPath></text>
          <text><textPath href="#stamp-place" startOffset="50%">KOLKATA, INDIA</textPath></text>
          <text x="72" y="84" className="font-hand" fontSize="35" letterSpacing="-1">Rishi</text>
          <circle cx="15" cy="72" r="3" />
          <circle cx="129" cy="72" r="3" />
        </g>
      </g>
    </svg>
  )
}

// Notebook layout adapted from @clevision's Henry hero.
export function AboutHero() {
  const root = useRef<HTMLElement>(null)
  const still = useRef<HTMLImageElement>(null)

  useGSAP(() => {
    const hero = root.current!
    const mm = gsap.matchMedia()
    mm.add(motionOk, () => {
      gsap.timeline()
        .from('.about-line', { y: 14, opacity: 0, duration: 0.7, stagger: 0.11 }, 0)
        .from('.about-sketch', { opacity: 0, duration: 1 }, 0.25)
        .from('.about-marker', { scaleX: 0, duration: 0.75, ease: 'power2.inOut' }, 0.6)
        .from('.about-postmark', { opacity: 0, scale: 1.45, rotation: -23, ease: 'back.out(2)', duration: 0.36 }, 1.1)
    })
    mm.add(`${motionOk} and (hover: hover) and (pointer: fine)`, () => followCursor(hero, still.current!))
    return () => mm.revert()
  }, { scope: root })

  return (
    <section ref={root} className="about-hero" aria-labelledby="page-title">
      <div className="about-copy">
        <p className="about-line text-sm uppercase tracking-widest text-[#865e38] dark:text-[#d8b487]">Who am I</p>
        <h1 id="page-title" className="about-line">
          I build software<br />
          and <span className="relative isolate inline-block"><span className="about-marker" aria-hidden="true" />communities</span>.
        </h1>
        <p className="about-line">{about.intro}</p>
        <p className="about-line">{about.approach}</p>
      </div>
      <figure className="about-drawing">
        <div className="about-sketch relative isolate">
          <SketchGuides />
          <div className="about-portrait relative aspect-square overflow-hidden">
            <img ref={still} className="absolute top-0 max-w-none" style={frontStyle} src={portrait}
              alt="Pencil sketch of Asmit Biswas" width={frontCrop.size} height={frontCrop.size} fetchPriority="high" />
          </div>
        </div>
        <Postmark />
      </figure>
    </section>
  )
}
