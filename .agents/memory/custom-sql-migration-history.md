---
name: Custom SQL migration history
description: How to handle additive schema changes when the project already contains hand-authored SQL outside Drizzle's generated history.
---

When a hand-authored phase migration is not represented in Drizzle's journal, a later `drizzle-kit generate` can recreate that entire phase alongside the new change. Keep the hand-authored phase SQL intact and make the next migration additive and idempotent instead of applying the generated file unchanged.

**Why:** The project contains phase SQL that predates the current Drizzle metadata, so generated diffs can duplicate already-applied columns, constraints, and tables.

**How to apply:** Inspect the existing phase SQL and current development schema first; use an additive `IF NOT EXISTS` migration for the new phase, and treat Drizzle generation as advisory until its journal matches the custom history.