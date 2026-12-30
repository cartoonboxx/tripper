import { createServer, request, type IncomingMessage, type ServerResponse } from 'node:http'
import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { resolve, extname, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { handleAnalysis } from './ai.ts'
import { ANALYSIS_ENDPOINT } from '../src/utils/dayAnalysis.ts'

const root = fileURLToPath(new URL('../dist/', import.meta.url))
const mime: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.ttf': 'font/ttf',
  '.woff2': 'font/woff2',
}

function proxyRequest(req: IncomingMessage, res: ServerResponse) {
  const upstream = new URL(process.env.API_ORIGIN || 'http://127.0.0.1:8000')
  const proxy = request(
    upstream,
    {
      method: req.method,
      path: req.url,
      headers: { ...req.headers, host: upstream.host },
      timeout: 60000,
    },
    (response) => {
      res.writeHead(response.statusCode || 502, response.headers)
      response.on('error', () => res.destroy())
      response.pipe(res)
    },
  )
  proxy.on('timeout', () => proxy.destroy())
  proxy.on('error', () => {
    if (!res.headersSent) res.writeHead(502)
    res.end()
  })
  res.on('close', () => proxy.destroy())
  req.pipe(proxy)
}

async function serveFile(req: IncomingMessage, res: ServerResponse, path: string) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD' }).end()
    return
  }
  let file: string
  try {
    file = resolve(root, `.${decodeURIComponent(path)}`)
  } catch {
    res.writeHead(400).end()
    return
  }
  if (!file.startsWith(`${resolve(root)}${sep}`) && file !== resolve(root)) {
    res.writeHead(403).end()
    return
  }
  let info = await stat(file).catch(() => undefined)
  if (!info?.isFile()) {
    if (extname(file)) {
      res.writeHead(404).end()
      return
    }
    file = resolve(root, 'index.html')
    info = await stat(file)
  }
  res.writeHead(200, {
    'Content-Type': mime[extname(file)] || 'application/octet-stream',
    'Content-Length': info.size,
    'Cache-Control': path.startsWith('/assets/')
      ? 'public, max-age=31536000, immutable'
      : 'no-cache',
  })
  if (req.method === 'HEAD') res.end()
  else
    createReadStream(file)
      .on('error', () => res.destroy())
      .pipe(res)
}

const server = createServer(async (req, res) => {
  try {
    const path = new URL(req.url || '/', 'http://localhost').pathname
    if (path === ANALYSIS_ENDPOINT) return await handleAnalysis(req, res, process.env)
    if (path.startsWith('/api/v1/') || path.startsWith('/photos/')) {
      proxyRequest(req, res)
      return
    }
    if (path.startsWith('/api/')) {
      res.writeHead(404).end()
      return
    }
    await serveFile(req, res, path)
  } catch {
    if (!res.headersSent) res.writeHead(500)
    res.end('Не удалось загрузить приложение. Выполните npm run build перед запуском сервера.')
  }
})

const port = Number(process.env.PORT || 4173)
const host = process.env.HOST || '127.0.0.1'
server.listen(port, host, () => console.log(`Tripper: http://${host}:${port}`))
