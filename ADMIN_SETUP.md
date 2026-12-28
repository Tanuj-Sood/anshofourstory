# Private event admin setup

The site now has an `/admin/` page with server-side sign-in, a private RSVP view, nine event-update triggers, and a signup thank-you trigger. Event buttons open an editor prefilled with the email subject, message, and map link. Messages can include `{{name}}` to personalize the guest greeting.

The page itself is public static content, so hiding the URL is not its security. The password check, session token, sheet reads, and send actions run in Apps Script; no password, Google credential, or WhatsApp token is stored in the website files. The admin functions require a short-lived server session.

## Update the Apps Script deployment

1. Open the standalone Apps Script project that currently handles RSVP submissions.
2. Replace `Code.gs` with `google-apps-script/Code.gs` from this repository.
3. Add an Apps Script **HTML** file named `Admin` and paste in `google-apps-script/Admin.html`.
4. Add an Apps Script **HTML** file named `Manager` and paste in `google-apps-script/Manager.html`.
5. In **Project Settings → Script Properties**, add the values described below. Keep this project private to the people who administer the wedding.
6. Choose **Deploy → Manage deployments**, edit the existing web app deployment, create a new version, and deploy it. Keep the existing `/exec` deployment URL; the site's `/admin/` and `/Manager_corner/` wrappers already point to it.
7. Accept the new authorization requests for spreadsheet access, email sending, and external HTTP requests. Do not share the Apps Script project with guests.

The website host serves `admin/index.html` at `/admin/`. Most static hosts redirect `/admin` to `/admin/`; if yours does not, use `/admin/` or configure that redirect in the host settings.

## Script Properties

Set these in Apps Script project settings, never in `Admin.html`, `script.js`, or this repository:

| Property | Value |
|---|---|
| `ADMIN_USER_ID` | `8223922` (or another ID you choose) |
| `ADMIN_PASSWORD` | A new, unique password. The password previously posted in chat should be replaced before deployment. |
| `MANAGER_USER_ID` | A separate manager login ID you choose. |
| `MANAGER_PASSWORD` | A separate, unique manager password. Do not reuse the admin password. |
| `EMAIL_SENDER_NAME` | Optional display name, for example `Ansh of Our Story` |
| `EMAIL_REPLY_TO` | Optional reply address |
| `WA_ACCESS_TOKEN` | Long-lived access token for your Meta WhatsApp Business Platform app |
| `WA_PHONE_NUMBER_ID` | Phone Number ID from the WhatsApp Cloud API setup |
| `WA_API_VERSION` | Current Graph API version from Meta, in the form `vXX.0` |
| `WA_TEMPLATE_NAME` | **Delete this property.** Event sends now use the fixed per-trigger Utility template mapping in `Code.gs`; a single template property is ignored. |
| `WA_TEMPLATE_LANGUAGE` | Optional template language; defaults to `en` |
| `WA_SIGNUP_TEMPLATE_NAME` | Set to `rsvp_updates_confirmation` (or delete it — that is now the code default). The old Marketing value is ignored by the code. |
| `WA_SIGNUP_TEMPLATE_LANGUAGE` | Optional language for the signup template; defaults to `en` |

The website login form contains no fixed user ID or password. Script Properties are private to the Apps Script project, so restrict project editor access to trusted administrators. Do not send the WhatsApp token or any account password in chat or commit it to Git.

## Manager Corner

Sign-in uses only `MANAGER_USER_ID` and `MANAGER_PASSWORD`, separate from the admin credentials. The manager session is held server-side and expires after six hours. The view lists RSVP rows marked `Accepts`, showing guest name, phone, and email.

Vendor contacts come from spreadsheet `1_VWGFzYQUU4qu2ToK18Ft85ATHX2mBTrKXtdsrUHW60`, first tab, with these exact headers in row 1: `Vendor Work`, `Name`, `Contact`. The Google account that owns/runs the Apps Script deployment must have access to this spreadsheet. Managers do not need sheet access: the **Add vendor** tab writes the three fields through the authenticated Apps Script session. Phone-style values in `Contact` and RSVP `Phone` get a tap-to-call link when they contain a valid full number.

The admin desk now has a **Refresh sheet data** button to fetch and render the latest RSVP rows without signing out and in again. Add `Manager.html` to the Apps Script project, deploy a new version, then open `https://anshofourstory.com/Manager_corner/`.

## Email sender identity

The trigger sends email through the Google account that authorized the Apps Script. `EMAIL_SENDER_NAME` controls the display name, but the sender address remains that Google account. No email password is needed in the site. To send with a real `@anshofourstory.com` address, first set up a mailbox or verified domain alias with your mail provider and authenticate the domain’s sending service. Google's guidance recommends SPF, DKIM, and DMARC for delivery and sender authentication: [Gmail sender guidelines](https://support.google.com/mail/answer/81126?hl=en).

Apps Script shows the remaining daily email-recipient quota in the admin page and blocks a send that exceeds the remaining quota. Quotas depend on the Google account type and can change; see [Apps Script quotas](https://developers.google.com/apps-script/guides/services/quotas).

## WhatsApp setup and consent

Use Meta's official WhatsApp Business Platform Cloud API or an authorized provider. Do not use a personal WhatsApp login, browser automation, or share a WhatsApp account password. The Apps Script needs the access token, Phone Number ID, and API version in Script Properties.

### Approved Utility templates (25 Dec 2026)

The old Marketing templates (`wedding_event_update`,
`event_updates_signup_thanks`) were held by Meta outside the 24-hour
customer-service window, so they are retired and must not be sent. These
Utility templates are approved/active on the production WhatsApp account and
are wired in `Code.gs` (`WA_EVENT_TEMPLATES`):

| Trigger | Template | Body variables |
|---|---|---|
| Signup thank-you | `rsvp_updates_confirmation` | `{{1}}` guest name |
| Haldi | `haldi_reminder_update` | `{{1}}` guest name, `{{2}}` map link |
| Haldi about to start | `haldi_starting_update` | `{{1}}` guest name, `{{2}}` map link |
| Mehndi | `mehndi_reminder_update` | `{{1}}` guest name, `{{2}}` map link |
| Mehndi about to start | `mehndi_starting_update` | `{{1}}` guest name, `{{2}}` map link |
| Engagement | `engagement_reminder_update` | `{{1}}` guest name, `{{2}}` map link |
| Engagement about to start | `engagement_starting_update` | `{{1}}` guest name, `{{2}}` map link |
| Wedding | `wedding_reminder_update` | `{{1}}` guest name, `{{2}}` map link |
| Wedding about to start | `wedding_starting_update` | `{{1}}` guest name, `{{2}}` map link |
| Phera start | `phera_starting_update` | `{{1}}` guest name, `{{2}}` map link |

The admin editor message is **email copy only**; WhatsApp sends the fixed
approved template wording with the guest's name and the preset map link, so a
WhatsApp send requires the map link. Recipients are deduplicated by
normalized phone number per trigger. Phone numbers are normalized at RSVP
entry and again at send time: spaces/`+` are stripped, a leading `0` is
dropped, and `91` is added to a bare 10-digit Indian mobile; implausible
numbers are rejected with an error instead of being sent. Each send logs the
template, masked recipient, and Meta message ID (or exact Meta error code) to
the Apps Script execution log; signup rows record
`Accepted|<timestamp>|<message ID>`. Acceptance is not delivery proof — there
is deliberately no delivery webhook yet.

The RSVP form asks for WhatsApp permission separately from general event updates. Only rows with both `Event Updates Consent = Yes` and `WhatsApp Updates Consent = Yes` are eligible for WhatsApp triggers. Older rows have no separate WhatsApp permission and will be treated as **not opted in**.

The nine event trigger buttons open a prefilled review form, show eligible recipient counts, and ask for confirmation before sending. Email goes only to event-update opt-ins with an email address; event WhatsApp updates go only to explicit WhatsApp opt-ins with a phone number.

### Deploying this change (manual, Beru)

1. In the Apps Script project, replace `Code.gs` and the `Admin` HTML file
   with the versions from this repository branch. (Pre-change backup/rollback:
   `google-apps-script/BACKUP-2026-12-28.md`.)
2. Script Properties: delete `WA_TEMPLATE_NAME`; set
   `WA_SIGNUP_TEMPLATE_NAME` to `rsvp_updates_confirmation` (or delete it to
   use the code default). Leave `WA_ACCESS_TOKEN`, `WA_PHONE_NUMBER_ID`, and
   `WA_API_VERSION` as they are.
3. **Token-expiry check (before launch):** the System User token was
   generated around 24 Nov 2026 and its expiry choice was never recorded; a
   60-day token would expire around 23 Jan 2027, before the functions. Check
   it yourself in Meta's Access Token Debugger (paste it there yourself,
   never in chat), or generate a fresh never-expiring System User token in
   Business Settings and replace `WA_ACCESS_TOKEN` in Script Properties.
4. Deploy → Manage deployments → edit the existing web app deployment →
   new version → deploy. Keep the same `/exec` URL.
5. Personal-number test before any family launch: add only your own number
   (correct `91` format, both consents Yes), do **not** send "Hi" to the API
   number first (delivery outside the 24-hour window is the point), run the
   signup trigger and one event trigger, and verify actual delivery, your
   name filled in, the map link tappable and opening Maps, the message ID in
   the sheet/execution log, and the send in Meta Insights. Utility approval
   does not guarantee delivery; this test decides.

## Event message and map presets

The event button defaults are in `google-apps-script/Admin.html`, inside the `eventPresets` object. Each event has a `subject`, `message`, and `mapUrl`. Paste the relevant Google Maps share link between the quotes for that event's `mapUrl`, for example `mapUrl: 'https://maps.app.goo.gl/your-link'`. Leave it as an empty string until you have the link. Then copy the updated `Admin.html` into Apps Script and deploy a new version. The message and map link remain editable in the review form before sending.

## Signup thank-you trigger

The extra **Signup thank-you** button sends WhatsApp only to new rows with both event-update and WhatsApp consent, a phone number, and `Signup WhatsApp Status = Pending`. Duplicate pending rows for the same normalized number share one send. Requests accepted by Meta become `Accepted|<timestamp>|<message ID>`; failed requests return to `Pending`. `Accepted` confirms API acceptance only, not message delivery. Delivery status tracking can be added later through Meta webhooks.

It uses the approved one-variable Utility template `rsvp_updates_confirmation`, with `{{1}}` as the guest name:

`Hello {{1}}, your RSVP for Anchita and Suyash's wedding has been recorded. You have opted in to receive WhatsApp updates for the wedding functions. Event date, time and venue updates will be sent to this number.`

Set `WA_SIGNUP_TEMPLATE_NAME` to `rsvp_updates_confirmation` in Script Properties (or delete the property to use the code default) and `WA_SIGNUP_TEMPLATE_LANGUAGE` only if the language code differs from `en`.
