import { readFileSync } from 'node:fs';
import path from 'node:path';
import express, { Router } from 'express';

/** The built PWA in `dist`, with its page on every address that is not a file. */
export function siteRouter(dist: string) {
  // The page itself is sent below, with an absolute social preview image URL
  // (link previews ignore relative ones), on whatever host serves it.
  const page = readFileSync(path.join(dist, 'index.html'), 'utf8');
  const router = Router();
  router.use(express.static(dist, { index: false }));
  // A missing build file (of another version, during a deploy) must fail: the
  // installed app would save the page in its place and show a blank screen.
  router.use('/assets', (_req, res) => {
    res.status(404).set('Cache-Control', 'no-store').type('text').send('Not found');
  });
  router.use((req, res) => {
    // Only a plain host goes into the HTML: anything else keeps the relative URL.
    const host = req.get('host') ?? '';
    const safe = /^https?$/.test(req.protocol) && /^[a-z0-9.-]+(:\d+)?$/i.test(host);
    if (!safe) return res.type('html').send(page);
    res.type('html').send(page.replace('content="/og-image.jpg"', `content="${req.protocol}://${host}/og-image.jpg"`));
  });
  return router;
}
