import { useRef } from 'react'
import { gsap, motionOk, useGSAP } from '@/lib/gsap'

// Wrap after one repeat so the moving layer stays close to viewport size.
const tileSize = 256
const parallaxRatio = 0.12

export function PaperGrain() {
  const grain = useRef<HTMLDivElement>(null)

  useGSAP(() => {
    const layer = grain.current!
    const media = gsap.matchMedia()
    media.add(motionOk, () => {
      const sync = () => {
        const offset = (Math.max(0, window.scrollY) * parallaxRatio) % tileSize
        layer.style.transform = `translate3d(0, ${-offset}px, 0)`
      }
      sync()
      window.addEventListener('scroll', sync, { passive: true })
      return () => {
        window.removeEventListener('scroll', sync)
        layer.style.removeProperty('transform')
      }
    })
    return () => media.revert()
  })

  return (
    <div className="paper-surface" aria-hidden="true">
      <div ref={grain} style={{ bottom: -tileSize, maskSize: tileSize }} />
    </div>
  )
}
