---
name: Phase 4 AI provider boundary
description: Server-side AI generation, structured validation, and provider availability behavior for generated commerce pages.
---

AI generation must remain behind a server-only injectable provider boundary and return an explicit unavailable error when provider configuration is missing or rejected; the client must never receive credentials or silently fabricate content.

**Why:** Managed OpenAI provisioning was unavailable in this environment, while Phase 4 still needs mockable generation behavior and strict failure semantics.

**How to apply:** Keep provider configuration and model calls in the API server, validate JSON output with strict schemas, and preserve draft-only page creation regardless of provider availability.