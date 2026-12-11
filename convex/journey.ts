import { getAuthUserId } from "@convex-dev/auth/server";
import { mutation, query, QueryCtx } from "./_generated/server";
import { v } from "convex/values";
import schema from "./schema";

// Bump this by hand whenever journeyData's shape changes in a way old saved
// data won't match (a field rename/removal) — see the schemaVersion comment
// in schema.ts. Nothing currently reads this back; it exists so a future
// migration has a real signal to key off of instead of guessing.
export const CURRENT_SCHEMA_VERSION = 1;

// All three functions derive the user from the authenticated request
// (ctx.auth) rather than trusting a client-supplied id — unlike the old
// Supabase version, which took `userId` as a plain argument and relied on
// Postgres row-level security (never actually defined anywhere in this
// repo) to stop one user reading another's row. This way there's nothing to
// misconfigure: an unauthenticated or mismatched request simply can't see
// or touch another user's journey.

const getOwnJourney = async (ctx: QueryCtx) => {
  const userId = await getAuthUserId(ctx);
  if (userId === null) return null;
  return ctx.db
    .query("journeys")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .unique();
};

export const get = query({
  args: {},
  returns: v.union(v.null(), schema.doc("journeys")),
  handler: async (ctx) => {
    return getOwnJourney(ctx);
  },
});

export const save = mutation({
  args: {
    journeyData: v.any(),
    currentSection: v.string(),
    currentStep: v.number(),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) throw new Error("Not authenticated");

    const existing = await ctx.db
      .query("journeys")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .unique();

    const record = {
      userId,
      journeyData: args.journeyData,
      currentSection: args.currentSection,
      currentStep: args.currentStep,
      lastUpdated: Date.now(),
      schemaVersion: CURRENT_SCHEMA_VERSION,
    };

    if (existing) {
      await ctx.db.patch(existing._id, record);
    } else {
      await ctx.db.insert("journeys", record);
    }
    return null;
  },
});

export const remove = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const existing = await getOwnJourney(ctx);
    if (existing) await ctx.db.delete(existing._id);
    return null;
  },
});
