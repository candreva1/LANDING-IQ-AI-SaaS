---
name: Phase 6 public pixel events
description: Safe public TikTok Pixel loading and purchase-event rules.
---

Public tracking must be server-authorized through published-page data, use a fixed provider integration, and emit purchase events only from server-confirmed order responses. Deduplicate by provider plus confirmed order ID.

**Why:** Client-provided tracking code or client-calculated purchase values can execute on ineligible pages or report untrusted conversions, while refreshes can duplicate completed-order events.

**How to apply:** Keep Pixel configuration merchant/store-scoped and validated on the server; expose only non-secret public metadata; mount the loader only in the public published renderer; use session-level order-ID deduplication for completion events.