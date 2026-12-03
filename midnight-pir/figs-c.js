'use strict';
// Figures 12 to 15: code organisation, server benchmarks (13), client benchmarks (14), security (15, drawn first here).

// ---------------------------------------------------------------- Figure 12
(function () {
  const s = newSvg('f12', 900, 440);
  const tag = (y, text) => T(s, 10, y, text, { bold: 1, size: 12 });

  tag(24, 'Core additions (core)');
  const core = [
    ['core-ledger-state', 'stores each shielded', 'output’s ciphertext'],
    ['binary query routes', 'POST bytes, answer bytes,', 'a size limit per route'],
    ['core-dust-generations', 'core-dust-spends', 'Dust fields, as values'],
    ['core-ledger-parameters', 'global_ttl and the', 'Dust parameters by height'],
    ['topics', 'one WebSocket message', 'per committed height'],
  ];
  core.forEach((l, i) => B(s, 10 + i * 177, 34, 170, 58, C.neutral, l, { bold: 1, size: 11 }));

  tag(128, 'Sync modules and their submodules (module)');
  const mods = [
    ['mod-shielded', 10, [
      ['-commitments', 'file: 36 B', 'per output'], ['-outputs', 'PIR: the coin', 'by position'],
      ['-nullifiers', 'file: 7 B; PIR:', 'where spent'], ['-paths', 'PIR: group', 'of 256'],
    ]],
    ['mod-dust', 455, [
      ['-spends', 'file: about 9 B', 'per spend'], ['-first-coins', 'map and', 'PIR record'],
      ['-paths', 'PIR: commitment', 'group'], ['-generation-paths', 'PIR: generation', 'group'],
    ]],
  ];
  for (const [name, x, subs] of mods) {
    R(s, x, 138, 435, 130, C.server);
    T(s, x + 10, 158, name, { bold: 1, size: 13 });
    T(s, x + 110, 158, 'height, generation, manifest, files, rebuild policy', { size: 10.5, fill: C.mute });
    subs.forEach((l, i) => B(s, x + 8 + i * 106, 170, 102, 88, C.white, l, { bold: 1, size: 10.5, lh: 15 }));
  }
  A(s, 340, 136, 340, 94, { label: 'read stored events', dx: 62 });
  A(s, 560, 136, 560, 94, { label: 'read stored events', dx: 62 });

  tag(310, 'Libraries, shared by both modules (library)');
  const libs = [
    ['IPIR+SP', 'the upstream crates with five patches;', 'add-on (wgpu, CPU; CUDA later); WebAssembly client'],
    ['Merkle groups', 'the ledger’s hash, groups of 256,', 'group roots, the open group’s root'],
    ['PIR-Table layer', 'shapes, manifest, public files, following the chain,', 'the 20-height window, calls'],
  ];
  libs.forEach((l, i) => B(s, 10 + i * 295, 320, 288, 62, C.pir, l, { bold: 1, size: 10.5, lh: 15 }));
  A(s, 340, 270, 340, 318, { label: 'use', dx: 16 });
  A(s, 560, 270, 560, 318, { label: 'use', dx: 16 });
  T(s, 10, 412, 'Neither sync module imports the other. A wallet can use either one alone; the two heights can differ.', { size: 11, fill: C.mute });
  T(s, 10, 430, 'No module holds a copy of the chain’s outputs in memory: each submodule builds its view from the stored events.', { size: 11, fill: C.mute });
})();

// ---------------------------------------------------------------- Figure 15
(function () {
  const s = newSvg('f15', 900, 320);
  bars(s, {
    x: 50, y: 50, w: 340, h: 200, max: 160, ticks: 4, unit: 'bits',
    title: 'Cost of the best attack, by cost model',
    groups: [['MATZOV,', 'classical'], ['core-SVP,', 'classical'], ['core-SVP,', 'quantum'], ['quantum,', 'ChaLoy21']],
    series: [{ name: 'bits', fill: C.neutral, values: [136.8, 109.5, 99.4, 96.4] }],
    marks: [{ v: 128, label: '128 bits' }],
  });
  bars(s, {
    x: 470, y: 50, w: 420, h: 200, max: 40, ticks: 4, unit: 'log2',
    title: 'Error in one decoded cell (log2 of the root mean square)',
    groups: [['query', 'error'], ['query', 'rounding'], ['key', 'error'], ['dropped', 'bits'], ['floor', 'division'], ['mask', 'rounding'], ['answer', 'rounding'], ['total']],
    series: [{ name: 'log2', fill: C.neutral, values: [23.1, 25.5, 31.4, 27.9, 12.7, 31.9, 30.2, 32.2] }],
    marks: [{ v: 37, label: 'decoding limit 2^37' }],
  });
  T(s, 50, 306, 'n = 2,048, q = 2^54, secret and error with standard deviation 6.4. A new secret per request, so samples do not accumulate.', { size: 11, fill: C.mute });
})();

// ---------------------------------------------------------------- Figure 13
(function () {
  const s = newSvg('f13', 900, 832);
  bars(s, {
    x: 50, y: 50, w: 440, h: 200, max: 160, ticks: 4, unit: 'ms',
    title: 'Answering a call, by PIR-Table shape',
    groups: [['2,048 ×', '2,048'], ['6,144 ×', '28,672'], ['14,336 ×', '34,816'], ['32,768 ×', '32,768']],
    series: [
      { name: 'Ryzen 7 2700X, RTX 2060', fill: C.server, values: [15.5, 56.6, 88.5, 144.6], inner: [1.6, 34.4, 64.0, 109.7] },
      { name: 'Apple M4 Max', fill: C.client, values: [16.0, 45.8, 76.1, 123.2], inner: [1.5, 27.5, 53.9, 94.5] },
      { name: 'Ryzen 7 7700X, RTX 4090', fill: C.hit, values: [13.1, 20.5, 29.2, null], inner: [0.3, 5.7, 13.4, null] },
    ],
    legendY: 300,
  });
  T(s, 50, 320, 'Darker part: the GPU’s own time; the rest is the CPU. n/a: did not fit in the 3 GiB free on that card.', { size: 10.5, fill: C.mute });
  bars(s, {
    x: 570, y: 50, w: 320, h: 200, max: 2.5, ticks: 5, unit: 's',
    title: 'One chain block’s work (6 s between blocks)',
    fmt: (v) => (Math.round(v * 100) / 100).toString(),
    groups: [['CPU', 'Ryzen 7', '2700X'], ['CPU', 'Apple', 'M4 Max'], ['CPU', 'Ryzen 7', '7700X'], ['GPU', 'RTX 2060'], ['GPU', 'RTX 4090']],
    series: [{ name: 's', fill: C.server, values: [1.94, 0.54, 1.43, 0.28, 0.36] }],
    marks: [{ v: 1, label: 'budget 1 s' }],
  });
  T(s, 570, 306, 'Benchmark. CPU: blocks compiled with the faster', { size: 10.5, fill: C.mute });
  T(s, 570, 320, 'compile patch. GPU: blocks built on the GPU.', { size: 10.5, fill: C.mute });

  // Calls a day, calculated: the benchmark's calls of 32 a second (calls arriving without a pause) × 86,400 s.
  // One chart for each size, each on its own scale.
  const perDay = (perSecond) => perSecond.map((v) => (v * 86400) / 1e6);
  const machines = [['RTX 2060', 'WebGPU'], ['RTX 2060', 'CUDA'], ['Apple M4 Max', 'CPU only'], ['Apple M4 Max', 'WebGPU'], ['Apple M4 Max', 'Metal'], ['RTX 4090', 'WebGPU'], ['RTX 4090', 'CUDA']];
  const day = (y, max, size, fill, perSecond) => bars(s, {
    x: 50, y, w: 840, h: 140, max, ticks: 4, unit: 'million',
    title: 'Calls a day one PIR-Table can answer, in millions: a PIR-Table for ' + size + ' outputs',
    fmt: (v) => (Math.round(v * 10) / 10).toString(),
    groups: machines,
    series: [{ name: size, fill, values: perDay(perSecond) }],
  });
  day(396, 64, '1 million', C.server, [63.5, 147, 12.6, 71.5, 145, 235, 695]);
  day(614, 16, '10 million', C.serverHi, [13.3, 27.0, 2.6, 16.8, 26.6, 67.9, 160]);
  T(s, 50, 806, 'Calculated from the benchmark: the calls a second it reached with calls arriving without a pause, × 86,400 s. One call is 32 requests.', { size: 10.5, fill: C.mute });
  T(s, 50, 820, 'For scale: in figure 11 a wallet’s first sync makes three calls and a transfer two, each to another PIR-Table.', { size: 10.5, fill: C.mute });
})();

// ---------------------------------------------------------------- Figure 14
(function () {
  const s = newSvg('f14', 900, 330);
  bars(s, {
    x: 50, y: 50, w: 440, h: 200, max: 35, ticks: 7, unit: 'ms',
    title: 'Building one request, by PIR-Table shape',
    groups: [['2,048 ×', '2,048'], ['8,192 ×', '4,096'], ['32,768 ×', '2,048']],
    series: [
      { name: 'iOS simulator', fill: C.client, values: [4.5, 7.7, 19.1] },
      { name: 'Android emulator', fill: C.hit, values: [6.2, 9.3, 26.1] },
      { name: 'Browser, wasm', fill: C.server, values: [7.3, 12.1, 30.3] },
      { name: 'Node, wasm', fill: C.pir, values: [7.4, 12.4, 30.7] },
      { name: 'macOS, native', fill: C.neutral, values: [5.7, 7.5, 18.9] },
    ],
    legendY: 300,
  });
  T(s, 50, 320, 'The request grows with the rows (49 bits each), so the row count sets the time.', { size: 10.5, fill: C.mute });

  // A call and its refusals.
  T(s, 590, 28, 'A call and its refusals', { bold: 1 });
  B(s, 590, 44, 186, 30, C.client, ['GET manifest']);
  B(s, 590, 96, 186, 30, C.client, ['GET masks of changed blocks']);
  B(s, 590, 148, 186, 30, C.pir, ['POST call at height h']);
  B(s, 590, 212, 186, 34, C.hit, ['200: decode, then check', 'what was decoded'], { size: 11 });
  A(s, 685, 74, 685, 94);
  A(s, 685, 126, 685, 146);
  A(s, 685, 178, 685, 210);
  B(s, 796, 138, 98, 52, C.warn, ['410 height-gone', '409 height-ahead', '410 file-changed'], { size: 10 });
  A(s, 776, 163, 794, 163);
  Ln(s, 845, 138, 845, 59);
  A(s, 845, 59, 778, 59);
  TL(s, 796, 206, ['the refusal\u2019s body', 'names the manifest', 'to read next'], { size: 10, fill: C.mute, lh: 12 });
})();
