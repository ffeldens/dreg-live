import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // PDF do relatorio premium: Chromium headless na funcao serverless. O binario
  // (bin/*.br) e lido por caminho em runtime, entao precisa ser incluido no trace.
  serverExternalPackages: ['@sparticuz/chromium', 'puppeteer-core'],
  outputFileTracingIncludes: {
    '/api/aeo-premium/**/*': ['./node_modules/@sparticuz/chromium/bin/**'],
    '/aeo-geo/r/**/*': ['./node_modules/@sparticuz/chromium/bin/**'],
  },
}

export default nextConfig
