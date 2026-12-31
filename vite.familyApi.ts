import type { Plugin } from 'vite';
import { createMemoryFamilyStore } from './netlify/lib/blobStore.ts';
import { handleFamilyApi } from './netlify/lib/familyApi.ts';

export function familyApiDevPlugin(): Plugin {
  const store = createMemoryFamilyStore();
  return {
    name: 'family-api-dev',
    configureServer(server) {
      server.middlewares.use('/api', (req, res, next) => {
        void (async () => {
          const chunks: Buffer[] = [];
          req.on('data', (chunk) => chunks.push(Buffer.from(chunk)));
          req.on('end', () => {
            void (async () => {
              let body: unknown = null;
              const raw = Buffer.concat(chunks).toString('utf8');
              if (raw) {
                try {
                  body = JSON.parse(raw);
                } catch {
                  res.statusCode = 400;
                  res.setHeader('Content-Type', 'application/json');
                  res.end(JSON.stringify({ error: 'Invalid JSON' }));
                  return;
                }
              }
              const result = await handleFamilyApi(
                {
                  method: req.method || 'GET',
                  path: `/api${req.url || ''}`,
                  headers: {
                    authorization: req.headers.authorization,
                    Authorization: req.headers.authorization,
                  },
                  body,
                },
                store,
                { SESSION_SECRET: process.env.SESSION_SECRET || 'dev-only-sightword-session-secret' },
              );
              res.statusCode = result.status;
              res.setHeader('Access-Control-Allow-Origin', '*');
              res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
              res.setHeader('Content-Type', 'application/json');
              res.end(result.status === 204 ? '' : JSON.stringify(result.body));
            })().catch(next);
          });
        })();
      });
    },
  };
}
