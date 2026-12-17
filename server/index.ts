import express, { type ErrorRequestHandler } from 'express'
import { readFile } from 'node:fs/promises'
import { api } from './api.ts'
import { openDatabase } from './database.ts'
import { reportId } from './validation.ts'
import { money } from '../src/engine.ts'

const dev = process.argv.includes('--dev')
const port = Number(process.env.PORT || 3000)
const hosted = Boolean(process.env.RENDER || process.env.NODE_ENV === 'production')
const origin = new URL(
  process.env.PUBLIC_URL || process.env.RENDER_EXTERNAL_URL || 'http://localhost:' + port,
).origin
if (hosted && (!process.env.DATABASE_URL || !origin.startsWith('https://')))
  throw new Error('Hosted mode requires DATABASE_URL and a public HTTPS URL.')
const db = await openDatabase(process.env.DATABASE_URL, process.env.SQLITE_PATH || undefined)
const app = express()
app.disable('x-powered-by')
app.set('trust proxy', Number(process.env.TRUST_PROXY_HOPS || 0))
app.use((_req, res, next) => {
  res
    .set('X-Content-Type-Options', 'nosniff')
    .set('Referrer-Policy', 'no-referrer')
    .set('X-Frame-Options', 'DENY')
  if (!dev)
    res.set(
      'Content-Security-Policy',
      "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
    )
  next()
})
app.use('/api', express.json({ limit: '12kb' }), api(db, origin))
const server = app.listen(port, hosted ? '0.0.0.0' : '127.0.0.1', (err) => {
  if (err) throw err
  const address = server.address()
  const local = !hosted && address && typeof address !== 'string'
  console.log('TokenTrim listening on ' + (local ? 'http://localhost:' + address.port : origin))
})
const vite = dev
  ? await (
      await import('vite')
    ).createServer({
      appType: 'custom',
      server: {
        middlewareMode: true,
        hmr: { server },
        fs: { deny: ['.env', '.env.*', '**/*.sqlite*', '**/.git/**', '**/data/**', '**/*.pem'] },
      },
    })
  : null
if (vite) app.use(vite.middlewares)
else
  app.use(
    express.static('dist', {
      index: false,
      maxAge: 0,
      setHeaders(res, path) {
        if (path.includes('assets'))
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable')
      },
    }),
  )
app.get(['/', '/r/:id'], async (req, res) => {
  let title = 'TokenTrim · LLM cost optimizer'
  let description =
    'Compare model prices, caching, routing and batch discounts for your LLM workloads.'
  let extra = ''
  if (req.params.id) {
    const id = reportId.safeParse(req.params.id)
    const saved = id.success && (await db.get(id.data))
    if (!saved) res.status(404)
    else {
      const amount = money(saved.report.annual).replace('<', '&lt;')
      title = amount + ' in potential annual savings · TokenTrim'
      description =
        'See the monthly costs, recommended models and savings breakdown for this workload.'
      const image = origin + '/api/card/' + saved.id + '.png'
      extra = `<meta property="og:image" content="${image}"><meta name="twitter:image" content="${image}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="robots" content="noindex,nofollow"><meta property="og:url" content="${origin}/r/${saved.id}">`
    }
  }
  const meta = `<title>${title}</title><meta name="description" content="${description}"><meta property="og:title" content="${title}"><meta property="og:description" content="${description}"><meta property="og:type" content="website"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${title}"><meta name="twitter:description" content="${description}">${extra}`
  const html = vite
    ? await vite.transformIndexHtml(req.originalUrl, await readFile('index.html', 'utf8'))
    : await readFile('dist/index.html', 'utf8')
  res.type('html').send(html.replace('<!--meta-->', meta))
})
const errors: ErrorRequestHandler = (err, _req, res, next) => {
  if (res.headersSent) return next(err)
  const bad = err.status === 400 || err.status === 413
  res
    .status(bad ? err.status : 500)
    .json({
      error: bad ? 'Invalid or oversized request.' : 'Service unavailable. Please try again.',
    })
}
app.use(errors)
