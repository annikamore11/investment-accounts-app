import { vGoogleProfile } from "@convex-dev/auth/methods/google/server";
import { getAuthUserId } from "@convex-dev/auth/server";
import { ConvexError, v } from "convex/values";
import { components } from "./_generated/api";
import { internalMutation, mutation, query } from "./_generated/server";
import { signInDestination } from "./schema";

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
    startPage: signInDestination,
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
      startPage: user.startPage ?? "journey",
    };
  },
});

export const updateSettings = mutation({
  args: {
    displayName: v.optional(v.string()),
    startPage: v.optional(signInDestination),
  },
  returns: v.null(),
  handler: async (ctx, { displayName, startPage }) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new ConvexError("Sign in to update your account.");

    const name = displayName?.trim();
    if (name !== undefined && (!name || name.length > 100)) {
      throw new ConvexError("Enter a full name between 1 and 100 characters.");
    }
    await ctx.db.patch("users", userId, {
      ...(name !== undefined ? { displayName: name } : {}),
      ...(startPage !== undefined ? { startPage } : {}),
    });
    return null;
  },
});
