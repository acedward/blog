'use strict';
// Figure 6: how a public file grows, and the three ways a wallet keeps up with it. Play runs one fixed story:
// the file grows, Client B goes offline and comes back, Client C does a first sync from a date.
//   entry i is at bytes [i * 36, (i + 1) * 36)
//   date map: pointer j = first entry of the first block of day j
(function () {
  const SIZE = 36, PER_DAY = 4;
  // The story, in order. A number is that many chain blocks; a name is one event the figure stops on to be read.
  const STORY = [5, 'bOff', 7, 'bOn', 3, 'cSync', 5];
  const FRAMES = STORY.flatMap((x) => (typeof x === 'number' ? Array(x).fill('block') : [x]));
  const DWELL = { block: 600, bOff: 2600, bOn: 5000, cSync: 6500 };
  const before = [0]; // ms played before each frame, for the progress line
  for (const f of FRAMES) before.push(before[before.length - 1] + DWELL[f]);
  let rnd, st, timer = null, at = 0; // at: frames played

  function reset() {
    rnd = rng(21); // the same story on every run
    at = 0;
    st = { height: 3604000, blocks: [], entries: 0, pointers: [0], lastN: 0,
      b: { connected: true, count: 0, was: false, got: null }, c: null, log: '' };
    for (let i = 0; i < 22; i++) addBlock(true);
    st.b.count = st.entries;
    st.log = 'Press Play. The file grows one chain block at a time; Client B goes offline and comes back; Client C syncs from a date.';
  }
  function addBlock(quiet) {
    const idx = st.blocks.length;
    if (idx > 0 && idx % PER_DAY === 0) st.pointers.push(st.entries); // a new day starts with this block
    const n = [0, 1, 1, 2, 2, 3, 4][Math.floor(rnd() * 7)];
    st.height++;
    st.blocks.push({ h: st.height, first: st.entries, n });
    st.entries += n;
    st.lastN = n;
    st.b.got = null;
    if (st.b.connected) st.b.count = st.entries;
    if (st.c) { st.c.count = st.entries; st.c.got = null; }
    if (quiet) return;
    const also = [st.b.connected ? 'B' : null, st.c ? 'C' : null].filter(Boolean);
    st.log = `WebSocket   mod-shielded.generations\n  height ${st.height}: ${n} new entr${n === 1 ? 'y' : 'ies'} (${n} × ${SIZE} = ${n * SIZE} B), the same message to every subscriber\n`
      + '  Client A appends them to its copy and compares each with its key.'
      + (also.length ? `\n  Client${also.length > 1 ? 's' : ''} ${also.join(' and ')}, connected, do${also.length > 1 ? '' : 'es'} the same.` : '')
      + (st.b.connected ? '' : '\n  Client B is offline and gets nothing.');
  }
  // The three events of the story.
  const EVENTS = {
    bOff() {
      st.b.connected = false;
      st.log = `Client B goes offline holding ${st.b.count} entries (${nf(st.b.count * SIZE)} B).\nThe file keeps growing. No message is kept for it.`;
    },
    bOn() {
      const c = st.b.count, e = st.entries;
      st.b.connected = true; st.b.was = true; st.b.count = e; st.b.got = [c, e];
      st.log = `Client B comes back online holding ${c} entries.\n`
        + `GET …/${st.height}/file/commitments      the file as of height ${st.height}; no manifest is read\n    Range: bytes=${c * SIZE}-\n`
        + (e > c ? `→ 206 Partial Content, ${nf((e - c) * SIZE)} B: entries ${c} to ${e - 1}. The bytes before were already its own.`
                 : '→ 416: no byte after its own; it has the whole file.');
    },
    cSync() {
      const day = st.pointers.length - 3, back = 1; // a wallet steps back a random number of days; here, one
      const start = st.pointers[day - back];
      st.c = { day, back, start, count: st.entries, got: [start, st.entries] };
      st.log = `Client C: a wallet restored with date = day ${day}.\n`
        + `GET …/${st.height}/file/date-map         → the whole file; every wallet reads all of it\n`
        + `    pointer of day ${day} = entry ${st.pointers[day]}\n`
        + `    steps back ${back} day, chosen at random → day ${day - back} = entry ${start}\n`
        + `GET …/${st.height}/file/commitments\n    Range: bytes=${start * SIZE}-\n`
        + `→ 206 Partial Content, ${nf((st.entries - start) * SIZE)} B. It scans ${st.entries - start} entries instead of ${st.entries}.`;
    },
  };

  function draw() {
    const s = newSvg('f6', 900, 300);
    const x0 = 20, W = 860;
    const ew = Math.min(9, W / Math.max(st.entries, 1));
    const sy = 62;

    T(s, x0, 20, `Server: file/commitments   ${st.entries} entries × ${SIZE} B = ${nf(st.entries * SIZE)} B   (height ${st.height})`, { bold: 1 });
    // Day marks from the date map.
    st.pointers.forEach((p, j) => {
      const x = x0 + p * ew;
      Ln(s, x, sy - 16, x, sy + 26, { stroke: C.warnS });
      if (j === 0 || p !== st.pointers[j - 1]) T(s, x + 2, sy - 6, 'day ' + j, { size: 9, fill: C.warnS });
    });
    for (let i = 0; i < st.entries; i++) {
      R(s, x0 + i * ew, sy, ew, 22, i >= st.entries - st.lastN ? C.hit : C.pub, { stroke: C.line, sw: 0.5 });
    }
    T(s, x0, sy + 40, 'Server: file/date-map = start time, then how far the file grew each day:  '
      + st.pointers.map((p, j) => (j === 0 ? '0' : '+' + (p - st.pointers[j - 1]))).slice(-16).join('  '), { size: 11, fill: C.mute });

    // A wallet's copy: blue for what it holds, green for what it downloaded just now.
    const bar = (y, label, from, to, note, got) => {
      T(s, x0, y - 5, label, { size: 11, bold: 1 });
      R(s, x0, y, st.entries * ew, 14, C.white, { dash: '2 3', stroke: C.line });
      if (to > from) R(s, x0 + from * ew, y, (to - from) * ew, 14, C.client, { rx: 0 });
      if (got && got[1] > got[0]) R(s, x0 + got[0] * ew, y, (got[1] - got[0]) * ew, 14, C.hit, { rx: 0 });
      if (note) T(s, x0, y + 28, note, { size: 11, fill: C.mute });
    };
    bar(132, 'Client A: connected the whole time', 0, st.entries, 'Holds every entry. Each height arrives as one WebSocket message.');
    bar(192, 'Client B: ' + (!st.b.connected ? 'offline' : st.b.was ? 'back online' : 'connected'), 0, st.b.count,
      !st.b.connected ? `Holds ${st.b.count} entries; ${st.entries - st.b.count} were appended since. No message is replayed: back online, it asks for the missing bytes.`
        : st.b.was ? 'Asked for the bytes after its own, and holds every entry again.' : 'Holds every entry.', st.b.got);
    bar(252, 'Client C: ' + (st.c ? `a wallet restored with a date (day ${st.c.day}), now connected` : 'a wallet restored with a date, not synced yet'),
      st.c ? st.c.start : 0, st.c ? st.c.count : 0,
      st.c ? `Started at day ${st.c.day - st.c.back} (${st.c.back} day before its date, chosen at random): entry ${st.c.start}. It never downloads or scans the entries before.` : 'Holds nothing yet.',
      st.c && st.c.got);
    document.getElementById('f6t').textContent = st.log;
  }

  const done = () => at >= FRAMES.length;
  function stop() {
    if (timer) { clearTimeout(timer); timer = null; }
    if (done()) head.set('again', 1); else { head.hold(); head.set('play'); }
  }
  function next() {
    const f = FRAMES[at++];
    if (f === 'block') addBlock(false); else EVENTS[f]();
    draw();
    if (done()) { timer = null; head.set('again', 1); return; }
    const total = before[FRAMES.length];
    head.set('pause');
    head.run(before[at - 1] / total, before[at] / total, DWELL[f]);
    timer = setTimeout(next, DWELL[f]);
  }
  const head = headPlay('f6', () => {
    if (timer) { stop(); return; }
    if (done()) reset();
    next();
  });

  reset();
  draw();
})();
