/** @type {import('next').NextConfig} */
import bundleAnalyzer from "@next/bundle-analyzer";

const withBundleAnalyzer = bundleAnalyzer({
  enabled: process.env.ANALYZE === "true",
});

/**
 * CSP sources for Freighter wallet messaging and Stellar network/CDN resources.
 * Wallet extension origins are explicitly scoped. Horizon + Soroban RPC cover
 * on-chain calls.
 */
function resolveApiOrigin(isDev) {
  try {
    if (process.env.NEXT_PUBLIC_API_URL) {
      return new URL(process.env.NEXT_PUBLIC_API_URL).origin;
    }
  } catch {
    // fall through
  }
  return isDev ? "http://localhost:3001" : null;
}

const isDev = process.env.NODE_ENV !== "production";
const apiOrigin = resolveApiOrigin(isDev);
const walletExtensionOrigins = [
  "chrome-extension://bcacfldlkkdogcmkkibnjlakofdplcbk",
  "chrome-extension://ldiagbjmlmjiieclmdkagofdjcgodjle",
  "chrome-extension://hgmoaheomcjnaheggkfafnjilfcefbmo",
];
const devConnectSources = isDev
  ? ["http://localhost:3000", "http://localhost:3001", "ws://localhost:3000"]
  : [];

const ContentSecurityPolicy = [
  "default-src 'self'",
  // 'unsafe-eval' is only required in development for Next.js/webpack HMR;
  // 'unsafe-inline' is required for Next.js hydration and themeInitScript.
  isDev
    ? "script-src 'self' 'unsafe-inline' 'unsafe-eval'"
    : "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://images.unsplash.com https://ipfs.io https://assets.stellar.org https://*.stellar.org",
  "font-src 'self' data:",
  [
    "connect-src 'self'",
    ...(apiOrigin ? [apiOrigin] : []),
    ...devConnectSources,
    "https://*.stellar.org",
    "https://horizon.stellar.org",
    "https://horizon-testnet.stellar.org",
    "https://soroban-rpc.mainnet.stellar.gateway.fm",
    "https://soroban-rpc.testnet.stellar.gateway.fm",
    "https://*.stellar.gateway.fm",
    "https://stellar.expert",
    "https://*.stellar.expert",
    ...walletExtensionOrigins,
  ].join(" "),
  ["frame-src 'self'", ...walletExtensionOrigins].join(" "),
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
  "report-uri /api/csp-report",
  // Avoid breaking local HTTP; enable HSTS-style upgrade only in production
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

const securityHeaders = [
  {
    key: "Content-Security-Policy",
    value: ContentSecurityPolicy,
  },
  {
    key: "X-Frame-Options",
    value: "DENY",
  },
  {
    key: "X-Content-Type-Options",
    value: "nosniff",
  },
  {
    key: "Referrer-Policy",
    value: "strict-origin-when-cross-origin",
  },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=()",
  },
  {
    key: "Cross-Origin-Opener-Policy",
    value: "same-origin",
  },
  {
    key: "Cross-Origin-Embedder-Policy",
    value: "credentialless",
  },
  {
    key: "Cross-Origin-Resource-Policy",
    value: "same-origin",
  },
  // HSTS only in production so local HTTP development keeps working.
  ...(isDev
    ? []
    : [
        {
          key: "Strict-Transport-Security",
          value: "max-age=63072000; includeSubDomains; preload",
        },
      ]),
];

const nextConfig = {
  reactStrictMode: true,
  images: {
    formats: ["image/avif", "image/webp"],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048, 3840],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
    // Only trusted domains are allowed here to prevent SSRF via the image
    // optimization endpoint. Add new domains explicitly as needed.
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
      {
        protocol: "https",
        hostname: "ipfs.io",
      },
      {
        protocol: "https",
        hostname: "assets.stellar.org",
      },
      {
        protocol: "https",
        hostname: "*.stellar.org",
      },
    ],
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
    ];
  },
};

export default withBundleAnalyzer(nextConfig);
