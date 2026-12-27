import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import { getCountryCallingCode, type CountryCode } from 'libphonenumber-js/min'
import { Check, X } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { emailSuggestions, internationalPhone, linkedInHandle, phoneCountry, showPhoneCountry, splitPhone, submitContact } from '@/lib/contact.js'
import { FoldSend, type FoldSendHandle } from './fold-send'

const names = new Intl.DisplayNames(['en'], { type: 'region' })
const collapsedDial = { width: 0, opacity: 0, x: -5, marginRight: '0em' }

function countryFlag(country: CountryCode) {
  // Each uppercase ISO letter maps to its Unicode regional indicator.
  return String.fromCodePoint(...Array.from(country, letter => 0x1f1e6 + letter.charCodeAt(0) - 65))
}

function initialPhone() {
  const country = phoneCountry(navigator.language, Intl.DateTimeFormat().resolvedOptions().timeZone)
  return { country: country as CountryCode, number: '' }
}

function updateMessageEdges(field: HTMLTextAreaElement) {
  field.toggleAttribute('data-more-above', field.scrollTop > 1)
  field.toggleAttribute('data-more-below', field.scrollHeight - field.clientHeight - field.scrollTop > 1)
}

function OptionalLabel({ children }: { children: string }) {
  return (
    <span className="flex items-baseline justify-between">
      {children}
      <small aria-hidden="true">opt</small>
      <span className="sr-only">optional</span>
    </span>
  )
}

function EmailField() {
  const reduceMotion = useReducedMotion()
  const input = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLUListElement>(null)
  const [options, setOptions] = useState<string[]>([])
  const [active, setActive] = useState(-1)

  function suggest(value = '') {
    setOptions(emailSuggestions(value))
    setActive(-1)
  }

  function choose(email: string) {
    const field = input.current!
    field.value = email
    // Notify the form's retry handling just as a typed edit would.
    field.dispatchEvent(new Event('input', { bubbles: true }))
  }

  function navigate(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing) return
    const { key } = event
    if (key === 'ArrowDown' || key === 'ArrowUp') {
      const matches = options.length ? options : emailSuggestions(event.currentTarget.value)
      if (!matches.length) return
      event.preventDefault()
      setOptions(matches)
      const last = matches.length - 1
      if (key === 'ArrowDown') setActive(active === last ? 0 : active + 1)
      else setActive(active <= 0 ? last : active - 1)
    } else if (key === 'Escape' && options.length) {
      event.preventDefault()
      suggest()
    } else if (active >= 0 && (key === 'Enter' || (key === 'Tab' && !event.shiftKey))) {
      if (key === 'Enter') event.preventDefault()
      choose(options[active])
    }
  }

  useEffect(() => {
    const menu = list.current
    if (!menu || !options.length) return
    // Only move the list, keeping the sticky contact section in place.
    const item = menu.children[active] as HTMLElement | undefined
    if (!item) menu.scrollTop = 0
    else if (item.offsetTop < menu.scrollTop) menu.scrollTop = item.offsetTop
    else if (item.offsetTop + item.offsetHeight > menu.scrollTop + menu.clientHeight) {
      menu.scrollTop = item.offsetTop + item.offsetHeight - menu.clientHeight
    }
  }, [options, active])

  return (
    <div className="contact-email">
      <label htmlFor="contact-email">Email</label>
      <input ref={input} id="contact-email" type="email" name="email" autoComplete="email" required
        placeholder="Your email address" maxLength={254} pattern="[^@\s]+@[^@\s]+\.[^@\s]+"
        role="combobox" aria-autocomplete="list" aria-expanded={options.length > 0}
        aria-controls={options.length ? 'email-domains' : undefined}
        aria-activedescendant={active >= 0 ? 'email-domain-' + active : undefined}
        onInput={event => suggest(event.currentTarget.value)}
        onFocus={event => suggest(event.currentTarget.value)}
        onBlur={() => suggest()} onKeyDown={navigate} />
      <div className="absolute inset-x-0 top-full z-10" inert={!options.length}>
        <AnimatePresence initial={false}>
          {options.length > 0 && (
            <motion.ul ref={list} id="email-domains" role="listbox" aria-label="Email domains"
              className="email-suggestions" data-lenis-prevent onMouseDown={event => event.preventDefault()}
              initial={reduceMotion ? false : { opacity: 0, y: -5, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: reduceMotion ? 0 : 0.2, ease: [0.22, 1, 0.36, 1] }}
              exit={{ opacity: 0, y: reduceMotion ? 0 : -3, transition: { duration: reduceMotion ? 0 : 0.12 } }}>
              {options.map((email, index) => (
                <li key={email} id={'email-domain-' + index} role="option" aria-selected={index === active}
                  onClick={() => choose(email)}>
                  {email.slice(email.indexOf('@'))}
                </li>
              ))}
            </motion.ul>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}

export function ContactCard() {
  const sendButton = useRef<FoldSendHandle>(null)
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'failed'>('idle')
  const busy = status === 'sending'
  const failed = status === 'failed'
  const requestId = useRef('')
  const [phone, setPhone] = useState(initialPhone)
  const code = getCountryCallingCode(phone.country)
  const showCountry = showPhoneCountry(phone.number)
  const reduceMotion = useReducedMotion()
  const message = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    const field = message.current!
    const observer = new ResizeObserver(() => updateMessageEdges(field))
    observer.observe(field)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (status !== 'sent') return
    // Let the success checkmark finish drawing before the native dialog pauses the page.
    const alertTimer = window.setTimeout(() => window.alert('Your message has been sent.'), 350)
    const dismissTimer = window.setTimeout(() => setStatus('idle'), 4200)
    return () => {
      window.clearTimeout(alertTimer)
      window.clearTimeout(dismissTimer)
    }
  }, [status])

  async function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    if (busy || !sendButton.current || !form.reportValidity()) return
    const fields = new FormData(form)
    const saved = await sendButton.current.play(async () => {
      setStatus('sending')
      // A retry of an unchanged form cannot create a second message.
      requestId.current ||= crypto.randomUUID()
      await submitContact(fields, requestId.current)
    })
    if (saved === undefined) return
    setStatus(saved ? 'sent' : 'failed')
    if (!saved) return
    form.reset()
    setPhone(initialPhone())
    if (message.current) updateMessageEdges(message.current)
    requestId.current = ''
  }

  return (
    <form className="contact-card" aria-labelledby="inquiry-title" onSubmit={sendMessage}
      onInput={() => { requestId.current = ''; if (failed) setStatus('idle') }}>
      <h3 id="inquiry-title" className="display">
        Send me <span>a message.</span>
      </h3>
      <fieldset className="contact-fields" disabled={busy}>
        <label>
          Name
          <input name="name" autoComplete="name" placeholder="Your name" required pattern=".*\S.*" maxLength={90} />
        </label>
        <EmailField />
        <label>
          <OptionalLabel>Phone number</OptionalLabel>
          <span className="contact-line">
            <AnimatePresence initial={false}>
              {showCountry && (
                <motion.span className="contact-dial" aria-hidden="true" title={names.of(phone.country)}
                  initial={reduceMotion ? false : collapsedDial}
                  animate={{ width: 'auto', opacity: 1, x: 0, marginRight: '0.65em' }}
                  exit={collapsedDial}
                  transition={reduceMotion ? { duration: 0 } : {
                    duration: 0.32, ease: [0.22, 1, 0.36, 1],
                    opacity: { duration: 0.18 },
                  }}>
                  <span className="contact-flag">{countryFlag(phone.country)}</span>
                  +{code}
                </motion.span>
              )}
            </AnimatePresence>
            <input type="hidden" name="phoneCountry" value={showCountry ? phone.country : ''} />
            <input type="tel" id="contact-phone" name="phone" autoComplete="tel" placeholder="Phone number"
              aria-describedby="phone-hint" maxLength={30} value={phone.number}
              onChange={({ currentTarget }) => {
                const next = currentTarget.value ? splitPhone(currentTarget.value, phone.country) : initialPhone()
                setPhone(next)
                currentTarget.setCustomValidity(next.number.trim() && !internationalPhone(next.number, next.country)
                  ? 'Enter a complete phone number with its country code, e.g. +91 98765 43210.' : '')
              }} />
          </span>
          <span id="phone-hint" hidden>
            {showCountry && `Detected ${names.of(phone.country)}, +${code}. `}
            Start with + and a country code to use an international number.
          </span>
        </label>
        <label>
          <OptionalLabel>LinkedIn</OptionalLabel>
          <span className="contact-line">
            <span className="contact-prefix" aria-hidden="true">linkedin.com/in/</span>
            <input name="linkedin" autoCapitalize="none" spellCheck={false} placeholder="username" maxLength={400}
              aria-describedby="linkedin-hint" onChange={({ currentTarget }) => {
                const handle = linkedInHandle(currentTarget.value)
                if (handle) currentTarget.value = handle
                currentTarget.setCustomValidity(currentTarget.value.trim() && !handle ? 'Enter a LinkedIn username or profile URL.' : '')
              }} />
          </span>
          <span id="linkedin-hint" hidden>Enter a username after linkedin.com/in/ or paste your full profile URL.</span>
        </label>
        <label className="col-span-full">
          Subject
          <input name="subject" placeholder="What’s this about?" required pattern=".*\S.*" maxLength={160} />
        </label>
        <label className="col-span-full">
          Message
          <textarea ref={message} name="message" rows={3} maxLength={4000} placeholder="Tell me more" required data-lenis-prevent
            onScroll={event => updateMessageEdges(event.currentTarget)}
            onChange={({ currentTarget }) => {
              updateMessageEdges(currentTarget)
              currentTarget.setCustomValidity(currentTarget.value && !currentTarget.value.trim() ? 'Please enter a message.' : '')
            }} />
        </label>
      </fieldset>
      <div className="contact-actions">
        <p id="contact-info" className={failed ? 'mb-2 text-sm text-destructive' : 'sr-only'} role="status">
          {failed ? 'Couldn’t confirm delivery. Please retry in a few seconds.' : 'Your email will be used for replies.'}
        </p>
        <FoldSend ref={sendButton} />
      </div>
      {typeof document !== 'undefined' && createPortal(
        <div className="contact-notice" role="status" aria-atomic="true">
          <AnimatePresence>
            {status === 'sent' && (
              <motion.div className="contact-notice__pill"
                initial={reduceMotion ? false : { opacity: 0, y: 12, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: reduceMotion ? 0 : 6, transition: { duration: reduceMotion ? 0 : 0.15 } }}
                transition={{ duration: reduceMotion ? 0 : 0.3, ease: [0.22, 1, 0.36, 1] }}>
                <Check aria-hidden="true" className="size-5 rounded-full bg-primary p-1 text-primary-foreground" strokeWidth={3} />
                Message sent
                <button type="button" aria-label="Dismiss notification" onClick={() => setStatus('idle')}>
                  <X aria-hidden="true" size={16} />
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>,
        document.body,
      )}
    </form>
  )
}
