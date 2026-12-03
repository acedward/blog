'use strict';
// Figures 1 to 3: overview, cost in bytes, the two parts.

// ---------------------------------------------------------------- Figure 1
(function () {
  const s = newSvg('f1', 900, 290);
  // A line that starts a list ("Holds", "Sees") is a quiet label; the lines under it are the list.
  function box(x, fill, titleFill, title, lines) {
    R(s, x, 20, 270, 260, fill);
    T(s, x + 16, 46, title, { bold: 1, size: 14, fill: titleFill });
    lines.forEach((l, i) => { if (l) T(s, x + 16, 72 + i * 16, l, { size: 12, fill: /^[•\s]/.test(l) ? C.ink : C.mute }); });
  }
  box(10, C.server, C.serverS, 'UmbraDB server', [
    'Holds',
    '• public chain data only: files and',
    '  PIR-Tables built from finalized blocks',
    '• no key, no state per wallet',
    '',
    'Sees',
    '• byte ranges of public files',
    '• calls: 32 requests, or fewer',
    '• the height each call names',
    '',
    'Does not see',
    '• a key, or which row was read',
  ]);
  A(s, 284, 150, 311, 150, { both: 1 });
  box(315, C.neutral, C.ink, 'Network', [
    'Sees',
    '• the wallet’s IP address',
    '• when it calls, and how often',
    '• how many bytes move',
    '',
    'Does not see',
    '• which record a request reads',
    '• how many of a call’s 32',
    '  requests were real',
  ]);
  A(s, 589, 150, 616, 150, { both: 1 });
  box(620, C.client, C.clientS, 'Wallet (client)', [
    'Holds',
    '• the seed and every key',
    '• its coins and their positions',
    '• which records it wants',
    '',
    'Does on the device',
    '• searches the public files',
    '• builds each request under a',
    '  secret made for that request',
    '• decodes and checks the answers',
  ]);
})();

// ---------------------------------------------------------------- Figure 2
// Two charts on one log scale. A compares one job (reading one 98-byte record) by PIR with the same read made
// without privacy, which the design never does: that bar is a baseline, drawn white and dashed. B lists the public
// files and masks the design itself has a wallet download; they are not A's baseline.
(function () {
  const OPEN = 98, REQ = 40228 + 5700, CALL = 32 * REQ;
  const times = (v) => {
    const m = v / OPEN;
    return nf(m < 1000 ? Math.round(m) : Number(m.toPrecision(2))) + ' × the plain read';
  };
  const groups = [
    ['A. One private read, against the same read without privacy', [
      ['Without privacy (comparison)', OPEN, C.white, 'a plain request for the record; not in this design', '4 3'],
      ['A single-request call', REQ, C.pir, times(REQ) + ' (40,228/5,700 B, Up/Down)'],
      ['A call (32 requests)', CALL, C.pir, times(CALL) + ' (1.29/0.18 MB, Up/Down)'],
    ]],
    ['B. Also downloaded in this design: its public files and masks', [
      ['Masks of one column block', 14848, C.pub, 'once per PIR-Table state'],
      ['Commitments file', 38053 * 36, C.pub, '38,053 outputs × 36 B'],
    ]],
  ];
  const x0 = 230, w = 400, rh = 28, headH = 46, gap = 20;
  const lo = 1, hi = 9; // 10 B to 1 GB
  const X = (v) => x0 + ((Math.log10(v) - lo) / (hi - lo)) * w;
  const ticks = ['10 B', '100 B', '1 KB', '10 KB', '100 KB', '1 MB', '10 MB', '100 MB', '1 GB'];
  const total = groups.reduce((a, g) => a + headH + g[1].length * rh, 0) + gap * (groups.length - 1);
  const s = newSvg('f2', 900, total + 34);
  let y = 0;
  for (const [title, rows] of groups) {
    T(s, 10, y + 16, title, { bold: 1, size: 12 });
    const top = y + headH;
    ticks.forEach((l, i) => {
      const tx = x0 + (i / (hi - lo)) * w;
      Ln(s, tx, top - 6, tx, top + rows.length * rh, { stroke: C.faint });
      T(s, tx, top - 10, l, { anchor: 'middle', size: 10, fill: C.mute });
    });
    rows.forEach(([label, v, fill, note, dash], i) => {
      const ry = top + i * rh;
      T(s, x0 - 8, ry + 17, label, { anchor: 'end', size: 12 });
      R(s, x0, ry + 5, X(v) - x0, rh - 12, fill, { dash: dash || '' });
      const val = T(s, X(v) + 6, ry + 17, fmtB(v), { size: 11, bold: 1 });
      if (note) T(s, X(v) + 6 + val.getBBox().width + 6, ry + 17, note, { size: 11 });
    });
    y = top + rows.length * rh + gap;
  }
  legend(s, 10, y + 4, [[C.white, 'comparison only: a read without privacy', '4 3'], [C.pir, 'private read, by PIR'], [C.pub, 'public file or masks of this design: the same bytes for every wallet']]);
})();

// ---------------------------------------------------------------- Figure 3
// Server on the left, client on the right, a dashed line between them. On the server the chain's events (block,
// transactions, events) feed the file and the table of one name at the same height.
(function () {
  const H = 492, MID = 450;
  const s = newSvg('f3', 900, H);
  T(s, 225, 16, 'Server', { bold: 1, anchor: 'middle', fill: C.serverS });
  T(s, 675, 16, 'Client', { bold: 1, anchor: 'middle', fill: C.clientS });
  Ln(s, MID, 6, MID, H - 6, { dash: '4 4', stroke: C.line });

  // The events, as a tree: a block, its transactions, their events.
  T(s, 40, 36, 'Chain events of finalized blocks, stored by the core', { bold: 1 });
  const node = (x, y, w, label, fill) => B(s, x, y, w, 20, fill, [label], { size: 11 });
  node(145, 46, 110, 'block h', C.white);
  node(69, 80, 110, 'transaction 0', C.white);
  node(222, 80, 110, 'transaction 1', C.white);
  node(40, 114, 80, 'output 16', C.pub);
  node(128, 114, 80, 'output 17', C.hit);
  node(237, 114, 80, 'output 18', C.pub);
  for (const [x1, y1, x2, y2] of [[200, 66, 124, 80], [200, 66, 277, 80], [124, 100, 80, 114], [124, 100, 168, 114], [277, 100, 277, 114]]) Ln(s, x1, y1, x2, y2, { stroke: C.lineS });
  TL(s, 344, 86, ['other events feed', 'the other names', '(nullifiers, Dust)'], { size: 10, fill: C.mute, lh: 13 });

  // One trunk from the events to the file and to the table.
  const fy = 216, tx = 40, ty = 316;
  for (const x of [80, 168, 277]) Ln(s, x, 134, x, 142);
  Ln(s, 16, 142, 277, 142);
  Ln(s, 16, 142, 16, ty + 72);
  A(s, 16, fy + 11, 38, fy + 11);
  A(s, 16, ty + 72, 38, ty + 72);
  TL(s, 40, 158, ['Each output event adds one entry to the file and one record', 'to the PIR-Table, at the same block height.'], { size: 10.5, fill: C.mute, lh: 13 });

  // The public file.
  T(s, 40, 190, 'Public file  file/commitments (module)', { bold: 1 });
  const n = 30, cw = 10;
  for (let i = 0; i < n; i++) R(s, 40 + i * cw, fy, cw, 22, i === 17 ? C.hit : C.pub);
  // Date marks: the date map points at the first entry of each day. The days are examples.
  for (const [entry, date] of [[0, 'day 1'], [11, 'day 2'], [23, 'day 3']]) {
    const mx = 40 + entry * cw;
    Ln(s, mx, fy - 16, mx, fy + 26, { stroke: C.warnS });
    T(s, mx + 3, fy - 7, date, { size: 9, fill: C.warnS });
  }
  TL(s, 40, 256, ['entry 0, 1, 2, … in chain order; grows at the end;', 'every wallet downloads the same bytes'], { size: 10.5, fill: C.mute, lh: 13 });
  T(s, 40, 284, 'date marks: file/date-map points at the first entry of each day', { size: 10.5, fill: C.warnS });

  A(s, 40 + n * cw + 6, fy + 11, 556, fy + 11);
  T(s, 458, fy + 6, 'download by range', { size: 10 });

  R(s, 560, fy - 28, 320, 76, C.client);
  T(s, 572, fy - 8, 'Search on the device', { bold: 1 });
  TL(s, 572, fy + 12, [
    'Tries every entry with its key. Entry 17 is its own.',
    'The server does not see the search or its result.',
  ], { size: 11, lh: 17 });

  // The PIR table.
  T(s, 40, 306, 'PIR-Table  query/commitments (module)', { bold: 1 });
  const rows = 9, cols = 12, tw = 20, th = 16;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) R(s, tx + c * tw, ty + r * th, tw, th, C.server, { stroke: C.serverL });
  T(s, tx, ty + rows * th + 16, 'in memory; every cell is used for every request', { size: 10.5, fill: C.mute });

  // The request leaves the search box; the answer arrives at the decode box.
  const te = tx + cols * tw + 6;
  Ln(s, 590, fy + 48, 590, ty + 18);
  A(s, 590, ty + 18, te, ty + 18);
  T(s, 366, ty - 1, 'request for key 17:', { anchor: 'middle', size: 11 });
  T(s, 366, ty + 13, 'an encrypted row selector', { anchor: 'middle', size: 11 });
  A(s, te, ty + 88, 556, ty + 88);
  T(s, 366, ty + 80, 'answer: one row, encrypted', { anchor: 'middle', size: 11 });

  R(s, 560, ty + 56, 320, 66, C.pir);
  TL(s, 572, ty + 78, [
    'Decodes the row and keeps record 17.',
    'The server computed over all rows and cannot',
    'tell which one was read.',
  ], { size: 11, lh: 16 });
  buildUp('f3'); // Play draws this figure again piece by piece
})();

// ---------------------------------------------------------------- Figure 3b
// The two sync modules as blocks, their submodules inside, and in each submodule the files and tables it gives.
(function () {
  const F = 'File', P = 'PIR-Table';
  const MODS = [
    ['mod-shielded', [
      ['mod-shielded-commitments', [
        [F, 'commitments', '36 B per output: the ciphertext’s point and 4 bytes of its first element'],
      ]],
      ['mod-shielded-outputs', [
        [P, 'commitments', '98 B per output: 16 bytes of the commitment and the encrypted coin. Row by tree position'],
      ]],
      ['mod-shielded-nullifiers', [
        [F, 'nullifiers', '7 B: the first 7 bytes of each nullifier'],
        [P, 'nullifiers', '33 B: the rest of the nullifier, height, transaction index. Optional: for a history, not to sync'],
      ]],
      ['mod-shielded-paths', [
        [F, 'paths', '32 B: the root of each full group of 256 commitments'],
        [P, 'paths', '8,192 B: a group’s 256 commitments. Row by position / 256'],
      ]],
    ]],
    ['mod-dust', [
      ['mod-dust-spends', [
        [F, 'spends', 'About 9 B per Dust spend, in chunks of 4,096'],
        [F, 'spends-chunks', '8 B per chunk: where it starts'],
      ]],
      ['mod-dust-first-coins', [
        [F, 'first-coins', '4 B: the start of the owner’s Dust public key'],
        [P, 'first-coins', '64 B: the first coin’s record. Row by map index'],
        [F, 'first-coins-changes', '8 B per record changed in place'],
      ]],
      ['mod-dust-paths', [
        [F, 'paths', '32 B per full group of 256 Dust commitments'],
        [P, 'paths', '8,192 B: a group’s 256 Dust commitments. Row by position / 256'],
      ]],
      ['mod-dust-generation-paths', [
        [F, 'generation-paths', '32 B per group of 256 generation records'],
        [P, 'generation-paths', '8,192 B: a group’s 256 generation leaf hashes. Row by index / 256'],
      ]],
    ]],
  ];
  const wrap = (str, max) => {
    const out = [];
    let line = '';
    for (const w of str.split(' ')) {
      if (line && (line + ' ' + w).length > max) { out.push(line); line = w; } else line = line ? line + ' ' + w : w;
    }
    if (line) out.push(line);
    return out;
  };
  const OX = 4, OW = 892, OT = 32; // the outer box, UmbraDB, and the height of its title
  const MX = 16, MW = 868, SW = 208, SG = 6, IW = SW - 12, LH = 12, HEAD = 58, MAXC = 34;
  const itemH = (lines) => 22 + lines.length * LH + 4;
  const laid = MODS.map(([name, subs]) => {
    const s2 = subs.map(([sn, items]) => {
      const its = items.map(([kind, n, d]) => { const lines = wrap(d, MAXC); return { kind, n, lines, h: itemH(lines) }; });
      return { sn, its, h: 26 + its.reduce((a, it) => a + it.h + 6, 0) };
    });
    const subH = Math.max(...s2.map((x) => x.h));
    return { name, s2, subH, h: HEAD + subH + 8 };
  });
  const outerH = OT + laid.reduce((a, m) => a + m.h, 0) + 14 * (laid.length - 1) + 12;
  const s = newSvg('f3b', 900, 4 + outerH + 30);
  R(s, OX, 4, OW, outerH, C.white);
  T(s, OX + 12, 26, 'UmbraDB', { bold: 1, size: 15 });
  let y = 4 + OT;
  for (const m of laid) {
    R(s, MX, y, MW, m.h, C.server);
    T(s, MX + 10, y + 22, m.name, { bold: 1, size: 14 });
    T(s, MX + 10, y + 40, 'sync module: serves the manifest, the files, the calls and masks, and the topic', { size: 10.5, fill: C.mute });
    R(s, MX + MW - 290, y + 8, 282, 42, C.file);
    T(s, MX + MW - 282, y + 24, 'File: date-map', { bold: 1, size: 10.5 });
    T(s, MX + MW - 282, y + 40, 'A start time, then one pointer pair per day', { size: 10 });
    m.s2.forEach((sub, i) => {
      const x = MX + 8 + i * (SW + SG), sy = y + HEAD;
      R(s, x, sy, SW, m.subH, C.white);
      T(s, x + 6, sy + 17, sub.sn, { bold: 1, size: 11 });
      let iy = sy + 26;
      for (const it of sub.its) {
        R(s, x + 6, iy, IW, it.h, it.kind === F ? C.file : C.table);
        T(s, x + 12, iy + 15, it.kind + ': ' + it.n, { bold: 1, size: 10.5 });
        TL(s, x + 12, iy + 30, it.lines, { size: 10, lh: LH });
        iy += it.h + 6;
      }
    });
    y += m.h + 14;
  }
  legend(s, OX, 4 + outerH + 20, [[C.server, 'sync module'], [C.white, 'submodule'], [C.file, 'public file: the same bytes for every wallet'], [C.table, 'PIR-Table: one record read privately']]);
})();
