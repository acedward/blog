'use strict';
// Figures 7, 8 and 10: what a sync needs, shielded sync, Dust sync.

// A bar of byte fields drawn to scale. fields: [[bytes, label, fill]]
function byteBar(p, x, y, pxPerByte, h, fields, minInside = 30) {
  let cx = x, off = 0, run = 0;
  fields.forEach(([bytes, label, fill]) => {
    const w = bytes * pxPerByte;
    R(p, cx, y, w, h, fill || C.pub);
    const range = bytes === 1 ? String(off) : off + '–' + (off + bytes - 1);
    if (w >= minInside) {
      run = 0;
      T(p, cx + w / 2, y + h / 2 + 3.5, label, { anchor: 'middle', size: 9.5 });
      T(p, cx + w / 2, y + h + 12, range, { anchor: 'middle', size: 9, fill: C.mute });
    } else {
      // A narrow field: label it above, alternating height so neighbours do not collide.
      const up = y - 6 - (run % 2 ? 12 : 0);
      run++;
      Ln(p, cx + w / 2, y, cx + w / 2, up + 2, { stroke: C.line });
      T(p, cx + w / 2, up, label, { anchor: 'middle', size: 9 });
    }
    cx += w; off += bytes;
  });
}

// Figures 8 and 10 are two columns: the server on the left, the client on the right, arrows between them.
//   sx, cx: left edge of each column; as, ac: where an arrow meets each column; mid: the dashed divider.
const LAY = { sx: 22, cx: 500, as: 366, ac: 492, mid: 429 };

// ---------------------------------------------------------------- Figure 7
(function () {
  const rows = [
    ['Find my coins',
      [[C.pub, 'file commitments: 36 B per output'], [C.client, 'try each entry with my key']],
      [[C.pub, 'file first-coins: 4 B per first coin'], [C.pub, 'file spends: about 9 B per Dust spend'], [C.client, 'derive each next coin of a chain']]],
    ['Read a coin',
      [[C.pir, 'PIR-Table commitments: 98 B record at the tree position'], [C.client, 'decrypt; recompute the commitment']],
      [[C.pir, 'PIR-Table first-coins: 64 B record at the map index'], [C.client, 'later coins come from the walk, not the server']]],
    ['Spent or not',
      [[C.client, 'derive the nullifier'], [C.pub, 'file nullifiers: 7 B per nullifier'], [C.client, 'any match on 7 bytes is a spend']],
      [[C.client, 'a spend is the next step of the walk'], [C.pir, 'PIR-Table paths: the last coin’s group of 256']]],
    ['Merkle path',
      [[C.pir, 'PIR-Table paths: group of 256 → lower 8 siblings'], [C.pub, 'file paths: group roots → upper 24 siblings'], [C.client, 'one path of 32 siblings']],
      [[C.pir, 'PIR-Tables paths and generation-paths → lower 8 each'], [C.pub, 'files paths and generation-paths → upper 24 each'], [C.client, 'two paths of 32 siblings']]],
    ['Root',
      [[C.pub, 'manifest: paths.root, valid for globalTtl (1,209,600 s)']],
      [[C.pub, 'manifest: both roots, in force at the spend’s declared time']]],
  ];
  const lh = 17, xs = [10, 150, 520], ws = [140, 370, 370];
  const heights = rows.map((r) => Math.max(r[1].length, r[2].length) * lh + 12);
  const total = heights.reduce((a, b) => a + b, 0);
  const s = newSvg('f7', 900, 40 + total + 34);
  ['A wallet needs', 'Shielded tokens (mod-shielded)', 'Dust (mod-dust)'].forEach((h, i) => {
    R(s, xs[i], 10, ws[i], 26, C.dim, { rx: 0 });
    T(s, xs[i] + 8, 28, h, { bold: 1 });
  });
  let y = 36;
  rows.forEach((r, ri) => {
    const h = heights[ri];
    R(s, xs[0], y, ws[0], h, C.white, { rx: 0 }); T(s, xs[0] + 8, y + 20, r[0], { bold: 1 });
    [1, 2].forEach((ci) => {
      R(s, xs[ci], y, ws[ci], h, C.white, { rx: 0 });
      r[ci].forEach(([fill, text], li) => {
        R(s, xs[ci] + 8, y + 9 + li * lh, 11, 11, fill, { rx: 3 });
        T(s, xs[ci] + 26, y + 19 + li * lh, text, { size: 11.5 });
      });
    });
    y += h;
  });
  legend(s, 10, y + 22, [[C.pub, 'public: the same bytes for every wallet'], [C.pir, 'read by PIR'], [C.client, 'computed on the device']]);
})();

// ---------------------------------------------------------------- Figure 8
(function () {
  const N = 26, HIT = 17;
  let step = 0, head = -1, timer = null;
  const TEXT = [
    'Press Play. The wallet starts with its keys and nothing else.',
    'Scan. The wallet downloads the commitments file and tries every entry: from the entry’s point and its own key it computes a pad, and compares the pad’s first 4 bytes with the entry’s 4 bytes. Entry 17 matches, so tree position 17 is its own. Nothing is sent while it scans.',
    'Read. The wallet reads record 17 of the read PIR-Table by PIR, inside a call, padded with dummies. The server answers all 32 requests the same way.',
    'Check. With its pads the wallet decrypts the nonce, the token type and the value. It recomputes the coin’s commitment and compares its first 16 bytes with the record’s. No call is made.',
    'Spent or not. The wallet derives the coin’s nullifier with its secret key and compares its first 7 bytes with every entry of the nullifier file, 7 bytes per nullifier. No match: unspent. One or more matches: spent. No call is made. The wallet keeps every matching entry, not only the first, since two nullifiers can share 7 bytes. A PIR-Table of nullifiers still exists, optional: record i tells the height and transaction of entry i’s spend, and its 25 bytes settle which matching entry is the wallet’s own.',
    'To spend. A spend proves that its coin is in the tree with a Merkle path: 32 sibling hashes and a root. The wallet reads the coin’s group of 256 commitments by PIR, inside a call, and hashes the lower 8 siblings from it. It downloads the public file of group roots and the manifest, and computes the upper 24 from the group roots and the open root. Then it checks that the path leads to the manifest’s root. The path stays valid for 14 days; a wallet whose path is older reads it again before it spends.',
  ];

  function band(s, i, y, h, title) {
    const on = step === i;
    R(s, 10, y, 880, h, on ? C.on : C.white, { stroke: on ? C.ink : C.line, sw: on ? 2 : 1 });
    T(s, 18, y + 16, i + '. ' + title, { bold: 1, fill: step >= i ? C.ink : C.mute });
  }
  function strip(s, x, y, n, w, hit, upto, fill) {
    for (let i = 0; i < n; i++) {
      const f = upto !== undefined && i > upto ? C.white : i === hit && (upto === undefined || upto >= hit) ? C.hit : fill;
      R(s, x + i * w, y, w, 20, f, { stroke: C.line, sw: 0.6 });
    }
  }

  function draw() {
    const s = newSvg('f8', 900, 700);
    T(s, 196, 16, 'Server: only answers', { bold: 1, anchor: 'middle', fill: C.serverS });
    T(s, 696, 16, 'Client: starts every exchange', { bold: 1, anchor: 'middle', fill: C.clientS });
    Ln(s, LAY.mid, 6, LAY.mid, 696, { dash: '4 4', stroke: C.line });

    // 1. Scan
    band(s, 1, 24, 122, 'Scan the commitments file');
    T(s, LAY.sx, 62, 'file/commitments: 36 B per output', { size: 11 });
    strip(s, LAY.sx, 68, N, 12.5, -1, undefined, C.pub);
    T(s, LAY.sx, 104, 'each entry: point (32 B) + 4 bytes of element 0', { size: 10, fill: C.mute });
    if (step === 0) B(s, LAY.cx, 62, 250, 30, C.client, ['The wallet: its keys, nothing else'], { size: 11 });
    if (step >= 1) {
      A(s, LAY.ac, 72, LAY.as, 72, { label: 'GET, by byte range', dy: -2 });
      A(s, LAY.as, 92, LAY.ac, 92, { label: '1.37 MB', dy: -2 });
      T(s, LAY.cx, 62, 'its copy, scanned with its key', { size: 11 });
      strip(s, LAY.cx, 68, N, 12.5, HIT, step > 1 ? N : head, C.client);
      if (step === 1 && head >= 0 && head < N) R(s, LAY.cx + head * 12.5 - 1, 65, 14.5, 26, 'none', { sw: 2 });
      T(s, LAY.cx, 104, 'pad = Poseidon(point × key, 0); compare 4 bytes', { size: 10, fill: C.mute });
      if (step > 1 || head >= HIT) {
        T(s, LAY.cx, 120, 'match at entry 17 → tree position 17', { size: 11, fill: C.hitS });
        T(s, LAY.cx, 136, '38,053 entries: 0.42 s at 11.1 µs each', { size: 10, fill: C.mute });
      }
    }

    // 2. Read by PIR
    band(s, 2, 152, 128, 'Read the record by PIR');
    T(s, LAY.sx, 190, 'query/commitments: one 98 B record per position', { size: 11 });
    for (let r = 0; r < 5; r++) for (let c = 0; c < 24; c++) R(s, LAY.sx + c * 14, 196 + r * 11, 14, 11, C.server, { stroke: C.serverL, sw: 0.5 });
    T(s, LAY.sx, 268, 'multiplies every cell by each of the 32 requests', { size: 10, fill: C.mute });
    if (step >= 2) {
      A(s, LAY.ac, 200, LAY.as, 200, { label: '32 requests, 1.29 MB', dy: -2 });
      A(s, LAY.as, 236, LAY.ac, 236, { label: '32 answers, 0.18 MB', dy: -2 });
      T(s, LAY.cx, 190, 'the 98-byte record of position 17, decoded from its row:', { size: 11 });
      byteBar(s, LAY.cx, 224, 3.4, 22, [
        [16, 'commitment', C.pir], [1, 'el. 1', C.pir], [32, 'element 2', C.pir], [1, 'el. 3', C.pir], [32, 'element 4', C.pir], [16, 'element 5', C.pir],
      ]);
      T(s, LAY.cx, 272, 'first 16 B of the commitment, then the encrypted coin', { size: 10, fill: C.mute });
    }

    // 3. Decrypt and check
    band(s, 3, 286, 112, 'Decrypt and check');
    T(s, LAY.sx, 330, 'nothing: the wallet makes no call', { size: 11, fill: C.mute });
    if (step >= 3) {
      T(s, LAY.cx, 322, 'coin = record minus pads:', { size: 11 });
      byteBar(s, LAY.cx, 344, 3.4, 22, [[32, 'nonce', C.client], [32, 'token type', C.client], [16, 'value', C.client]]);
      T(s, LAY.cx + 284, 352, 'commitment(coin)', { size: 11 });
      T(s, LAY.cx + 284, 368, 'first 16 B equal? ✓', { size: 11, fill: C.hitS });
      T(s, LAY.cx, 392, 'With the position, this is the coin it can spend. A mismatch drops the entry.', { size: 10, fill: C.mute });
    }

    // 4. Nullifier
    band(s, 4, 404, 148, 'Spent or not');
    T(s, LAY.sx, 442, 'file/nullifiers: the first 7 B of each nullifier', { size: 11 });
    strip(s, LAY.sx, 448, N, 12.5, -1, undefined, C.pub);
    T(s, LAY.sx, 484, 'entry i: bytes 0 to 6 of nullifier i, in chain order', { size: 10, fill: C.mute });
    T(s, LAY.sx, 517, 'query/nullifiers (33 B records, by position): where a coin', { size: 10, fill: C.mute });
    T(s, LAY.sx, 530, 'was spent, record i for entry i. Optional, for a history;', { size: 10, fill: C.mute });
    T(s, LAY.sx, 543, 'not read to sync.', { size: 10, fill: C.mute });
    if (step >= 4) {
      A(s, LAY.ac, 452, LAY.as, 452, { label: 'GET, by byte range', dy: -2 });
      A(s, LAY.as, 472, LAY.ac, 472, { label: '266 KB', dy: -2 });
      T(s, LAY.cx, 442, 'nullifier = f(coin, coin secret key)', { size: 11 });
      T(s, LAY.cx, 462, 'compare its first 7 bytes with every entry', { size: 11 });
      T(s, LAY.cx, 482, 'no match → unspent', { size: 11, fill: C.hitS });
      T(s, LAY.cx, 500, 'one or more matches → spent, with no call: 7 bytes', { size: 11 });
      T(s, LAY.cx, 515, 'match by chance about once in 2^56 per entry and coin', { size: 11 });
      T(s, LAY.cx, 538, 'to be certain: read the record at every matching position', { size: 10, fill: C.mute });
    }
    // 5. The Merkle path, to spend
    band(s, 5, 558, 136, 'Merkle path, to spend');
    T(s, LAY.sx, 596, 'query/paths: a group of 256 commitments, 8,192 B', { size: 11 });
    for (let i = 0; i < 64; i++) R(s, LAY.sx + i * 5.2, 602, 5.2, 16, step >= 5 && i === HIT ? C.hit : C.server, { stroke: C.serverL, sw: 0.4 });
    T(s, LAY.sx, 632, 'group 0: the first 64 of its 256 slots drawn', { size: 10, fill: C.mute });
    T(s, LAY.sx, 654, 'file/paths: the root of every full group, 32 B each', { size: 11 });
    T(s, LAY.sx, 672, 'manifest: root and openRoot at this height', { size: 11 });
    if (step >= 5) {
      A(s, LAY.ac, 606, LAY.as, 606, { label: '32 requests, 1.29 MB', dy: -2 });
      A(s, LAY.as, 626, LAY.ac, 626, { label: '32 answers, 0.36 MB', dy: -2 });
      A(s, LAY.ac, 652, LAY.as, 652, { label: 'GET roots, manifest', dy: -2 });
      A(s, LAY.as, 672, LAY.ac, 672, { label: '4.7 KB, 1.5 KB', dy: -2 });
      T(s, LAY.cx, 596, 'group = ⌊17 / 256⌋ = 0,  slot = 17 mod 256 = 17', { size: 11 });
      T(s, LAY.cx, 614, 'lower 8 siblings: hashed from the group’s 256 commitments', { size: 11 });
      T(s, LAY.cx, 632, 'upper 24 siblings: from the group roots and openRoot', { size: 11 });
      T(s, LAY.cx, 652, 'path of 32 siblings → the manifest’s root? ✓', { size: 11, fill: C.hitS });
      T(s, LAY.cx, 672, 'valid for global_ttl, 14 days; read again before a later spend', { size: 10, fill: C.mute });
    }
    T(s, 880, 16, 'step ' + step + ' of 5', { anchor: 'end', size: 11, fill: C.mute });
    say('f8t', TEXT[step]);
  }

  function stop() { if (timer) { clearInterval(timer); timer = null; } }
  player('f8c', {
    advance() {
      stop();
      step++;
      if (step === 1) {
        head = 0; draw();
        timer = setInterval(() => { head++; if (head >= N) { head = N; stop(); } draw(); }, 110);
        return;
      }
      draw();
    },
    atEnd: () => step >= 5,
    step: () => step, steps: 5,
    reset() { stop(); step = 0; head = -1; draw(); },
    dwell: () => (step === 1 ? N * 110 : 0) + STEP_MS,
  });
  draw();
})();

// ---------------------------------------------------------------- Figure 10
(function () {
  const MAP_N = 30, MAP_HIT = 9;
  const SP_N = 56, START = 6, HITS = [13, 27, 41];
  let step = 0, head = -1, timer = null;
  const TEXT = [
    'Press Play. The wallet starts with its Dust keys.',
    'First coins. The wallet downloads the public map, 4 bytes per first coin, and compares each entry with the start of its Dust public key. Entry 9 matches.',
    'Read. It reads first-coin record 9 by PIR. The record holds what it needs to compute the coin: the Night output’s initial nonce, the initial value, the creation time and the position of the coin’s commitment.',
    'Walk, on the device. From the coin and its secret key the wallet computes the coin’s nullifier and searches the spend file, from the coin’s creation on, for its first 4 bytes. The matching entry gives the declared time, the fee and the new coin’s position: enough to derive the next coin. It repeats until no entry matches. Nothing is sent.',
    'Check. The last coin derived is the current one. The wallet reads the group of 256 commitments holding its position by PIR; the commitment at its slot must be the one it computed. The first coin is checked the same way.',
    'To spend. The same group gives the lower 8 siblings of the coin’s path. A second PIR read, of the generation group of its Night record, gives the second path’s. The upper 24 of each come from the two public files of group roots.',
  ];

  function band(s, i, y, h, title) {
    const on = step === i;
    R(s, 10, y, 880, h, on ? C.on : C.white, { stroke: on ? C.ink : C.line, sw: on ? 2 : 1 });
    T(s, 18, y + 16, i + '. ' + title, { bold: 1, fill: step >= i ? C.ink : C.mute });
  }

  function draw() {
    const s = newSvg('f10', 900, 640);
    T(s, 196, 16, 'Server: only answers', { bold: 1, anchor: 'middle', fill: C.serverS });
    T(s, 696, 16, 'Client: starts every exchange', { bold: 1, anchor: 'middle', fill: C.clientS });
    Ln(s, LAY.mid, 6, LAY.mid, 250, { dash: '4 4', stroke: C.line });

    // 1. The map
    band(s, 1, 24, 96, 'Find first coins in the public map');
    T(s, LAY.sx, 60, 'file/first-coins: 4 B per first coin', { size: 11 });
    for (let i = 0; i < MAP_N; i++) R(s, LAY.sx + i * 11, 66, 11, 20, C.pub, { stroke: C.line, sw: 0.6 });
    T(s, LAY.sx, 102, 'entry i = start of the owner’s Dust public key', { size: 10, fill: C.mute });
    if (step === 0) B(s, LAY.cx, 60, 250, 30, C.client, ['The wallet: its Dust keys, nothing else'], { size: 11 });
    if (step >= 1) {
      A(s, LAY.ac, 70, LAY.as, 70, { label: 'GET, by byte range', dy: -2 });
      A(s, LAY.as, 90, LAY.ac, 90, { label: '41.6 KB', dy: -2 });
      T(s, LAY.cx, 60, 'its copy, compared with its key', { size: 11 });
      for (let i = 0; i < MAP_N; i++) R(s, LAY.cx + i * 11, 66, 11, 20, i === MAP_HIT ? C.hit : C.client, { stroke: C.line, sw: 0.6 });
      T(s, LAY.cx, 102, 'match at entry 9 → first-coin record 9', { size: 11, fill: C.hitS });
    }

    // 2. The record
    band(s, 2, 126, 122, 'Read the first-coin record by PIR');
    T(s, LAY.sx, 162, 'query/first-coins: one 64 B record per first coin', { size: 11 });
    for (let r = 0; r < 4; r++) for (let c = 0; c < 24; c++) R(s, LAY.sx + c * 14, 168 + r * 11, 14, 11, C.server, { stroke: C.serverL, sw: 0.5 });
    if (step >= 2) {
      A(s, LAY.ac, 176, LAY.as, 176, { label: '32 requests, 1.29 MB', dy: -2 });
      A(s, LAY.as, 206, LAY.ac, 206, { label: '32 answers, 0.18 MB', dy: -2 });
      T(s, LAY.cx, 162, 'the 64-byte record:', { size: 11 });
      byteBar(s, LAY.cx, 200, 5.2, 22, [
        [32, 'Night initial nonce', C.pir], [12, 'initial value', C.pir], [4, 'created', C.pir], [4, 'position', C.pir], [8, 'Night value', C.pir], [4, 'Night spent', C.pir],
      ], 45);
    }

    // 3. The walk (client only, full width)
    band(s, 3, 254, 160, 'Walk the chain through the spend file, on the device');
    const sx = 22, sw = 15, sy = 322;
    T(s, sx, 290, 'file/spends: about 9 B per Dust spend (8.4 MB), downloaded like any public file. Entry: 4 B of the spent coin’s nullifier, declared time, fee, new position.', { size: 10, fill: C.mute });
    for (let i = 0; i < SP_N; i++) {
      const done = step > 3 || (step === 3 && i <= head);
      const isHit = HITS.includes(i) && done;
      R(s, sx + i * sw, sy, sw, 22, isHit ? C.hit : i < START ? C.dim : done && i >= START ? C.client : C.pub, { stroke: C.line, sw: 0.6 });
    }
    T(s, sx + START * sw, sy - 6, '↓ coin 0 was created here: search from this entry on', { size: 10, fill: C.mute });
    if (step >= 3) {
      if (step === 3 && head >= START && head < SP_N) R(s, sx + head * sw - 1, sy - 3, sw + 2, 28, 'none', { sw: 2 });
      const reached = step > 3 ? HITS.length : HITS.filter((h) => h <= head).length;
      let px = sx + START * sw;
      for (let k = 0; k <= reached; k++) {
        const at = k === 0 ? START : HITS[k - 1];
        const cx = sx + at * sw + sw / 2;
        B(s, cx - 26, sy + 36, 52, 20, k === reached && (step > 3 || head >= SP_N) ? C.hit : C.client, ['coin ' + k], { size: 10 });
        if (k > 0) {
          Ln(s, cx, sy + 22, cx, sy + 36);
          A(s, px + 28, sy + 46, cx - 28, sy + 46, { sw: 0.9 });
        }
        px = cx;
      }
      const finished = step > 3 || head >= SP_N;
      T(s, sx, sy + 78, finished
        ? 'No entry matches coin 3’s nullifier: coin 3 is the current coin. Three spends were found and no call was made.'
        : 'searching for the first 4 bytes of coin ' + reached + '’s nullifier…', { size: 11, fill: finished ? C.hitS : C.ink });
    }

    // 4. The check
    Ln(s, LAY.mid, 420, LAY.mid, 636, { dash: '4 4', stroke: C.line });
    band(s, 4, 420, 110, 'Check the last coin by PIR');
    T(s, LAY.sx, 456, 'query/paths: a group of 256 Dust commitments, 8,192 B', { size: 11 });
    for (let i = 0; i < 64; i++) R(s, LAY.sx + i * 5.2, 464, 5.2, 16, step >= 4 && i === 47 ? C.hit : C.server, { stroke: C.serverL, sw: 0.4 });
    T(s, LAY.sx, 496, 'the group’s 256 slots (64 drawn); zeros where not yet filled', { size: 10, fill: C.mute });
    if (step >= 4) {
      A(s, LAY.ac, 464, LAY.as, 464, { label: 'one call', dy: -2 });
      A(s, LAY.as, 484, LAY.ac, 484, { label: 'its answers', dy: -2 });
      T(s, LAY.cx, 456, 'group = ⌊position / 256⌋,  slot = position mod 256', { size: 11 });
      T(s, LAY.cx, 476, 'commitment at the slot = the one it computed ✓', { size: 11, fill: C.hitS });
      T(s, LAY.cx, 496, 'A coin derived from a false match fails here and is dropped.', { size: 10, fill: C.mute });
    }

    // 5. To spend
    band(s, 5, 536, 98, 'To spend: two paths');
    T(s, LAY.sx, 572, 'query/generation-paths: a group of 256 generation leaf hashes', { size: 11 });
    T(s, LAY.sx, 590, 'file/paths, file/generation-paths: group roots, 32 B each', { size: 11 });
    T(s, LAY.sx, 608, 'manifest: root and openRoot of both trees', { size: 11 });
    if (step >= 5) {
      A(s, LAY.ac, 562, LAY.as, 562, { label: 'one call', dy: -2 });
      A(s, LAY.as, 582, LAY.ac, 582, { label: 'its answers', dy: -2 });
      T(s, LAY.cx, 572, 'commitment path: lower 8 from the group already read', { size: 11 });
      T(s, LAY.cx, 590, 'generation path: lower 8 from its generation group', { size: 11 });
      T(s, LAY.cx, 608, 'upper 24 of each from the public group roots', { size: 11 });
      T(s, LAY.cx, 626, 'both checked against the roots in force at the declared time', { size: 10, fill: C.mute });
    }
    T(s, 880, 16, 'step ' + step + ' of 5', { anchor: 'end', size: 11, fill: C.mute });
    say('f10t', TEXT[step]);
  }

  function stop() { if (timer) { clearInterval(timer); timer = null; } }
  player('f10c', {
    advance() {
      stop();
      step++;
      if (step === 3) {
        head = START; draw();
        timer = setInterval(() => { head++; if (head >= SP_N) { head = SP_N; stop(); } draw(); }, 90);
        return;
      }
      draw();
    },
    atEnd: () => step >= 5,
    step: () => step, steps: 5,
    reset() { stop(); step = 0; head = -1; draw(); },
    dwell: () => (step === 3 ? (SP_N - START) * 90 : 0) + STEP_MS,
  });
  draw();
})();
