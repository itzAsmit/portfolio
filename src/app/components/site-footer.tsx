import { useRef } from 'react'
import { siGithub, siGmail, siInstagram, siX } from 'simple-icons'
import { linkedInPath } from '@/lib/brand-paths'
import { gsap, motionOk, prefersReducedMotion, useGSAP } from '@/lib/gsap'
import { useNavigation } from '@/lib/navigation'
import { profiles } from '@/lib/content'
import { Magnetic } from '@/components/magnetic'
import { ContactCard } from '@/components/ui/contact-card'
import { PulseHeart } from '@/components/ui/pulse-heart'
import { MarkerWordmark } from '@/components/ui/marker-wordmark'

const brandPaths: Record<string, string> = {
  Instagram: siInstagram.path,
  LinkedIn: linkedInPath,
  GitHub: siGithub.path,
  X: siX.path,
  Gmail: siGmail.path,
}

function SocialLinks() {
  return (
    <ul className="social-list">
      {profiles.map((profile) => (
        <li key={profile.label} className={profile.label === 'LinkedIn' || profile.label === 'GitHub' ? 'social-lower' : ''}>
          <Magnetic strength={0.25}>
            <a
              href={profile.href}
              target={profile.href.startsWith('mailto:') ? undefined : '_blank'}
              rel="noreferrer"
              aria-label={`${profile.label} — ${profile.handle}`}
              title={profile.handle}
              className="social-pill"
            >
              <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="size-3.5">
                <path d={brandPaths[profile.label]} />
              </svg>
              <span className={profile.label === 'Gmail' ? 'social-address' : undefined}>{profile.handle}</span>
              {profile.label === 'Gmail' && <span className="social-email-label">Email</span>}
            </a>
          </Magnetic>
        </li>
      ))}
    </ul>
  )
}

export function SiteFooter() {
  const { scrollTo } = useNavigation()
  const footer = useRef<HTMLElement>(null)
  const inquiry = useRef<HTMLDivElement>(null)
  const focusAfterScroll = useRef(false)

  useGSAP(() => {
    const root = footer.current!
    const layout = root.querySelector<HTMLElement>('.contact-layout')!
    const intro = root.querySelector<HTMLElement>('.contact-intro')!
    const lettering = root.querySelector<HTMLElement>('.contact-lettering')!
    const links = root.querySelector<HTMLElement>('.contact-links')!
    const list = links.querySelector('ul')!
    const pills = Array.from(list.children) as HTMLElement[]
    const card = inquiry.current!
    const meter = root.querySelector<HTMLElement>('.love-meter')!
    const copyright = root.querySelector<HTMLElement>('.contact-copyright')!
    const reveal = { duration: 0.52, ease: 'power2.out' }
    const meterEntrance = { ...reveal, xPercent: -18 }
    const media = gsap.matchMedia()

    // Offset each link from its final row back to its place in the original
    // sequence. Keep these transforms separate from the magnetic hover.
    const singleRowX = (index: number) => {
      const gap = parseFloat(getComputedStyle(list).columnGap)
      const total = pills.reduce((sum, pill) => sum + pill.offsetWidth, 0) + gap * (pills.length - 1)
      const before = pills.slice(0, index).reduce((sum, pill) => sum + pill.offsetWidth + gap, 0)
      return (list.clientWidth - total) / 2 + before - pills[index].offsetLeft
    }
    const morphLinks = () => gsap.timeline()
      .from(pills, { y: (i: number) => -pills[i].offsetTop, duration: 0.36, ease: 'power2.inOut' }, 0)
      .to(list.querySelectorAll('.social-lower'), { scale: 0.93, duration: 0.22, yoyo: true, repeat: 1, ease: 'sine.inOut' }, 0.03)
      .from(pills, { x: singleRowX, duration: 0.48, ease: 'power2.inOut' }, 0.15)

    media.add(`(min-width: 900px) and (min-height: 620px) and ${motionOk}`, () => {
      root.classList.add('contact-animated')
      // Lay out the final split view once. Enlarge the intro only as far as
      // the free space above the links and below the fixed header allows.
      const scale = () => Math.max(1, Math.min(
        layout.clientWidth / lettering.clientWidth,
        1 + (layout.clientHeight - intro.clientHeight) / lettering.clientHeight,
        2,
      ))
      const shift = { duration: 0.76, ease: 'power2.inOut' }
      const timeline = gsap.timeline({
        scrollTrigger: {
          trigger: root,
          start: 'top top',
          end: 'bottom bottom',
          scrub: 0.3,
          invalidateOnRefresh: true,
          onScrubComplete: (trigger) => {
            if (focusAfterScroll.current && trigger.progress > 0.99) {
              card.querySelector('input')?.focus({ preventScroll: true })
            }
            focusAfterScroll.current = false
          },
        },
      })
      timeline
        .from(intro, {
          x: () => (layout.clientWidth - intro.clientWidth) / 2,
          y: () => (list.clientHeight - pills[0].offsetHeight) / 2,
          ...shift,
        }, 0.06)
        .from(lettering, { scale, ...shift }, 0.06)
        .from(links, { y: () => (scale() - 1) * lettering.clientHeight / 2, ...shift }, 0.06)
        .add(morphLinks(), 0.05)
        .from(card, { ...reveal, autoAlpha: 0, xPercent: 18, y: 20 }, 0.48)
        .from(meter, { ...meterEntrance, autoAlpha: 0 }, '<')
        .from(copyright, { ...reveal, autoAlpha: 0, y: 12 }, '<')

      return () => root.classList.remove('contact-animated')
    })
    media.add(`(max-width: 899px) and ${motionOk}`, () => {
      // Keep the scroll target stationary so the shortcut clears the header.
      gsap.timeline({
        scrollTrigger: { trigger: card, start: 'top bottom', end: 'top 65%', scrub: 0.2, invalidateOnRefresh: true },
        defaults: { ease: 'none' },
      })
        .add(morphLinks(), 0)
        .to(lettering, { scale: 0.82, xPercent: -7, transformOrigin: '50% 100%' }, 0)
        .from(card.querySelector('form'), { y: 28, opacity: 0 }, 0)
    })
    // In the unpinned layout the meter can still be below the viewport
    // when the form appears. Start its slide as it comes into view.
    media.add(`(max-width: 899px) and ${motionOk}, (max-height: 619px) and ${motionOk}`, () => {
      gsap.from(meter, {
        ...meterEntrance,
        opacity: 0,
        scrollTrigger: { trigger: meter, start: 'top bottom', toggleActions: 'play none none reverse' },
      })
    })
    return () => media.revert()
  }, { scope: footer })

  function showInquiry() {
    const root = footer.current!
    const card = inquiry.current!
    const sticky = root.classList.contains('contact-animated')
    const remaining = root.getBoundingClientRect().bottom - window.innerHeight
    if (sticky && remaining > 1) {
      focusAfterScroll.current = true
      scrollTo(window.scrollY + remaining)
    } else {
      card.querySelector('input')?.focus({ preventScroll: true })
      if (!sticky) card.scrollIntoView({ block: 'start', behavior: prefersReducedMotion() ? 'instant' : 'smooth' })
    }
  }

  return (
    <footer ref={footer} id="contact" aria-labelledby="contact-title" className="relative text-foreground">
      <div className="contact-stage">
        <div className="contact-layout">
          <div className="contact-intro">
            <h2 id="contact-title" className="sr-only">hello friends !!</h2>
            <div className="contact-lettering">
              <MarkerWordmark />
            </div>
            <div className="contact-links">
              <button type="button" className="kicker" aria-controls="contact-inquiry" onClick={showInquiry}>
                <span className="kicker-rule" aria-hidden="true" />
                <span>Let&rsquo;s Connect</span>
                <span className="kicker-rule kicker-rule-end" aria-hidden="true" />
              </button>
              <SocialLinks />
            </div>
          </div>
          <div ref={inquiry} id="contact-inquiry" className="relative">
            <ContactCard />
          </div>
        </div>
        <PulseHeart />
        <div className="contact-copyright relative mt-3 flex flex-wrap items-baseline gap-x-2 border-t border-border py-4 pr-14 text-[13px] tracking-[0.04em] text-muted-foreground">
          <p>© 2026 Asmit Biswas</p>
          <p className="text-xs">All rights reserved.</p>
        </div>
      </div>
    </footer>
  )
}
