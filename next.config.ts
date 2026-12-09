import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["pdfkit"],
  outputFileTracingIncludes: {
    "/api/results-email": ["./src/assets/plan-outline/**/*"],
  },
};

export default nextConfig;
