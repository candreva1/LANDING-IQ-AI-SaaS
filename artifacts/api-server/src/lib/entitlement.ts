import { and, eq, lte, or, isNull, gte } from "drizzle-orm";
import { db, subscriptionsTable, trialsTable, type User } from "@workspace/db";

export type EntitlementSource = "admin" | "subscription" | "trial" | "none";
export type EntitlementStatus = {
  active: boolean;
  source: EntitlementSource;
  startsAt: Date | null;
  endsAt: Date | null;
  isLifetime: boolean;
  status: string;
};

export async function getEntitlementStatus(merchant: User, now = new Date()): Promise<EntitlementStatus> {
  if (merchant.role === "ADMIN") {
    return { active: true, source: "admin", startsAt: null, endsAt: null, isLifetime: true, status: "active" };
  }
  const [subscription] = await db
    .select({ startsAt: subscriptionsTable.startsAt, endsAt: subscriptionsTable.endsAt, isLifetime: subscriptionsTable.isLifetime, status: subscriptionsTable.status })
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
  if (subscription) {
    return {
      active: true,
      source: "subscription",
      startsAt: subscription.startsAt,
      endsAt: subscription.endsAt,
      isLifetime: subscription.isLifetime,
      status: subscription.status,
    };
  }
  const [trial] = await db
    .select({ startsAt: trialsTable.startsAt, endsAt: trialsTable.endsAt, status: trialsTable.status })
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
  if (trial) {
    return { active: true, source: "trial", startsAt: trial.startsAt, endsAt: trial.endsAt, isLifetime: false, status: trial.status };
  }
  return { active: false, source: "none", startsAt: null, endsAt: null, isLifetime: false, status: "inactive" };
}

export async function hasActiveAiEntitlement(merchant: User, now = new Date()): Promise<boolean> {
  return (await getEntitlementStatus(merchant, now)).active;
}