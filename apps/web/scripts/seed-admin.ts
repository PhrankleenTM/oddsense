import { config } from "dotenv";

config({ path: "../../.env.local" });

async function main() {
  const { auth } = await import("../lib/auth");
  const { getDb } = await import("../lib/db");
  const { users } = await import("@oddsense/db");
  const { eq } = await import("drizzle-orm");

  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) {
    throw new Error("Set ADMIN_EMAIL and ADMIN_PASSWORD first");
  }

  try {
    await auth.api.signUpEmail({ body: { email, password, name: "Admin" } });
    console.log(`Created ${email}`);
  } catch {
    console.log(`${email} already exists, promoting instead`);
  }

  await getDb()
    .update(users)
    .set({ role: "admin", emailVerified: true })
    .where(eq(users.email, email));

  console.log("Admin ready");
  process.exit(0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
