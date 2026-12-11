import { ConvexError, v } from "convex/values";
import { components } from "./_generated/api";
import { internalMutation } from "./_generated/server";

// The Convex Auth email method generates and verifies the challenge. Send its
// one-time token as a copyable code instead of as a link.
export const sendVerificationCode = internalMutation({
  args: {
    options: v.object({
      apiKey: v.string(),
      initialBackoffMs: v.number(),
      retryAttempts: v.number(),
      testMode: v.boolean(),
    }),
    from: v.string(),
    to: v.array(v.string()),
    subject: v.optional(v.string()),
    text: v.optional(v.string()),
  },
  returns: v.string(),
  handler: async (ctx, { options, from, to, text }) => {
    if (!options.apiKey || !from) throw new ConvexError("EMAIL_DELIVERY_UNAVAILABLE");
    const challengeUrl = text?.split("\n\n")[1];
    const code = challengeUrl ? new URL(challengeUrl).searchParams.get("code") : null;
    if (!code || !/^[A-Za-z0-9_-]{43}$/.test(code)) {
      throw new Error("Convex Auth did not produce a verification code");
    }
    return await ctx.runMutation(components.resend.lib.sendEmail, {
      options,
      from,
      to,
      subject: "Your FundJoi verification code",
      text: `Copy this code into the FundJoi sign-in page:\n\n${code}\n\nThe code expires in 10 minutes and works in the browser where you requested it. If you didn’t request this code, you can ignore this email.`,
    });
  },
});
