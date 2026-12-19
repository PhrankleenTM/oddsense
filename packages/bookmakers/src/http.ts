export const bookmakerHosts: Record<string, string[]> = {
  sportybet: ["www.sportybet.com"],
  bet9ja: ["coupon.bet9ja.com", "sports.bet9ja.com", "apigw.bet9ja.com"],
  betking: ["www.betking.com"],
};

export async function politeFetch(
  bookmaker: keyof typeof bookmakerHosts,
  url: string,
  init?: RequestInit,
): Promise<Response> {
  const host = new URL(url).host;
  if (!bookmakerHosts[bookmaker]?.includes(host)) {
    throw new Error(`Host ${host} is not allowlisted for ${bookmaker}`);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10_000);

  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal,
      headers: {
        "User-Agent": "Oddsense/0.1 (slip analytics)",
        Accept: "application/json, text/plain, */*",
        ...init?.headers,
      },
    });
  } finally {
    clearTimeout(timer);
  }
}
