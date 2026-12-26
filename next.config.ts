import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["127.0.0.1"],
  poweredByHeader: false,
  reactStrictMode: true,
  // The admin audit decodes these local files at request time. Include them in
  // the server traces as well as serving them as public CDN assets.
  outputFileTracingIncludes: {
    "/api/quotations/**": ["./src/assets/fonts/**/*"],
    "/api/invoices/**": ["./src/assets/fonts/**/*"],
    "/api/preorders/**": ["./src/assets/fonts/**/*"],
    "/admin/products/images{,/**}": ["./public/images/**/*"],
  },
  experimental: {
    agentUpgrade: "security",
    serverActions: {
      // Keep the app-level limit below the hosting request ceiling so the admin
      // receives a predictable upload error instead of a platform-level 413.
      bodySizeLimit: "4mb",
    },
  },
  images: {
    formats: ["image/avif", "image/webp"],
    qualities: [75, 90],
    remotePatterns: [],
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
