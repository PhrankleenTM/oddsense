import * as schema from "@oddsense/db";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { randomUUID } from "node:crypto";
import nodemailer from "nodemailer";
import { getDb } from "./db";
import { env } from "./env";

const smtp =
  env.SMTP_USER && env.SMTP_PASS
    ? nodemailer.createTransport({
        host: env.SMTP_HOST ?? "smtp.gmail.com",
        port: Number(env.SMTP_PORT ?? 587),
        secure: false,
        auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
      })
    : null;

async function sendEmail(to: string, subject: string, html: string): Promise<void> {
  if (smtp) {
    await smtp.sendMail({ from: env.EMAIL_FROM ?? env.SMTP_USER, to, subject, html });
    return;
  }
  if (env.RESEND_API_KEY) {
    await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: env.EMAIL_FROM ?? "Oddsense <onboarding@resend.dev>", to, subject, html }),
    });
    return;
  }
  console.log(`[dev] ${subject} for ${to}: ${html}`);
}

export const auth = betterAuth({
  appName: env.NEXT_PUBLIC_APP_NAME,
  baseURL: env.BETTER_AUTH_URL ?? env.NEXT_PUBLIC_APP_URL,
  secret: env.BETTER_AUTH_SECRET,
  database: drizzleAdapter(getDb(), {
    provider: "pg",
    schema,
    usePlural: true,
  }),
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: process.env.REQUIRE_EMAIL_VERIFICATION !== "false",
    minPasswordLength: 8,
    sendResetPassword: async ({ user, url }) => {
      await sendEmail(user.email, "Reset your Oddsense password", `<p>Choose a new password:</p><p><a href="${url}">Reset password</a></p>`);
    },
  },
  socialProviders:
    env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
      ? {
          google: {
            clientId: env.GOOGLE_CLIENT_ID,
            clientSecret: env.GOOGLE_CLIENT_SECRET,
          },
        }
      : {},
  emailVerification: {
    sendOnSignUp: true,
    autoSignInAfterVerification: true,
    sendVerificationEmail: async ({ user, url }) => {
      await sendEmail(user.email, "Verify your Oddsense email", `<p>Welcome to Oddsense. Confirm your email:</p><p><a href="${url}">Verify email</a></p>`);
    },
  },
  user: {
    additionalFields: {
      role: {
        type: "string",
        required: false,
        defaultValue: "user",
        input: false,
      },
    },
  },
  advanced: {
    database: {
      generateId: () => randomUUID(),
    },
  },
  trustedOrigins: [env.NEXT_PUBLIC_APP_URL],
});
