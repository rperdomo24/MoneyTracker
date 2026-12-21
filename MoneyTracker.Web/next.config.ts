import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // A stray package-lock.json in the user's home dir confuses root detection.
  turbopack: { root: __dirname },
}

export default nextConfig
