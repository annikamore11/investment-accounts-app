import auth from "@convex-dev/auth/convex.config.js";
import email from "@convex-dev/auth/components/email/convex.config.js";
import google from "@convex-dev/auth/components/google/convex.config.js";
import passkey from "@convex-dev/auth/components/passkey/convex.config.js";
import username from "@convex-dev/auth/components/username/convex.config.js";
import resend from "@convex-dev/resend/convex.config.js";
import { defineApp } from "convex/server";
import { v } from "convex/values";

const app = defineApp({
  env: {
    AUTH_GOOGLE_CLIENT_ID: v.string(),
    AUTH_GOOGLE_CLIENT_SECRET: v.string(),
    SITE_URL: v.optional(v.string()),
    RESEND_API_KEY: v.optional(v.string()),
    SENDER_EMAIL: v.optional(v.string()),
    PASSKEY_RP_ID: v.optional(v.string()),
    PASSKEY_ORIGIN: v.optional(v.string()),
  },
});

app.use(auth);
app.use(passkey);
app.use(username);
app.use(email);
app.use(resend);
app.use(google, {
  httpPrefix: "/oauth/google",
  env: {
    CLIENT_ID: app.env.AUTH_GOOGLE_CLIENT_ID,
    CLIENT_SECRET: app.env.AUTH_GOOGLE_CLIENT_SECRET,
  },
});

export default app;
