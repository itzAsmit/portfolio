import parsePhone, { getCountryCallingCode, isSupportedCountry } from 'libphonenumber-js/min'
import metadata from 'libphonenumber-js/min/metadata'
import { documentsUrl, database } from './firestore.js'

// Firestore REST keeps the single-file build small. Only the public project
// ID is needed. Firestore rules enforce both writes on the server.
const endpoint = documentsUrl + ':commit'

// Keep the most useful completions at the top. This list only drives suggestions.
const emailDomains = [
  'gmail.com', 'outlook.com', 'aot.edu.in', 'yahoo.com', 'icloud.com', 'hotmail.com',
  'proton.me', 'protonmail.com', 'live.com', 'zoho.com', 'rediffmail.com', 'yahoo.co.in',
  'kgec.edu.in', 'iem.edu.in', 'uem.edu.in', 'msit.edu.in', 'thc.edu.in', 'heritageit.edu',
  'ticollege.ac.in', 'jadavpuruniversity.in', 'caluniv.ac.in', 'makautwb.ac.in',
  'presiuniv.ac.in', 'iiests.ac.in', 'students.iiests.ac.in', 'iiitkalyani.ac.in',
  'gnit.ac.in', 'bitcollege.in', 'bppimt.ac.in', 'snuniv.ac.in', 'adamasuniversity.ac.in',
  'brainwareuniversity.ac.in', 'technoindiauniversity.ac.in',
]

export function emailSuggestions(value) {
  const match = value.trim().match(/^([^@\s]+)@([^@\s]*)$/)
  if (!match) return []
  const [, name, suffix] = match
  const query = suffix.toLowerCase()
  if (emailDomains.includes(query)) return []
  return emailDomains
    .filter(domain => domain.startsWith(query) || (query.length >= 3 && domain.includes('.' + query)))
    .map(domain => name + '@' + domain)
    .filter(email => email.length <= 254)
}

export function linkedInHandle(value) {
  const match = value.trim().match(/^(?:(?:https?:\/\/)?(?:[a-z]{2,3}\.)?linkedin\.com\/in\/|@)?([\w-]{1,150})\/?(?:[?#].*)?$/i)
  return match?.[1] ?? ''
}

export function linkedInProfile(value) {
  const handle = linkedInHandle(value)
  return handle ? `https://www.linkedin.com/in/${handle}/` : ''
}

// A typed international prefix takes precedence over the browser's region.
export function phoneCountry(language, timeZone) {
  if (timeZone === 'Asia/Kolkata' || timeZone === 'Asia/Calcutta') return 'IN'
  const region = new Intl.Locale(language || 'en-IN').region
  return region && isSupportedCountry(region) ? region : 'IN'
}

const countryRevealDigits = 3

export function showPhoneCountry(value) {
  const digits = value.replace(/[\s().-]/g, '')
  return /^\d+$/.test(digits) && !digits.startsWith('00') && digits.length >= countryRevealDigits
}

export function splitPhone(value, country) {
  const digits = value.replace(/[\s().-]/g, '').replace(/^00/, '+')
  const original = { country, number: value }
  if (!/^\+?\d+$/.test(digits)) return original

  if (digits.startsWith('+')) {
    // Keep the typed prefix in the field until it can move into the label.
    const raw = value.trimStart().replace(/^(?:\+|00)\s*/, '')
    for (let i = 2; i <= 4 && i <= digits.length; i++) {
      const code = digits.slice(1, i)
      const regions = metadata.country_calling_codes[code]
      if (!regions) continue
      const region = parsePhone(digits)?.country ?? (regions.includes(country) ? country : regions[0])
      if (digits.length - i < countryRevealDigits) return { country: region, number: value }
      const number = raw.startsWith(code) ? raw.slice(code.length).replace(/^[\s.-]+/, '') : digits.slice(i)
      return { country: region, number }
    }
  } else {
    const local = parsePhone(digits, country)
    if (digits.length > 10 && !digits.startsWith('0')) {
      // Some autofill providers include a calling code without the plus sign.
      const international = parsePhone('+' + digits)
      if (international?.country && international.isValid() && (!local?.isValid() || local.number === international.number)) {
        return { country: international.country, number: international.nationalNumber }
      }
    }
    // Shared codes (e.g. +1) can only be resolved after more digits arrive.
    if (local?.country && local.countryCallingCode === getCountryCallingCode(country)) {
      return { country: local.country, number: value }
    }
  }
  return original
}

export function internationalPhone(value, country) {
  const number = value.trim()
  if (!/^\+?[\d\s().-]+$/.test(number)) return ''
  const parsed = parsePhone(number.replace(/^00/, '+'), { defaultCountry: country, extract: false })
  if (!parsed?.isPossible() || parsed.number.length > 16) return ''
  return parsed.formatInternational()
}

export function contactRequest(form, id) {
  const fields = { status: { stringValue: 'pending' } }
  for (const key of ['name', 'subject', 'message', 'email', 'phone', 'linkedin']) {
    const value = String(form.get(key) ?? '').trim()
    if (key === 'email' && !value) throw new Error('Email is required.')
    if (!value) continue
    let text = value
    if (key === 'linkedin') text = linkedInProfile(value)
    if (key === 'phone') text = internationalPhone(value, form.get('phoneCountry') || undefined)
    if (!text) throw new Error('Invalid contact details.')
    fields[key] = { stringValue: text }
  }
  return {
    writes: [
      {
        update: { name: `${database}/portfolioInbox/${id}`, fields },
        currentDocument: { exists: false },
        updateTransforms: [{ fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' }],
      },
      {
        update: { name: `${database}/contactLimits/latest`, fields: { id: { stringValue: id } } },
        updateTransforms: [{ fieldPath: 'at', setToServerValue: 'REQUEST_TIME' }],
      },
    ],
  }
}

export async function submitContact(form, id) {
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(contactRequest(form, id)),
    signal: AbortSignal.timeout(15000),
  })
  if (!response.ok) throw new Error('Unable to save this message.')
  const result = await response.json()
  if (!result.commitTime || result.writeResults?.length !== 2) throw new Error('Missing write confirmation.')
}
