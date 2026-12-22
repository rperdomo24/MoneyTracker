import type { NextConfig } from 'next'

const securityHeaders = Object.entries({
  'Content-Security-Policy': "frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'",
  'Strict-Transport-Security': 'max-age=31536000',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'same-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
}).map(([key, value]) => ({ key, value }))

const nextConfig: NextConfig = {
  poweredByHeader: false,
  headers: async () => [{ source: '/:path*', headers: securityHeaders }],
  reactStrictMode: true,
  // Self-contained server for the Docker image (see Dockerfile).
  output: 'standalone',
  // A stray package-lock.json in the user's home dir confuses root detection.
  turbopack: { root: __dirname },
}

export default nextConfig
