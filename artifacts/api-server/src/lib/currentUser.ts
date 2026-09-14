import { db, usersTable, type User } from "@workspace/db";
import { eq } from "drizzle-orm";

export async function getOrCreateUser(clerkUserId: string): Promise<User> {
  const [existing] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.clerkUserId, clerkUserId))
    .limit(1);

  if (existing) return existing;

  const [created] = await db
    .insert(usersTable)
    .values({ clerkUserId })
    .onConflictDoNothing({ target: usersTable.clerkUserId })
    .returning();

  if (created) return created;

  const [retried] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.clerkUserId, clerkUserId))
    .limit(1);

  if (!retried) throw new Error("Unable to provision user profile");
  return retried;
}