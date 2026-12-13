import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["imapflow", "mailparser", "nodemailer", "web-push"],
  experimental: { serverActions: { bodySizeLimit: "5mb" } },
};

export default nextConfig;
