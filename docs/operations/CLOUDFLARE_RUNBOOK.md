# Cloudflare Runbook — RADARMe on `app.radarcharts.net`

Operational checklist for the RADARMe Worker. Everything here is a dashboard or
`wrangler` action; nothing in this document is applied by the repository.

> **Scope rule (read first).** `radarcharts.net` is a **different project**
> (RADARSite, its own Worker, its own D1). RADARMe owns **only**
> `app.radarcharts.net`. Never add a route for the apex, `www`, or a wildcard
> from this repository — `build-deploy.yml` fails the build if you do
> (`Verify Worker isolation from radarcharts.net`).

## 0. Current state

| Item | Value |
| --- | --- |
| Worker name | `radarme` |
| Route | `app.radarcharts.net` (`custom_domain: true`) |
| `workers_dev` | `false` |
| `preview_urls` | `false` |
| D1 binding | `DB` to `radarme-users` |
| Compatibility | `nodejs_compat`, date `2026-08-04` |
| Zone | `radarcharts.net` already on Cloudflare nameservers |

## 1. Domain: attach `app.radarcharts.net`

Use a **Workers Custom Domain**, not a hand-made CNAME.

1. Cloudflare dashboard, **Workers & Pages**, `radarme`, **Settings**,
   **Domains & Routes**, **Add**, **Custom domain**.
2. Enter `app.radarcharts.net`, then **Add domain**.
3. Cloudflare creates the DNS record and issues the certificate itself.
   Wait for status **Active** (usually under 2 min).

Do not:
- Add a CNAME pointing at `radarme.<subdomain>.workers.dev` — the certificate
  will not validate and you end up on a hostname you do not control.
- Add a proxied `A` record, or put this on Pages.
- Re-enable `workers_dev` "just to test" — it creates a second canonical host
  and gets indexed.

Verify:

```bash
dig +short app.radarcharts.net
curl -sI https://app.radarcharts.net | head -5
```

Expect a Cloudflare IP, `HTTP/2 200`, and a valid certificate.

## 2. Cache rules

Create under **Caching, Cache Rules** (zone `radarcharts.net`). Order matters —
first match wins.

### Rule 1 — Bypass cache for the app's HTML and API

- Name: `RADARMe — bypass HTML/API`
- When: `(http.host eq "app.radarcharts.net")`
- Then: Cache eligibility, **Bypass cache**

Every response from this Worker is per-request and per-session. `public/_headers`
already sends `cache-control: private, max-age=0` for `/*`, but a zone-level
Cache Rule is the belt to that braces — it stops the edge from ever storing SSR
HTML even if a header is lost.

### Rule 2 — Long cache for hashed assets

- Name: `RADARMe — immutable assets`
- When: `(http.host eq "app.radarcharts.net" and starts_with(http.request.uri.path, "/assets/"))`
- Then: Edge TTL, **Override origin**, 1 year; Browser TTL, **Override origin**, 1 year

Vite emits content-hashed filenames (`index-okdyIzHz.js`), so a file at a given
URL never changes. `public/_headers` already sets
`public, max-age=31536000, immutable`; this rule makes the edge honour it.

### Rule 3 — Never cache the service worker

- Name: `RADARMe — no-store service worker`
- When: `(http.host eq "app.radarcharts.net" and http.request.uri.path eq "/radarme-sw.js")`
- Then: Cache eligibility, **Bypass cache**

A cached service worker pins clients to an old shell and they never see a deploy.

### Rule 4 — Leave the website alone

- Name: `RADARSite — untouched`
- When: `(http.host eq "radarcharts.net" or http.host eq "www.radarcharts.net")`
- Then: **Skip** all remaining rules (no cache override)

The website is a separate project with its own caching intent. This rule
guarantees nothing above leaks onto it.

## 3. Dashboard toggles — turn these OFF

**Speed, Optimization.** All four rewrite HTML or inline scripts and will fight
both the CSP in `public/_headers` and React hydration.

| Toggle | Set to | Why |
| --- | --- | --- |
| **Rocket Loader** | **Off** | Defers/reorders scripts; breaks hydration order and violates `script-src 'self'`. |
| **Auto Minify** (JS/CSS/HTML) | **Off** | Re-minifies already-minified output; can corrupt inline hydration data. |
| **Mirage** | **Off** | Rewrites image markup; the app manages its own media. |
| **Email Obfuscation** | **Off** | Injects scripts into HTML; CSP blocks them and the page logs errors. |

Leave **On**: Speed, Optimization, Brotli; Caching, Tiered Cache; Network,
WebSockets (needed if rooms add live presence).

**SSL/TLS, Edge Certificates:**
- Always Use HTTPS: On
- Automatic HTTPS Rewrites: On
- Minimum TLS Version: TLS 1.2
- HSTS: On, `max-age=31536000`, include subdomains — **only after** you have
  confirmed every subdomain serves HTTPS. `public/_headers` already sends the
  HSTS header, so enabling it in the dashboard is consistent.

**Security, Bots:** leave defaults. Do **not** enable "Bot Fight Mode" on
`app.radarcharts.net` — it challenges the app's own fetch calls.
