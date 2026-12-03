'use strict';
// Figure 9: where each sibling of a Merkle path comes from. Toy: 5 levels, groups of 4 leaves.
// Real tree: 32 levels, groups of 256 leaves (8 lower levels, 24 upper).
(function () {
  const DEPTH = 5, G = 2;                 // 2^5 = 32 leaves, groups of 2^2 = 4
  const LEAVES = 1 << DEPTH, GROUP = 1 << G;
  let size = 18, sel = 11;  // opens on a case with every kind of node: full groups, the open group, empty ones

  // A node at level h, index i, covers leaves [i * 2^h, (i + 1) * 2^h).
  const state = (h, i) => ((i + 1) << h) <= size ? 'full' : (i << h) >= size ? 'empty' : 'part';

  const slider = document.createElement('input');
  slider.type = 'range'; slider.min = 1; slider.max = LEAVES; slider.value = size;
  const lab = document.createElement('label');
  lab.textContent = 'Tree size (commitments so far): ';
  lab.appendChild(slider);
  document.getElementById('f9c').appendChild(lab);
  slider.addEventListener('input', () => { size = Number(slider.value); if (sel >= size) sel = size - 1; draw(); });

  function draw() {
    const s = newSvg('f9', 900, 452);
    const lw = 22.5, x0 = 166, yLeaf = 310, dy = 52;
    const X = (h, i) => x0 + (i + 0.5) * (1 << h) * lw;
    const Y = (h) => yLeaf - h * dy;

    // The cut between the two parts of the path.
    const cutY = Y(G) + dy / 2;
    Ln(s, 10, cutY, 890, cutY, { dash: '6 4', stroke: C.mute });
    TL(s, 10, cutY - 36, [`upper ${DEPTH - G} levels:`, 'public group roots', '(real tree: 24)'], { size: 11, fill: C.mute, lh: 13 });
    TL(s, 10, cutY + 16, [`lower ${G} levels:`, 'the coin’s group,', 'by PIR (real tree: 8)'], { size: 11, fill: C.mute, lh: 13 });

    // Every node off the path lies under exactly one sibling of the path: the level of that sibling.
    const sibLevel = (h, i) => { for (let hs = h; hs < DEPTH; hs++) if ((i >> (hs - h)) === ((sel >> hs) ^ 1)) return hs; return -1; };
    // How a node is drawn, by where the wallet gets it from. A node the wallet neither downloads nor computes is pale.
    function look(h, i) {
      const onPath = (sel >> h) === i, hs = onPath ? -1 : sibLevel(h, i), isSib = hs === h, stt = state(h, i);
      const parentEmpty = h < DEPTH && state(h + 1, i >> 1) === 'empty';
      const o = { onPath, isSib, fill: stt === 'empty' ? C.white : C.dim, line: C.line, sw: 1, dash: stt === 'empty' ? '2 2' : '', zero: false, used: false };
      if (onPath) { o.fill = h === 0 ? C.hit : C.client; o.used = true; }
      else if (hs < G || h >= G) {            // inside the coin's group, or a group root or above
        if (stt === 'empty') { if (isSib || !parentEmpty) { o.fill = C.white; o.zero = true; o.used = true; o.dash = ''; } }
        else if (h === 0) { o.fill = C.pir; o.used = true; }                       // a commitment of the coin's group, read by PIR
        else if (hs >= G && h === G) { o.fill = C.pub; o.used = true; if (stt === 'part') o.dash = '5 3'; } // a group root: file, or openRoot
        else { o.fill = C.client; o.used = true; }                                 // hashed by the wallet from the nodes below
      }
      if (o.used) { o.line = C.ink; o.sw = onPath || isSib ? 2 : 1.2; }
      return o;
    }

    // Edges.
    for (let h = 1; h <= DEPTH; h++) for (let i = 0; i < (LEAVES >> h); i++) {
      const up = look(h, i);
      for (const c of [2 * i, 2 * i + 1]) {
        const dn = look(h - 1, c);
        const onPath = up.onPath && dn.onPath, feeds = up.used && dn.used;
        Ln(s, X(h, i), Y(h), X(h - 1, c), Y(h - 1), { stroke: onPath ? C.ink : feeds ? C.lineS : C.faint, sw: onPath ? 2 : feeds ? 1.2 : 1 });
      }
    }
    // Nodes.
    for (let h = DEPTH; h >= 0; h--) for (let i = 0; i < (LEAVES >> h); i++) {
      const o = look(h, i);
      const r = h === 0 ? 9 : 11;
      const g = sv('g', {}, s);
      if (h === 0) {
        R(g, X(h, i) - r, Y(h) - r, 2 * r, 2 * r, o.fill, { sw: o.sw, dash: o.dash, stroke: o.line });
        if (i < size) { g.style.cursor = 'pointer'; g.addEventListener('click', () => { sel = i; draw(); }); }
      } else {
        sv('circle', { cx: X(h, i), cy: Y(h), r, fill: o.fill, stroke: o.line, 'stroke-width': o.sw, 'stroke-dasharray': o.dash }, g);
      }
      if (o.zero) T(s, X(h, i), Y(h) + 4, '0', { anchor: 'middle', size: h === 0 ? 10 : 11 });
      if (o.isSib) T(s, X(h, i), Y(h) - r - 4, 's' + h, { anchor: 'middle', size: 10, bold: 1 });
    }
    T(s, X(DEPTH, 0) + 16, Y(DEPTH) - 22, 'root: in the manifest (paths.root)', { size: 11 });
    T(s, X(DEPTH, 0) + 16, Y(DEPTH) - 8, 'openRoot: in the manifest too (the open group’s root)', { size: 11, fill: C.mute });

    // Groups under the leaves.
    for (let g = 0; g < LEAVES / GROUP; g++) {
      const a = x0 + g * GROUP * lw + 3, b = x0 + (g + 1) * GROUP * lw - 3, y = yLeaf + 18;
      const full = (g + 1) * GROUP <= size, open = !full && g === Math.floor(size / GROUP);
      Ln(s, a, y, b, y, { sw: full ? 2 : 1, dash: full ? '' : '3 2' });
      Ln(s, a, y - 4, a, y); Ln(s, b, y - 4, b, y);
      T(s, (a + b) / 2, y + 14, 'group ' + g, { anchor: 'middle', size: 10, bold: g === (sel >> G) });
      T(s, (a + b) / 2, y + 27, full ? 'full: root in file' : open ? 'open: in manifest' : 'empty', { anchor: 'middle', size: 9, fill: C.mute });
    }
    legend(s, 20, 400, [[C.hit, 'the coin'], [C.pir, 'read by PIR: the coin’s group'], [C.pub, 'downloaded: full groups’ roots (file)'], [C.pub, 'downloaded: openRoot (manifest)', '5 3']], { cw: 5.9 });
    legend(s, 20, 420, [[C.client, 'computed by the wallet from the nodes below'], [C.white, '0: empty'], [C.dim, 'not downloaded, not used for this path']], { cw: 5.9 });
    T(s, 20, 440, `A heavy outline and a label, s0 to s${DEPTH - 1}, mark the path’s ${DEPTH} siblings.`, { size: 11, fill: C.mute });

    // The read-out.
    const bits = [];
    const parts = [];
    for (let h = 0; h < DEPTH; h++) {
      bits.push((sel >> h) & 1);
      const i = (sel >> h) ^ 1, stt = state(h, i);
      parts.push('s' + h + ': ' + (stt === 'empty' ? '0, an empty subtree'
        : h === 0 ? 'a commitment of the group (PIR)'
          : h < G ? 'hashed from the group’s commitments (PIR)'
            : h === G ? (stt === 'full' ? 'a full group’s root, from the public file' : 'openRoot, the open group’s root, from the manifest')
              : stt === 'full' ? 'hashed from the full groups’ roots under it (public file)'
                : 'hashed from the group roots under it: full ones from the file, openRoot from the manifest, zeros'));
    }
    say('f9t', `Position ${sel}: group ${sel >> G} (${sel} ÷ ${GROUP}), slot ${sel % GROUP}. Direction bits, lowest level first: ${bits.join(', ')} (they are the position in binary). `
      + parts.join('; ') + `. Here ${G} siblings come from the group and ${DEPTH - G} from group roots; in the real tree, 8 and 24.`);
  }
  draw();
})();
