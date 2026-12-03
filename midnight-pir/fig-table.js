'use strict';
// Figure 5: a table that follows the chain. Toy sizes, the real placement rule:
//   table k = key mod N, index l = floor(key / N)
//   block b = floor(l / P), r = l mod P, row = floor(r / SLOTS), slot = r mod SLOTS      (P = rows * SLOTS)
(function () {
  const SLOTS = 4;       // records per row of one column block (41 for the real read table)
  const GROW = 1.5;      // the toy's own value: room for 1.5 times the records (in reality, the records plus six months of growth)
  const SMALLEST = 40;   // the toy's smallest table (2,048 × 2,048 cells in reality)
  const MAX_ROWS = 8;    // 32,768 in reality
  const MAX_BLOCKS = 5;  // stands for the 2^30-cell limit
  const MAX_N = 3;       // the toy stops after the second split
  const WINDOW = 20;
  const rnd = rng(5);

  let st, timer = null;

  // The toy's shape rule: the fewest rows whose table needs at most 3 column blocks, else 8 rows.
  function shapeFor(records, n) {
    const perTable = Math.ceil(Math.max(Math.ceil(GROW * records), SMALLEST) / n);
    let rows = 4;
    if (Math.ceil(perTable / (rows * SLOTS)) > 3) rows = MAX_ROWS;
    return { rows, blocks: Math.ceil(perTable / (rows * SLOTS)) };
  }
  function build(records, n) {
    let sh = shapeFor(records, n);
    while (sh.blocks > MAX_BLOCKS) { n++; sh = shapeFor(records, n); }
    return { n, rows: sh.rows, blocks: sh.blocks };
  }
  function reset() {
    const b = build(0, 1);
    st = { height: 100, records: 0, n: b.n, rows: b.rows, blocks: b.blocks, touched: new Set(), added: 0, hist: [], done: false,
      msg: 'Height 100. An empty PIR-Table at its smallest shape: 3 column blocks. Only blocks that hold records are answered.' };
  }
  const capacity = () => st.n * st.rows * SLOTS * st.blocks;
  const blockOf = (key) => { const k = key % st.n, l = Math.floor(key / st.n); return k + ':' + Math.floor(l / (st.rows * SLOTS)); };

  function tick() {
    if (st.done) return;
    st.height++;
    const add = [0, 0, 1, 2, 3, 3, 4, 5, 6][Math.floor(rnd() * 9)];
    st.touched = new Set();
    st.added = add;
    let kind = add ? 'block' : 'none';
    if (st.records + add > capacity()) {
      const before = st.n, rowsBefore = st.rows;
      const b = build(st.records + add, st.n);
      if (b.n > MAX_N) { st.done = true; st.height--; st.added = 0; st.msg = 'The example ends here: the next step would be a fourth PIR-Table. Play again starts it over.'; return; }
      Object.assign(st, b);
      st.records += add;
      kind = b.n > before ? 'split' : 'rebuild';
      for (let k = 0; k < st.n; k++) for (let bl = 0; bl < st.blocks; bl++) st.touched.add(k + ':' + bl);
      st.msg = kind === 'split'
        ? `Height ${st.height}. The PIR-Table would pass its cell limit, so the name gains a PIR-Table: N = ${st.n}. Every record is placed again at PIR-Table key mod ${st.n}; every PIR-Table is rebuilt in the background and switched at this height. Each wallet downloads every mask again and sends ⌈ 32 / ${st.n} ⌉ = ${Math.ceil(32 / st.n)} requests to each table.`
        : `Height ${st.height}. The allocated room is full: the PIR-Table is rebuilt with more room, in this example 1.5 times its records (${st.rows} rows × ${st.blocks} column blocks), in the background, switched at this height.`
          + (st.rows !== rowsBefore ? ' The rows changed, so every record moved and each wallet downloads every mask of this PIR-Table again.' : '');
    } else {
      for (let i = 0; i < add; i++) st.touched.add(blockOf(st.records + i));
      st.records += add;
      const nb = st.touched.size;
      st.msg = add === 0
        ? `Height ${st.height}. No new record for this PIR-Table: nothing is compiled, nothing is stored for this height, wallets download nothing.`
        : `Height ${st.height}. ${add} new record${add > 1 ? 's' : ''}: ${nb} column block${nb > 1 ? 's' : ''} recompiled, the others untouched. A wallet downloads ${nf(nb * 14848)} bytes of masks.`;
    }
    st.hist.push({ h: st.height, kind });
    if (st.hist.length > WINDOW) st.hist.shift();
  }

  function draw() {
    const s = newSvg('f5', 900, 318);
    const cell = 13, gap = 5, tgap = 20, P = st.rows * SLOTS;
    const tw = st.blocks * SLOTS * cell + (st.blocks - 1) * gap;
    const total = st.n * tw + (st.n - 1) * tgap;
    const x0 = Math.max(10, (900 - total) / 2), y0 = 66;

    T(s, 20, 20, `Server: ${st.n} PIR-Table${st.n > 1 ? 's' : ''} of this name, ${st.rows} rows × ${st.blocks} column blocks allocated each`, { bold: 1 });
    T(s, 20, 38, `height ${st.height} \u00b7 ${st.records} records \u00b7 room allocated for ${capacity()}`, { size: 12, fill: C.mute });

    for (let k = 0; k < st.n; k++) {
      const tx = x0 + k * (tw + tgap);
      const recs = Math.ceil((st.records - k) / st.n);
      T(s, tx, y0 - 8, `PIR-Table ${k}` + (st.n > 1 ? `  (key mod ${st.n} = ${k})` : ''), { size: 11 });
      for (let b = 0; b < st.blocks; b++) {
        const bx = tx + b * (SLOTS * cell + gap);
        const holds = recs > b * P;
        const touched = st.touched.has(k + ':' + b);
        for (let r = 0; r < st.rows; r++) for (let sl = 0; sl < SLOTS; sl++) {
          const l = b * P + r * SLOTS + sl, key = l * st.n + k;
          let fill = C.white;
          if (key < st.records) {
            fill = key >= st.records - st.added ? C.hit : `hsl(215, 55%, ${88 - 50 * (key / Math.max(1, st.records))}%)`;
          }
          R(s, bx + sl * cell, y0 + r * cell, cell, cell, fill, { stroke: C.line, sw: 0.5 });
        }
        R(s, bx - 1.5, y0 - 1.5, SLOTS * cell + 3, st.rows * cell + 3, 'none',
          touched ? { stroke: C.serverS, sw: 3 } : holds ? { sw: 1 } : { dash: '3 3', stroke: C.line });
      }
    }
    const ly = y0 + MAX_ROWS * cell + 30;
    legend(s, 20, ly, [[C.hit, 'record added at this height'], ['hsl(215,55%,60%)', 'older to newer: light to dark']]);
    R(s, 430, ly - 10, 14, 12, 'none', { stroke: C.serverS, sw: 3 }); T(s, 450, ly, 'block recompiled at this height', { size: 11 });
    R(s, 640, ly - 10, 14, 12, 'none', { dash: '3 3', stroke: C.line }); T(s, 660, ly, 'allocated, empty: not answered', { size: 11 });

    // The window of the last 20 heights.
    const wy = ly + 34;
    T(s, 20, wy, 'Server: the last 20 heights a call may name (120 s)', { bold: 1 });
    for (let i = 0; i < WINDOW; i++) {
      const item = i >= WINDOW - st.hist.length ? st.hist[i - (WINDOW - st.hist.length)] : null;
      const fill = !item ? C.white : item.kind === 'none' ? C.white : item.kind === 'block' ? C.server : C.warn;
      R(s, 20 + i * 30, wy + 10, 26, 22, fill, item ? {} : { dash: '2 3', stroke: C.line });
      if (item) T(s, 33 + i * 30, wy + 25, String(item.h), { anchor: 'middle', size: 9 });
    }
    T(s, 20 + WINDOW * 30 + 6, wy + 25, '← current height, in memory', { size: 11, fill: C.mute });
    legend(s, 20, wy + 54, [[C.server, 'changed the PIR-Table: that block’s packing matrix (33.6 MB) and masks kept on disk'], [C.white, 'no change: nothing kept'], [C.warn, 'rebuild or split']], { cw: 5.6 });
    say('f5t', st.msg);
  }

  // The example has no fixed length, so the line nears its end as the heights go by and reaches it when the example stops.
  const label = () => { playB.set(timer ? 'pause' : st.done ? 'again' : 'play', st.done || st.height <= 100 && !timer ? 1 : 1 - 1 / (1 + (st.height - 100) / 60)); };
  function stop() { if (timer) { clearInterval(timer); timer = null; } label(); }
  const playB = headPlay('f5c', () => {
    if (timer) { stop(); return; }
    if (st.done) { reset(); draw(); }
    timer = setInterval(() => { tick(); draw(); if (st.done) stop(); else label(); }, 450);
    label();
  });
  btn('f5c', 'Skip to the next rebuild', () => {
    stop();
    for (let i = 0; i < 500 && !st.done; i++) {
      tick();
      const last = st.hist[st.hist.length - 1];
      if (last && (last.kind === 'rebuild' || last.kind === 'split')) break;
    }
    draw(); label();
  });
  btn('f5c', 'Reset', () => { stop(); reset(); draw(); label(); });

  reset();
  draw();
})();
