import type { NextConfig } from 'next';

// Content Security Policy, REPORT-ONLY. The browser reports what this policy would block in its developer
// console, but blocks nothing, so it cannot break the site. There is deliberately no report-uri or report-to
// endpoint (no extra service, no cost). Pages load no third-party scripts or images, fonts are self-hosted by
// next/font, and the app only calls its own /api routes. Next.js adds small inline scripts, hence
// 'unsafe-inline' for scripts. Enforcing this policy is a separate, later decision.
const CONTENT_SECURITY_POLICY_REPORT_ONLY = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join('; ');

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
          { key: 'Content-Security-Policy-Report-Only', value: CONTENT_SECURITY_POLICY_REPORT_ONLY },
        ],
      },
    ];
  },
};

export default nextConfig;
