import { db, platformSettingsTable, trialsTable, usersTable, type User } from "@workspace/db";
import { eq } from "drizzle-orm";

export async function getOrCreateUser(clerkUserId: string): Promise<User> {
  const [existing] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.clerkUserId, clerkUserId))
    .limit(1);

  if (existing) return existing;

  const created = await db.transaction(async (tx) => {
    const [user] = await tx
      .insert(usersTable)
      .values({ clerkUserId })
      .onConflictDoNothing({ target: usersTable.clerkUserId })
      .returning();
    if (!user) return null;

    const [setting] = await tx
      .select({ value: platformSettingsTable.value })
      .from(platformSettingsTable)
      .where(eq(platformSettingsTable.key, "default_trial_days"))
      .limit(1);
    const value = setting?.value && typeof setting.value === "object" && !Array.isArray(setting.value)
      ? (setting.value as { days?: unknown }).days
      : null;
    const days = Number.isInteger(value) && Number(value) >= 1 && Number(value) <= 3650 ? Number(value) : 14;
    const startsAt = new Date();
    const endsAt = new Date(startsAt);
    endsAt.setDate(endsAt.getDate() + days);
    await tx.insert(trialsTable).values({ merchantId: user.id, status: "active", startsAt, endsAt });
    return user;
  });

  if (created) return created;

  const [retried] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.clerkUserId, clerkUserId))
    .limit(1);

  if (!retried) throw new Error("Unable to provision user profile");
  return retried;
}