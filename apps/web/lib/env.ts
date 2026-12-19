import { z } from "zod";

const optionalString = z.string().min(1).optional();

const schema = z.object({
  NEXT_PUBLIC_APP_NAME: z.string().min(1).default("Oddsense"),
  NEXT_PUBLIC_APP_URL: z.string().url().default("http://localhost:3000"),
  DATABASE_URL: optionalString,
  UPSTASH_REDIS_REST_URL: optionalString,
  UPSTASH_REDIS_REST_TOKEN: optionalString,
  BETTER_AUTH_SECRET: optionalString,
  BETTER_AUTH_URL: optionalString,
  GOOGLE_CLIENT_ID: optionalString,
  GOOGLE_CLIENT_SECRET: optionalString,
  PAYSTACK_SECRET_KEY: optionalString,
  PAYSTACK_PUBLIC_KEY: optionalString,
  ANTHROPIC_API_KEY: optionalString,
  LLM_MODEL: optionalString,
  FOOTBALL_API_KEY: optionalString,
  FOOTBALL_API_BASE_URL: optionalString,
  FOOTBALL_DAILY_BUDGET: z.coerce.number().int().positive().optional(),
  INNGEST_EVENT_KEY: optionalString,
  INNGEST_SIGNING_KEY: optionalString,
  RESEND_API_KEY: optionalString,
  EMAIL_FROM: optionalString,
  SMTP_HOST: optionalString,
  SMTP_PORT: optionalString,
  SMTP_USER: optionalString,
  SMTP_PASS: optionalString,
  NEXT_PUBLIC_GOOGLE_ENABLED: optionalString,
  SENTRY_DSN: optionalString,
  NEXT_PUBLIC_POSTHOG_KEY: optionalString,
  CRON_SECRET: optionalString,
  IP_HASH_SALT: optionalString,
});

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
  throw new Error(`Invalid environment: ${parsed.error.message}`);
}

export const env = parsed.data;
