import { and, eq, lte, or, isNull, gte } from "drizzle-orm";
import { db, subscriptionsTable, trialsTable, type User } from "@workspace/db";

export async function hasActiveAiEntitlement(merchant: User, now = new Date()): Promise<boolean> {
  if (merchant.role === "ADMIN") return true;
  const [subscription] = await db
    .select({ id: subscriptionsTable.id })
    .from(subscriptionsTable)
    .where(
      and(
        eq(subscriptionsTable.merchantId, merchant.id),
        or(eq(subscriptionsTable.isLifetime, true), eq(subscriptionsTable.status, "active"), eq(subscriptionsTable.status, "trialing")),
        or(isNull(subscriptionsTable.startsAt), lte(subscriptionsTable.startsAt, now)),
        or(isNull(subscriptionsTable.endsAt), gte(subscriptionsTable.endsAt, now)),
      ),
    )
    .limit(1);
  if (subscription) return true;
  const [trial] = await db
    .select({ id: trialsTable.id })
    .from(trialsTable)
    .where(
      and(
        eq(trialsTable.merchantId, merchant.id),
        or(eq(trialsTable.status, "active"), eq(trialsTable.status, "trialing")),
        or(isNull(trialsTable.startsAt), lte(trialsTable.startsAt, now)),
        or(isNull(trialsTable.endsAt), gte(trialsTable.endsAt, now)),
      ),
    )
    .limit(1);
  return Boolean(trial);
}