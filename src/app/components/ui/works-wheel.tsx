"use client";

// A portfolio index built as a wheel you turn.
//
// At rest the work sits in a ring around a title, each card tangent to the
// circle. The first stretch of scroll blows the ring open into a vertical
// drum: the card at the front lies flat and full size, the ones above and
// below rotate away into hard perspective and run off the top and bottom of
// the frame. Keep scrolling and the drum carries the next piece round to the
// front.
//
// The wheel is scroll-driven, not event-driven: the owner pins the section
// (sticky) and feeds a 0..1 progress ref as the page scrolls past it. The
// whole thing is one number - `turn` - read by a single rAF pass that writes
// transforms straight to the DOM, so scrubbing the scroll never re-renders.
// 0 is the ring, 1 is the drum with item 0 at the front, and every whole
// number after that is one more item turned past.
import * as React from "react";

import { cn } from "@/lib/utils";

export interface WorksWheelItem {
  /** Project name. Shown beside the front card and in the index. */
  title: string;
  /** Cover art. Any src an <img> takes. */
  image: string;
  srcSet?: string;
  /** Where the card links to. Omit for a wheel that only browses. */
  href?: string;
}

export interface WorksWheelProps extends Omit<
  React.ComponentPropsWithoutRef<"section">,
  "children"
> {
  items: WorksWheelItem[];
  /** Sits in the middle of the ring. @default undefined */
  label?: string;
  /** Label on the card's hover affordance. Omit to drop it. @default undefined */
  action?: string;
  /** Scroll progress 0..1, read once per frame. Drives the whole wheel. */
  progress?: React.RefObject<number>;
  /** Bring item `index` to the front - the owner scrolls the page there.
      Used by the index and the arrow keys; without it they do nothing. */
  onSeek?: (index: number) => void;
}

/* Geometry. The card is measured against the stage; everything else is measured
   against the card, so a narrow stage - where the card is capped by width, not
   height - scales the whole wheel down with it instead of leaving a small card
   swinging on a huge drum. The three that matter are tuned together: STEP
   against DRUM sets how hard the neighbours rotate away, and DRUM against LENS
   decides whether they land inside the frame or run off it. */
const CARD_H = 0.62; // front card height, of the stage
const CARD_MAX_W = 0.34; // ... but never wider than this much of the stage
const CARD_RATIO = 1.45; // card width / height (fallback before an image loads)
const STEP = 40; // degrees between cards on the drum
const DRUM = 2.22; // drum radius, in card heights - and everything below likewise
const LENS = 2.7; // perspective distance
const RING_R = 0.6; // ring radius
/* The drum alone hangs the work on a plumb line. It isn't one: the strip curves
   away round an arc whose centre sits off to the LEFT, so the piece at the front
   is at the arc's near point - dead centre - and its neighbours have already
   swung back left as well as up and down. BOW is that arc's radius; nothing else
   makes the difference between a stack of cards and a wheel seen side on. */
const BOW = 1.82;
const TITLE = 0.08; // ring label and front-card title
const INDEX = 0.04; // the index down the right-hand side
/** Items either side of the front still worth drawing. Past this a card is
    edge-on, and further round it would stack up on the vanishing point. */
const CULL = 1.6;

/** Fraction of the remaining distance closed each frame. 1 = scroll-locked
    scrub; anything less glides the drum after the scrollbar. */
const EASE = 0.16;

const clamp = (v: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

type Stage = { w: number; h: number };

const rad = (deg: number) => (deg * Math.PI) / 180;

/** How far left the arc has carried something that has turned `drumDeg` off the
    front. Zero at the front, so the piece being read stays centred. */
const bowAt = (drumDeg: number, bow: number) =>
  -bow * (1 - Math.cos(rad(drumDeg)));

/** Both states in one chain: the ring terms fall away as `m` reaches the drum,
    and the drum terms are still zero while the ring is up. The bow is applied
    first, in the wheel's own plane, so it slides the card sideways rather than
    turning with it - and perspective still shrinks it with distance. */
function place(
  ringDeg: number,
  drumDeg: number,
  ringR: number,
  drumR: number,
  bow: number,
  m: number,
) {
  return (
    `translateX(${m * bowAt(drumDeg, bow)}px)` +
    ` rotateZ(${(1 - m) * ringDeg}deg) translateY(${-(1 - m) * ringR}px)` +
    ` rotateX(${m * drumDeg}deg) translateZ(${m * drumR}px)`
  );
}

export function WorksWheel({
  items,
  label = "Works '26",
  action = "View",
  progress,
  onSeek,
  className,
  ...props
}: WorksWheelProps) {
  const stageRef = React.useRef<HTMLDivElement>(null);
  const wheelRef = React.useRef<HTMLDivElement>(null);
  const cardRefs = React.useRef<(HTMLElement | null)[]>([]);
  const labelRef = React.useRef<HTMLDivElement>(null);
  const titleRef = React.useRef<HTMLDivElement>(null);

  // The wheel's position, and where it is heading. Nothing here is state -
  // everything is written to the DOM, so turning the wheel is not a render.
  const turn = React.useRef(0);
  const target = React.useRef(0);
  const [active, setActive] = React.useState(0);
  const [stage, setStage] = React.useState<Stage>({ w: 0, h: 0 });
  // Width/height of each image, once loaded - every card takes its own
  // aspect so posters show full dimensions instead of a cover crop.
  const [aspects, setAspects] = React.useState<number[]>(() =>
    items.map(() => CARD_RATIO),
  );

  React.useEffect(() => {
    setAspects(items.map(() => CARD_RATIO));
  }, [items]);

  const readAspect = (i: number, el: HTMLImageElement | null) => {
    if (!el || !el.naturalWidth || !el.naturalHeight) return;
    const aspect = el.naturalWidth / el.naturalHeight;
    setAspects((prev) =>
      prev[i] === aspect ? prev : prev.map((v, j) => (j === i ? aspect : v)),
    );
  };

  const count = items.length;
  const last = Math.max(count - 1, 0);

  // Read after mount, not during render: the server has no matchMedia, and
  // branching on it inline is a hydration mismatch. Reduced motion drops the
  // easing, so the wheel lands where it is put instead of gliding there.
  const [reduced, setReduced] = React.useState(false);
  React.useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const read = () => setReduced(query.matches);
    read();
    query.addEventListener("change", read);
    return () => query.removeEventListener("change", read);
  }, []);

  React.useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const read = () => setStage({ w: el.clientWidth, h: el.clientHeight });
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const compact = stage.w < 688;
  const metrics = React.useMemo(() => {
    const { w, h } = stage;
    // Height is shared by every card; each card's width follows its own
    // aspect, capped by the stage so a panorama can't span the frame. The
    // ring's spacing math runs off the widest card to stay conservative.
    const maxWidth = w * (compact ? 0.88 : CARD_MAX_W);
    const sizingAspect = compact ? Math.max(...aspects, 0.01) : CARD_RATIO;
    const cardH = Math.min(h * (compact ? 0.84 : CARD_H), maxWidth / sizingAspect);
    const widths = aspects.map((a) => Math.min(cardH * a, maxWidth));
    const cardW = Math.max(...widths, 1);
    const drumR = cardH * DRUM;
    const ringR = compact ? Math.min(cardH * RING_R, w * 0.29, h * 0.29) : cardH * RING_R;
    // Shrink the ring's cards until the circle reads as a closed loop rather
    // than beads on a wire, however many pieces the wheel is given.
    const ringScale = count
      ? clamp((((2 * Math.PI * ringR) / count) * 0.82) / cardW, 0.16, 1)
      : 1;
    return {
      cardW,
      cardH,
      widths,
      ringR,
      ringScale: compact ? Math.min(ringScale, (Math.min(w, h) * 0.38) / Math.max(cardH, 1)) : ringScale,
      drumR,
      bow: cardH * BOW,
      depth: cardH * LENS,
      title: compact ? clamp(w * 0.045, 14, 20) : cardH * TITLE,
      index: cardH * INDEX,
    };
  }, [stage, count, aspects, compact]);

  // One pass per frame: ease toward the scroll's target, then write every
  // transform.
  React.useEffect(() => {
    if (!stage.h) return;
    let frame = 0;
    const { ringR, ringScale, drumR, bow } = metrics;
    let painted = false;

    const draw = () => {
      frame = requestAnimationFrame(draw);
      if (progress) {
        const p = clamp(progress.current ?? 0, 0, 1);
        target.current = p * (last + 1);
      }
      const gap = target.current - turn.current;
      if (painted && gap === 0) return;
      painted = true;
      if (Math.abs(gap) < 0.0005) turn.current = target.current;
      else turn.current += gap * (reduced ? 1 : EASE);

      const t = turn.current;
      const m = clamp(t, 0, 1);
      const pos = Math.max(0, t - 1);

      // The drum is pulled back so its front face lands on the picture plane.
      // That set-back has to arrive with the drum, or the ring would sit at the
      // far side of the perspective and render at half its size.
      if (wheelRef.current) {
        wheelRef.current.style.transform = `translateZ(${-m * drumR}px)`;
      }

      for (let i = 0; i < count; i++) {
        const d = i - pos;
        const drumDeg = d * STEP;
        const card = cardRefs.current[i];
        if (card) {
          card.style.transform = place(
            d * (360 / count),
            drumDeg,
            ringR,
            drumR,
            bow,
            m,
          );
          // Culled by distance, not by angle: at a full turn the far side comes
          // back round to face us, and everything past the neighbours lands on
          // the vanishing point in a heap.
          card.style.opacity = m > 0.5 && Math.abs(d) > CULL ? "0" : "1";
          card.style.zIndex = String(Math.round(100 - Math.abs(d) * 2));
        }
        const face = card?.firstElementChild as HTMLElement | null;
        if (face) face.style.transform = `scale(${lerp(ringScale, 1, m)})`;
      }

      if (labelRef.current) labelRef.current.style.opacity = String(1 - m);
      if (titleRef.current) titleRef.current.style.opacity = String(m);
      const near = clamp(Math.round(pos), 0, last);
      setActive((prev) => (prev === near ? prev : near));
    };

    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [metrics, stage.h, count, last, reduced, progress]);

  return (
    <section
      aria-label={label}
      className={cn(
        "bg-background text-foreground relative isolate h-full w-full overflow-hidden select-none md:min-h-[24rem]",
        className,
      )}
      {...props}
    >
      <div
        ref={stageRef}
        tabIndex={0}
        role="listbox"
        aria-label={label}
        aria-activedescendant={`works-wheel-${active}`}
        className={cn("focus-visible:outline-foreground absolute inset-0 outline-none focus-visible:outline-2 focus-visible:-outline-offset-4", compact && "bottom-8 overflow-hidden")}
        style={{ perspective: `${metrics.depth}px` }}
        onKeyDown={(event) => {
          // The owner scrolls the page, the page turns the wheel.
          if (event.key === "ArrowDown") onSeek?.(Math.min(active + 1, last));
          else if (event.key === "ArrowUp")
            onSeek?.(Math.max(active - 1, 0));
          else return;
          event.preventDefault();
        }}
      >
        <div
          ref={wheelRef}
          className="absolute top-1/2 left-1/2 [transform-style:preserve-3d]"
        >
          {items.map((item, i) => {
            const Tag = (item.href ? "a" : "div") as "a";
            return (
              <React.Fragment key={item.title}>
                <Tag
                  id={`works-wheel-${i}`}
                  role="option"
                  aria-selected={i === active}
                  href={item.href}
                  ref={(node: HTMLElement | null) => {
                    cardRefs.current[i] = node;
                  }}
                  className="group absolute [backface-visibility:hidden]"
                  style={{
                    width: metrics.widths[i] ?? metrics.cardW,
                    height: metrics.cardH,
                    marginLeft: -(metrics.widths[i] ?? metrics.cardW) / 2,
                    marginTop: -metrics.cardH / 2,
                  }}
                >
                  <span className="bg-muted shadow-foreground/12 relative block size-full overflow-hidden rounded-[5px] shadow-[0_18px_40px_-18px_var(--tw-shadow-color)]">
                    <img
                      ref={(node) => {
                        readAspect(i, node);
                      }}
                      onLoad={(event) => readAspect(i, event.currentTarget)}
                      src={item.image}
                      srcSet={item.srcSet}
                      sizes={stage.w ? `${Math.ceil(metrics.widths[i] ?? metrics.cardW)}px` : "(max-width: 767px) 88vw, 34vw"}
                      loading="lazy"
                      decoding="async"
                      alt={item.title}
                      draggable={false}
                      className="size-full object-cover"
                    />
                    {action && item.href ? (
                      <span className="bg-background/80 text-foreground pointer-events-none absolute right-3 bottom-3 flex translate-y-1 items-center gap-1 rounded-full px-2.5 py-1 text-[0.7rem] opacity-0 backdrop-blur-sm transition group-hover:translate-y-0 group-hover:opacity-100">
                        <svg
                          viewBox="0 0 12 12"
                          className="size-2.5"
                          aria-hidden="true"
                        >
                          <path
                            d="M3 9 9 3M4 3h5v5"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.4"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                        {action}
                      </span>
                    ) : null}
                  </span>
                </Tag>
              </React.Fragment>
            );
          })}
        </div>
      </div>

      {/* Ring title and front-card title trade places across the transition.
          The ring label sits BEHIND the cards - posters pass over the type as
          the ring turns. `isolate` above keeps it from sinking under the
          section's own background.
          Type is sized off the measured stage, not vh, so the wheel keeps its
          proportions inside a card as well as at full bleed. */}
      <div
        ref={labelRef}
        className={cn("pointer-events-none absolute -z-10 inset-0 grid place-items-center tracking-tight", compact && "bottom-8")}
        style={{ fontSize: metrics.title }}
      >
        {label}
      </div>
      <div
        ref={titleRef}
        className={cn("pointer-events-none absolute tracking-tight opacity-0", compact ? "inset-x-0 bottom-1 text-center" : "top-1/2 left-[8%] -translate-y-1/2")}
        style={{ fontSize: metrics.title }}
      >
        {items[active]?.title}
      </div>

      {!compact && (
        <ol
          className="text-muted-foreground absolute top-[7.5%] right-[2.5%] text-right leading-[1.75]"
          style={{ fontSize: metrics.index }}
        >
          {items.map((item, i) => (
            <li key={item.title}>
              <button
                type="button"
                aria-label={item.title}
                aria-current={i === active ? "true" : undefined}
                onClick={() => onSeek?.(i)}
                className={cn(
                  "focus-visible:outline-foreground cursor-pointer transition-colors outline-none focus-visible:outline-1",
                  i === active && "text-foreground font-medium",
                )}
              >
                {item.title}
              </button>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

export default WorksWheel;
