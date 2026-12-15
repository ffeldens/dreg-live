import type { NextConfig } from 'next'

// BRAND=vejaia so existe no projeto Vercel da Veja-IA. Sem BRAND (producao atual) nada abaixo muda.
const vejaia = (process.env.BRAND || '').trim().toLowerCase() === 'vejaia'

// Rotas do app DREG de palco: no projeto da Veja-IA respondem 404 (rewrite para uma rota inexistente).
const DREG_ROUTES = [
  '/live', '/admin', '/admin/:path*', '/resultado/:path*', '/benchmark', '/comparar',
  '/api/session', '/api/submit', '/api/partial', '/api/export/:path*', '/api/admin/:path*',
]

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Espelha BRAND no cliente (componentes 'use client' leem a mesma marca do servidor).
  env: { NEXT_PUBLIC_BRAND: process.env.BRAND || '' },
  async rewrites() {
    if (!vejaia) return []
    return {
      // A raiz do dominio da Veja-IA serve a LP do teste gratis; /aeo-geo continua valido (links e tokens antigos).
      beforeFiles: [
        { source: '/', destination: '/aeo-geo' },
        // Espelho Markdown dos artigos: /artigos/<slug>.md -> route handler /artigos/<slug>/md.
        { source: '/artigos/:slug.md', destination: '/artigos/:slug/md' },
        ...DREG_ROUTES.map((source) => ({ source, destination: '/aeo-geo/_indisponivel' })),
      ],
      afterFiles: [],
      fallback: [],
    }
  },
  // PDF do relatorio premium: Chromium headless na funcao serverless. O binario
  // (bin/*.br) e lido por caminho em runtime, entao precisa ser incluido no trace.
  serverExternalPackages: ['@sparticuz/chromium', 'puppeteer-core'],
  outputFileTracingIncludes: {
    '/api/aeo-premium/**/*': ['./node_modules/@sparticuz/chromium/bin/**'],
    '/aeo-geo/r/**/*': ['./node_modules/@sparticuz/chromium/bin/**'],
  },
}

export default nextConfig
