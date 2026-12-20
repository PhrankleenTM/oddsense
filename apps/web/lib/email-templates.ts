const brand = {
  bg: "#070B14",
  surface: "#0D1321",
  line: "#25304A",
  text: "#E8ECF6",
  muted: "#8B97B5",
  primary: "#3F5FFF",
  link: "#6C8BFF",
  accent: "#D2FF4A",
};

function shell(logoSrc: string, heading: string, intro: string, cta: string, url: string, note: string): string {
  const logo = logoSrc;
  return `<!doctype html>
<html lang="en">
<body style="margin:0;padding:0;background:#F4F6FB;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F4F6FB;padding:24px 12px;font-family:Arial,Helvetica,sans-serif;">
  <tr><td align="center">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:${brand.bg};border-radius:16px;overflow:hidden;">
      <tr><td style="padding:28px 28px 0;">
        <img src="${logo}" width="40" height="40" alt="Oddsense" style="display:block;border:0;border-radius:10px;" />
        <div style="margin-top:12px;color:${brand.text};font-size:20px;font-weight:700;letter-spacing:-0.3px;">oddsense</div>
      </td></tr>
      <tr><td style="padding:14px 28px 0;">
        <h1 style="margin:0;color:${brand.text};font-size:24px;line-height:1.3;font-weight:700;">${heading}</h1>
        <p style="margin:10px 0 0;color:${brand.muted};font-size:15px;line-height:1.6;">${intro}</p>
      </td></tr>
      <tr><td style="padding:22px 28px 0;">
        <table role="presentation" cellpadding="0" cellspacing="0"><tr>
          <td style="border-radius:10px;background:${brand.primary};">
            <a href="${url}" style="display:inline-block;padding:13px 24px;color:#FFFFFF;font-size:15px;font-weight:700;text-decoration:none;">${cta}</a>
          </td>
        </tr></table>
      </td></tr>
      <tr><td style="padding:18px 28px 0;">
        <p style="margin:0;color:${brand.muted};font-size:12px;line-height:1.6;">Or paste this link into your browser:</p>
        <p style="margin:4px 0 0;word-break:break-all;color:${brand.link};font-size:12px;line-height:1.6;">${url}</p>
      </td></tr>
      <tr><td style="padding:22px 28px 0;"><div style="height:1px;background:${brand.line};"></div></td></tr>
      <tr><td style="padding:16px 28px 26px;">
        <p style="margin:0;color:${brand.muted};font-size:12px;line-height:1.6;">${note}</p>
        <p style="margin:10px 0 0;color:${brand.muted};font-size:12px;line-height:1.6;">18+ only. Oddsense gives statistical estimates, not guarantees, and does not accept bets.</p>
      </td></tr>
    </table>
    <p style="max-width:520px;margin:14px auto 0;color:#4A5675;font-size:11px;line-height:1.5;text-align:center;">
      Oddsense - Cut the nonsense.
    </p>
  </td></tr>
</table>
</body>
</html>`;
}

export function verificationEmail(appUrl: string, url: string, logoSrc = `${appUrl}/android-chrome-192.png`) {
  return {
    subject: "Verify your Oddsense email",
    html: shell(
      logoSrc,
      "Verify your email",
      "Welcome to Oddsense. Confirm this address so your slips, cuts and tracker stay on your account.",
      "Verify email",
      url,
      "If you did not create an Oddsense account, you can ignore this email. The link expires in about an hour.",
    ),
    text: `Verify your Oddsense email\n\nWelcome to Oddsense. Confirm this address:\n${url}\n\nIf you did not create an account, ignore this email.\n18+ only. Estimates, not guarantees. Oddsense does not accept bets.`,
  };
}

export function resetPasswordEmail(appUrl: string, url: string, logoSrc = `${appUrl}/android-chrome-192.png`) {
  return {
    subject: "Reset your Oddsense password",
    html: shell(
      logoSrc,
      "Reset your password",
      "We received a request to choose a new password for your Oddsense account.",
      "Choose a new password",
      url,
      "If you did not ask for this, ignore this email and your password stays the same. The link expires in about an hour.",
    ),
    text: `Reset your Oddsense password\n\nChoose a new password here:\n${url}\n\nIf you did not ask for this, ignore this email.\n18+ only. Oddsense does not accept bets.`,
  };
}
