import { useEffect, useRef } from 'react'
import { WorksWheel, type WorksWheelItem } from '@/components/ui/works-wheel'
import algorandId from '../../assets/Designs/Algorand ID Card.png'
import convenorPost from '../../assets/Designs/Convenor Post.png'
import hackinverse1 from '../../assets/Designs/Hackinverse Poster I.png'
import hackinverse2 from '../../assets/Designs/Hackinverse Poster II.png'
import managementTeamPoster from '../../assets/Designs/Management Team Poster.png'

const designs: WorksWheelItem[] = [
  { title: 'Algorand ID Cards', image: algorandId },
  { title: 'Convenor Post', image: convenorPost },
  { title: 'Hackinverse Poster I', image: hackinverse1 },
  { title: 'Hackinverse Poster II', image: hackinverse2 },
  { title: 'Management Team Poster', image: managementTeamPoster },
]

// Viewport-heights of page scroll consumed per card turned past the front.
const SCROLL_PER_CARD = 50

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

// Design carousel between Selected Work and In their words: the section pins
// itself to the viewport and page scroll spins the wheel - one card per
// stretch of scroll, so the next section only arrives once the drum is done.
export function Designs() {
  const wrap = useRef<HTMLDivElement>(null)
  const progress = useRef(0)

  useEffect(() => {
    const el = wrap.current
    if (!el) return
    const read = () => {
      const rect = el.getBoundingClientRect()
      const scrollable = Math.max(rect.height - window.innerHeight, 1)
      progress.current = clamp(-rect.top / scrollable, 0, 1)
    }
    read()
    window.addEventListener('scroll', read, { passive: true })
    window.addEventListener('resize', read)
    return () => {
      window.removeEventListener('scroll', read)
      window.removeEventListener('resize', read)
    }
  }, [])

  // Bring item `index` to the front by scrolling the page to its notch.
  const seek = (index: number) => {
    const el = wrap.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const scrollable = Math.max(rect.height - window.innerHeight, 1)
    // Turn `t` puts card t-1 at the front, so card i needs turn i+1.
    const turn = clamp(index + 1, 0, designs.length)
    window.scrollTo({ top: rect.top + window.scrollY + (turn / designs.length) * scrollable, behavior: 'smooth' })
  }

  return (
    <div ref={wrap} id="designs" aria-labelledby="designs-title" className="relative" style={{ height: `calc(100vh + ${designs.length * SCROLL_PER_CARD}vh)` }}>
      <div className="sticky top-0 flex h-dvh flex-col overflow-hidden px-5 pb-[clamp(1rem,3vh,2rem)] pt-[clamp(4rem,9vh,6rem)] md:px-10">
        <div className="grid shrink-0 gap-6 md:grid-cols-12 md:items-end md:gap-8">
          <h2 id="designs-title" className="display text-[clamp(2.75rem,5.4vw,5.75rem)] md:col-span-7">Side by design.</h2>
          <p className="max-w-[36ch] text-[17px] leading-relaxed text-muted-foreground md:col-span-4 md:col-start-9">Posters, cards and thumbnails made for the communities I run. Keep scrolling — the wheel turns with you.</p>
        </div>
        <div className="mt-[clamp(1.5rem,4vh,3rem)] min-h-0 flex-1">
          <WorksWheel items={designs} label="Design Corner" progress={progress} onSeek={seek} />
        </div>
      </div>
    </div>
  )
}
