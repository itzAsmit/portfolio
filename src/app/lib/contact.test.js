import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { contactRequest, emailSuggestions, internationalPhone, linkedInHandle, linkedInProfile, phoneCountry, showPhoneCountry, splitPhone, submitContact } from './contact.js'

const id = 'ba665849-7247-4dbf-9f6e-01916ba112fb'
const fields = new Map(Object.entries({ name: ' Visitor ', email: 'visitor@example.org', subject: 'Hello', message: 'First\nSecond' }))
const source = ['Logo.js', 'Mailer.js']
  .map(file => readFileSync(new URL('../../../mailer/' + file, import.meta.url), 'utf8')).join('\n')
const Utilities = {
  base64Decode: value => Buffer.from(value, 'base64'),
  newBlob: (bytes, type, name) => ({ bytes, type, name }),
}

test('contact requests reject missing and blank email addresses', () => {
  const missing = new Map(fields)
  missing.delete('email')
  assert.throws(() => contactRequest(missing, id), /Email is required/)
  assert.throws(() => contactRequest(new Map(fields).set('email', '  '), id), /Email is required/)
})

test('contact records omit blank optional details and bind the throttle to the same ID', () => {
  const form = new Map(fields).set('phoneCountry', 'IN').set('phone', ' ').set('linkedin', '').set('to', 'unexpected@example.com')
  const [message, guard] = contactRequest(form, id).writes
  assert.deepEqual(Object.keys(message.update.fields).sort(), ['email', 'message', 'name', 'status', 'subject'])
  assert.equal(message.update.fields.name.stringValue, 'Visitor')
  assert.equal(message.update.fields.status.stringValue, 'pending')
  assert.equal(message.currentDocument.exists, false)
  assert.ok(message.update.name.endsWith('/' + guard.update.fields.id.stringValue))
  assert.equal(message.updateTransforms[0].setToServerValue, 'REQUEST_TIME')
})

test('email suggestions only open after @ and keep the local part intact', () => {
  const first = ['Sam+work@gmail.com', 'Sam+work@outlook.com', 'Sam+work@aot.edu.in']
  assert.deepEqual(emailSuggestions('Sam+work'), [])
  assert.deepEqual(emailSuggestions('Sam+work@').slice(0, 3), first)
  assert.deepEqual(emailSuggestions('Sam+work@Ao'), ['Sam+work@aot.edu.in'])
  assert.deepEqual(emailSuggestions('Sam+work@outl'), ['Sam+work@outlook.com'])
})

test('college domains match by name and academic suffix', () => {
  assert.deepEqual(emailSuggestions('student@kg'), ['student@kgec.edu.in'])
  assert.deepEqual(emailSuggestions('student@iem'), ['student@iem.edu.in'])
  const colleges = emailSuggestions('student@edu.in')
  assert.ok(colleges.includes('student@aot.edu.in'))
  assert.ok(colleges.includes('student@kgec.edu.in'))
  assert.ok(colleges.includes('student@msit.edu.in'))
  assert.ok(colleges.every(address => address.endsWith('.edu.in')))
  assert.ok(emailSuggestions('student@ac.in').includes('student@caluniv.ac.in'))
})

test('suggestions stay closed for empty, malformed and completed input and allow other domains', () => {
  for (const value of ['', '@', 'a@@b', 'a b@', 'abc@GMAIL.COM', 'alex@example.org', 'a'.repeat(250) + '@']) {
    assert.deepEqual(emailSuggestions(value), [])
  }
  const { fields: saved } = record(new Map(fields).set('email', 'alex@example.org'))
  assert.equal(saved.email.stringValue, 'alex@example.org')
})

test('only LinkedIn profiles and handles become clickable profile URLs', () => {
  const expected = 'https://www.linkedin.com/in/a-person/'
  assert.equal(linkedInHandle(expected + '?trk=profile'), 'a-person')
  assert.equal(linkedInHandle('@a-person'), 'a-person')
  assert.equal(linkedInHandle('linkedin.com/in/'), '')
  assert.equal(linkedInProfile('a-person'), expected)
  assert.equal(linkedInProfile('https://in.linkedin.com/in/a-person/?trk=home'), expected)
  assert.equal(linkedInProfile('https://example.com/in/a-person'), '')
})

test('local numbers use the device region unless an international code is supplied', () => {
  assert.equal(phoneCountry('en-US', 'Asia/Calcutta'), 'IN')
  assert.equal(phoneCountry('en-GB', 'Europe/London'), 'GB')
  assert.equal(phoneCountry('en', 'UTC'), 'IN')
  assert.deepEqual(splitPhone('98765 43210', 'IN'), { country: 'IN', number: '98765 43210' })
  assert.equal(internationalPhone('98765 43210', 'IN'), '+91 98765 43210')
  assert.equal(internationalPhone('020 7946 0958', 'GB'), '+44 20 7946 0958')
  assert.equal(internationalPhone('+44', 'IN'), '')
  assert.equal(internationalPhone('invalid 9876543210', 'IN'), '')
})

test('an ambiguous local number keeps its region unless an international prefix is explicit', () => {
  const digits = '919876543210'
  assert.deepEqual(splitPhone(digits, 'DE'), { country: 'DE', number: digits })
  assert.deepEqual(splitPhone('+' + digits, 'DE'), { country: 'IN', number: '9876543210' })
  assert.deepEqual(splitPhone(digits, 'US'), { country: 'IN', number: '9876543210' })
  assert.deepEqual(splitPhone(digits, 'IN'), { country: 'IN', number: '9876543210' })
})

test('the country appears after three local digits and hides again when digits are deleted', () => {
  const edits = ['', '9', '98', '987', '9876', '987', '98', '9', '']
  assert.deepEqual(edits.map(showPhoneCountry), [false, false, false, true, true, true, false, false, false])
  assert.equal(showPhoneCountry('(20) '), false)
  assert.equal(showPhoneCountry('(202) '), true)
})

test('the international prefix stays editable until three national digits follow', () => {
  assert.deepEqual(splitPhone('+4', 'IN'), { country: 'IN', number: '+4' })
  assert.deepEqual(splitPhone('+44', 'IN'), { country: 'GB', number: '+44' })
  assert.deepEqual(splitPhone('0091', 'GB'), { country: 'IN', number: '0091' })
  for (const input of ['+44', '+44 2', '+44 20', '0044 20']) {
    const phone = splitPhone(input, 'IN')
    assert.equal(phone.number, input)
    assert.equal(showPhoneCountry(phone.number), false)
  }
  const phone = splitPhone('+44 207', 'IN')
  assert.deepEqual(phone, { country: 'GB', number: '207' })
  assert.equal(showPhoneCountry(phone.number), true)
})

test('typing or pasting detects the country, including shared calling codes, without doubling the prefix', () => {
  for (const [input, country, digits] of [
    ['+44 20 7946 0958', 'GB', '+442079460958'],
    ['+1 (202) 555-0147', 'US', '+12025550147'],
    ['+1 416 555 0123', 'CA', '+14165550123'],
    ['+7 701 123 4567', 'KZ', '+77011234567'],
    ['0091 98765 43210', 'IN', '+919876543210'],
    ['+971 50 123 4567', 'AE', '+971501234567'],
  ]) {
    const pasted = splitPhone(input, 'DE')
    const typed = [...input].reduce((state, char) => splitPhone(state.number + char, state.country), { country: 'DE', number: '' })
    assert.deepEqual(typed, pasted)
    assert.equal(pasted.country, country)
    assert.ok(!pasted.number.startsWith('+'))
    assert.equal(internationalPhone(pasted.number, pasted.country).replace(/\D/g, ''), digits.slice(1))
  }
})

test('the mailer receives the international phone number and one canonical LinkedIn profile link', () => {
  const form = new Map(fields).set('phoneCountry', 'GB').set('phone', '020 7946 0958').set('linkedin', 'a-person')
  const { fields: saved } = record(form)
  assert.equal(saved.phoneCountry, undefined)
  assert.equal(saved.phone.stringValue, '+44 20 7946 0958')
  assert.equal(saved.linkedin.stringValue, 'https://www.linkedin.com/in/a-person/')
  const mail = runInNewContext(source + '\nportfolioEmail_', { Utilities })(saved)
  assert.match(mail.htmlBody, /href="tel:\+442079460958"/)
  assert.match(mail.htmlBody, /href="https:\/\/www.linkedin.com\/in\/a-person\/"/)
})

test('success requires a confirmed Firestore commit', async t => {
  const fake = t.mock.method(globalThis, 'fetch', async () => new Response('', { status: 403 }))
  await assert.rejects(submitContact(fields, id))
  fake.mock.mockImplementation(async () => Response.json({}))
  await assert.rejects(submitContact(fields, id))
  fake.mock.mockImplementation(async () => Response.json({ commitTime: 'now', writeResults: [{}, {}] }))
  await submitContact(fields, id)
})

function record(form) {
  const { update } = contactRequest(form, id).writes[0]
  update.fields.createdAt = { timestampValue: '2026-12-24T12:00:00Z' }
  return update
}

test('message HTML escapes input, includes optional details and fixes the recipient', () => {
  const mail = runInNewContext(source + '\nportfolioEmail_', { Utilities })
  // Older submissions may predate the required email field.
  const legacyFields = record(fields).fields
  delete legacyFields.email
  const minimal = mail(legacyFields)
  assert.equal(minimal.to, 'rishibiswas00@gmail.com')
  assert.equal(minimal.replyTo, undefined)
  assert.doesNotMatch(minimal.htmlBody, /Phone|LinkedIn|mailto:|Reply by email/)
  assert.match(minimal.htmlBody, /First<br>Second/)
  const full = mail(record(new Map(fields).set('message', '<script> & "test"')
    .set('phone', '+91 1234567890').set('email', 'reply@example.com').set('linkedin', 'alex')).fields)
  assert.equal(full.replyTo, 'reply@example.com')
  assert.match(full.htmlBody, /&lt;script&gt; &amp; &quot;test&quot;/)
  assert.match(full.htmlBody, /tel:\+911234567890/)
  assert.match(full.htmlBody, /www\.linkedin\.com\/in\/alex\//)
  assert.match(full.htmlBody, /mailto:reply@example.com\?subject=Re%3A%20Hello/)
})

test('the branded email puts the signature after the message and the site link last', () => {
  const mail = runInNewContext(source + '\nportfolioEmail_', { Utilities })
  const notification = mail(record(new Map(fields).set('email', 'alex@example.com')
    .set('phoneCountry', 'GB').set('phone', '020 7946 0958').set('linkedin', 'alex')).fields)
  const banner = notification.inlineImages.portfolioBanner
  assert.equal(banner.type, 'image/jpeg')
  assert.equal(banner.bytes.readUInt16BE(0), 0xffd8)
  assert.equal(banner.bytes.readUInt16BE(banner.bytes.length - 2), 0xffd9)
  assert.match(notification.htmlBody, /cid:portfolioBanner.*asmittzzz.*<h1[^>]*>Hello<\/h1>.*First<br>Second.*Visitor.*>alex@example.com<.*>\+44 20 7946 0958<.*>linkedin.com\/in\/alex<.*href="https:\/\/asmitrishi\.dev"[^>]*>asmitrishi\.dev<\/a>/s)
  assert.doesNotMatch(notification.htmlBody, /Contact details|Reply by email|<script|<canvas|<img[^>]+src="https?:/i)
  assert.equal(notification.body, 'Hello\n\nFirst\nSecond\n\nVisitor\nalex@example.com\n+44 20 7946 0958\nhttps://www.linkedin.com/in/alex/\n\nhttps://asmitrishi.dev')
  const unsafe = mail(record(new Map(fields).set('subject', '<img> & A+B').set('email', 'alex@example.com')).fields)
  assert.match(unsafe.htmlBody, /&lt;img&gt; &amp; A\+B/)
  assert.match(unsafe.htmlBody, /subject=Re%3A%20%3Cimg%3E%20%26%20A%2BB/)
  const simple = mail(record(new Map(fields).set('name', 'Taylor <Sam>')).fields)
  assert.match(simple.htmlBody, /Taylor &lt;Sam&gt;<\/strong><br><a href="mailto:/)
  assert.doesNotMatch(simple.htmlBody, /tel:|linkedin\.com/)
  assert.ok(simple.body.endsWith('Taylor <Sam>\nvisitor@example.org\n\nhttps://asmitrishi.dev'))
})

test('a failed status update retries without emailing the same visitor details twice', () => {
  const sent = []
  const markers = new Map()
  const deliver = runInNewContext(source + '\ndeliverPortfolioMail', {
    Utilities,
    ScriptApp: { getOAuthToken: () => 'mock' },
    MailApp: { sendEmail: mail => sent.push(mail), getRemainingDailyQuota: () => 1 },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
    PropertiesService: { getScriptProperties: () => ({
      getProperty: key => markers.get(key), setProperty: key => markers.set(key, true),
      deleteProperty: key => markers.delete(key),
    }) },
    UrlFetchApp: { fetch: url => {
      if (url.endsWith(':commit')) throw Error('interrupted')
      return { getResponseCode: () => 200, getContentText: () => JSON.stringify([{ document: record(fields) }]) }
    } },
  })
  assert.throws(deliver, /interrupted/)
  assert.throws(deliver, /interrupted/)
  assert.equal(sent.length, 1)
})
