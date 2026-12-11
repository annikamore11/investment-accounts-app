import { setupEmailMagicLink } from "@convex-dev/auth/methods/email-magic-link/server";
import { setupGoogle } from "@convex-dev/auth/methods/google/server";
import { setupUsernamePasskey } from "@convex-dev/auth/methods/username-passkey/server";
import { setupConvexAuth } from "@convex-dev/auth/server";
import { v } from "convex/values";
import { components, internal } from "./_generated/api";
import { env, mutation } from "./_generated/server";

const auth = setupConvexAuth({ component: components.auth });
const passkeyOrigins = (env.PASSKEY_ORIGIN ?? "http://localhost:3000")
  .split(",").map((origin) => origin.trim());

export const { signOut, refreshSession, isAuthenticated } = auth;

export const revokeCurrentSession = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (identity) {
      // Convex Auth uses the session ID as the access token subject.
      await ctx.runMutation(components.auth.public.revokeSessions, {
        sessionIds: [identity.subject],
      });
    }
    return null;
  },
});

export const {
  startSignInWithUsernamePasskey,
  startAutofillSignInWithUsernamePasskey,
  finishSignUpWithUsernamePasskey,
  finishSignInWithUsernamePasskey,
  startAddPasskey,
  verifyAddPasskey,
  finishAddPasskey,
} = setupUsernamePasskey(auth, {
  component: components.authPasskey,
  usernameComponent: components.authUsername,
  rpId: env.PASSKEY_RP_ID ?? "localhost",
  origin: passkeyOrigins,
  rpName: "FundJoi",
}).attachUserCallbacks({ createUser: internal.users.createUser });

export const { startSignInWithGoogle, completeSignInWithGoogle } = setupGoogle(auth, {
  component: components.authGoogle,
  allowedRedirectOrigins: env.SITE_URL ? [env.SITE_URL] : passkeyOrigins,
}).attachUserCallbacks({ createUser: internal.users.createUser });

type EmailAuth = ReturnType<ReturnType<typeof setupEmailMagicLink<"users">>["attachUserCallbacks"]>;

const emailAuth: EmailAuth = setupEmailMagicLink(auth, {
  component: components.authEmail,
  emailSender: {
    kind: "resend",
    sendEmail: internal.authEmails.sendVerificationCode,
    apiKey: env.RESEND_API_KEY ?? "",
    from: env.SENDER_EMAIL ? `FundJoi <${env.SENDER_EMAIL}>` : "",
  },
  url: new URL("/login", env.SITE_URL ?? passkeyOrigins[0]).href,
}).attachUserCallbacks({ createUser: internal.users.createUser });

export const sendEmailMagicLink: EmailAuth["sendEmailMagicLink"] = emailAuth.sendEmailMagicLink;
export const signInWithEmailMagicLink: EmailAuth["signInWithEmailMagicLink"] = emailAuth.signInWithEmailMagicLink;
