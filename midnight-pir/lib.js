'use strict';
// Small helpers shared by every figure. No dependencies.

const NS = 'http://www.w3.org/2000/svg';
const C = {
  client: 'var(--f-client)', clientS: 'var(--f-client-s)',
  server: 'var(--f-server)', serverS: 'var(--f-server-s)', serverHi: 'var(--f-server-hi)', serverL: 'var(--f-server-line)',
  pub: 'var(--f-pub)', pubS: 'var(--f-pub-s)', // public data: the same bytes for every wallet
  neutral: 'var(--f-neutral)', // no meaning: the network, core modules, a plain bar
  pir: 'var(--f-pir)', pirS: 'var(--f-pir-s)',
  hit: 'var(--f-hit)', hitS: 'var(--f-hit-s)', hitSoft: 'var(--f-hit-soft)',
  warn: 'var(--f-warn)', warnS: 'var(--f-warn-s)',
  ink: 'var(--f-ink)', mute: 'var(--f-mute)', white: 'var(--f-ground)', // "white" is the empty ground of a box
  edge: 'var(--f-edge)', line: 'var(--f-line)', lineS: 'var(--f-line-strong)', faint: 'var(--f-faint)',
  dim: 'var(--f-dim)', on: 'var(--f-on)', shade: 'var(--f-shade)',
  // Figure 3b's quiet pair: a file is a grey chip, a PIR-Table a pale blue one
  file: 'var(--f-file)', fileS: 'var(--f-file-s)', table: 'var(--f-table)', tableS: 'var(--f-table-s)',
};
// A coloured box takes its border from the same colour; a plain one takes the grey edge.
const EDGE = {
  [C.client]: C.clientS, [C.server]: C.serverS, [C.serverHi]: C.serverS, [C.pub]: C.pubS,
  [C.pir]: C.pirS, [C.file]: C.fileS, [C.table]: C.tableS, [C.hit]: C.hitS, [C.hitSoft]: C.hitS, [C.warn]: C.warnS,
};
// Boxes are rounded; small cells that sit side by side stay square.
function autoRx(w, h) {
  const m = Math.min(w, h);
  return m >= 120 ? 14 : m >= 44 ? 10 : h >= 18 && w >= 60 ? 6 : 0;
}
let _uid = 0;

function sv(tag, attrs, parent, text) {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) if (attrs[k] !== undefined && attrs[k] !== null && attrs[k] !== '') e.setAttribute(k, attrs[k]);
  if (text !== undefined && text !== null) e.textContent = text;
  if (parent) parent.appendChild(e);
  return e;
}

// A new SVG inside the element with this id. Clears what was there.
function newSvg(hostId, w, h) {
  const host = document.getElementById(hostId);
  host.textContent = '';
  const s = sv('svg', { viewBox: `0 0 ${w} ${h}`, width: '100%', role: 'img' });
  s.style.maxWidth = w + 'px';
  s.style.height = 'auto';
  s.style.display = 'block';
  const id = 'arr' + (++_uid);
  const d = sv('defs', {}, s);
  const m = sv('marker', { id, viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' }, d);
  sv('path', { d: 'M0,0 L10,5 L0,10 z', fill: C.ink }, m);
  s._arr = id;
  host.appendChild(s);
  return s;
}

function T(p, x, y, s, o = {}) {
  return sv('text', {
    x, y, 'font-size': o.size || 12, 'text-anchor': o.anchor || 'start',
    'font-weight': o.bold ? 600 : 400, fill: o.fill || C.ink,
    'font-family': o.mono ? 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace' : '', // the page's font otherwise
    transform: o.rot ? `rotate(${o.rot} ${x} ${y})` : '',
  }, p, s);
}
function TL(p, x, y, lines, o = {}) {
  const lh = o.lh || 15;
  lines.forEach((l, i) => T(p, x, y + i * lh, l, o));
}
function R(p, x, y, w, h, fill, o = {}) {
  return sv('rect', {
    x, y, width: Math.max(0, w), height: Math.max(0, h), fill: fill || 'none',
    stroke: o.stroke === undefined ? (o.sw >= 2 ? C.ink : EDGE[fill] || C.edge) : o.stroke, 'stroke-width': o.sw === undefined ? 1 : o.sw,
    rx: o.rx === undefined ? autoRx(w, h) : o.rx, 'stroke-dasharray': o.dash || '', opacity: o.opacity,
  }, p);
}
// A box with centred lines of text.
function B(p, x, y, w, h, fill, lines, o = {}) {
  const r = R(p, x, y, w, h, fill, o);
  const lh = o.lh || 14, size = o.size || 12;
  const y0 = y + h / 2 - ((lines.length - 1) * lh) / 2 + size * 0.35;
  lines.forEach((l, i) => T(p, x + w / 2, y0 + i * lh, l, { anchor: 'middle', size, bold: o.bold && i === 0, fill: o.fill }));
  return r;
}
function Ln(p, x1, y1, x2, y2, o = {}) {
  return sv('line', { x1, y1, x2, y2, stroke: o.stroke || C.ink, 'stroke-width': o.sw || 1, 'stroke-dasharray': o.dash || '' }, p);
}
// An arrow from (x1,y1) to (x2,y2); o.both for two heads; o.label above its middle.
function A(svg, x1, y1, x2, y2, o = {}) {
  const l = sv('line', {
    x1, y1, x2, y2, stroke: o.stroke || C.ink, 'stroke-width': o.sw || 1.2, 'stroke-dasharray': o.dash || '',
    'marker-end': `url(#${svg._arr})`, 'marker-start': o.both ? `url(#${svg._arr})` : '',
  }, o.parent || svg);
  if (o.label) T(o.parent || svg, (x1 + x2) / 2 + (o.dx || 0), (y1 + y2) / 2 - 5 + (o.dy || 0), o.label, { anchor: o.anchor || 'middle', size: o.size || 11 });
  return l;
}
function legend(p, x, y, items, o = {}) {
  let cx = x;
  for (const [fill, label, dash] of items) {
    R(p, cx, y - 10, 12, 12, fill, { dash: dash || '', rx: 3 });
    const t = T(p, cx + 17, y, label, { size: 11 });
    cx += 17 + label.length * (o.cw || 6.1) + 16;
  }
}
const nf = (n) => Math.round(n).toLocaleString('en-US');
function fmtB(n) {
  if (n < 1000) return nf(n) + ' B';
  if (n < 1e6) return (n / 1e3).toPrecision(3).replace(/\.0+$/, '') + ' KB';
  if (n < 1e9) return (n / 1e6).toPrecision(3).replace(/\.0+$/, '') + ' MB';
  return (n / 1e9).toPrecision(3) + ' GB';
}
function btn(hostId, label, fn) {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = label;
  b.addEventListener('click', fn);
  document.getElementById(hostId).appendChild(b);
  return b;
}
// ---- The control in a figure's header: a progress line and a round Play button.
// A step stays 2 s after its own animation, if it has one; Pause holds it for reading.
const STEP_MS = 2000;
const STILL = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const ICONS = {
  play: ['Play', 'M8 5.5v13l11-6.5z'],
  pause: ['Pause', 'M7 5.5h3.4v13H7zM13.6 5.5H17v13h-3.4z'],
  again: ['Play again', 'M8 5.5v13l11-6.5z'],
};
function headPlay(hostId, onClick) {
  const ctl = document.getElementById(hostId).closest('figure').querySelector('.fig-ctl');
  const bar = document.createElement('span');
  bar.className = 'fig-bar';
  const fill = document.createElement('i');
  bar.appendChild(fill);
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'fig-play';
  const path = sv('path', { fill: 'currentColor' }, sv('svg', { viewBox: '0 0 24 24', width: 18, height: 18, 'aria-hidden': 'true' }, b));
  b.addEventListener('click', onClick);
  ctl.append(bar, b);
  const at = (p) => `scaleX(${Math.max(0, Math.min(1, p))})`;
  const api = {
    // state: 'play', 'pause' or 'again' (what a click does next). p: where the line stands, 0 to 1.
    set(state, p) {
      b.setAttribute('aria-label', ICONS[state][0]);
      b.title = ICONS[state][0];
      path.setAttribute('d', ICONS[state][1]);
      if (p !== undefined) api.line(p);
    },
    line(p) { fill.style.transition = 'none'; fill.style.transform = at(p); },
    // The line moves from a to b in ms, so a step that waits still shows the figure is running.
    run(a, b2, ms) {
      api.line(a);
      if (STILL) { api.line(b2); return; }
      void fill.offsetWidth;
      fill.style.transition = `transform ${ms}ms linear`;
      fill.style.transform = at(b2);
    },
    hold() { const m = getComputedStyle(fill).transform; fill.style.transition = 'none'; fill.style.transform = m; },
  };
  api.set('play', 1);
  return api;
}
// Plays a stepped figure by itself: one click starts it, a click while it runs pauses it.
//   o.advance(): go to the next step and draw it      o.atEnd(): the last step is drawn
//   o.reset():   back to the start                    o.dwell(): ms to stay on the step just drawn
//   o.step():    the step now drawn                   o.steps:   the number of the last step
function player(hostId, o) {
  let timer = null;
  const api = {
    pause() {
      if (timer) { clearTimeout(timer); timer = null; }
      if (o.atEnd()) head.set('again', 1); else { head.hold(); head.set('play'); }
    },
  };
  function go() {
    o.advance();
    if (o.atEnd()) { timer = null; head.set('again', 1); return; }
    const d = o.dwell(), s = o.step();
    head.set('pause');
    head.run(s / o.steps, (s + 1) / o.steps, d);
    timer = setTimeout(go, d);
  }
  const head = headPlay(hostId, () => {
    if (timer) { api.pause(); return; }
    if (o.atEnd()) o.reset();
    go();
  });
  return api;
}
// For a figure with no steps of its own, where the owner wants it: Play draws the figure again piece by piece, in
// the order it was drawn. At rest the whole figure shows. Call it at the end of that figure's script.
function buildUp(hostId) {
  const host = document.getElementById(hostId);
  if (STILL) return;
  let raf = 0, last = 0, t = 0, total = 0, shown = 0, items = [];
  function end() {
    items.forEach((e) => { e.style.opacity = ''; e.style.transition = ''; });
    items = [];
    head.set('play', 1);
  }
  function frame(now) {
    t += Math.min(64, now - last);
    last = now;
    const p = Math.min(1, t / total), k = Math.floor(p * items.length);
    for (; shown < k; shown++) items[shown].style.opacity = '1';
    head.line(p);
    if (p >= 1) { raf = 0; setTimeout(() => { if (!raf) end(); }, 320); return; }
    raf = requestAnimationFrame(frame);
  }
  const head = headPlay(hostId, () => {
    if (raf) { cancelAnimationFrame(raf); raf = 0; head.set('play'); return; }
    if (!items.length) {
      items = [...host.querySelector('svg').children].filter((e) => e.tagName !== 'defs');
      items.forEach((e) => { e.style.transition = 'opacity 260ms ease'; e.style.opacity = '0'; });
      t = 0; shown = 0;
      total = Math.max(2400, Math.min(6000, items.length * 28));
    }
    head.set('pause');
    last = performance.now();
    raf = requestAnimationFrame(frame);
  });
}
function say(hostId, text) { document.getElementById(hostId).textContent = text; }
// A small repeatable random generator, so the toys look the same on each load.
function rng(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Grouped vertical bars. cfg: { x, y, w, h, groups: [label], series: [{ name, fill, values, inner? }],
// max, unit, marks: [{ v, label }], title, fmt }
function bars(svg, cfg) {
  const { x, y, w, h, groups, series, max } = cfg;
  const fmt = cfg.fmt || ((v) => String(v));
  if (cfg.title) T(svg, x, y - 22, cfg.title, { bold: 1, size: 12 });
  Ln(svg, x, y + h, x + w, y + h);
  Ln(svg, x, y, x, y + h);
  const ticks = cfg.ticks || 4;
  for (let i = 0; i <= ticks; i++) {
    const v = (max * i) / ticks, ty = y + h - (h * i) / ticks;
    Ln(svg, x - 3, ty, x, ty);
    T(svg, x - 6, ty + 4, fmt(v), { anchor: 'end', size: 10, fill: C.mute });
    if (i) Ln(svg, x, ty, x + w, ty, { stroke: C.faint });
  }
  if (cfg.unit) T(svg, x - 6, y - 8, cfg.unit, { anchor: 'end', size: 10, fill: C.mute });
  const gw = w / groups.length, pad = 10;
  const bw = (gw - 2 * pad) / series.length;
  groups.forEach((g, gi) => {
    const gx = x + gi * gw + pad;
    series.forEach((s, si) => {
      const v = s.values[gi];
      const bx = gx + si * bw;
      if (v === null || v === undefined) {
        T(svg, bx + bw / 2, y + h - 6, 'n/a', { anchor: 'middle', size: 9, fill: C.mute });
        return;
      }
      const bh = (h * Math.min(v, max)) / max;
      R(svg, bx + 1, y + h - bh, bw - 2, bh, s.fill, { rx: 0 });
      if (s.inner && s.inner[gi] != null) {
        const ih = (h * s.inner[gi]) / max;
        R(svg, bx + 1, y + h - ih, bw - 2, ih, s.innerFill || C.shade, { stroke: 'none', rx: 0 });
      }
      T(svg, bx + bw / 2, y + h - bh - 3, fmt(v), { anchor: 'middle', size: 9 });
    });
    const gl = Array.isArray(g) ? g : [g];
    gl.forEach((line, li) => T(svg, x + gi * gw + gw / 2, y + h + 14 + li * 12, line, { anchor: 'middle', size: 10 }));
  });
  for (const m of cfg.marks || []) {
    const my = y + h - (h * m.v) / max;
    Ln(svg, x, my, x + w, my, { stroke: C.warnS, dash: '5 3' });
    T(svg, x + w - 2, my - 3, m.label, { anchor: 'end', size: 10, fill: C.warnS });
  }
  if (cfg.legendY !== undefined) legend(svg, x, cfg.legendY, series.map((s) => [s.fill, s.name]));
}
