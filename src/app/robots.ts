import type { MetadataRoute } from "next";

import { resolveAppUrl } from "@/lib/config/app-url";

export default function robots(): MetadataRoute.Robots {
  const base = resolveAppUrl();
  return {
    rules: {
      userAgent: ["*", "OAI-SearchBot", "ChatGPT-User", "PerplexityBot", "Perplexity-User", "Claude-SearchBot", "Claude-User"],
      allow: "/",
      disallow: ["/api/", "/admin", "/*/cart", "/*/account", "/*/checkout", "/*/requests", "/*/login", "/*/register", "/*/forgot-password", "/*/reset-password", "/*/verify-email"],
    },
    sitemap: `${base}/sitemap.xml`,
  };
}
