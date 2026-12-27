import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import './fold-send.css'

// Paper paths and flight choreography adapted from React Bits' Fold Send.
const ease = [0.22, 1, 0.36, 1] as const
const folds = [
  [
    'M4 12 Q2 11 4 10.4 L26 3.8 Q29 3 28 6 L21 28 Q20.4 30 19.3 28 L14 18 Q13.8 17.5 13.2 17.2 Z',
    'M4 11 Q2 10 4 10 L28 9 Q30 9 28 11 L9 23 Q7 24 8 22 L12 16 Q12.5 15 11 14.5 Z',
    'M4 9 Q2 7 5 7.4 L29 11 Q31 11.4 29 13 L9 27 Q7 28 8 26 L11 16 Q11.2 15.4 10.5 15 Z'
  ],
  ['M14 18 L27.5 4.5', 'M12 15 L28 10', 'M11 15.5 L29 12'],
  ['M14 18 L14 18 L14 18', 'M12 15 L9 22 L15 18', 'M11 15.5 L16 22 L17 14.5']
]

const height = 48
const label = 'Send message'
const pendingLabel = 'Sending message'
const successLabel = 'Message sent'
const retryLabel = 'Try again'

type Stage = 'ready' | 'shrink' | 'fold' | 'fly' | 'waiting' | 'done' | 'error'
export type FoldSendHandle = { play: (send: () => Promise<void>) => Promise<boolean | undefined> }

// The parent starts the animation on form submit, after native validation.
// This also handles Enter and button clicks through the same path.
export function FoldSend({ ref }: { ref: Ref<FoldSendHandle> }) {
  const reduce = useReducedMotion()
  const [stage, setStage] = useState<Stage>('ready')
  const timer = useRef<number | undefined>(undefined)
  const locked = useRef(false)
  const shrink = 320
  const fold = reduce ? 0 : 480
  const flight = reduce ? 0 : 570

  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      window.clearTimeout(timer.current)
    }
  }, [])
  useImperativeHandle(ref, () => ({
    async play(send) {
      if (locked.current) return
      locked.current = true
      // Start the request immediately, then wait for both the flight and
      // Firestore's acknowledgement before showing the checkmark.
      const result = send().then(() => true, () => false)
      if (!reduce) {
        for (const [step, duration] of [['shrink', shrink], ['fold', fold], ['fly', flight]] as const) {
          setStage(step)
          await new Promise<void>(resolve => { timer.current = window.setTimeout(resolve, duration) })
          if (!mounted.current) return
        }
      }
      setStage('waiting')
      const saved = await result
      if (!mounted.current) return
      setStage(saved ? 'done' : 'error')
      if (saved) {
        timer.current = window.setTimeout(() => {
          setStage('ready')
          locked.current = false
        }, 1700)
      } else locked.current = false
      return saved
    },
  }), [reduce, fold, flight])

  const flying = stage === 'fly'
  const pending = stage === 'fold' || flying
  const busy = stage === 'shrink' || pending || stage === 'waiting'
  const done = stage === 'done'
  const failed = stage === 'error'
  const text = done ? successLabel : failed ? retryLabel : busy ? pendingLabel : label
  const glyph = Math.round(height * 0.46)
  const weight = reduce ? 0 : Math.min(fold / 1000, 0.32)
  const collapseDelay = pending ? weight * 0.22 : 0
  const travel = height * 2.35
  return (
    <motion.button
      type="submit"
      aria-describedby="contact-info"
      className="fold-send"
      data-state={stage}
      aria-label={failed ? `Could not send. ${retryLabel}` : text}
      aria-disabled={busy || done}
      aria-busy={busy}
      style={{ height }}
      initial={false}
      whileTap={busy || done || reduce ? undefined : { scale: 0.965 }}
      transition={{ scale: { type: 'spring', stiffness: 520, damping: 27 } }}
    >
      <span aria-hidden="true" className="fold-send__surface" />
      <span className="fold-send__row" aria-hidden="true">
        <span className="fold-send__tile" style={{ width: glyph, height: glyph }}>
          {failed || done ? (
            <motion.svg
              key="status"
              className="fold-send__paper"
              viewBox="0 0 32 32"
              fill="none"
              stroke="currentColor"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2.6"
              initial={reduce ? false : { scale: 0.65, rotate: failed ? -120 : -10, opacity: 0 }}
              animate={{ scale: 1, rotate: 0, opacity: 1 }}
              transition={{ duration: weight, ease }}
            >
              {failed ? (
                <path d="M5 11 A12 12 0 1 1 5 21 M5 4 V12 H13" />
              ) : (
                <motion.path
                  d="M5.5 16 L12.5 23 L26.5 9"
                  initial={reduce ? false : { pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: weight, ease }}
                />
              )}
            </motion.svg>
          ) : stage === 'waiting' ? (
            <motion.svg viewBox="0 0 24 24" className="fold-send__paper" fill="none"
              stroke="currentColor" strokeWidth="2" strokeLinecap="round"
              animate={reduce ? undefined : { rotate: 360 }}
              transition={{ ease: 'linear', duration: 0.9, repeat: Infinity }}>
              <path d="M21 12a9 9 0 1 1-9-9" />
            </motion.svg>
          ) : (
            <>
              {flying && !reduce && (
                <svg
                  aria-hidden="true"
                  className="fold-send__trail"
                  viewBox="0 0 32 32"
                  fill="none"
                  stroke="currentColor"
                  strokeLinecap="round"
                >
                  {[0, 1].map(i => (
                    <motion.path
                      key={i}
                      d={i ? 'M2 23 Q45 22 103 -42' : 'M-6 17 Q55 14 148 -114'}
                      initial={{ pathLength: 0, pathOffset: 0, opacity: 0 }}
                      animate={{
                        pathLength: [0, 0.16, 0.28, 0],
                        pathOffset: [0, 0, 0.24, 0.98],
                        opacity: [0, 0.5, 0.36, 0]
                      }}
                      transition={{ duration: flight / 1000, times: [0, 0.4, 0.7, 1], ease: 'easeIn' }}
                      strokeWidth={i ? 1.5 : 2}
                    />
                  ))}
                </svg>
              )}
              <motion.span
                key="plane"
                className="fold-send__plane"
                initial={reduce ? false : { scale: 0.86, opacity: 0 }}
                animate={
                  flying && !reduce
                    ? {
                        x: [0, -6, travel * 0.15, travel * 0.57, travel],
                        y: [0, 2, -height * 0.1, -height * 0.76, -height * 2.2],
                        rotate: [0, 6, -6, -23, -43],
                        rotateX: [0, 23, 4, -24, -55],
                        scale: [1, 0.94, 1.1, 0.94, 0.55],
                        opacity: [1, 1, 1, 0.92, 0]
                      }
                    : { scale: 1, opacity: 1, x: 0, y: 0, rotate: 0, rotateX: 0 }
                }
                transition={
                  flying
                    ? { duration: flight / 1000, times: [0, 0.18, 0.46, 0.74, 1], ease: 'easeIn' }
                    : { duration: reduce ? 0 : 0.18 }
                }
              >
                <motion.svg
                  className="fold-send__paper"
                  viewBox="0 0 32 32"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.15"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  initial={false}
                  animate={
                    stage === 'fold' && !reduce
                      ? { scale: [1, 0.86, 1], rotate: [0, -16, 0], rotateX: [0, 58, -10, 0], rotateY: [0, 20, 0] }
                      : { scale: 1, rotate: 0, rotateX: 0, rotateY: 0 }
                  }
                  transition={{ duration: fold / 1000, ease: 'easeInOut' }}
                >
                  {folds.map(([start, mid, end], i) => (
                    <motion.path
                      key={i}
                      initial={false}
                      fill="currentColor"
                      fillOpacity={i === 2 ? 0.29 : 0}
                      strokeWidth={i === 2 ? 1.45 : 2.15}
                      animate={{
                        d: stage === 'fold' && !reduce ? [start, mid, end] : pending ? end : start,
                        opacity: i === 2 ? (pending ? 0.85 : 0) : 1
                      }}
                      transition={{ duration: stage === 'fold' ? fold / 1000 : 0, ease: 'easeInOut' }}
                    />
                  ))}
                </motion.svg>
              </motion.span>
            </>
          )}
        </span>
        <motion.span
          className="fold-send__label"
          initial={false}
          animate={{
            width: pending ? 0 : 'auto',
            opacity: pending ? 0 : 1,
            x: pending ? -6 : 0,
            filter: pending && !reduce ? 'blur(3px)' : 'blur(0px)'
          }}
          transition={{
            duration: weight,
            ease,
            width: { duration: weight, ease, delay: collapseDelay },
            opacity: { duration: weight * (pending ? 0.22 : 0.58), delay: pending ? 0 : weight * 0.35 }
          }}
        >
          <motion.span
            className="fold-send__text"
            key={done || failed ? text : label}
            initial={reduce || pending ? false : { opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: weight * 0.8, ease }}
          >
            {stage === 'waiting' ? 'Sending…' : done || failed ? text : label}
          </motion.span>
        </motion.span>
      </span>
      <span className="sr-only" role="status">
        {busy ? pendingLabel : ''}
      </span>
    </motion.button>
  )
}
