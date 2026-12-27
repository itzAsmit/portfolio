import test from 'node:test'
import assert from 'node:assert/strict'
import { cooldown, getLoveCount, loveKey, readLove, sendLove } from './love.js'

function browser(t) {
  const store = new Map()
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: key => store.get(key), setItem: (key, value) => store.set(key, value) },
  })
  t.after(() => {
    if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor)
    else delete globalThis.localStorage
  })
  return store
}

const saved = count => Response.json({
  commitTime: 'now', writeResults: [{ transformResults: [{ integerValue: String(count) }] }, {}, {}],
})

test('viewing the total never sends credentials, creates a visitor ID, or adds a heart', async t => {
  const store = browser(t)
  const fetch = t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.ok(url.endsWith('/portfolioStats/love'))
    assert.equal(options.credentials, 'omit')
    assert.equal(options.body, undefined)
    return new Response('', { status: 404 })
  })
  assert.equal(await getLoveCount(), 0)
  fetch.mock.mockImplementation(async () => Response.json({ fields: { count: { integerValue: '17' } } }))
  assert.equal(await getLoveCount(), 17)
  assert.equal(store.size, 0)
})

test('a tap adds one and the same browser can tap again after exactly 12 hours', async t => {
  const store = browser(t)
  let now = Date.now()
  t.mock.method(Date, 'now', () => now)
  const fetch = t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(options.credentials, 'omit')
    const { writes } = JSON.parse(options.body)
    assert.equal(writes[0].updateTransforms[0].increment.integerValue, '1')
    assert.equal(writes[1].update.fields.id.stringValue, readLove().id)
    assert.ok(writes[2].update.name.endsWith('/loveCooldowns/' + readLove().id))
    return saved(18)
  })
  const first = await sendLove()
  assert.equal(first.count, 18)
  assert.equal(first.until, now + 12 * 60 * 60 * 1000)
  assert.equal(JSON.parse(store.get(loveKey)).until, first.until)
  now += cooldown - 1
  assert.deepEqual(await sendLove(), first)
  assert.equal(fetch.mock.callCount(), 1)
  now++
  fetch.mock.mockImplementation(async () => saved(22))
  const next = await sendLove()
  assert.equal(next.count, 22)
  assert.equal(next.id, first.id)
  assert.equal(fetch.mock.callCount(), 2)
})

test('an unconfirmed heart keeps its retry key and never claims a successful vote', async t => {
  browser(t)
  const fetch = t.mock.method(globalThis, 'fetch', async () => new Response('', { status: 403 }))
  await assert.rejects(sendLove())
  const prior = readLove()
  assert.ok(prior.id)
  assert.equal(prior.until, 0)
  fetch.mock.mockImplementation(async () => Response.json({}))
  await assert.rejects(sendLove())
  assert.deepEqual(readLove(), prior)
  fetch.mock.mockImplementation(async () => saved(1))
  assert.equal((await sendLove()).id, prior.id)
})
