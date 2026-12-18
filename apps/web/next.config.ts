import { config } from "dotenv";
import type { NextConfig } from "next";

config({ path: "../../.env.local" });

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  transpilePackages: ["@oddsense/shared"],
};

export default nextConfig;
