import { build } from 'esbuild';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
const options = {
  bundle: true,
  loader: { '.foldot': 'json' },
  format: 'iife',
  jsx: 'automatic',
  write: false,
  outdir: 'dist',
  minify: true,
  legalComments: 'inline',
  define: { 'process.env.NODE_ENV': '"production"' },
};
const licenses =
  ['react', 'react-dom', 'scheduler', '@foldot/react', 'loro-crdt', 'kubai-icons-react', 'kubai-icons']
    .map((p) => p + '\n' + readFileSync('node_modules/' + p + '/LICENSE', 'utf8'))
    .join('\n') +
  [
    'kubai-icons-react/THIRD-PARTY-NOTICES.txt',
    'svgpath/LICENSE',
    'pdf-lib/LICENSE.md',
    '@pdf-lib/standard-fonts/LICENSE.md',
    '@pdf-lib/upng/LICENSE',
    'pako/LICENSE',
    'tslib/LICENSE.txt',
  ]
    .map((file) => '\n' + file + '\n' + readFileSync('node_modules/' + file, 'utf8'))
    .join('') +
  readFileSync('node_modules/@foldot/react/NOTICE', 'utf8');
async function bundle(entry, title, payload, define = {}) {
  const result = await build({
    ...options,
    entryPoints: [entry],
    define: { ...options.define, ...define },
  });
  const output = (type) => result.outputFiles.find((f) => f.path.endsWith(type)).text;
  return (
    '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer"><link rel="icon" href="data:image/svg+xml;base64,' +
    readFileSync('src/foldot.svg').toString('base64') +
    '"><title>' +
    title +
    '</title><style>' +
    output('.css') +
    '</style></head><body><main></main>' +
    payload +
    '<script type="text/plain" id="licenses">' +
    licenses +
    '</script><script>' +
    output('.js').replace(/<\/script/gi, '<\\/script') +
    '</script></body></html>'
  );
}
const player = await bundle(
  'src/presentation.tsx',
  'Foldot · Presentation',
  '<script type="application/json" id="slides">__SLIDES__</script>',
);
const page = await bundle(
  'src/main.tsx',
  'Foldot Canvas',
  '<script type="application/octet-stream" id="board"></script>',
  { __FOLDOT_PLAYER__: JSON.stringify(player) },
);
mkdirSync('dist', { recursive: true });
writeFileSync('dist/index.html', page);
