import { database, documentsUrl } from './firestore.js'

export const loveKey = 'portfolio-love'
export const cooldown = 12 * 60 * 60 * 1000
const totalPath = '/portfolioStats/love'
const time = { fieldPath: 'at', setToServerValue: 'REQUEST_TIME' }
const request = { credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store' }

function parseCount(value) {
  const count = Number(value)
  if (!Number.isSafeInteger(count) || count < 0) throw new Error('Missing love count.')
  return count
}

export async function getLoveCount() {
  const response = await fetch(documentsUrl + totalPath, { ...request, signal: AbortSignal.timeout(10000) })
  // The first real heart creates the counter.
  if (response.status === 404) return 0
  if (!response.ok) throw new Error('Count unavailable.')
  return parseCount((await response.json()).fields?.count?.integerValue)
}

export function readLove() {
  try {
    const receipt = JSON.parse(localStorage.getItem(loveKey) || 'null')
    if (typeof receipt?.id === 'string' && Number.isFinite(receipt.until)) return receipt
  } catch { /* Viewing the count also works with storage blocked. */ }
  return { id: null, until: 0 }
}

export function loveRequest(id) {
  return {
    writes: [
      {
        update: { name: database + totalPath },
        updateMask: { fieldPaths: [] },
        updateTransforms: [{ fieldPath: 'count', increment: { integerValue: '1' } }, time],
      },
      {
        update: { name: database + '/loveLimits/latest', fields: { id: { stringValue: id } } },
        updateTransforms: [time],
      },
      {
        update: { name: database + '/loveCooldowns/' + id },
        updateTransforms: [time],
      },
    ],
  }
}

async function commitLove() {
  const previous = readLove()
  if (previous.until > Date.now()) return previous
  // Create a random key only on a tap. Keep it on failure so a retry cannot
  // double-count a write whose acknowledgement was lost.
  const id = previous.id ?? crypto.randomUUID()
  if (!previous.id) localStorage.setItem(loveKey, JSON.stringify({ id, until: 0 }))
  const response = await fetch(documentsUrl + ':commit', {
    ...request, method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(loveRequest(id)), signal: AbortSignal.timeout(12000),
  })
  if (!response.ok) throw new Error('Could not save this heart.')
  const result = await response.json()
  if (!result.commitTime || result.writeResults?.length !== 3) throw new Error('Missing heart confirmation.')
  const count = parseCount(result.writeResults[0].transformResults?.[0]?.integerValue)
  const receipt = { id, count, until: Date.now() + cooldown }
  localStorage.setItem(loveKey, JSON.stringify(receipt))
  return receipt
}

export function sendLove() {
  // Serialize simultaneous first taps in separate tabs of the same browser.
  return navigator.locks ? navigator.locks.request(loveKey, commitLove) : commitLove()
}
