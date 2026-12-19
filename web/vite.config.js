import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

// Local API middleware for Vite dev server (runs serverless handlers locally without external backend)
function apiDevPlugin() {
  return {
    name: 'api-dev-middleware',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const urlObj = new URL(req.url, 'http://localhost');
        const pathname = urlObj.pathname;

        // 1. Text-to-Speech Proxy endpoint
        if (pathname === '/api/tts') {
          try {
            const text = urlObj.searchParams.get('text') || '';
            const lang = urlObj.searchParams.get('lang') || 'en';

            if (!text.trim()) {
              res.statusCode = 400;
              res.end('Missing text parameter');
              return;
            }

            const gUrl = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(
              text
            )}&tl=${encodeURIComponent(lang)}&client=tw-ob`;

            const gRes = await fetch(gUrl, {
              headers: {
                Referer: 'https://translate.google.com/',
                'User-Agent':
                  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
              },
            });

            if (!gRes.ok) {
              res.statusCode = gRes.status;
              res.end('Failed to fetch audio from Google TTS');
              return;
            }

            const arrayBuffer = await gRes.arrayBuffer();
            res.setHeader('Content-Type', 'audio/mpeg');
            res.setHeader('Cache-Control', 'public, max-age=86400');
            res.end(Buffer.from(arrayBuffer));
          } catch (err) {
            console.error('[TTS Dev Middleware Error]:', err);
            res.statusCode = 500;
            res.end(err.message || 'Internal server error');
          }
          return;
        }

        // 2. Medicine Info Extraction endpoint
        if (pathname === '/api/extract' && req.method === 'POST') {
          try {
            const mockRes = {
              statusCode: 200,
              headers: {},
              setHeader(k, v) {
                this.headers[k] = v;
                res.setHeader(k, v);
                return this;
              },
              status(code) {
                this.statusCode = code;
                res.statusCode = code;
                return this;
              },
              json(data) {
                res.setHeader('Content-Type', 'application/json');
                res.statusCode = this.statusCode;
                res.end(JSON.stringify(data));
              },
              send(data) {
                res.statusCode = this.statusCode;
                res.end(data);
              },
              end() {
                res.end();
              },
            };

            const contentType = (req.headers['content-type'] || '').toLowerCase();
            if (contentType.includes('multipart/form-data')) {
              req.query = Object.fromEntries(urlObj.searchParams);
              const { default: extractHandler } = await import('./api/extract.js');
              await extractHandler(req, mockRes);
              return;
            }

            let bodyStr = '';
            req.on('data', (chunk) => {
              bodyStr += chunk;
            });
            req.on('end', async () => {
              try {
                const body = bodyStr ? JSON.parse(bodyStr) : {};
                const mockReq = {
                  method: 'POST',
                  body: body,
                  headers: req.headers,
                  query: Object.fromEntries(urlObj.searchParams),
                };

                const { default: extractHandler } = await import('./api/extract.js');
                await extractHandler(mockReq, mockRes);
              } catch (err) {
                res.statusCode = 500;
                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify({ error: err.message || 'Server error' }));
              }
            });
          } catch (err) {
            res.statusCode = 500;
            res.end(err.message || 'Server error');
          }
          return;
        }

        next();
      });
    },
  };
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // Load env file based on `mode` in the current working directory.
  const env = loadEnv(mode, process.cwd(), '');
  // Populate process.env for serverless functions executing in dev mode
  if (env.GEMINI_API_KEY_FREE || env.GEMINI_API_KEY || env.VITE_GEMINI_API_KEY) {
    process.env.GEMINI_API_KEY_FREE =
      env.GEMINI_API_KEY_FREE || env.GEMINI_API_KEY || env.VITE_GEMINI_API_KEY;
  }
  if (env.GEMINI_API_KEY_PAID) process.env.GEMINI_API_KEY_PAID = env.GEMINI_API_KEY_PAID;
  if (env.GEMINI_API_KEY) process.env.GEMINI_API_KEY = env.GEMINI_API_KEY;
  if (env.GEMINI_FREE_MODELS) process.env.GEMINI_FREE_MODELS = env.GEMINI_FREE_MODELS;
  if (env.GEMINI_PAID_MODEL) process.env.GEMINI_PAID_MODEL = env.GEMINI_PAID_MODEL;
  if (env.GEMINI_MODELS) process.env.GEMINI_MODELS = env.GEMINI_MODELS;
  if (env.MODEL_TIMEOUT_MS) process.env.MODEL_TIMEOUT_MS = env.MODEL_TIMEOUT_MS;

  return {
    plugins: [
      react(),
      tailwindcss(),
      apiDevPlugin(),
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
  };
});
