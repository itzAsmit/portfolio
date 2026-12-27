# Portfolio contact notifications

The form commits a message and a throttle record together in the default
Firestore database of `portfolio-78bec`. A successful form submission means
Firestore saved it. Visitors cannot list, read, change, or delete messages.
The five-second submission limit applies across the whole site.

The private Apps Script reads up to five pending messages each minute, sends
each to the fixed inbox in `Mailer.js` and updates its status to `sent`.
The form requires an email address and uses it for Reply-To. Contact details remain in
[Firestore](https://console.firebase.google.com/project/portfolio-78bec/firestore/data/portfolioInbox)
after notification. Only keep records for as long as needed.

## Start or check the mailer

1. Open [Portfolio contact notifications](https://script.google.com/d/1tmBPCLs9fwD7oPZCgb6a4KVbcHm8y4iwWmIU0rOaqW1k-NiV7PSGuJxy/edit)
   using the portfolio owner's Google account.
2. Select `installPortfolioMailer`, click **Run**, and review the Google
   permissions. The installer reuses an existing timer for this account
   and immediately checks pending messages.
3. Check **Triggers** for one `deliverPortfolioMail` timer. Check **Executions**
   for errors. When the [Google sending quota](https://developers.google.com/apps-script/guides/services/quotas)
   is exhausted, queued messages remain pending for the next available quota.

Deleting the timer pauses delivery. The form will still collect messages.
Keep this script private. It runs as the owner and needs no web deployment.

## Maintain

Run `npm run check` at the repository root for local tests, including the
mailer with simulated Google services. Use `firebase deploy --only firestore:rules`
from the root after changing the database rules. The site's normal build
does not deploy them or the mailer.

Run `clasp push` from this directory to update the linked script. On a fresh
checkout, restore the local ignored `.clasp.json` with the existing script ID
from the editor's project settings before pushing. Check `clasp status` first.
The upload should include only `Mailer.js`, `Logo.js` and `appsscript.json`.
`Logo.js` embeds the 1200 × 400 JPEG banner as `cid:portfolioBanner`. It uses
a still from React Bits' AeroShards in light mode with the portfolio logo
and Mona Sans wordmark. The message and sender signature are live text
and remain usable with images disabled. The email address opens a reply
with the subject filled in. Phone and LinkedIn appear only when supplied.
