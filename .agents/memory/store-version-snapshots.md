---
name: Store version snapshots
description: Durable Store Builder behavior for template versions and asset access
---

An existing store must render from its stored template manifest snapshot rather than re-reading a mutable or newly published template version. Assets belonging to that version remain readable for the owning merchant even after the version is unpublished or archived.

**Why:** Publishing a new version must not silently change an active merchant storefront, while unpublishing a version must not break a storefront that was already created from it.

**How to apply:** Keep store creation limited to published versions, persist the manifest at creation time, enforce merchant ownership on store and asset reads, and reserve published-only visibility for the template library.