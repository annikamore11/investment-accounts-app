import { vGoogleProfile } from "@convex-dev/auth/methods/google/server";
import { getAuthUserId } from "@convex-dev/auth/server";
import { ConvexError, v } from "convex/values";
import { components } from "./_generated/api";
import { internalMutation, mutation, query } from "./_generated/server";

export const createUser = internalMutation({
  args: {
    method: v.union(
      v.object({ name: v.literal("usernamePasskey"), profile: v.object({}) }),
      v.object({ name: v.literal("emailMagicLink"), profile: v.object({}) }),
      v.object({ name: v.literal("google"), profile: vGoogleProfile }),
    ),
  },
  returns: v.id("users"),
  handler: async (ctx, { method }) => {
    const displayName = method.name === "google" ? method.profile.name?.trim() || undefined : undefined;
    return await ctx.db.insert("users", { displayName });
  },
});

export const current = query({
  args: {},
  returns: v.union(v.null(), v.object({
    id: v.id("users"),
    username: v.union(v.string(), v.null()),
    displayName: v.optional(v.string()),
  })),
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return null;
    const user = await ctx.db.get("users", userId);
    if (user === null) return null;
    return {
      id: user._id,
      username: await ctx.runQuery(components.authUsername.public.getUsername, { userId }),
      displayName: user.displayName,
    };
  },
});

export const updateSettings = mutation({
  args: {
    displayName: v.string(),
  },
  returns: v.null(),
  handler: async (ctx, { displayName }) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new ConvexError("Sign in to update your account.");

    const name = displayName.trim();
    if (!name || name.length > 100) {
      throw new ConvexError("Enter a full name between 1 and 100 characters.");
    }
    await ctx.db.patch("users", userId, { displayName: name });
    return null;
  },
});

// Deleting the account, not just its answers — the whole identity goes,
// including every sign-in method's own record. Leaving those behind would
// strand them: a passkey or a Google account still mapped to a `users` row
// that no longer exists signs in to nothing. Each component's deleteUser is
// idempotent, so calling all four is right even for an account that only
// ever used one of them.
//
// It all happens in one transaction, so a failure part-way leaves the
// account exactly as it was rather than half-deleted.
export const deleteAccount = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new ConvexError("Sign in to delete your account.");

    const journey = await ctx.db
      .query("journeys")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .unique();
    if (journey !== null) await ctx.db.delete("journeys", journey._id);

    await ctx.runMutation(components.authPasskey.registration.deleteUser, { userId });
    await ctx.runMutation(components.authUsername.public.deleteUsername, { userId });
    await ctx.runMutation(components.authEmail.verifiedEmails.deleteUser, { userId });
    await ctx.runMutation(components.authGoogle.provider.deleteUser, { userId });

    // Every session, not only this browser's: the tokens outlive the row
    // they authenticate otherwise, and another signed-in device would keep
    // reading a deleted account until its refresh token expired.
    const sessions = await ctx.runQuery(components.auth.public.listSessions, { userId });
    await ctx.runMutation(components.auth.public.revokeSessions, {
      sessionIds: sessions.map(({ sessionId }) => sessionId),
    });

    await ctx.db.delete("users", userId);
    return null;
  },
});
