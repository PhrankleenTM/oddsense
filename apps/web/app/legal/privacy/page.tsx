export const metadata = { title: "Privacy policy - Oddsense" };

export default function PrivacyPage() {
  return (
    <>
      <h1>Privacy policy</h1>
      <p><strong>Placeholder copy. Not reviewed by a lawyer yet.</strong></p>
      <p>
        We follow the Nigeria Data Protection Act 2023 principles: collect little, explain why, keep it
        for a limited time, and let you export or delete it.
      </p>
      <h2>What we collect</h2>
      <ul>
        <li>Account details: email, name, optional phone, and a hashed password.</li>
        <li>Usage data: slips you import, analyses and cuts you run, and plan usage counts.</li>
        <li>Technical data: a salted hash of your IP address, never the raw address, and basic device info for sessions.</li>
        <li>Payment records when billing is enabled, handled by Paystack. We never store card details.</li>
      </ul>
      <h2>Why we use it</h2>
      <p>
        To provide the service, secure it, measure quality of our predictions, and meet legal duties.
        We do not sell your data.
      </p>
      <h2>How long we keep it</h2>
      <ul>
        <li>Slips and analyses: 14 days on free, 12 months on paid plans.</li>
        <li>Raw adapter payloads and AI inputs and outputs: 30 days.</li>
        <li>Anonymous prediction records: kept indefinitely, with no user id.</li>
        <li>Deleted accounts: access removed at once, personal data purged after 30 days.</li>
      </ul>
      <h2>Your rights</h2>
      <p>
        You can export your data or delete your account in settings. For anything else, contact the
        owner through the support channel.
      </p>
      <h2>Cookies</h2>
      <p>
        We use a session cookie for sign in, a theme cookie, and a signed guest cookie if you use the app
        without an account. We do not use advertising cookies.
      </p>
      <h2>Processors</h2>
      <p>
        Hosting on Vercel, database on Neon, payments on Paystack, email on Resend, football data from
        ESPN public endpoints, and the bookmakers whose codes you submit.
      </p>
    </>
  );
}
