// Builds the one-file copy of this page that is published as a claude.ai artifact.
//   node to-artifact.mjs <output.html>
// index.html and the figure scripts stay the source. This only: drops the document wrapper (the artifact host adds
// its own), keeps the page's style block and font link, and inlines the scripts.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const out = process.argv[2];
if (!out) { console.error('usage: node to-artifact.mjs <output.html>'); process.exit(2); }

const page = readFileSync(join(here, 'index.html'), 'utf8');
const bodyStart = page.indexOf('<body>') + '<body>'.length;
const firstScript = page.indexOf('<script src=');
if (bodyStart < 6 || firstScript < 0) throw new Error('index.html: <body> or the script tags were not found');
const content = page.slice(bodyStart, firstScript).trim();
const scripts = [...page.matchAll(/<script src="([^"?]+)[^"]*"><\/script>/g)].map((m) => m[1]);
if (scripts.length === 0) throw new Error('index.html: no script tags');

// The style block and the font link are index.html's own, so the page has one source of style.
const styleStart = page.indexOf('<style>');
const styleEnd = page.indexOf('</style>') + '</style>'.length;
if (styleStart < 0 || styleEnd < styleStart) throw new Error('index.html: the style block was not found');
const fonts = page.match(/<link rel="stylesheet" href="https:\/\/fonts\.googleapis\.com\/[^"]+">/);
if (!fonts) throw new Error('index.html: the font stylesheet link was not found');
const head = `<meta name="claude:viewport-fit-sides" content="cover">
<title>How Midnight PIR Works</title>
${fonts[0]}
${page.slice(styleStart, styleEnd)}
`;

const inlined = scripts.map((name) => {
  const js = readFileSync(join(here, name), 'utf8');
  if (js.includes('</script')) throw new Error(name + ': contains a closing script tag');
  return `<script>\n// ${name}\n${js}</script>`;
}).join('\n');

writeFileSync(out, head + '\n' + content + '\n\n' + inlined + '\n');
console.log(`${out}: ${scripts.length} scripts inlined`);
