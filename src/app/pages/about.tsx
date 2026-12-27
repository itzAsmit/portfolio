import { useRef } from 'react'
import { gsap, useGSAP, motionOk } from '@/lib/gsap'
import { about, education, skills } from '@/lib/content'
import { AboutHero } from '@/sections/about-hero'
import { TechIcon } from '@/components/tech-icon'
import HoldButton from '@/components/ui/hold-button'
import { cn } from '@/lib/utils'

// Bento spans per skill group, in content.ts order — wide slots for long pill lists, narrow for short ones.
const skillSpans = ['md:col-span-12', 'md:col-span-5', 'md:col-span-7', 'md:col-span-7', 'md:col-span-5', 'md:col-span-7', 'md:col-span-5']

export function AboutPage() {
  const root = useRef<HTMLDivElement>(null)

  const openResume = () => {
    window.open('https://drive.google.com/file/d/17sGLsGbZ1Xg3-b_O-pYIdls4lIkIOfYo/view?usp=sharing', '_blank', 'noopener,noreferrer')
  }

  useGSAP(() => {
    const q = gsap.utils.selector(root)
    const mm = gsap.matchMedia()
    mm.add(motionOk, () => {
      q('.about-block').forEach((block) => {
        gsap.from(block, { y: 50, opacity: 0, duration: 1, ease: 'expo.out', scrollTrigger: { trigger: block, start: 'top 86%', toggleActions: 'play none none reverse' } })
      })
    })
  }, { scope: root })

  return (
    <div ref={root} className="about-page relative overflow-x-clip">
      <AboutHero />

      <section aria-label="My story" className="px-5 pt-[clamp(5rem,14vh,9rem)] md:px-10">
        {about.story.map((item) => (
          <div key={item.heading} className="about-block grid gap-4 border-t border-border py-10 md:grid-cols-12 md:gap-8">
            <h2 className="text-[clamp(1.6rem,2.4vw,2.4rem)] font-bold leading-tight tracking-[-0.025em] [font-stretch:108%] md:col-span-4">{item.heading}</h2>
            <p className="max-w-[58ch] text-[clamp(1.1rem,1.35vw,1.3rem)] leading-relaxed md:col-span-7 md:col-start-6">{item.body}</p>
          </div>
        ))}
      </section>

      <section aria-labelledby="skills-title" className="px-5 pt-[clamp(5rem,14vh,9rem)] md:px-10">
        <div className="grid gap-6 md:grid-cols-12 md:items-end md:gap-8">
          <h2 id="skills-title" className="about-block display text-[clamp(2.75rem,5.4vw,5.75rem)] md:col-span-7">Skills</h2>
          <p className="about-block max-w-[36ch] text-[17px] leading-relaxed text-muted-foreground md:col-span-4 md:col-start-9">The languages, tools, and software I reach for.</p>
        </div>
        <div className="mt-[clamp(2.5rem,6vh,4.5rem)] grid gap-3 md:grid-cols-12 md:gap-4">
          {skills.map((group, index) => (
            <div
              key={group.group}
              className={cn(
                'about-block rounded-[24px] border border-border bg-foreground/[0.02] p-5 transition-colors duration-300 hover:border-foreground/30 md:p-7',
                skillSpans[index],
              )}
            >
              <h3 className="text-[clamp(1.35rem,1.9vw,1.75rem)] font-bold tracking-[-0.025em] [font-stretch:108%]">{group.group}</h3>
              <ul className="mt-5 flex flex-wrap gap-2" aria-label={`${group.group} skills`}>
                {group.items.map((item) => (
                  <li
                    key={item}
                    className="flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-[13px] font-medium text-muted-foreground transition-colors duration-200 hover:border-foreground/40 hover:text-foreground"
                  >
                    <TechIcon name={item} className="size-[14px] shrink-0 text-foreground/60" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <section aria-labelledby="education-title" className="grid gap-12 px-5 py-[clamp(5rem,14vh,9rem)] md:grid-cols-12 md:gap-8 md:px-10">
        <div className="about-block md:col-span-6">
          <h2 id="education-title" className="text-[clamp(1.6rem,2.4vw,2.4rem)] font-bold tracking-[-0.025em] [font-stretch:108%]">Education</h2>
          <ul className="mt-6 grid gap-5">
            {education.map((item) => (
              <li key={item.school}>
                <p className="text-lg font-semibold">{item.school}</p>
                <p className="text-[16px] text-muted-foreground">{item.degree}, {item.dates}</p>
              </li>
            ))}
          </ul>
        </div>
        <div className="about-block flex flex-col items-end text-right md:col-span-5 md:col-start-8">
          <h2 className="text-[clamp(1.6rem,2.4vw,2.4rem)] font-bold tracking-[-0.025em] [font-stretch:108%]">The short version</h2>
          <p className="mt-6 text-balance text-[17px] leading-relaxed text-muted-foreground">
            The whole story above, folded into one page.<br />
            This one doesn’t wink.&nbsp;<span aria-hidden="true">;)</span>
          </p>
          <div className="mt-8 flex transition-transform duration-200 ease-out hover:scale-105">
            <HoldButton
              className="accent-surface"
              doneLabel="Opening resume…"
              backgroundColor="var(--secondary)"
              fillColor="var(--primary)"
              textColor="var(--secondary-foreground)"
              fillTextColor="var(--primary-foreground)"
              radius={999}
              holdTime={1500}
              resetAfter={3000}
              onHold={openResume}
            >
              Hold to open resume
            </HoldButton>
          </div>
        </div>
      </section>
    </div>
  )
}
