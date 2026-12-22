import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Self-contained server for the Docker image (see Dockerfile).
  output: 'standalone',
  // A stray package-lock.json in the user's home dir confuses root detection.
  turbopack: { root: __dirname },
}

export default nextConfig
