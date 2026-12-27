import { useEffect, useRef, useState } from 'react'
import FavouriteIcon from '@hugeicons/core-free-icons/FavouriteIcon'
import { useReducedMotion } from 'motion/react'
import { getLoveCount, loveKey, readLove, sendLove } from '@/lib/love.js'
import './pulse-heart.css'

// Adapted from React Bits' PulseHeart. The fold takes 40% of the 560ms
// pulse. Wait at its smallest point until the shared count is confirmed.
const flip = 224
const format = new Intl.NumberFormat()

function RollingCount({ count, from }: { count: number | null; from: number | null }) {
  if (count === null) return '–'
  const text = format.format(count)
  if (from === null || from === count) return text
  const before = format.format(from)
  let i = 0
  while (before[i] === text[i]) i++
  return (
    <>
      {text.slice(0, i)}
      <span className="pulse-heart__slot" key={text}>
        <span className="pulse-heart__roll">
          <span>{before.slice(i)}</span>
          <span>{text.slice(i)}</span>
        </span>
      </span>
    </>
  )
}

export function PulseHeart() {
  const root = useRef<HTMLDivElement>(null)
  const [count, setCount] = useState<number | null>(null)
  const [from, setFrom] = useState<number | null>(null)
  const [until, setUntil] = useState(() => readLove().until)
  const [pending, setPending] = useState(false)
  const [readFailed, setReadFailed] = useState(false)
  const [error, setError] = useState('')
  const reduced = useReducedMotion()
  const liked = until > Date.now()

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      observer.disconnect()
      getLoveCount().then(total => setCount(current => Math.max(current ?? 0, total)))
        .catch(() => setReadFailed(true))
    }, { rootMargin: '240px' })
    observer.observe(root.current!)

    function sync(event: StorageEvent) {
      if (event.key !== loveKey && event.key !== null) return
      const receipt = readLove()
      setUntil(receipt.until)
      if (receipt.count != null) {
        setCount(receipt.count)
        setError('')
      }
    }
    window.addEventListener('storage', sync)
    return () => {
      observer.disconnect()
      window.removeEventListener('storage', sync)
    }
  }, [])

  useEffect(() => {
    if (!until) return
    const timer = window.setTimeout(() => {
      setUntil(0)
      setFrom(null)
    }, Math.max(0, until - Date.now()))
    return () => window.clearTimeout(timer)
  }, [until])

  async function love() {
    if (pending || liked) return
    setPending(true)
    setError('')
    try {
      const [receipt] = await Promise.all([
        sendLove(),
        reduced ? null : new Promise(resolve => window.setTimeout(resolve, flip)),
      ])
      setFrom(count)
      setCount(receipt.count)
      setUntil(receipt.until)
      setError('')
    } catch {
      setError('Couldn’t save your heart. Tap to retry.')
    } finally {
      setPending(false)
    }
  }

  const hint = liked
    ? `Thanks! Send another heart after ${new Date(until).toLocaleString(undefined, { weekday: 'short', hour: 'numeric', minute: '2-digit' })}.`
    : 'Send a heart, once every 12 hours'
  const status = error || (readFailed && count === null ? 'Count unavailable.' : '')
  return (
    <div ref={root} className="love-meter">
      <button type="button" className="pulse-heart" aria-label={hint} title={hint}
        aria-pressed={liked} aria-disabled={pending || liked} aria-busy={pending} onClick={love}>
        <span className="pulse-heart__pill" aria-hidden="true">
          <svg viewBox="0 0 24 24" className="pulse-heart__heart">
            {FavouriteIcon.map(([, attributes]) => (
              <path key={attributes.key} d={String(attributes.d)} vectorEffect="non-scaling-stroke" />
            ))}
          </svg>
          <span className="pulse-heart__count">
            <RollingCount count={count} from={from} />
          </span>
        </span>
      </button>
      <span role="status" aria-atomic="true">
        {status || <>
          <span className="sr-only">{count === null ? 'Loading…' : format.format(count)} </span>
          {count === 1 ? 'person' : 'people'} loved Rishi's Portfolio.
        </>}
      </span>
    </div>
  )
}
