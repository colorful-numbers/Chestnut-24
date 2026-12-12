const fs = require('fs')
const path = require('path')

// Expose the VERSION file to the client so the footer can show the build version.
let version = ''
try {
  version = fs.readFileSync(path.join(__dirname, 'VERSION'), 'utf8').trim()
} catch {
  version = ''
}

/** @type {import('next').NextConfig} */
module.exports = {
  outputFileTracingRoot: __dirname,
  distDir: process.env.CHESTNUT_BUILD_DIR || '.next',
  // Source masters stay in the artist's checkout. The reader build also
  // excludes them physically, including on static-first CDNs.
  images: { unoptimized: true },
  async rewrites() {
    return { beforeFiles: [
      { source: '/source/:path*', destination: '/api/unavailable' },
      { source: '/characters/models/:id/layers/:path*', destination: '/api/unavailable' },
      { source: '/characters/rigs/:path*', destination: '/api/unavailable' },
      { source: '/AGENTS.md', destination: '/api/unavailable' },
    ] }
  },
  async headers() {
    return [{ source: '/:path*', headers: [
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'X-Frame-Options', value: 'DENY' },
      { key: 'Referrer-Policy', value: 'same-origin' },
      { key: 'Content-Security-Policy', value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'" },
    ] }]
  },
  env: {
    NEXT_PUBLIC_APP_VERSION: version,
    NEXT_PUBLIC_READER_ONLY: fs.existsSync('./reader-only.json') ? '1' : '0',
  },
}
