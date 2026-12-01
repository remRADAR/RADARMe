# RADARKit → RADARMe Integration Contract

**Phase 0 · Architect/Orchestrator**
**Status: NOT SIGNED OFF — RADARKit stays `pending`**

---

## 1. What RADARKit is

`remRADAR/RADARKit` is the professional creative-operations workspace:
Media Lab, Playlist Studio, Social Studio, Converter Lab, Research Desk,
Asset Desk.

It is a **separate application**, not a RADARMe room.

---

## 2. What is actually verified

| Claim                                                 | Verified? |
| ----------------------------------------------------- | --------- |
| Repository exists                                     | Yes       |
| Social Studio: article → story + 1080×1920 PNG export | Yes       |
| Hosting URL                                           | **No**    |
| Auth provider                                         | **No**    |
| Session sharing with RADARMe                          | **No**    |
| Entitlement source (who may enter)                    | **No**    |
| Other five studios                                    | **No**    |

---

## 3. The blocking unknowns

Before the RADARMe → RADARKit handoff can be enabled, all four must be answered:

1. **Hosting** — what is the production URL? Is it `radarkit.radarcharts.net`?
2. **Auth** — which provider? Does it share an identity with RADARMe?
3. **Session** — does a RADARMe session grant a RADARKit session, or is there a
   second sign-in? If a second sign-in, the handoff must say so.
4. **Entitlement** — who is allowed in? Which plan, role or purchase?

---

## 4. Current state in the registry

`ROOMS.distribution.destinations` contains `dest-dist-radarkit`:

```ts
{
  kind: "external",
  externalUrl: "https://radarkit.radarcharts.net",
  status: "pending",
  requiresAuth: true,
  note: "Hosting URL, auth provider, session-sharing model and entitlement
         source are NOT established. Only Social Studio is verified."
}
```

**The UI must not present this as a working entrance.** It may be shown as
"coming soon" or hidden entirely. It must never open a dead URL.

---

## 5. What RADARMe must never do

- Link to an unverified RADARKit URL as if it works.
- Claim a shared session that does not exist.
- Present the six studios as available when only one is verified.
- Copy RADARKit code into RADARMe.

---

## 6. Sign-off checklist

- [ ] Production URL confirmed and returns 200
- [ ] Auth provider documented
- [ ] Session model documented (shared or separate)
- [ ] Entitlement source documented
- [ ] `dest-dist-radarkit.status` changed from `pending` to `live`
- [ ] Contract test updated to assert the URL is reachable
