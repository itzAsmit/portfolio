// Run installPortfolioMailer once as the owner of portfolio-78bec.
// This is a private scheduled script. No public web app or browser secret.
function installPortfolioMailer() {
  const installed = ScriptApp.getProjectTriggers().some(
    trigger => trigger.getHandlerFunction() === 'deliverPortfolioMail'
  )
  if (!installed) ScriptApp.newTrigger('deliverPortfolioMail').timeBased().everyMinutes(1).create()
  deliverPortfolioMail()
  console.log('Portfolio notifications are active.')
}

const inbox = 'rishibiswas00@gmail.com'
const database = 'projects/portfolio-78bec/databases/(default)/documents'

function firestore_(path, method, data) {
  const response = UrlFetchApp.fetch('https://firestore.googleapis.com/v1/' + path, {
    method,
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() },
    contentType: 'application/json',
    payload: JSON.stringify(data),
    muteHttpExceptions: true,
  })
  if (response.getResponseCode() !== 200) {
    const error = JSON.parse(response.getContentText()).error
    throw new Error('Firestore ' + response.getResponseCode() + ' ' + error.status + ' ' + error.message)
  }
  return JSON.parse(response.getContentText())
}

function deliverPortfolioMail() {
  const lock = LockService.getScriptLock()
  if (!lock.tryLock(500)) return
  try {
    const queued = firestore_(database + ':runQuery', 'post', {
      structuredQuery: {
        from: [{ collectionId: 'portfolioInbox' }],
        where: { fieldFilter: { field: { fieldPath: 'status' }, op: 'EQUAL', value: { stringValue: 'pending' } } },
        limit: 5,
      },
    })
    const properties = PropertiesService.getScriptProperties()
    for (const row of queued) {
      const doc = row.document
      if (!doc) continue
      // Preserve the acknowledgement if mail succeeded but updating Firestore failed.
      const marker = 'sent-' + doc.name.split('/').pop()
      if (!properties.getProperty(marker)) {
        if (MailApp.getRemainingDailyQuota() < 1) return
        MailApp.sendEmail(portfolioEmail_(doc.fields))
        properties.setProperty(marker, '1')
      }
      firestore_(database + ':commit', 'post', {
        writes: [{
          update: { name: doc.name, fields: { status: { stringValue: 'sent' } } },
          updateMask: { fieldPaths: ['status'] },
          updateTransforms: [{ fieldPath: 'sentAt', setToServerValue: 'REQUEST_TIME' }],
          currentDocument: { updateTime: doc.updateTime },
        }],
      })
      properties.deleteProperty(marker)
    }
  } finally {
    lock.releaseLock()
  }
}

function escapeHtml_(text) {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;')
}

function notificationHtml_(subject, message, signature) {
  const lines = signature.map(([text, href], index) => {
    if (index === 0) return '<strong style="color:#19191b;font-weight:600">' + escapeHtml_(text) + '</strong>'
    if (!href) return escapeHtml_(text)
    const caption = text.replace(/^https:\/\/www\.linkedin\.com\/in\/([\w-]+)\/$/, 'linkedin.com/in/$1')
    return `<a href="${escapeHtml_(href)}" style="color:#515157;text-decoration:underline">${escapeHtml_(caption)}</a>`
  }).join('<br>')

  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#f6f5f3"
      style="background:#f6f5f3;font-family:Arial,Helvetica,sans-serif">
    <tr><td align="center" style="padding:20px 3% 26px">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#ffffff"
          style="width:100%;max-width:600px;margin:0 auto;table-layout:fixed;background:#ffffff;border-radius:20px;border-collapse:separate">
        <tr><td align="center" style="padding:18px 4% 0">
          <img src="cid:portfolioBanner" width="552" alt="Asmit Biswas — asmittzzz"
            style="display:block;width:100%;max-width:552px;height:auto;border:0;color:#19191b;font-size:20px">
        </td></tr>
        <tr><td align="left" style="padding:30px 7.5% 44px;word-break:break-word;overflow-wrap:anywhere;font-family:Arial,Helvetica,sans-serif">
          <h1 style="margin:0 0 20px;font-size:24px;line-height:31px;font-weight:500;letter-spacing:-0.45px;color:#151517">${escapeHtml_(subject)}</h1>
          <div style="font-size:16px;line-height:25px;color:#505055">${escapeHtml_(message).replace(/\r\n?|\n/g, '<br>')}</div>
          <div style="margin-top:32px;color:#515157;font-size:15px;line-height:23px">${lines}</div>
        </td></tr>
      </table>
      <div style="padding-top:20px;font-size:14px;line-height:20px">
        <a href="https://asmitrishi.dev" style="color:#656569;text-decoration:underline">asmitrishi.dev</a>
      </div>
    </td></tr>
  </table>`
}

function portfolioEmail_(fields) {
  const read = key => fields[key] ? fields[key].stringValue.trim() : ''
  const name = read('name')
  const subject = read('subject').replace(/[\r\n]+/g, ' ')
  const message = read('message')
  const email = read('email')
  const phone = read('phone')
  const linkedin = read('linkedin')
  const validEmail = /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(email)
  const emailLink = validEmail ? 'mailto:' + encodeURIComponent(email).replace('%40', '@') : ''
  const replyUrl = emailLink ? emailLink + '?subject=' + encodeURIComponent('Re: ' + subject) : ''
  const signature = [
    [name],
    [email, replyUrl],
    [phone, 'tel:' + phone.replace(/[^+0-9]/g, '')],
    [linkedin, /^https:\/\/www\.linkedin\.com\/in\/[\w-]+\/$/.test(linkedin) ? linkedin : ''],
  ].filter(([text]) => text)
  const mail = {
    to: inbox, name: 'Portfolio contact', subject: '[Portfolio] ' + subject,
    inlineImages: { portfolioBanner: portfolioBanner_() },
    htmlBody: notificationHtml_(subject, message, signature),
    body: [subject, message, signature.map(([text]) => text).join('\n'), 'https://asmitrishi.dev'].join('\n\n'),
  }
  if (validEmail) mail.replyTo = email
  return mail
}
