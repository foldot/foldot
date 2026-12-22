import { build } from 'esbuild';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
const result = await build({
  entryPoints: ['src/main.tsx'],
  bundle: true,
  loader: { '.pinraft': 'json' },
  format: 'iife',
  jsx: 'automatic',
  write: false,
  outdir: 'dist',
  minify: true,
  legalComments: 'inline',
  define: { 'process.env.NODE_ENV': '"production"' },
});
const output = (type) => result.outputFiles.find((f) => f.path.endsWith(type)).text;
const licenses =
  ['react', 'react-dom', 'scheduler', '@pinraft/react', 'loro-crdt', 'lucide-react']
    .map((p) => p + '\n' + readFileSync('node_modules/' + p + '/LICENSE', 'utf8'))
    .join('\n') +
  [
    'svgpath/LICENSE',
    'pdf-lib/LICENSE.md',
    '@pdf-lib/standard-fonts/LICENSE.md',
    '@pdf-lib/upng/LICENSE',
    'pako/LICENSE',
    'tslib/LICENSE.txt',
  ]
    .map((file) => '\n' + file + '\n' + readFileSync('node_modules/' + file, 'utf8'))
    .join('') +
  readFileSync('node_modules/@pinraft/react/NOTICE', 'utf8');
const page =
  '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer"><link rel="icon" href="data:image/svg+xml;base64,' +
  readFileSync('src/foldot.svg').toString('base64') +
  '"><title>Foldot Canvas</title><style>' +
  output('.css') +
  '</style></head><body><main></main><script type="application/octet-stream" id="board"></script><script type="text/plain" id="licenses">' +
  licenses +
  '</script><script>' +
  output('.js').replace(/<\/script/gi, '<\\/script') +
  '</script></body></html>';
mkdirSync('dist', { recursive: true });
writeFileSync('dist/index.html', page);
