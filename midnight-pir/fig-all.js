'use strict';
// Figure 11: one wallet from a first sync to a spend, as a sequence. Play shows the order in time: the shielded and
// the Dust first sync run in parallel, live starts when both are done, then the transfer. Sizes are calculated from the formats:
//   request = 36 + 27,648 + rows * 49 / 8 bytes;  answer = 68 + cols * 22 / 8 bytes;  masks = 14,848 bytes a column block
(function () {
  const request = (rows) => 36 + 27648 + (rows * 49) / 8;
  const answer = (cols) => 68 + (cols * 22) / 8;
  const MASKS = 14848;
  const OUTPUTS = 38053, SPENDS_BYTES = 8.4e6, SPEND_CHUNKS = 226, FIRST = 10410, DUST_LEAVES = 933567;

  const steps = [
    { sec: 'Shielded tokens: first sync', key: 'shielded', note: 'in parallel with the Dust sync' },
    { t: 'down', label: 'manifest of mod-shielded, file/date-map', bytes: 2100, approx: 1 },
    { t: 'down', label: 'file/commitments from its date; here all 38,053 entries', bytes: OUTPUTS * 36 },
    { t: 'client', label: 'scans 38,053 entries with its key: 0.42 s' },
    { t: 'down', label: 'masks of commitments: 1 column block', bytes: MASKS },
    { t: 'call', label: 'query/commitments: its matches, one call', up: 32 * request(2048), down: 32 * answer(2048), server: '0.3 ms of GPU' },
    { t: 'client', label: 'decrypts each coin, recomputes its commitment, derives its nullifier' },
    { t: 'down', label: 'file/nullifiers: 7 B per nullifier', bytes: OUTPUTS * 7 },
    { t: 'client', label: 'keeps every entry matching 7 bytes of a coin’s nullifier: a spend, no call' },

    { sec: 'Dust: first sync', key: 'dust', note: 'in parallel with the shielded sync' },
    { t: 'down', label: 'manifest of mod-dust, file/date-map', bytes: 2100, approx: 1 },
    { t: 'down', label: 'file/first-coins: 4 B per first coin', bytes: FIRST * 4 },
    { t: 'client', label: 'compares each entry with the start of its Dust public key' },
    { t: 'down', label: 'masks of first-coins: 1 column block', bytes: MASKS },
    { t: 'call', label: 'query/first-coins: its first coins, one call', up: 32 * request(2048), down: 32 * answer(2048), server: '0.3 ms of GPU' },
    { t: 'down', label: 'file/spends-chunks and file/spends', bytes: SPEND_CHUNKS * 8 + SPENDS_BYTES, approx: 1 },
    { t: 'client', label: 'walks each chain through the spend file' },
    { t: 'down', label: 'masks of paths: 2 column blocks', bytes: 2 * MASKS },
    { t: 'call', label: 'query/paths: the group of each chain’s last coin', up: 32 * request(12288), down: 32 * answer(4096), server: 'every cell × 32 requests' },
    { t: 'client', label: 'compares each group’s slot with the commitment it computed' },

    { sec: 'Live, while connected', key: 'live', note: 'starts when both first syncs are done' },
    { t: 'push', label: 'WebSocket, each height: 43 B per output with its nullifier, 9 B per Dust spend' },
    { t: 'client', label: 'compares the new entries with its keys; a match is one call' },

    { sec: 'A shielded transfer, its fee paid in Dust', key: 'spend' },
    { t: 'down', label: 'both manifests: roots, open roots, globalTtl', bytes: 3000, approx: 1 },
    { t: 'down', label: 'file/paths of mod-shielded: 148 group roots', bytes: Math.floor(OUTPUTS / 256) * 32 },
    { t: 'down', label: 'masks of paths: 2 column blocks', bytes: 2 * MASKS },
    { t: 'call', label: 'query/paths of mod-shielded: the coin’s group of 256', up: 32 * request(2048), down: 32 * answer(4096), server: 'every cell × 32 requests' },
    { t: 'down', label: 'file/paths, file/generation-paths of mod-dust: 3,646 + 40 roots', bytes: (Math.floor(DUST_LEAVES / 256) + Math.floor(FIRST / 256)) * 32 },
    { t: 'down', label: 'masks of generation-paths: 2 column blocks', bytes: 2 * MASKS },
    { t: 'call', label: 'query/generation-paths: the Night record’s group', up: 32 * request(2048), down: 32 * answer(4096), server: 'every cell × 32 requests' },
    { t: 'client', label: 'builds each path: lower 8 hashed, upper 24 computed, root checked' },
    { t: 'client', label: 'proves and submits within global_ttl (14 days) of the paths’ height' },
  ];

  const rowH = { sec: 34, down: 26, call: 46, client: 26, push: 26 };
  const H = 44 + steps.reduce((a, st) => a + rowH[st.sec ? 'sec' : st.t], 0) + 10;
  const s = newSvg('f11', 900, H);
  const sx = 190, cx = 680; // server lifeline on the left, client on the right
  B(s, cx - 70, 6, 140, 26, C.client, ['Client (wallet)'], { bold: 1 });
  B(s, sx - 70, 6, 140, 26, C.server, ['Server (UmbraDB)'], { bold: 1 });
  Ln(s, cx, 32, cx, H - 6, { stroke: C.clientS, sw: 2 });
  Ln(s, sx, 32, sx, H - 6, { stroke: C.serverS, sw: 2 });

  // Every section title and every row is its own group, so the figure can show them in the order they happen.
  const totals = {}, heads = {}, rows = {};
  let cur = null, y = 44;
  for (const st of steps) {
    const g = sv('g', {}, s);
    g.style.transition = STILL ? 'none' : 'opacity 320ms ease';
    if (st.sec) {
      cur = st.key; totals[cur] = { title: st.sec, down: 0, up: 0 };
      heads[cur] = g; rows[cur] = [];
      R(g, 10, y + 6, 880, 22, C.dim, { stroke: C.line });
      T(g, 18, y + 22, st.sec, { bold: 1 });
      if (st.note) T(g, 882, y + 22, st.note, { size: 11, fill: C.mute, anchor: 'end' });
      y += rowH.sec;
      continue;
    }
    rows[cur].push(g);
    const mid = (cx + sx) / 2;
    if (st.t === 'down') {
      totals[cur].down += st.bytes;
      A(s, sx, y + 18, cx, y + 18, { stroke: C.lineS, parent: g });
      T(g, sx + 12, y + 13, st.label, { size: 11 });
      T(g, cx + 10, y + 22, (st.approx ? 'about ' : '') + fmtB(st.bytes) + ' down', { size: 11 });
    } else if (st.t === 'call') {
      totals[cur].up += st.up; totals[cur].down += st.down;
      R(g, sx + 4, y + 2, cx - sx - 8, 40, C.pir, { stroke: 'none', opacity: 0.55 });
      A(s, cx, y + 18, sx, y + 18, { stroke: C.pirS, parent: g });
      A(s, sx, y + 36, cx, y + 36, { stroke: C.pirS, parent: g });
      T(g, sx + 12, y + 13, 'POST ' + st.label, { size: 11 });
      T(g, mid, y + 31, '32 answers', { size: 10, anchor: 'middle', fill: C.mute });
      T(g, cx + 10, y + 16, fmtB(st.up) + ' up, ' + fmtB(st.down) + ' down', { size: 11 });
      T(g, sx - 10, y + 22, st.server, { size: 10, fill: C.mute, anchor: 'end' });
    } else if (st.t === 'push') {
      A(s, sx, y + 18, cx, y + 18, { stroke: C.lineS, dash: '5 3', parent: g });
      T(g, sx + 12, y + 13, st.label, { size: 10.5 });
    } else {
      R(g, cx - 8, y + 4, 16, 18, C.client);
      T(g, cx - 14, y + 17, 'on the device: ' + st.label, { size: 11, fill: C.clientS, anchor: 'end' });
    }
    y += rowH[st.t];
  }

  // The order in time, one frame per tick: row i of the shielded sync and row i of the Dust sync together, then
  // the live rows, then the transfer's. An empty frame is a short wait between two parts.
  const frames = [], startsAt = { shielded: 0, dust: 0 };
  for (let i = 0; i < Math.max(rows.shielded.length, rows.dust.length); i++) frames.push([rows.shielded[i], rows.dust[i]].filter(Boolean));
  for (const k of ['live', 'spend']) {
    frames.push([]);
    startsAt[k] = frames.length;
    for (const g of rows[k]) frames.push([g]);
  }
  let n = frames.length, timer = null; // frames shown; at rest, all of them
  function show() {
    frames.forEach((f, i) => f.forEach((g) => { g.style.opacity = i < n ? '1' : '0'; }));
    for (const k in heads) heads[k].style.opacity = n > startsAt[k] ? '1' : '0.4';
  }
  function stop() {
    if (timer) { clearInterval(timer); timer = null; }
    if (n >= frames.length) head.set('again', 1); else { head.hold(); head.set('play'); }
  }
  function tick() {
    n++;
    show();
    if (n >= frames.length) { stop(); return; }
    head.set('pause');
    head.run(n / frames.length, (n + 1) / frames.length, TICK);
  }
  const TICK = 650;
  const head = headPlay('f11', () => {
    if (timer) { stop(); return; }
    if (n >= frames.length) n = 0;
    timer = setInterval(tick, TICK);
    tick();
  });

  // Totals, as a plain table under the figure.
  const host = document.getElementById('f11x');
  const tbl = document.createElement('table');
  tbl.innerHTML = '<tr><th>Part (calculated)</th><th>Downloaded</th><th>Uploaded</th><th>Of which calls</th></tr>';
  const callBytes = {};
  cur = null;
  for (const st of steps) { if (st.sec) { cur = st.key; callBytes[cur] = 0; } else if (st.t === 'call') callBytes[cur] += st.up + st.down; }
  for (const k of ['shielded', 'dust', 'spend']) {
    const t = totals[k];
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${t.title}</td><td>${fmtB(t.down)}</td><td>${fmtB(t.up)}</td><td>${fmtB(callBytes[k])}</td>`;
    tbl.appendChild(tr);
  }
  host.appendChild(tbl);
  const note = document.createElement('p');
  note.className = 'note';
  note.textContent = 'A wallet with a date downloads less of the commitments and spend files. The Dust commitment PIR-Table is allocated for today’s groups plus six months of growth, at most 4 groups in a row: 12,288 × 16,384. Its 3,647 groups fill the first group of each row, so the call covers 2 column blocks, 3.66 MB; the server answers no empty block. It is 4.74 MB when the allocation is full (49,152 groups), and the table is then rebuilt with six more months of room.';
  host.appendChild(note);
})();
