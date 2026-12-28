import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { expect, it } from 'vitest';

const scope = 'https://xixihhhh.github.io/thumblab/';
const prefix = 'thumblab-';

it('keeps sibling caches and only falls back to the shell for scoped navigation', async () => {
  let navigationCache: RequestCache | undefined;
  const handlers = new Map<string, (event: object) => void>();
  const store = new Set([prefix + 'old', 'sibling-pwa-v3', 'other-' + prefix + 'old']);
  const shell = new Response('shell');
  let installed: Request[] = [];
  const cache = {
    addAll: async (requests: Request[]) => { installed = requests; },
    match: async (key: unknown) => key === './index.html' ? shell : undefined,
  };
  runInNewContext(readFileSync('docs/sw.js', 'utf8'), {
    URL, Request, Response,
    self: {
      registration: { scope }, location: new URL(scope),
      clients: { claim: async () => {} }, skipWaiting: async () => {},
      addEventListener: (kind: string, fn: (event: object) => void) => handlers.set(kind, fn),
    },
    caches: {
      open: async (name: string) => { store.add(name); return cache; },
      keys: async () => Array.from(store),
      delete: async (key: string) => store.delete(key),
    },
    fetch: async (req: Request) => {
      if (req.url.includes('offline=1')) navigationCache = req.cache;
      throw new Error('offline');
    },
  });

  for (const event of ['install', 'activate']) {
    await new Promise<void>((resolve, reject) => {
      handlers.get(event)!({ waitUntil: (job: Promise<void>) => job.then(resolve, reject) });
    });
  }
  expect([...store]).toEqual(['sibling-pwa-v3', 'other-' + prefix + 'old', expect.stringMatching('^' + prefix)]);
  expect(store.has(prefix + 'old')).toBe(false);
  // An old empty shell may still be fresh in Chrome's HTTP cache during an upgrade.
  expect(installed.map((req) => req.url)).toEqual(expect.arrayContaining([scope, scope + 'index.html']));
  expect(installed.every((req) => req.cache === 'reload')).toBe(true);
  function request(path: string, mode: string, method = 'GET') {
    let response: Promise<Response> | undefined;
    handlers.get('fetch')!({
      request: Object.defineProperty(new Request(new URL(path, scope), { method }), 'mode', { value: mode }),
      respondWith: (job: Promise<Response>) => { response = job; },
    });
    return response;
  }
  expect(request('../sibling/', 'navigate')).toBeUndefined();
  expect(request('https://elsewhere.example/thumblab/', 'navigate')).toBeUndefined();
  expect(request('./action', 'cors', 'POST')).toBeUndefined();
  expect(await request('./?offline=1', 'navigate')).toBe(shell);
  expect(navigationCache).toBe('reload');
  const missing = await request('./missing.js', 'cors');
  expect(missing?.status).toBe(503);
  expect(missing?.headers.get('content-type')).toMatch(/^text\/plain/);
});
