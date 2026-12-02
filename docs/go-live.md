# Going live on muskrats.at

The site is already public at `https://ehcmuskrats.github.io/ehc-muskrats/`. These steps move it to
`https://muskrats.at`. No code changes are needed: the deploy workflow reads the address from the
GitHub Pages settings, so the next deploy after step 5 builds every link, the sitemap and the calendar feed
for the new domain.

> **Status (1 Dec 2026):** muskrats.at is registered at INWX (registrant: Eishockeyverein EHC Muskrats). All DNS
> records below are set in INWX (Nameserver → muskrats.at), and muskrats.at is added under GitHub → Settings →
> Pages → Verified domains. Waiting for the .at registry to publish the new domain; then: Verify, steps 4 and 5.
> INWX tip: deleting a record asks for confirmation in a popup; if that doesn't work, edit the record (pencil) instead.

## 1. Buy the domain (about 12–16 € a year)

1. Check it's free: search `muskrats.at` at <https://www.nic.at/en> (the .at registry).
2. Buy it at a registrar. Good, simple options:
   - **INWX** (<https://www.inwx.com/en/at-domain>): cheap, clean DNS settings.
   - **easyname** (<https://www.easyname.com/at-domain>): Vienna-based, German support, offers email forwarding.
   - Compare the **renewal** price, not the first-year offer.
3. Buy **only the domain**. No hosting, website builder or mailbox package: GitHub hosts the site for free.
4. Owner (registrant): you, or the club if it is a registered association (Verein). The club's name makes a
   later handover easier. For private persons, nic.at does not show your address publicly.
5. Turn on **auto-renew**, and make sure the registrar has an email address you actually read.

## 2. Verify the domain with GitHub (protects it from takeover)

GitHub (profile picture → **Settings** → **Pages** → **Add a domain**) → enter `muskrats.at`.
GitHub shows a **TXT record**. Add it at your registrar (step 3), then click **Verify**.

## 3. DNS records at the registrar

Delete any "parking" or default A/AAAA records for the domain first, then add:

| Type  | Name / Host | Value |
|-------|-------------|-------|
| A     | `@` (empty) | `185.199.108.153` |
| A     | `@`         | `185.199.109.153` |
| A     | `@`         | `185.199.110.153` |
| A     | `@`         | `185.199.111.153` |
| AAAA  | `@`         | `2606:50c0:8000::153` |
| AAAA  | `@`         | `2606:50c0:8001::153` |
| AAAA  | `@`         | `2606:50c0:8002::153` |
| AAAA  | `@`         | `2606:50c0:8003::153` |
| CNAME | `www`       | `ehcmuskrats.github.io.` |
| TXT   | `_github-pages-challenge-ehcmuskrats` | (code from step 2) |
| TXT   | `@`         | `v=spf1 -all` (the domain sends no email; stops others faking it) |

DNS changes usually take minutes, sometimes a few hours.

## 4. Tell GitHub Pages about the domain

Repository **ehcmuskrats/ehc-muskrats** → **Settings** → **Pages** → **Custom domain**: `muskrats.at` → **Save**.
Wait for the green "DNS check successful", then tick **Enforce HTTPS** (the certificate can take up to an hour;
if the box is greyed out, wait and reload).

## 5. Redeploy

**Actions** → **Sync & deploy (nightly + game nights)** → **Run workflow**. After about a minute the site is at
`https://muskrats.at/de/`.

Check:

- `https://muskrats.at` → goes to the German home page
- `https://www.muskrats.at` → redirects to `https://muskrats.at`
- the old `https://ehcmuskrats.github.io/ehc-muskrats/de/` → redirects to the new domain
- the padlock (HTTPS) shows in the browser

## After going live

- **Google Search Console** (<https://search.google.com/search-console>): add a *Domain* property for
  `muskrats.at` (another TXT record), then **Sitemaps** → submit `https://muskrats.at/sitemap-index.xml`.
  Optionally import it into Bing Webmaster Tools with one click.
- **PageSpeed**: run <https://pagespeed.web.dev/> on `https://muskrats.at/de/` (mobile).
- **Links everywhere**: Facebook page, YouTube channel description, Instagram bio, Team App, the club's
  WhatsApp group, and ask WEHV whether they can link the team to the site.
- **Calendar subscribers**: the feed is now `https://muskrats.at/calendar/muskrats.ics`. Anyone who
  subscribed to the old github.io link should re-subscribe once.
- **Email (later, optional)**: most registrars can forward `info [at] muskrats.at` to a personal address for
  free or a few euros. If you set one up, put it in `src/config/site.ts` (`contactEmail`) and the site shows it.
- **YouTube API key**: in Google Cloud Console, restrict the key to "YouTube Data API v3" only.
- **Uptime alert (optional)**: a free monitor (e.g. UptimeRobot) emails you if the site is ever down. The
  nightly workflow already opens a GitHub issue if the WEHV sync fails.

## Ranking for "Eishockey spielen Wien", "Wiener Landesliga 4" and the like

What the site already does: a keyword title and description on every page, a "Eishockey spielen in Wien"
Join page with an FAQ, schema.org data (SportsTeam, SportsEvent for every game, NewsArticle for recaps,
FAQPage), German/English alternates, a sitemap, and fresh content after every game.

What only you can do (this is what decides most rankings for a small club):

- **Google Business Profile** (<https://business.google.com>): create one for "EHC Muskrats" as a sports
  club at the neuro.io arena, with the website link. This is the biggest single step for local searches
  like "Eishockey spielen Wien" or "ice hockey Vienna" (it puts you on the map results).
- **Links from other sites**: ask WEHV to link the team page to the site; list the club on Austrian sports and
  expat directories and in Reddit/Facebook groups (r/vienna, Vienna expat groups), where people actually ask
  "where can I play hockey in Vienna?". Every honest link helps.
- **Search Console after a few weeks**: under *Performance* see which searches show the site and which pages
  rank; tell Claude and the wording can be tuned for the terms people really use.
- **Expectations**: the standings page can rank for team and league searches, but WEHV is the official source
  and has years of authority, so "Wiener Landesliga 4 Tabelle" may stay close rather than clearly ahead for a
  while. "Eishockey spielen Wien" and the English searches are where a club site can realistically be first.
