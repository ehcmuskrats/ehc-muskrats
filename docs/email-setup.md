# Club email: office [at] muskrats.at

(Addresses are written with [at] here because this repository is public; bots harvest plain addresses.)

How the club inbox works and how to add it to your phone. Set up 2 December 2026.

## In short

- **office [at] muskrats.at** is the club address. **info [at] muskrats.at** also works and lands in the same inbox.
- Everything arrives in one shared **club Gmail account** (ask the Obmann for the address and password). Everyone on the team who
  answers club mail signs in to that account.
- Replies go out as **EHC Muskrats &lt;office [at] muskrats.at&gt;**, not as the Gmail address.
- It costs nothing. Limits: 500 incoming and 300 outgoing emails per day, far more than the club needs.

Ask the Obmann or the website person for the password. Don't share it outside the team, and don't change the
password or the recovery phone without telling the others.

## Add it to your phone

### Gmail app (iPhone and Android) – recommended

1. Open the Gmail app, tap your profile picture (top right) → **Add another account** → **Google**.
2. Sign in with the club Gmail address and password (ask the Obmann). Google may ask the account owner to confirm the
   new phone (a prompt or code on their phone).
3. Switch between your own and the club inbox with the profile picture.

When you write or reply from the club account, the **From** line already says `office [at] muskrats.at`. Tap the From
line to check if you're unsure.

### Outlook app

1. Open Outlook → **Settings** (gear) → **Add mail account** → **Add an email account**.
2. Enter the club Gmail address, choose **Google**, sign in with the club password and allow access.

Outlook can read and answer club mail, but it may send as the Gmail address instead of office@. For
replies that should come from office@, use the Gmail app or gmail.com in the browser.

### Computer

Go to **gmail.com** and sign in with the club account (or add it via your profile picture → **Add another
account**).

## Good habits for a shared inbox

- **Reply, then archive** the email (or label it), so others see it's done.
- If you're unsure whether someone else is answering, write a short note in the team chat first.
- Recruitment emails ("Probetraining") come from the Join page with a ready-made template (name, age, position,
  experience, equipment).

## How it's built (for whoever maintains it)

| Piece | What it does | Where |
|---|---|---|
| **ImprovMX** (free) | Forwards office@ and info@ to the club Gmail | app.improvmx.com, signed in with the club Gmail |
| **Brevo** (free) | Sends mail as office [at] muskrats.at (Gmail "Send mail as" uses Brevo's SMTP) | app.brevo.com, club Gmail login |
| **Gmail** | The shared inbox; office@ is the default sender, replies always from office@ | Settings → Accounts |
| **INWX** | DNS records for muskrats.at | INWX → Nameserver → muskrats.at |

DNS records for email at INWX:

| Type | Name | Value |
|---|---|---|
| MX | (bare domain) | `mx1.improvmx.com` (priority 10) |
| MX | (bare domain) | `mx2.improvmx.com` (priority 20) |
| TXT | (bare domain) | `v=spf1 include:spf.improvmx.com include:spf.brevo.com ~all` |
| TXT | (bare domain) | `brevo-code:…` (Brevo domain verification) |
| CNAME | `brevo1._domainkey` | `b1.muskrats-at.dkim.brevo.com` |
| CNAME | `brevo2._domainkey` | `b2.muskrats-at.dkim.brevo.com` |
| TXT | `_dmarc` | `v=DMARC1; p=none; rua=mailto:rua@dmarc.brevo.com` |

Sending uses a **Brevo SMTP key** as the password in Gmail's "Send mail as" settings. If sending ever stops
working, generate a new SMTP key in Brevo (SMTP & API) and update it in Gmail → Settings → Accounts → office@ →
edit info.

To add another address (e.g. `vorstand@`), add an alias in ImprovMX; to send from it too, add it in Brevo
(Senders) and in Gmail (Send mail as).
