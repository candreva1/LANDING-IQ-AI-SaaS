import assert from "node:assert/strict";
import test from "node:test";
import { isRoleAllowed } from "./authorization.ts";

test("USER cannot access ADMIN-only operations", () => {
  assert.equal(isRoleAllowed("USER", ["ADMIN"]), false);
});

test("ADMIN can access ADMIN-only operations", () => {
  assert.equal(isRoleAllowed("ADMIN", ["ADMIN"]), true);
});