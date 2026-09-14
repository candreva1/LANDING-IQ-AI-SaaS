---
name: Template system verification
description: Verification constraints for the shared template schema, ZIP parser, and development database immutability guard.
---

The template bundle parser is intentionally tested with Node's native type stripping, so direct TypeScript imports used only by those tests may need `allowImportingTsExtensions` in the API tsconfig. Workspace packages imported by Vite must be relinked and the web workflow restarted after adding a new package; stale Vite processes can report a false missing-package error.

**Why:** This project uses source-exported workspace packages rather than prebuilt package artifacts, and the test runner and Vite resolve those sources differently.

**How to apply:** After adding or changing a shared package, run workspace install, typecheck, API tests, and one workflow restart before judging runtime module resolution.