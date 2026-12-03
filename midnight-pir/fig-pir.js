'use strict';
// Figure 4: a toy PIR read with the real first-pass arithmetic.
//   request_r = D*[r = target] + e_r - <a_r, s>            (client)
//   ans_c     = sum_r cell[r][c] * request_r               (server, per request)
//   hint_c    = sum_r cell[r][c] * a_r                     (server, ahead of time)
//   ans_c + <hint_c, s> = D*cell[target][c] + noise        (client)
(function () {
  const ROWS = 6, COLS = 8, N = 4, Q = 65536, P = 16, D = Q / P;
  const mod = (x) => ((x % Q) + Q) % Q;
  const fixed = rng(11);
  const cells = Array.from({ length: ROWS }, () => Array.from({ length: COLS }, () => Math.floor(fixed() * P)));
  const Apub = Array.from({ length: ROWS }, () => Array.from({ length: N }, () => Math.floor(fixed() * Q)));
  const hint = Array.from({ length: COLS }, (_, c) =>
    Array.from({ length: N }, (_, k) => mod(cells.reduce((a, row, r) => a + row[c] * Apub[r][k], 0))));
  const small = () => Math.floor(Math.random() * 3) - 1;

  let target = 3, tcol = 5, step = 0, secret, req, ans, sweep = -1, timer = null;

  function fresh() {
    secret = Array.from({ length: N }, () => Math.floor(Math.random() * Q)); // uniform: 4 numbers are far too few to hide anything with a small secret
    const err = Array.from({ length: ROWS }, small);
    req = err.map((e, r) => mod(D * (r === target ? 1 : 0) + e - Apub[r].reduce((a, v, k) => a + v * secret[k], 0)));
    ans = Array(COLS).fill(null);
    sweep = -1;
  }
  const colAns = (c) => mod(cells.reduce((a, row, r) => a + row[c] * req[r], 0));
  function decode(c) {
    const v = mod(ans[c] + hint[c].reduce((a, h, k) => a + h * secret[k], 0));
    const m = Math.round(v / D) % P;
    let noise = v - Math.round(v / D) * D;
    return { m, noise };
  }

  const TEXT = [
    'The server holds the PIR-Table. Click a cell to choose the one the wallet wants (outlined in blue), then press Play.',
    'Client: starts from a selector, one number per row: 1 for the row of the wanted cell and 0 for every other row. Sent as it is, the selector would show the server the row, so it never leaves the device in this form.',
    'Client: draws a new secret and hides the selector under it. Each number becomes selector × 4,096, plus a little noise, minus a mask computed from the secret and that row’s public random numbers. Without the secret the six numbers cannot be told from random ones, and the column is not in the request at all. Press "New secret": the same row gives a different request.',
    'Server: multiplies the PIR-Table by the request. Each column’s result is the sum, over all rows, of cell × request number. Every cell is read once, whichever row was asked.',
    'Server, ahead of time: for each column it computed a hint from the cells and the public random numbers. The hint does not depend on any request. At real size this is where packing comes in: the hints of 2,048 columns become two mask polynomials (14,848 bytes, downloaded once), and the 2,048 column results of a request become one answer of 5,700 bytes.',
    'Client: adds hint × secret to each column result, rounds to the nearest multiple of 4,096 and reads the cell. That gives the whole row; the wallet keeps the cell it wanted and drops the rest. Which column it kept never left the device. The small number under each cell is the noise left over; decoding is correct while it stays under 2,048.',
  ];

  function draw() {
    const s = newSvg('f4', 900, 448);
    const mx = 140, my = 70, cw = 52, ch = 30;
    const rx = mx + COLS * cw + 50; // the request column, right of the table

    // Request column (client).
    T(s, rx, 30, 'Client: the request', { bold: 1 });
    T(s, rx, 46, step === 1 ? 'first a selector: 1 for the wanted row' : step >= 2 ? 'the selector, hidden under the secret' : 'one number per row', { size: 11, fill: C.mute });
    for (let r = 0; r < ROWS; r++) {
      // Step 1 shows the selector in the clear; from step 2 on, the same six numbers hidden under the secret.
      const sel = r === target ? 1 : 0;
      const fill = step >= 2 || (step === 1 && sel) ? C.client : C.white;
      B(s, rx, my + r * ch + 2, 96, ch - 4, fill, [step >= 2 ? nf(req[r]) : step === 1 ? String(sel) : ''], { size: 12, bold: step === 1 && sel });
      if (step >= 2) A(s, rx - 2, my + r * ch + ch / 2, mx + COLS * cw + 8, my + r * ch + ch / 2, { sw: 0.8 });
    }

    // The table (server).
    T(s, mx, 30, 'Server: the PIR-Table', { bold: 1 });
    T(s, mx, 46, '6 rows × 8 columns of cells', { size: 11, fill: C.mute });
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const lit = step === 3 && c === sweep;
        const g = sv('g', { style: 'cursor:pointer' }, s);
        B(g, mx + c * cw, my + r * ch, cw, ch, lit ? C.serverHi : C.server, [String(cells[r][c])], { size: 13 });
        g.addEventListener('click', () => { play.pause(); target = r; tcol = c; stop(); fresh(); step = Math.min(step, 2); draw(); play.pause(); });
      }
    }
    // The cell the wallet wants. Only the wallet knows it; the request carries its row, encrypted.
    R(s, mx + tcol * cw, my + target * ch, cw, ch, 'none', { stroke: C.clientS, sw: 3 });
    const wy = my + target * ch + ch / 2;
    A(s, rx + 96 + 46, wy, rx + 96 + 6, wy, { stroke: C.clientS });
    TL(s, rx + 96 + 52, wy - 10, ['the wanted cell’s', 'row (only the', 'wallet knows)'], { size: 11, fill: C.clientS, lh: 13 });

    // First pass results (server).
    const ay = my + ROWS * ch + 26;
    T(s, mx - 8, ay + 19, 'Server: column results', { anchor: 'end', size: 11 });
    for (let c = 0; c < COLS; c++) B(s, mx + c * cw, ay, cw, ch, ans[c] === null ? C.white : C.server, [ans[c] === null ? '' : nf(ans[c])], { size: 11 });
    if (step >= 3) T(s, mx + COLS * cw + 10, ay + 19, '→ answer to the client', { size: 11, fill: C.mute });

    // Decoded row (client).
    const dy = ay + ch + 30;
    T(s, mx - 8, dy + 19, 'Client: decoded row', { anchor: 'end', size: 11 });
    for (let c = 0; c < COLS; c++) {
      if (step >= 5) {
        const d = decode(c);
        const ok = d.m === cells[target][c];
        B(s, mx + c * cw, dy, cw, ch, !ok ? C.warn : c === tcol ? C.hit : C.hitSoft, [String(d.m)], { size: 13, bold: c === tcol });
        T(s, mx + c * cw + cw / 2, dy + ch + 13, (d.noise >= 0 ? '+' : '') + d.noise, { anchor: 'middle', size: 10, fill: C.mute });
      } else R(s, mx + c * cw, dy, cw, ch, C.white);
    }
    if (step >= 5) {
      R(s, mx + tcol * cw, dy, cw, ch, 'none', { stroke: C.clientS, sw: 3 });
      T(s, mx + COLS * cw + 10, dy + 19, '= row ' + target + ' of the PIR-Table; the wallet keeps the outlined cell', { size: 11, fill: C.mute });
    }

    // The secret, and the hint note.
    if (step >= 2) {
      T(s, 20, 402, 'Each request number = selector × 4,096 + noise − mask, where the mask is that row’s public random numbers × the secret', { size: 11, fill: C.clientS });
      T(s, 20, 418, 'Client only: secret = [' + secret.map(nf).join(', ') + ']   (new for every request; never sent)', { size: 11, fill: C.clientS });
    }
    if (step >= 4) T(s, 20, 434, 'Public, from the server: one hint per column, e.g. column 0: [' + hint[0].map(nf).join(', ') + ']', { size: 11, fill: C.mute });
    T(s, 880, 434, 'step ' + step + ' of 5', { anchor: 'end', size: 11, fill: C.mute });
    say('f4t', TEXT[step]);
  }

  function stop() { if (timer) { clearInterval(timer); timer = null; } }
  function runSweep() {
    stop();
    ans = Array(COLS).fill(null);
    sweep = 0;
    ans[0] = colAns(0);
    draw();
    timer = setInterval(() => {
      sweep++;
      if (sweep >= COLS) { sweep = -1; stop(); draw(); return; }
      ans[sweep] = colAns(sweep);
      draw();
    }, 260);
  }
  function finishSweep() { stop(); for (let c = 0; c < COLS; c++) ans[c] = colAns(c); sweep = -1; }

  const play = player('f4c', {
    advance() {
      if (step === 3) finishSweep();
      step++;
      if (step === 2) fresh();
      if (step === 3) { runSweep(); return; }
      draw();
    },
    atEnd: () => step >= 5,
    step: () => step, steps: 5,
    reset() { stop(); step = 0; fresh(); draw(); },
    dwell: () => (step === 3 ? COLS * 260 : 0) + STEP_MS,
  });
  btn('f4c', 'New secret', () => {
    const keep = step;
    stop(); fresh();
    if (keep >= 3) for (let c = 0; c < COLS; c++) ans[c] = colAns(c);
    step = Math.max(keep, 2);
    draw();
  });

  fresh();
  draw();
})();

// ---------------------------------------------------------------- Section 4's sizes table
// The selector's record count gives the table's shape by the server's shape rule (for records one column block wide:
// every row count in steps of 2,048, the columns that hold the records, at most 2^30 cells; the fewest bytes of request
// plus answer wins, then fewer cells, then fewer rows), and the sizes that follow from it.
(function () {
  const sel = document.getElementById('szN');
  if (!sel) return;
  const RING = 2048, PER_ROW = Math.floor(RING / 49), MAX_CELLS = 2 ** 30;
  const req = (rows) => 36 + 27648 + Math.ceil((49 * rows) / 8);
  const ans = (cols) => 68 + Math.ceil((22 * cols) / 8);
  function shape(n) {
    let best = null;
    for (let rows = RING; rows <= 32768; rows += RING) {
      const cols = Math.max(1, Math.ceil(n / (rows * PER_ROW))) * RING, cells = rows * cols;
      if (cells > MAX_CELLS) continue;
      const cost = req(rows) + ans(cols);
      if (!best || cost < best.cost || (cost === best.cost && cells < best.cells)) best = { rows, cols, cells, cost };
    }
    return best;
  }
  const set = (id, text) => { document.getElementById(id).textContent = text; };
  const mb = (b) => (b / 1e6).toFixed(2);
  function draw() {
    const sh = shape(Number(sel.value)), blocks = sh.cols / RING, m = sh.cells / 1e6;
    set('szShape', `${nf(sh.rows)} rows × ${nf(sh.cols)} columns`);
    set('szCells', `${blocks} column block${blocks === 1 ? '' : 's'}, ${m < 10 ? m.toFixed(1) : nf(m)} million cells`);
    set('szReq', nf(req(sh.rows)) + ' B');
    set('szAns', nf(ans(sh.cols)) + ' B');
    set('szMask', fmtB(blocks * 14848));
    set('szCall', `${mb(32 * req(sh.rows))}/${mb(32 * ans(sh.cols))} MB (Up/Down)`);
  }
  sel.addEventListener('change', draw);
  draw();
})();
