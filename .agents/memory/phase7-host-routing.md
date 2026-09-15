---
name: Phase 7 host routing
description: Host-derived storefront resolution and proxy trust rules for published stores and custom domains.
---

Public storefront identity must come from the server's normalized request hostname. Use the configured public store domain for one-label subdomains and only verified/active custom domains; resolve nothing from frontend store IDs.

**Why:** A browser-supplied store identifier can cross tenant boundaries, while forwarded host headers are unsafe unless the deployment explicitly trusts its proxy.

**How to apply:** Keep proxy trust opt-in through `TRUST_PROXY=true`, configure `PUBLIC_STORE_DOMAIN` per deployment, and serve only published stores/pages/assets through host-resolved public endpoints.