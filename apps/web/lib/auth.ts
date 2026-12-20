import * as schema from "@oddsense/db";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { randomUUID } from "node:crypto";
import path from "node:path";
import nodemailer from "nodemailer";
import { getDb } from "./db";
import { resetPasswordEmail, verificationEmail } from "./email-templates";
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

async function sendEmail(to: string, subject: string, html: string, text: string): Promise<void> {
  if (smtp) {
    await smtp.sendMail({
      from: env.EMAIL_FROM ?? env.SMTP_USER,
      to,
      subject,
      html,
      text,
      attachments: [
        {
          filename: "oddsense-logo.png",
          path: path.join(process.cwd(), "public", "android-chrome-192.png"),
          cid: "oddsense-logo",
        },
      ],
    });
    return;
  }
  if (env.RESEND_API_KEY) {
    await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: env.EMAIL_FROM ?? "Oddsense <onboarding@resend.dev>", to, subject, html, text }),
    });
    return;
  }
  console.log(`[dev] ${subject} for ${to}: ${text}`);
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
      const logoSrc = smtp ? "cid:oddsense-logo" : `${env.NEXT_PUBLIC_APP_URL}/android-chrome-192.png`;
      const mail = resetPasswordEmail(env.NEXT_PUBLIC_APP_URL, url, logoSrc);
      await sendEmail(user.email, mail.subject, mail.html, mail.text);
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
      const logoSrc = smtp ? "cid:oddsense-logo" : `${env.NEXT_PUBLIC_APP_URL}/android-chrome-192.png`;
      const mail = verificationEmail(env.NEXT_PUBLIC_APP_URL, url, logoSrc);
      await sendEmail(user.email, mail.subject, mail.html, mail.text);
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
