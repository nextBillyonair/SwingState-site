const D = JSON.parse(document.getElementById('data').textContent);
const MN = ['Haiku', 'Sonnet', 'Opus', 'Luna', 'Sol', 'Flash', 'Pro'];
const MFULL = ['Claude Haiku 5.5', 'Claude Sonnet 5.5', 'Claude Opus 5.5', 'GPT-6 Luna', 'GPT-6.1 Sol', 'Gemini 3.8 Flash', 'Gemini 3.1 Pro'];
const MC = ['#E2A136', '#B5681C', '#6A3B0E', '#5DB3A5', '#1D6B5F', '#A792DA', '#553799'];
const WK = ['6 OCT', '12 OCT', '19 OCT', '26 OCT', '3 NOV'];
const STEPS = ['Before search', 'After search', 'After price'];
const ST = {AL:'Alabama',AK:'Alaska',AZ:'Arizona',AR:'Arkansas',CA:'California',CO:'Colorado',CT:'Connecticut',DE:'Delaware',FL:'Florida',GA:'Georgia',HI:'Hawaii',ID:'Idaho',IL:'Illinois',IN:'Indiana',IA:'Iowa',KS:'Kansas',KY:'Kentucky',LA:'Louisiana',ME:'Maine',MD:'Maryland',MA:'Massachusetts',MI:'Michigan',MN:'Minnesota',MS:'Mississippi',MO:'Missouri',MT:'Montana',NE:'Nebraska',NV:'Nevada',NH:'New Hampshire',NJ:'New Jersey',NM:'New Mexico',NY:'New York',NC:'North Carolina',ND:'North Dakota',OH:'Ohio',OK:'Oklahoma',OR:'Oregon',PA:'Pennsylvania',RI:'Rhode Island',SC:'South Carolina',SD:'South Dakota',TN:'Tennessee',TX:'Texas',UT:'Utah',VT:'Vermont',VA:'Virginia',WA:'Washington',WV:'West Virginia',WI:'Wisconsin',WY:'Wyoming',DC:'D.C.'};
const RACES = D.races; // [id, office, cook, won]
const NR = RACES.length;
const RIX = {}; RACES.forEach((r, i) => RIX[r[0]] = i);

function v(i, m, w, s) {
  const a = D.traj[i], b = (m * 5 + w) * 3;
  let x = a[b + s];
  if (x < 0 && s === 2) x = a[b + 1];
  if (x < 0 && s >= 1) x = a[b];
  return x < 0 ? null : x / 1000;
}
function avg(i, w, s) { let t = 0, n = 0; for (let m = 0; m < 7; m++) { const x = v(i, m, w, s); if (x != null) { t += x; n++; } } return n ? t / n : null; }
function mkt(i, w) { const x = D.mk[i][w]; return x < 0 ? null : x / 1000; }
function rparts(i) { const [id, off] = RACES[i]; const rest = id.split(':')[1]; return { off, rest, st: rest.split('-')[0] }; }
function label(i) { const { off, rest } = rparts(i); if (off === 'house') return rest.replace('-AL', ' at-large'); return (ST[rest] || rest) + (off === 'senate' ? ' Senate' : ' Governor'); }
function shortLabel(i) { const { off, rest } = rparts(i); if (off === 'house') return rest; return rest + (off === 'senate' ? ' SEN' : ' GOV'); }
function officeName(i) { const o = RACES[i][1]; return o === 'house' ? 'U.S. House' : o === 'senate' ? 'U.S. Senate' : 'Governor'; }
function wonTxt(i) { const w = RACES[i][3]; return w === 1 ? 'Democrat won' : w === 0 ? 'Republican won' : w === -2 ? (RACES[i][4] || 'Same-party race · not scored') : 'Not called yet'; }
const P = p => Math.round(p * 100);
// axis labels for races off the party axis (site.json races[i][5] = [YES-side label, NO-side label, probability phrase])
function AX(i) { const r = i == null ? null : RACES[i]; return r && r[5] ? r[5] : ['D', 'R', 'Democrat wins']; }
function lean(p, i) { if (p == null) return '—'; const k = P(p), a = AX(i); if (k === 50) return 'Even'; return k > 50 ? a[0] + ' ' + k : a[1] + ' ' + (100 - k); }

// colour, Dem = 1
const STOPS = [[0, [194, 31, 54]], [.25, [229, 154, 164]], [.5, [230, 225, 214]], [.75, [143, 166, 220]], [1, [28, 72, 176]]];
function pcol(p) {
  if (p == null) return '#CBC5B8';
  p = Math.max(0, Math.min(1, p));
  for (let k = 1; k < STOPS.length; k++) {
    if (p <= STOPS[k][0]) {
      const [a, ca] = STOPS[k - 1], [b, cb] = STOPS[k], t = (p - a) / (b - a);
      return 'rgb(' + ca.map((c, j) => Math.round(c + (cb[j] - c) * t)).join(',') + ')';
    }
  }
}
function lum(p) { if (p == null) return 1; return Math.abs(p - .5) > .33 ? 0 : 1; }

// dom + svg helpers
const NS = 'http://www.w3.org/2000/svg';
function el(tag, attrs, parent) { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; }
function tx(parent, x, y, s, attrs = {}) { const t = el('text', Object.assign({ x, y }, attrs), parent); t.textContent = s; return t; }
const MONO = 'ui-monospace, SF Mono, Menlo, monospace', SERIF = 'Charter, Iowan Old Style, Georgia, serif', COND = 'Avenir Next Condensed, Helvetica Neue, Arial Narrow, sans-serif';
const tip = document.getElementById('tip');
function showTip(e, html) { tip.innerHTML = html; tip.style.opacity = 1; moveTip(e); }
function moveTip(e) { const w = tip.offsetWidth, h = tip.offsetHeight; let x = e.clientX + 14, y = e.clientY + 14; if (x + w > innerWidth - 8) x = e.clientX - w - 14; if (y + h > innerHeight - 8) y = e.clientY - h - 14; tip.style.left = x + 'px'; tip.style.top = y + 'px'; }
function hideTip() { tip.style.opacity = 0; }
function seg(id, items, init, on) {
  const box = document.getElementById(id); box.innerHTML = '';
  const bs = items.map((it, k) => { const b = document.createElement('button'); b.innerHTML = it; b.onclick = () => { set(k); on(k); }; box.appendChild(b); return b; });
  function set(k) { bs.forEach((b, j) => b.classList.toggle('on', j === k)); }
  set(init); return { set };
}
function fillRaceSelect(sel) {
  [['senate', 'Senate'], ['governor', 'Governor'], ['house', 'House']].forEach(([o, n]) => {
    const og = document.createElement('optgroup'); og.label = n;
    RACES.map((r, i) => i).filter(i => RACES[i][1] === o).sort((a, b) => label(a).localeCompare(label(b), undefined, { numeric: true })).forEach(i => { const op = document.createElement('option'); op.value = i; op.textContent = label(i) + (RACES[i][2] ? ' · ' + RACES[i][2] : ''); og.appendChild(op); });
    sel.appendChild(og);
  });
}
// readable text on a model color
function tagInk(m) { const n = parseInt(MC[m].slice(1), 16); return (n >> 16) * .299 + (n >> 8 & 255) * .587 + (n & 255) * .114 > 115 ? '#121315' : '#fff'; }
function esc(s) { return s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]); }
async function unpack(text) {
  const b64 = atob(text), bin = new Uint8Array(b64.length);
  for (let k = 0; k < b64.length; k++) bin[k] = b64.charCodeAt(k);
  const st = new Blob([bin]).stream().pipeThrough(new DecompressionStream('gzip'));
  return JSON.parse(await new Response(st).text());
}
// generated/reasoning.json.gz, inlined as base64; unzipped once, on first use, and shared by the sections that read it
let WHY_P = null;
function getWhy() { return WHY_P || (WHY_P = unpack(document.getElementById('why-data').textContent.trim())); }
// titles.js: page titles, fetched on first use. A script tag, so it also works when index.html is opened from disk
let TITLES_P = null;
function getTitles() {
  return TITLES_P || (TITLES_P = new Promise((ok, no) => {
    const s = document.createElement('script');
    s.src = document.getElementById('titles-src').textContent.trim(); s.onload = ok; s.onerror = no;
    document.head.appendChild(s);
  }).then(() => unpack(window.TITLES)).then(T => {
    window.TITLES = null;
    T.forEach(x => { for (let k = 1; k < x[2].length; k++) x[2][k] += x[2][k - 1]; });  // stored as differences
    return T;
  }));
}
function onVisible(node, fn) { const io = new IntersectionObserver(es => { if (es[0].isIntersecting) { io.disconnect(); fn(); } }, { threshold: .25 }); io.observe(node); }
function tipRace(i, w, s) {
  let h = `<span class="t">${label(i)}</span><span class="mu">${officeName(i)}${RACES[i][2] ? ' · ' + RACES[i][2] : ''}</span><br>`;
  for (let m = 0; m < 7; m++) { const x = v(i, m, w, s); h += `<span style="color:${MC[m]}">■</span> ${MN[m].padEnd(7, ' ')}<b>${lean(x, i)}</b><br>`; }
  const mk = mkt(i, w); h += `<span class="mu">Market&nbsp;&nbsp;${lean(mk, i)} · ${wonTxt(i)}</span>`;
  return h;
}

// facts + ticker
document.getElementById('f-fc').textContent = D.n_forecasts.toLocaleString();
/*document.getElementById('f-open').textContent = RACES.filter(r => r[3] < 0).length;*/

/* ───────── 01 hemicycle ───────── */
const H = { who: 0, w: 4, s: 2 };
(function () {
  const svg = document.getElementById('hemi');
  const house = RACES.map((r, i) => r[1] === 'house' ? i : -1).filter(i => i >= 0);
  const CX = 500, CY = 512, R0 = 178, R1 = 486, ROWS = 12, rad = 10.6;
  const radii = [...Array(ROWS)].map((_, k) => R0 + (R1 - R0) * k / (ROWS - 1));
  const sr = radii.reduce((a, b) => a + b);
  const cnt = radii.map(r => Math.round(house.length * r / sr)); cnt[ROWS - 1] += house.length - cnt.reduce((a, b) => a + b);
  const seats = [];
  radii.forEach((r, k) => { const n = cnt[k]; for (let j = 0; j < n; j++) { const a = Math.PI * (1 - j / (n - 1)); seats.push({ x: CX + r * Math.cos(a), y: CY - r * Math.sin(a), a, r }); } });
  seats.sort((p, q) => (q.a - p.a) || (p.r - q.r));
  // Seats stay put: fixed order by Cook rating (Solid D left to Solid R right), then district.
  // Only the colors change when the week, step or forecaster changes.
  const COOK = ['Solid D', 'Likely D', 'Lean D', 'Toss Up', 'Lean R', 'Likely R', 'Solid R'];
  const CLAB = ['SOLID D', 'LIKELY D', 'LEAN D', 'TOSS-UP', 'LEAN R', 'LIKELY R', 'SOLID R'];
  const crank = i => { const c = COOK.indexOf(RACES[i][2]); return c < 0 ? 3 : c; };
  const fixed = house.slice().sort((a, b) => crank(a) - crank(b) || (RACES[a][0] < RACES[b][0] ? -1 : 1));
  const span = {};
  fixed.forEach((i, k) => { const c = crank(i), a = seats[k].a; span[c] = span[c] ? [Math.min(span[c][0], a), Math.max(span[c][1], a)] : [a, a]; });
  for (const c in span) {
    const [lo, hi] = span[c], am = (lo + hi) / 2, rr = R1 + 22, lx = CX + rr * Math.cos(am), ly = CY - rr * Math.sin(am);
    tx(svg, lx, ly + 3, CLAB[c], { 'text-anchor': 'middle', 'font-family': MONO, 'font-size': 10, 'font-weight': 700, fill: '#9A958A', 'letter-spacing': '.06em', transform: `rotate(${(90 - am * 180 / Math.PI).toFixed(1)} ${lx.toFixed(1)} ${ly.toFixed(1)})` });
    if (+c > 0) { const a = hi + .005; el('line', { x1: CX + (R0 - 10) * Math.cos(a), y1: CY - (R0 - 10) * Math.sin(a), x2: CX + (R1 + 12) * Math.cos(a), y2: CY - (R1 + 12) * Math.sin(a), stroke: '#D7D1C3', 'stroke-width': 1 }, svg); }
  }
  const g = el('g', {}, svg);
  const dots = {};
  house.forEach(i => {
    const c = el('circle', { r: rad, cx: 0, cy: 0, class: 'seat', stroke: '#FBFAF6', 'stroke-width': 1.2, fill: '#E6E1D6', style: `transform:translate(${CX}px,${CY}px)` }, g);
    c.addEventListener('mousemove', e => showTip(e, tipRace(i, H.w, H.s)));
    c.addEventListener('mouseleave', hideTip);
    c.addEventListener('click', () => openRace(i));
    dots[i] = c;
  });
  const t1 = tx(svg, CX, CY - 92, '', { 'text-anchor': 'middle', 'font-family': SERIF, 'font-size': 26, 'font-weight': 700, fill: '#121315' });
  const t2 = tx(svg, CX, CY - 64, '', { 'text-anchor': 'middle', 'font-family': MONO, 'font-size': 12, fill: '#6E6A61', 'letter-spacing': '.08em' });
  tx(svg, CX, CY - 22, '218 FOR A MAJORITY', { 'text-anchor': 'middle', 'font-family': MONO, 'font-size': 10.5, fill: '#9A958A', 'letter-spacing': '.1em' });
  function val(i) { const w = RACES[i][3]; if (w === -2) return 0; if (H.who === 0) return avg(i, H.w, H.s); if (H.who <= 7) return v(i, H.who - 1, H.w, H.s); if (H.who === 8) return mkt(i, H.w); return w < 0 ? null : w; }  // -2: CA-40, two Republicans, so the seat is R in every view (its series is P(Calvert), not P(Dem))
  function render() {
    const vals = {}; house.forEach(i => vals[i] = val(i));
    let d = 0, r = 0, e = 0;
    fixed.forEach((i, k) => {
      const s = seats[k], p = vals[i];
      dots[i].style.transform = `translate(${s.x}px, ${s.y}px)`;
      dots[i].setAttribute('fill', H.who === 9 ? (p == null ? '#CBC5B8' : p ? '#1C48B0' : '#C21F36') : pcol(p));
      if (p == null || Math.abs(p - .5) < 1e-9) e++; else if (p > .5) d++; else r++;
    });
    document.getElementById('h-d').textContent = d;
    document.getElementById('h-r').textContent = r;
    const who = H.who === 0 ? 'Seven-model average' : H.who <= 7 ? MFULL[H.who - 1] : H.who === 8 ? 'Polymarket' : 'What happened';
    t1.textContent = who;
    t2.textContent = H.who === 9 ? 'CALLED AS OF DEC 1' : H.who === 8 ? WK[H.w] : `${WK[H.w]} · ${STEPS[H.s].toUpperCase()}`;
    document.getElementById('h-state').innerHTML = H.who === 9 ? `${e} seats not called yet` : `<span style="color:var(--mute)">Seats above or below 50%</span>${e ? '<br>' + e + ' at exactly 50' : ''}`;
  }
  const items = ['Avg', ...MN.map((n, m) => `<span class="sw" style="background:${MC[m]}"></span>${n}`), 'Market', 'Result'];
  const mSeg = seg('h-model', items, 0, k => { H.who = k; stop(); render(); });
  window.setHouseWho = k => { H.who = k; mSeg.set(k); stop(); render(); };
  const wSeg = seg('h-week', WK, 4, k => { H.w = k; stop(); render(); });
  const sSeg = seg('h-step', ['Before', 'Searched', 'Priced'], 2, k => { H.s = k; stop(); render(); });
  let timer = null; const pb = document.getElementById('h-play');
  function stop() { if (timer) { clearInterval(timer); timer = null; pb.textContent = '▶ Play'; } }
  pb.onclick = () => {
    if (timer) return stop();
    if (H.who === 9) { H.who = 0; document.querySelectorAll('#h-model button').forEach((b, j) => b.classList.toggle('on', j === 0)); }
    let k = H.who === 8 ? 0 : 0; const seq = []; for (let w = 0; w < 5; w++) { if (H.who === 8) seq.push([w, 2]); else for (let s = 0; s < 3; s++) seq.push([w, s]); }
    const step = () => { const [w, s] = seq[k]; H.w = w; H.s = s; wSeg.set(w); sSeg.set(s); render(); k++; if (k >= seq.length) stop(); };
    pb.textContent = '❚❚ Pause'; step(); timer = setInterval(step, 1500);
  };
  onVisible(svg, () => setTimeout(render, 150));
})();

/* ───────── leaderboard ───────── */
(function () {
  const ICON = ['anthropic.com', 'anthropic.com', 'anthropic.com', 'openai.com', 'openai.com', 'gemini.google.com', 'gemini.google.com'];
  const FAM = ['A', 'A', 'A', 'O', 'O', 'G', 'G'];
  const SHADE = ['#BDB6A6', '#6E6A61', '#121315'];
  const tbl = document.getElementById('lb');
  let wk = -1;
  const score = (m, s) => { const rows = D.sc[D.models[m]]; if (wk >= 0) return rows[wk][s]; return rows.reduce((a, r) => a + r[s], 0) / rows.length; };
  const icon = m => `<span class="ic" style="background:${MC[m]}">${FAM[m]}<img src="https://www.google.com/s2/favicons?domain=${ICON[m]}&sz=64" alt="" onerror="this.remove()"></span>`;
  function render() {
    const ranks = [0, 1, 2].map(s => [...Array(7).keys()].sort((a, b) => score(a, s) - score(b, s) || a - b));
    const pos = ranks.map(r => { const p = []; r.forEach((m, k) => p[m] = k); return p; });
    let mx = 0; for (let s = 0; s < 3; s++) for (let m = 0; m < 7; m++) mx = Math.max(mx, score(m, s));
    const mk = score(0, 3);
    let h = '<thead><tr><th class="rk">#</th>' + STEPS.map(s => `<th>${s}</th>`).join('') + '</tr></thead><tbody>';
    for (let k = 0; k < 7; k++) {
      h += `<tr><td class="rk">${k + 1}</td>`;
      for (let s = 0; s < 3; s++) {
        const m = ranks[s][k], val = score(m, s);
        let dl = '';
        if (s > 0) { const d = pos[s - 1][m] - k; dl = d > 0 ? `<em class="up">▲${d}</em>` : d < 0 ? `<em class="dn">▼${-d}</em>` : '<em>–</em>'; }
        h += `<td><div class="lbc" data-m="${m}">${icon(m)}<span class="nm">${MFULL[m]}</span><span class="bar"><i style="width:${(val / mx * 100).toFixed(1)}%;background:${SHADE[s]}"></i></span><b>${val.toFixed(2)}</b>${dl}</div></td>`;
      }
      h += '</tr>';
    }
    h += '</tbody><tfoot><tr><td class="rk"></td>' + [0, 1, 2].map(() => `<td><div class="lbc mkt"><span class="ic" style="background:var(--red)">P</span><span class="nm">Polymarket</span><span class="bar"><i style="width:${(mk / mx * 100).toFixed(1)}%;background:var(--red)"></i></span><b>${mk.toFixed(2)}</b></div></td>`).join('') + '</tr></tfoot>';
    tbl.innerHTML = h;
    tbl.querySelectorAll('.lbc[data-m]').forEach(c => {
      const m = c.dataset.m;
      c.addEventListener('mouseenter', () => { tbl.classList.add('hl'); tbl.querySelectorAll(`.lbc[data-m="${m}"]`).forEach(x => x.classList.add('on')); });
      c.addEventListener('mouseleave', () => { tbl.classList.remove('hl'); tbl.querySelectorAll('.lbc.on').forEach(x => x.classList.remove('on')); });
      c.addEventListener('click', () => { window.setHouseWho(+m + 1); document.getElementById('house').scrollIntoView({ behavior: 'smooth' }); });
    });
  }
  seg('lb-week', ['All weeks', ...WK], 0, k => { wk = k - 1; render(); });
  render();
})();

/* ───────── 02 tile map ───────── */
(function () {
  const L = { AK: [0, 0], ME: [11, 0], WI: [6, 1], VT: [10, 1], NH: [11, 1], WA: [1, 2], ID: [2, 2], MT: [3, 2], ND: [4, 2], MN: [5, 2], IL: [6, 2], MI: [7, 2], NY: [9, 2], MA: [10, 2], OR: [1, 3], NV: [2, 3], WY: [3, 3], SD: [4, 3], IA: [5, 3], IN: [6, 3], OH: [7, 3], PA: [8, 3], NJ: [9, 3], CT: [10, 3], RI: [11, 3], CA: [1, 4], UT: [2, 4], CO: [3, 4], NE: [4, 4], MO: [5, 4], KY: [6, 4], WV: [7, 4], VA: [8, 4], MD: [9, 4], DE: [10, 4], AZ: [2, 5], NM: [3, 5], KS: [4, 5], AR: [5, 5], TN: [6, 5], NC: [7, 5], SC: [8, 5], DC: [9, 5], OK: [4, 6], LA: [5, 6], MS: [6, 6], AL: [7, 6], GA: [8, 6], HI: [0, 7], TX: [4, 7], FL: [9, 7] };
  const S = { off: 'senate', w: 4, s: 2 };
  const svg = document.getElementById('tiles');
  const T = 74, G = 80;
  function render() {
    svg.innerHTML = '';
    for (const st in L) {
      const [c, r] = L[st];
      const i = RIX[S.off + ':' + st];
      const g = el('g', { class: 'tile', transform: `translate(${c * G + 2},${r * G + 2})` }, svg);
      if (i == null) {
        el('rect', { width: T, height: T, fill: 'none', stroke: '#D7D1C3', 'stroke-dasharray': '3 3' }, g);
        tx(g, 8, 18, st, { 'font-family': MONO, 'font-size': 12, 'font-weight': 600, fill: '#B5AFA2' });
        continue;
      }
      const a = avg(i, S.w, S.s), mk = mkt(i, S.w), dark = lum(a) === 0;
      const ink = dark ? '#FBFAF6' : '#121315';
      el('rect', { class: 'tb', width: T, height: T, fill: pcol(a) }, g);
      tx(g, 8, 19, st, { 'font-family': MONO, 'font-size': 13, 'font-weight': 700, fill: ink });
      tx(g, T - 8, 19, a == null ? '' : lean(a).replace(' ', ''), { 'font-family': MONO, 'font-size': 10, 'text-anchor': 'end', fill: ink, opacity: .85 });
      const y = 47, x0 = 8, x1 = T - 8, X = p => x0 + (1 - p) * (x1 - x0);
      el('line', { x1: x0, x2: x1, y1: y, y2: y, stroke: ink, 'stroke-opacity': .45 }, g);
      el('line', { x1: (x0 + x1) / 2, x2: (x0 + x1) / 2, y1: y - 4, y2: y + 4, stroke: ink, 'stroke-opacity': .45 }, g);
      if (mk != null) el('rect', { x: X(mk) - 1.25, y: y - 15, width: 2.5, height: 8, fill: dark ? '#FBFAF6' : '#121315' }, g);
      for (let m = 0; m < 7; m++) { const p = v(i, m, S.w, S.s); if (p == null) continue; el('circle', { cx: X(p), cy: y + (m % 2 ? 2.5 : -2.5), r: 3.2, fill: MC[m], stroke: dark ? '#FBFAF6' : '#121315', 'stroke-width': .8 }, g); }
      const won = RACES[i][3];
      el('rect', { x: T - 18, y: T - 18, width: 14, height: 14, fill: '#FBFAF6' }, g);
      tx(g, T - 11, T - 7, won === 1 ? 'D' : won === 0 ? 'R' : '·', { 'text-anchor': 'middle', 'font-family': MONO, 'font-size': 10, 'font-weight': 700, fill: won === 1 ? '#1C48B0' : won === 0 ? '#C21F36' : '#6E6A61' });
      g.addEventListener('mousemove', e => showTip(e, tipRace(i, S.w, S.s)));
      g.addEventListener('mouseleave', hideTip);
      g.addEventListener('click', () => openRace(i));
    }
    // legend for dots
    const lg = el('g', { transform: 'translate(176, 14)' }, svg);
    MN.forEach((n, m) => { el('circle', { cx: 6 + m * 76, cy: 8, r: 4, fill: MC[m], stroke: '#121315', 'stroke-width': .8 }, lg); tx(lg, 14 + m * 76, 12, n.toUpperCase(), { 'font-family': MONO, 'font-size': 10.5, 'font-weight': 600, fill: '#2B2C30', 'letter-spacing': '.04em' }); });
    tx(lg, 0, 38, 'D ← ON EACH TILE → R', { 'font-family': MONO, 'font-size': 10, fill: '#9A958A', 'letter-spacing': '.08em' });
  }
  seg('m-off', ['Senate', 'Governors'], 0, k => { S.off = k ? 'governor' : 'senate'; render(); });
  seg('m-week', WK, 4, k => { S.w = k; render(); });
  seg('m-step', ['Before', 'Searched', 'Priced'], 2, k => { S.s = k; render(); });
  render();
})();

/* ───────── 03 race file ───────── */
let openRace;
(function () {
  const sel = document.getElementById('r-sel');
  fillRaceSelect(sel);
  const vis = [1, 1, 1, 1, 1, 1, 1];
  const mbox = document.getElementById('r-models');
  MN.forEach((n, m) => { const b = document.createElement('button'); b.className = 'on'; b.innerHTML = `<span class="sw" style="background:${MC[m]}"></span>${n}`; b.onclick = () => { vis[m] ^= 1; b.classList.toggle('on', !!vis[m]); render(); }; mbox.appendChild(b); });
  let cur = RIX['senate:TX'] ?? 0;
  const svg = document.getElementById('rchart');
  const W = 1000, Hh = 400, ml = 62, mr = 86, mt = 30, mb = 34;
  const ND = 60; // Sep 6 .. Nov 4
  const X = di => ml + di / (ND - 1) * (W - ml - mr);
  const Y = p => mt + (1 - p) * (Hh - mt - mb);
  const WDI = [30, 36, 43, 50, 58];
  function render() {
    const i = cur;
    sel.value = i;
    document.getElementById('r-kick').textContent = officeName(i) + (RACES[i][2] ? ' · Cook: ' + RACES[i][2] : '');
    document.getElementById('r-title').textContent = label(i);
    const won = RACES[i][3];
    document.getElementById('r-chips').innerHTML = `<span class="chip fill" style="background:${won === 1 ? 'var(--d)' : won === 0 || won === -2 ? 'var(--r)' : 'var(--mute2)'}">${wonTxt(i)}</span><span class="chip">Market Nov 3 · ${lean(mkt(i, 4), i)}</span>`;
    svg.innerHTML = '';
    el('rect', { x: ml, y: Y(1), width: W - ml - mr, height: Y(.5) - Y(1), fill: '#1C48B0', 'fill-opacity': .045 }, svg);
    el('rect', { x: ml, y: Y(.5), width: W - ml - mr, height: Y(0) - Y(.5), fill: '#C21F36', 'fill-opacity': .045 }, svg);
    [0, .25, .5, .75, 1].forEach(p => {
      el('line', { x1: ml, x2: W - mr, y1: Y(p), y2: Y(p), stroke: p === .5 ? '#121315' : '#D7D1C3', 'stroke-width': p === .5 ? 1 : .8, 'stroke-dasharray': p === .5 ? '' : '2 3' }, svg);
      tx(svg, ml - 10, Y(p) + 4, p === .5 ? '50' : p > .5 ? AX(i)[0].slice(0, 1) + ' ' + P(p) : AX(i)[1].slice(0, 1) + ' ' + P(1 - p), { 'text-anchor': 'end', 'font-family': MONO, 'font-size': 10.5, fill: p > .5 ? '#1C48B0' : p < .5 ? '#C21F36' : '#121315' });
    });
    [[9, 'Sep 15'], [25, 'Oct 1'], [39, 'Oct 15'], [56, 'Nov 1']].forEach(([di, s]) => tx(svg, X(di), Hh - 12, s.toUpperCase(), { 'text-anchor': 'middle', 'font-family': MONO, 'font-size': 10, fill: '#9A958A', 'letter-spacing': '.06em' }));
    WDI.forEach((di, w) => {
      el('line', { x1: X(di), x2: X(di), y1: mt - 8, y2: Hh - mb, stroke: '#121315', 'stroke-opacity': .18 }, svg);
      tx(svg, X(di), mt - 13, WK[w], { 'text-anchor': 'middle', 'font-family': MONO, 'font-size': 10.5, 'font-weight': 700, fill: '#121315' });
    });
    // market
    let path = '', pen = false;
    D.md[i].forEach((x, di) => { if (x < 0) { pen = false; return; } path += (pen ? 'L' : 'M') + X(di).toFixed(1) + ',' + Y(x / 1000).toFixed(1); pen = true; });
    const m5 = mkt(i, 4); if (m5 != null && pen) path += 'L' + X(58) + ',' + Y(m5);
    el('path', { d: path, fill: 'none', stroke: '#121315', 'stroke-width': 1.8, 'stroke-linejoin': 'round', class: 'mline' }, svg);
    if (m5 != null) { el('circle', { cx: X(58), cy: Y(m5), r: 3, fill: '#121315' }, svg); }
    tx(svg, W - mr + 10, Y(.5) - 6, 'ELECTION', { 'font-family': MONO, 'font-size': 9.5, fill: '#6E6A61', 'letter-spacing': '.08em' });
    tx(svg, W - mr + 10, Y(.5) + 7, 'DAY', { 'font-family': MONO, 'font-size': 9.5, fill: '#6E6A61', 'letter-spacing': '.08em' });
    // result marker
    if (won >= 0) { el('rect', { x: W - mr + 10, y: Y(won) - (won ? 0 : 16), width: 54, height: 16, fill: won ? '#1C48B0' : '#C21F36' }, svg); tx(svg, W - mr + 37, Y(won) + (won ? 11.5 : -4.5), won ? 'D WON' : 'R WON', { 'text-anchor': 'middle', 'font-family': MONO, 'font-size': 9.5, 'font-weight': 700, fill: '#fff' }); }
    // stems
    const sg = el('g', {}, svg);
    WDI.forEach((di, w) => {
      for (let m = 0; m < 7; m++) {
        if (!vis[m]) continue;
        const a = v(i, m, w, 0), b = v(i, m, w, 1), c = v(i, m, w, 2); if (a == null) continue;
        const x = X(di) + (m - 3) * 7.5;
        const g = el('g', { style: `animation: rise .55s ${w * 90 + m * 25}ms both` }, sg);
        el('line', { x1: x, x2: x, y1: Y(a), y2: Y(c ?? b ?? a), stroke: MC[m], 'stroke-width': 2 }, g);
        el('circle', { cx: x, cy: Y(a), r: 3.4, fill: '#FBFAF6', stroke: MC[m], 'stroke-width': 1.6 }, g);
        if (b != null) el('circle', { cx: x, cy: Y(b), r: 2.2, fill: MC[m] }, g);
        if (c != null) el('circle', { cx: x, cy: Y(c), r: 4.4, fill: MC[m], stroke: '#FBFAF6', 'stroke-width': 1.2 }, g);
        const hit = el('rect', { x: x - 3.7, y: Math.min(Y(a), Y(c ?? a), Y(b ?? a)) - 6, width: 7.4, height: Math.abs(Y(a) - Y(c ?? a)) + 12, fill: 'transparent', style: 'cursor:crosshair' }, g);
        hit.addEventListener('mousemove', e => showTip(e, `<span class="t">${MFULL[m]}</span><span class="mu">${WK[w]}</span><br>Before search&nbsp;<b>${lean(a, i)}</b><br>After search&nbsp;&nbsp;<b>${lean(b, i)}</b><br>After price&nbsp;&nbsp;&nbsp;<b>${lean(c, i)}</b><br><span class="mu">Market ${lean(mkt(i, w), i)}</span>`));
        hit.addEventListener('mouseleave', hideTip);
      }
    });
    // table
    let h = '<tr><th>Model</th>' + WK.map(k => `<th>${k}</th>`).join('') + '</tr>';
    for (let m = 0; m < 7; m++) {
      h += `<tr><td><span style="display:inline-block;width:9px;height:9px;background:${MC[m]};margin-right:8px;vertical-align:-1px"></span>${MFULL[m]}</td>` + WK.map((_, w) => { const p = v(i, m, w, 2); return `<td style="color:${p == null ? '#9A958A' : p > .5 ? '#1C48B0' : p < .5 ? '#C21F36' : '#121315'}">${lean(p, i)}</td>`; }).join('') + '</tr>';
    }
    h += '<tr class="mk"><td>Polymarket</td>' + WK.map((_, w) => `<td>${lean(mkt(i, w), i)}</td>`).join('') + '</tr>';
    document.getElementById('r-table').innerHTML = h;
  }
  sel.onchange = () => { cur = +sel.value; render(); };
  const close = RACES.map((r, i) => i).filter(i => /Toss/.test(RACES[i][2]));
  document.getElementById('r-rand').onclick = () => { let n; do { n = close[Math.floor(Math.random() * close.length)]; } while (n === cur && close.length > 1); cur = n; render(); };
  openRace = i => { cur = i; render(); document.getElementById('race').scrollIntoView({ behavior: 'smooth' }); };
  render();
})();

/* ───────── 04 drift ───────── */
(function () {
  const cv = document.getElementById('drift'), ctx = cv.getContext('2d');
  const S = { w: 0, k: 0, comp: true };
  let pts = [], d = 6, Wc = 0, Hc = 480, anim = null;
  const ML = 26, MR = 26;
  function build() {
    pts = [];
    RACES.forEach((r, i) => {
      if (r[3] < 0) return;
      if (S.comp && /Solid/.test(r[2])) return;
      for (let m = 0; m < 7; m++) pts.push({ i, m, won: r[3], x: null, y: null });
    });
    pts.sort((a, b) => a.m - b.m || a.i - b.i);
  }
  function val(p, k) { return k === 3 ? mkt(p.i, S.w) : v(p.i, p.m, S.w, k); }
  function layout(k, dd) {
    const cols = {}; let mx = 0; const out = new Array(pts.length);
    const span = Wc - ML - MR;
    pts.forEach((p, j) => {
      const q = val(p, k); if (q == null) { out[j] = null; return; }
      const xp = (1 - q) * span; const c = Math.min(Math.floor(xp / dd), Math.floor(span / dd));
      const key = c + (p.won ? 'u' : 'd'); const n = cols[key] = (cols[key] || 0) + 1; if (n > mx) mx = n;
      out[j] = [ML + (c + .5) * dd, Hc / 2 + (p.won ? -1 : 1) * (6 + (n - .5) * dd)];
    });
    return { out, mx };
  }
  function pickD() {
    const avail = Hc / 2 - 30;
    for (let dd = 7; dd > 1; dd -= .25) { let ok = true; for (let k = 0; k < 4 && ok; k++) { const { mx } = layout(k, dd); if (mx * dd > avail) ok = false; } if (ok) return dd; }
    return 1;
  }
  function size() {
    const dpr = window.devicePixelRatio || 1; Wc = cv.clientWidth; cv.width = Wc * dpr; cv.height = Hc * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function draw() {
    ctx.clearRect(0, 0, Wc, Hc);
    const span = Wc - ML - MR;
    ctx.fillStyle = 'rgba(28,72,176,.035)'; ctx.fillRect(0, 0, Wc, Hc / 2);
    ctx.fillStyle = 'rgba(194,31,54,.035)'; ctx.fillRect(0, Hc / 2, Wc, Hc / 2);
    ctx.font = '500 10.5px ' + MONO; ctx.textAlign = 'center';
    [[1, 'D 100'], [.75, 'D 75'], [.5, '50'], [.25, 'R 75'], [0, 'R 100']].forEach(([q, s]) => {
      const x = ML + (1 - q) * span;
      ctx.strokeStyle = q === .5 ? 'rgba(18,19,21,.5)' : 'rgba(18,19,21,.12)'; ctx.setLineDash(q === .5 ? [3, 3] : [2, 4]); ctx.beginPath(); ctx.moveTo(x, 14); ctx.lineTo(x, Hc - 22); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = q > .5 ? '#1C48B0' : q < .5 ? '#C21F36' : '#121315'; ctx.fillText(s, x, Hc - 8);
    });
    ctx.fillStyle = '#121315'; ctx.fillRect(ML - 10, Hc / 2 - .5, span + 20, 1);
    ctx.textAlign = 'left'; ctx.font = '700 10px ' + MONO; ctx.fillStyle = '#1C48B0'; ctx.fillText('DEMOCRAT WON ↑', ML - 10, Hc / 2 - 8 - 0);
    ctx.fillStyle = '#C21F36'; ctx.fillText('REPUBLICAN WON ↓', ML - 10, Hc / 2 + 16);
    ctx.textAlign = 'right'; ctx.font = '700 22px ' + SERIF; ctx.fillStyle = '#121315';
    ctx.fillText(S.k === 3 ? 'The market' : STEPS[S.k], Wc - MR, 34);
    ctx.font = '500 11px ' + MONO; ctx.fillStyle = '#6E6A61'; ctx.fillText(WK[S.w], Wc - MR, 52);
    const r = d * .43;
    for (const p of pts) { if (p.x == null) continue; ctx.fillStyle = MC[p.m]; if (d < 2.6) ctx.fillRect(p.x - d / 2, p.y - d / 2, d - .3, d - .3); else { ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 6.2832); ctx.fill(); } }
  }
  function go(k, instant) {
    S.k = k;
    const { out } = layout(k, d);
    const from = pts.map(p => [p.x, p.y]);
    if (anim) cancelAnimationFrame(anim);
    if (instant) { pts.forEach((p, j) => { if (out[j]) { p.x = out[j][0]; p.y = out[j][1]; } else p.x = null; }); draw(); return; }
    const t0 = performance.now(), dur = 1000;
    const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    const tick = now => {
      let done = true;
      pts.forEach((p, j) => {
        const o = out[j]; if (!o) { p.x = null; return; }
        const f = from[j][0] == null ? o : from[j];
        const delay = (o[0] / Wc) * 350; let t = (now - t0 - delay) / dur; if (t < 1) done = false; t = Math.max(0, Math.min(1, t)); const e = ease(t);
        p.x = f[0] + (o[0] - f[0]) * e; p.y = f[1] + (o[1] - f[1]) * e;
      });
      draw(); if (!done) anim = requestAnimationFrame(tick);
    };
    anim = requestAnimationFrame(tick);
  }
  function reset(instant) { size(); build(); d = pickD(); go(S.k, instant); document.getElementById('d-n').textContent = pts.length.toLocaleString() + ' forecasts · ' + (pts.length / 7) + ' races'; }
  const legend = document.getElementById('d-legend'); legend.innerHTML = MN.map((n, m) => `<span><i style="background:${MC[m]};border-radius:50%"></i>${n}</span>`).join('');
  const wS = seg('d-week', WK, 0, k => { stop(); S.w = k; d = pickD(); go(S.k); });
  const kS = seg('d-stage', ['Before', 'Searched', 'Priced', 'Market'], 0, k => { stop(); go(k); });
  seg('d-set', ['Competitive', 'All'], 0, k => { stop(); S.comp = !k; reset(false); });
  let timer = null; const pb = document.getElementById('d-play');
  function stop() { if (timer) { clearInterval(timer); timer = null; pb.textContent = '▶ Play'; } }
  pb.onclick = () => {
    if (timer) return stop();
    const seq = []; for (let w = 0; w < 5; w++) for (let k = 0; k < 3; k++) seq.push([w, k]); seq.push([4, 3]);
    let n = 0;
    const step = () => { const [w, k] = seq[n]; if (w !== S.w) { S.w = w; wS.set(w); d = pickD(); } kS.set(k); go(k); n++; if (n >= seq.length) stop(); };
    pb.textContent = '❚❚ Pause'; step(); timer = setInterval(step, 1700);
  };
  cv.addEventListener('mousemove', e => {
    const b = cv.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top; let best = null, bd = 100;
    for (const p of pts) { if (p.x == null) continue; const dd = (p.x - x) ** 2 + (p.y - y) ** 2; if (dd < bd) { bd = dd; best = p; } }
    if (best) showTip(e, `<span class="t">${label(best.i)}</span><span style="color:${MC[best.m]}">■</span> ${MFULL[best.m]}<br>${S.k === 3 ? 'Market' : STEPS[S.k]} <b>${lean(val(best, S.k))}</b><br><span class="mu">${wonTxt(best.i)}</span>`); else hideTip();
  });
  cv.addEventListener('mouseleave', hideTip);
  let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => reset(true), 150); });
  reset(true);
  onVisible(cv, () => setTimeout(() => { kS.set(1); go(1); setTimeout(() => { if (!timer && S.k === 1) { kS.set(2); go(2); } }, 1600); }, 300));
})();

/* ───────── 06 sources ───────── */
(function () {
  const svg = document.getElementById('domains'), Dm = D.dom;
  const ox = 186, oy = 54, cw = 63, rh = 31;
  let mx = 0; D.models.forEach(m => Dm.share[m].forEach(x => mx = Math.max(mx, x)));
  MN.forEach((n, m) => { el('rect', { x: ox + m * cw + cw / 2 - 12, y: 18, width: 24, height: 4, fill: MC[m] }, svg); tx(svg, ox + m * cw + cw / 2, 40, n.toUpperCase(), { 'text-anchor': 'middle', 'font-family': MONO, 'font-size': 10.5, 'font-weight': 600, fill: '#121315' }); });
  Dm.domains.forEach((dn, k) => {
    const y = oy + k * rh;
    if (k % 2 === 0) el('rect', { x: 0, y, width: 640, height: rh, fill: '#F3F0E8' }, svg);
    tx(svg, ox - 12, y + rh / 2 + 4, dn, { 'text-anchor': 'end', 'font-family': MONO, 'font-size': 11, fill: '#121315' });
    D.models.forEach((mod, m) => {
      const s = Dm.share[mod][k], side = Math.sqrt(s / mx) * (rh - 5);
      const cx = ox + m * cw + cw / 2, cy = y + rh / 2;
      const r = el('rect', { x: cx - side / 2, y: cy - side / 2, width: side, height: side, fill: MC[m] }, svg);
      const hit = el('rect', { x: cx - cw / 2, y, width: cw, height: rh, fill: 'transparent' }, svg);
      hit.addEventListener('mousemove', e => showTip(e, `<span class="t">${dn}</span>${MFULL[m]}<br><b>${(s * 100).toFixed(1)}%</b> of results shown`));
      hit.addEventListener('mouseleave', hideTip);
    });
  });
  const yb = oy + Dm.domains.length * rh + 22;
  el('line', { x1: 0, x2: 640, y1: yb - 14, y2: yb - 14, stroke: '#121315' }, svg);
  tx(svg, ox - 12, yb + 4, 'different sites', { 'text-anchor': 'end', 'font-family': MONO, 'font-size': 11, fill: '#6E6A61' });
  D.models.forEach((mod, m) => tx(svg, ox + m * cw + cw / 2, yb + 4, Dm.uniq[mod].toLocaleString(), { 'text-anchor': 'middle', 'font-family': MONO, 'font-size': 11, 'font-weight': 700, fill: '#121315' }));

  // ridgeline
  const rg = document.getElementById('ridge');
  const bx0 = 64, bx1 = 410, base0 = 60, step = 36, amp = 56;
  let qm = 0; D.models.forEach(m => { const t = D.ql[m].reduce((a, b) => a + b); D.ql[m].forEach(x => qm = Math.max(qm, x / t)); });
  D.models.forEach((mod, m) => {
    const arr = D.ql[mod], tot = arr.reduce((a, b) => a + b), yb = base0 + m * step;
    let p = `M${bx0},${yb}`;
    arr.forEach((c, k) => { const x = bx0 + (k + .5) / arr.length * (bx1 - bx0); p += `L${x.toFixed(1)},${(yb - c / tot / qm * amp).toFixed(1)}`; });
    p += `L${bx1},${yb}Z`;
    el('path', { d: p, fill: MC[m], 'fill-opacity': .88, stroke: '#FBFAF6', 'stroke-width': 1.4, 'stroke-linejoin': 'round' }, rg);
    tx(rg, 0, yb - 3, MN[m], { 'font-family': MONO, 'font-size': 11, fill: '#121315' });
  });
  const yax = base0 + 6 * step + 18;
  [0, 10, 20, 30, 40].forEach(k => { const x = bx0 + k / 40 * (bx1 - bx0); tx(rg, x, yax, k === 40 ? '40+' : k, { 'text-anchor': 'middle', 'font-family': MONO, 'font-size': 10, fill: '#9A958A' }); });
  tx(rg, bx1, yax + 16, 'WORDS PER QUERY', { 'text-anchor': 'end', 'font-family': MONO, 'font-size': 9.5, fill: '#9A958A', 'letter-spacing': '.08em' });

  // reasoning explorer: generated/reasoning.json.gz, inlined as base64 and unzipped on first view
  const Y = { i: RIX['senate:TX'] ?? 0, m: 2, w: 4 };
  let WHY = null, loading = null;
  const ysel = document.getElementById('y-sel'), ysteps = document.getElementById('y-steps'), ybox = document.getElementById('why');
  fillRaceSelect(ysel);
  ysel.onchange = () => { Y.i = +ysel.value; whyRender(); };
  const yw = seg('y-week', WK, Y.w, k => { Y.w = k; whyRender(); });
  const ym = seg('y-model', MN.map((n, m) => `<span class="sw" style="background:${MC[m]}"></span>${n}`), Y.m, k => { Y.m = k; whyRender(); });
  function ensureWhy() {
    return loading || (loading = getWhy().then(d => { WHY = d; whyRender(); }).catch(() => { ysteps.innerHTML = '<div class="whyload">This browser could not unpack the reasoning.</div>'; }));
  }
  // jump here from another section (the word map's grep lines)
  window.showWhy = (i, m, w) => { Y.i = i; Y.m = m; Y.w = w; ym.set(m); yw.set(w); whyRender(); ensureWhy(); ybox.scrollIntoView({ behavior: 'smooth', block: 'center' }); };
  function whyRender() {
    const { i, m, w } = Y, b = (i * 7 + m) * 5 + w, a = D.traj[i];
    ysel.value = i;
    document.getElementById('y-res').textContent = `${label(i)} · ${officeName(i)}${RACES[i][2] ? ' · Cook ' + RACES[i][2] : ''} · ${wonTxt(i)}`;
    if (!WHY) return;
    const q = WHY.q[b];
    document.getElementById('y-hd').textContent = `${MFULL[m]} · ${WK[w]}`;
    document.getElementById('y-q').innerHTML = `<span class="tag" style="background:${MC[m]};color:${tagInk(m)}">${MN[m].toUpperCase()}</span><span class="p">${WK[w]} ${shortLabel(i)} › </span>${q ? esc(q) : '<span class="p">no search recorded</span>'}`;
    ysteps.innerHTML = STEPS.map((name, s) => {
      const x = a[(m * 5 + w) * 3 + s], p = x < 0 ? null : x / 1000, r = WHY.r[b * 3 + s];
      const pv = p == null ? '' : `<span class="pv" style="background:${pcol(p)};color:${lum(p) ? '#121315' : '#fff'}">${lean(p, i)}</span>`;
      const mp = mkt(i, w);
      const num = p == null ? '' : `<div class="mk">p(${AX(i)[2]}) = ${(p * 100).toFixed(1).replace(/\.0$/, '')}%</div>`;
      const mk = s === 2 && p != null ? `<div class="mk">market shown · ${lean(mp, i)}${mp == null ? '' : ` (p(${AX(i)[2]}) = ${(mp * 100).toFixed(1).replace(/\.0$/, '')}%)`}</div>` : '';
      const txt = p == null ? `<p class="none">${s === 2 ? 'no price was shown this week, so the after-search number stands.' : 'no forecast at this stage.'}<span class="cur"></span></p>` : r ? `<p>${esc(r)}<span class="cur"></span></p>` : '<p class="none">no written reason returned.<span class="cur"></span></p>';
      return `<div class="st"><div class="sh"><span class="sn">$ ${name}</span>${pv}</div>${num}${mk}${txt}</div>`;
    }).join('');
  }
  whyRender();
  onVisible(ybox, ensureWhy);
})();

/* ───────── word map: generated/words.json from extract_words.py ───────── */
(function () {
  const W = JSON.parse(document.getElementById('words-data').textContent);
  const V = W.v, NV = V.length;
  const isPhrase = t => V[t][0].includes(' ');
  const KINDS = [['Words', t => V[t][1] === 'w' && !isPhrase(t)], ['Phrases', t => V[t][1] === 'w' && isPhrase(t)], ['Party talk', t => V[t][1] === 'p'], ['Names &amp; places', t => V[t][1] === 'n']];
  const STG = ['All stages', 'Before', 'Searched', 'Priced'];
  const TI = {}; V.forEach((x, t) => TI[x[0]] = t);
  const S = { who: 0, st: 0, kind: 0, sel: TI['wave'] ?? 0 };
  const slice = () => S.who * 4 + S.st;  // W.sl order: who (0 = all, 1..7 = model) × stage (0 = all, 1..3)
  const minN = j => { const [a, b] = W.N[j]; return Math.max(15, Math.round((a + b) * .0012)); };
  // a, b: reasons using the term when leaning D / R. lr: log2 of the rate ratio (D over R). s: 0..1 share toward D. z: log-odds z-score
  function stat(t, j = slice()) {
    const c = W.c[j], [ND, NR] = W.N[j], a = c[2 * t], b = c[2 * t + 1];
    const rd = (a + .5) / ND, rr = (b + .5) / NR;
    const dl = Math.log((a + 1) / (ND - a + 1)) - Math.log((b + 1) / (NR - b + 1));
    return { a, b, n: a + b, lr: Math.log2(rd / rr), s: rd / (rd + rr), z: dl / Math.sqrt(1 / (a + 1) + 1 / (b + 1)), pd: a / ND, pr: b / NR };
  }
  const side = lr => lr > 0 ? 'the Democrat' : 'the Republican';
  function ratioTxt(q) { return Math.abs(q.lr) < .2 ? 'Used about equally on both sides' : `Used more when favoring ${side(q.lr)}`; }
  const pct = x => x >= .095 ? Math.round(x * 100) + '%' : x >= .001 ? (x * 100).toFixed(1) + '%' : x > 0 ? '<0.1%' : '0%';

  function pool() {
    const j = slice(), mn = minN(j), f = KINDS[S.kind][1], out = [];
    for (let t = 0; t < NV; t++) if (f(t)) { const q = stat(t, j); if (q.n >= mn) out.push([t, q]); }
    return out;
  }

  /* the aisle: a word map, Democrat-leaning words left, Republican-leaning right */
  const svg = document.getElementById('wmap');
  const XL = 44, XR = 956, XC = 500, TOP = 70;
  const gBg = el('g', {}, svg), gB = el('g', {}, svg);
  const nodes = new Map();
  const mctx = document.createElement('canvas').getContext('2d');
  const textW = (str, fs) => { mctx.font = `700 ${fs}px ${COND}`; return mctx.measureText(str).width; };
  function render() {
    const j = slice(), P0 = pool();
    const byZ = P0.slice().sort((x, y) => Math.abs(y[1].z) - Math.abs(x[1].z)).slice(0, 66);
    const byN = P0.slice().sort((x, y) => y[1].n - x[1].n).slice(0, 12);
    const M = new Map(); [...byZ, ...byN].forEach(([t, q]) => M.set(t, q));
    if (S.sel != null && !M.has(S.sel)) { const q = stat(S.sel, j); if (q.n > 0) M.set(S.sel, q); }
    const set = [...M];
    let lim = 2; set.forEach(([, q]) => lim = Math.max(lim, Math.abs(q.lr))); lim = Math.min(7, Math.ceil(lim));
    // power scale, so the crowd of near-even words near the aisle gets room
    const X = lr => { const u = Math.max(-lim, Math.min(lim, lr)) / lim; return XC - Math.sign(u) * Math.abs(u) ** .62 * (XC - XL); };
    const nmax = Math.max(1, ...set.map(([, q]) => q.n));
    // each term is a label: type size by how many reasons used it, centered on its lean, stacked off the midline without overlap
    const items = set.map(([t, q]) => {
      const fs = 10.5 + 19 * Math.sqrt(q.n / nmax), w = textW(V[t][0], fs) + fs * .7, h = fs * 1.3;
      return { t, q, fs, w, h, x: Math.max(4 + w / 2, Math.min(996 - w / 2, X(q.lr))) };
    }).sort((a, b) => b.fs - a.fs);
    const placed = [];
    items.forEach(it => {
      for (let k = 0; k < 900; k++) {
        const dy = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 2;
        if (placed.every(o => Math.abs(o.x - it.x) * 2 >= o.w + it.w + 3 || Math.abs(o.y - dy) * 2 >= o.h + it.h + 2)) { it.y = dy; break; }
        it.y = dy;
      }
      placed.push(it);
    });
    items.forEach(it => it.r = it.h / 2);
    const y0v = Math.min(0, ...items.map(i => i.y - i.r)), y1v = Math.max(0, ...items.map(i => i.y + i.r));
    const mid = TOP + 10 - y0v, H = Math.max(440, mid + y1v + 46);
    svg.setAttribute('viewBox', `0 0 1000 ${H.toFixed(0)}`);

    gBg.innerHTML = '';
    el('rect', { x: 0, y: TOP - 18, width: XC, height: H - TOP - 4, fill: '#1C48B0', 'fill-opacity': .035 }, gBg);
    el('rect', { x: XC, y: TOP - 18, width: XC, height: H - TOP - 4, fill: '#C21F36', 'fill-opacity': .035 }, gBg);
    tx(gBg, XL - 30, 26, '◀ SAID MORE WHEN FAVORING THE DEMOCRAT', { 'font-family': MONO, 'font-size': 11, 'font-weight': 700, fill: '#1C48B0', 'letter-spacing': '.06em' });
    tx(gBg, XR + 30, 26, 'SAID MORE WHEN FAVORING THE REPUBLICAN ▶', { 'text-anchor': 'end', 'font-family': MONO, 'font-size': 11, 'font-weight': 700, fill: '#C21F36', 'letter-spacing': '.06em' });
    el('line', { x1: XC, x2: XC, y1: TOP - 18, y2: H - 30, stroke: '#121315', 'stroke-dasharray': '5 4', 'stroke-width': 1.2 }, gBg);
    tx(gBg, XC, TOP - 26, 'EVEN', { 'text-anchor': 'middle', 'font-family': MONO, 'font-size': 10, fill: '#121315', 'font-weight': 700 });
    tx(gBg, XC, H - 14, 'AISLE', { 'text-anchor': 'middle', 'font-family': MONO, 'font-size': 10, 'font-weight': 700, fill: '#121315', 'letter-spacing': '.14em' });
    tx(gBg, XL - 30, H - 14, 'FREQUENCY', { 'font-family': MONO, 'font-size': 9.5, fill: '#9A958A', 'letter-spacing': '.08em' });

    const keep = new Set();
    items.forEach((it, k) => {
      let nd = nodes.get(it.t);
      if (!nd) {
        const g = el('g', { class: 'wb' }, gB);
        g.style.transform = `translate(${XC}px,${mid}px) scale(.1)`; g.style.opacity = 0;
        const c = el('rect', {}, g);
        const label = el('text', { 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-family': COND, 'font-weight': 700 }, g);
        label.textContent = V[it.t][0];
        nd = { g, c, label };
        g.addEventListener('mousemove', e => showTip(e, `<span class="t">${esc(V[it.t][0])}</span>${ratioTxt(nd.q)}<br>In <b>${pct(nd.q.pd)}</b> of D-leaning reasons<br>In <b>${pct(nd.q.pr)}</b> of R-leaning reasons<br><span class="mu">${nd.q.n.toLocaleString()} reasons · click to read</span>`));
        g.addEventListener('mouseleave', hideTip);
        g.addEventListener('click', () => select(it.t));
        nodes.set(it.t, nd);
        getComputedStyle(g).transform;  // so the first move animates
      }
      keep.add(it.t); nd.q = it.q;
      const fill = Math.abs(it.q.s - .5) < .04 ? '#E6E1D6' : pcol(it.q.s);
      Object.entries({ x: -it.w / 2, y: -it.h / 2, width: it.w, height: it.h, fill }).forEach(([k, v]) => nd.c.setAttribute(k, typeof v === 'number' ? v.toFixed(1) : v));
      nd.label.setAttribute('font-size', it.fs.toFixed(1));
      nd.label.setAttribute('fill', lum(it.q.s) ? '#121315' : '#FBFAF6');
      nd.g.style.transitionDelay = (Math.abs(it.x - XC) * .5) + 'ms';
      nd.g.style.transform = `translate(${it.x.toFixed(1)}px,${(mid + it.y).toFixed(1)}px)`;
      nd.g.style.opacity = 1; nd.g.style.pointerEvents = '';
      nd.g.classList.toggle('sel', it.t === S.sel);
      gB.appendChild(nd.g);
    });
    if (nodes.has(S.sel) && keep.has(S.sel)) gB.appendChild(nodes.get(S.sel).g);  // selected ring on top
    nodes.forEach((nd, t) => { if (!keep.has(t)) { nd.g.style.transitionDelay = '0ms'; nd.g.style.opacity = 0; nd.g.style.pointerEvents = 'none'; nd.g.classList.remove('sel'); } });
    const [ND, NR] = W.N[j];
    document.getElementById('w-n').textContent = `${set.length} of ${P0.length.toLocaleString()} terms · ${(ND + NR).toLocaleString()} reasons, ${ND.toLocaleString()} leaning D and ${NR.toLocaleString()} leaning R`;
  }

  /* tug of war: the most lopsided terms on each side */
  const tug = document.getElementById('wtug');
  function renderTug() {
    const j = slice(), mn = minN(j) * 2;
    const P0 = pool().filter(([, q]) => q.n >= mn).sort((x, y) => y[1].lr - x[1].lr);
    const dem = P0.filter(([, q]) => q.lr > 0).slice(0, 10), rep = P0.filter(([, q]) => q.lr < 0).slice(-10).reverse();
    tug.innerHTML = '';
    const C = 280, L = 168, top = 46, rh = 36;
    const mx = Math.max(1, ...[...dem, ...rep].map(([, q]) => Math.abs(q.lr)));
    tx(tug, 14, 20, '◀ PULLS DEMOCRAT', { 'font-family': MONO, 'font-size': 10.5, 'font-weight': 700, fill: '#1C48B0', 'letter-spacing': '.06em' });
    tx(tug, 546, 20, 'PULLS REPUBLICAN ▶', { 'text-anchor': 'end', 'font-family': MONO, 'font-size': 10.5, 'font-weight': 700, fill: '#C21F36', 'letter-spacing': '.06em' });
    // the rope
    el('path', { d: `M14,32 L546,32`, stroke: '#9A958A', 'stroke-width': 3, 'stroke-dasharray': '4 2' }, tug);
    el('rect', { x: C - 2, y: 24, width: 4, height: 16, fill: '#D0021B' }, tug);
    el('line', { x1: C, x2: C, y1: 40, y2: top + 10 * rh, stroke: '#121315' }, tug);
    const row = (arr, dir) => arr.forEach(([t, q], k) => {
      const y = top + k * rh, w = Math.abs(q.lr) / mx * L, sel = t === S.sel;
      const g = el('g', { class: 'tg' + (sel ? ' sel' : '') }, tug);
      el('rect', { x: dir < 0 ? C - L - 110 : C, y, width: L + 110, height: rh - 4, fill: sel ? '#ECE8DE' : 'transparent' }, g);
      const b = el('rect', { x: dir < 0 ? C : C, y: y + 7, width: 0, height: rh - 18, fill: pcol(q.s), style: 'transition:width .7s cubic-bezier(.3,1,.4,1),x .7s cubic-bezier(.3,1,.4,1)' }, g);
      requestAnimationFrame(() => requestAnimationFrame(() => { b.setAttribute('width', w); if (dir < 0) b.setAttribute('x', C - w); }));
      let name = V[t][0]; if (name.length > 17) name = name.slice(0, 16) + '…';
      tx(g, C + dir * (w + 7), y + rh / 2, name, { 'text-anchor': dir < 0 ? 'end' : 'start', 'dominant-baseline': 'central', 'font-family': COND, 'font-size': 14, 'font-weight': 700, fill: '#121315' });
      g.addEventListener('mousemove', e => showTip(e, `<span class="t">${esc(V[t][0])}</span>${ratioTxt(q)}<br><span class="mu">${q.n.toLocaleString()} reasons</span>`));
      g.addEventListener('mouseleave', hideTip);
      g.addEventListener('click', () => select(t));
    });
    row(dem, -1); row(rep, 1);
    tx(tug, C, top + 10 * rh + 14, `AT LEAST ${mn} REASONS EACH`, { 'text-anchor': 'middle', 'font-family': MONO, 'font-size': 9.5, fill: '#9A958A', 'letter-spacing': '.08em' });
  }

  /* word file: the selected term, by model */
  const file = document.getElementById('wfile');
  function renderFree() {
    let h = `<div class="wf-k">Free search${S.who ? ' · ' + MFULL[S.who - 1] : ''}${S.st ? ' · ' + STEPS[S.st - 1] : ''}</div><div class="wf-w">“${esc(S.free)}”</div>`;
    if (WHY) {
      const { d, r } = matches();
      h += `<div class="wf-n"><div><b>${(d.length + r.length).toLocaleString()}</b><span>reasons</span></div><div><b style="color:#1C48B0">${d.length.toLocaleString()}</b><span>leaning D</span></div><div><b style="color:#C21F36">${r.length.toLocaleString()}</b><span>leaning R</span></div></div>`;
    }
    h += `<div class="sub wf-sub">Not in the word map, which only lists words found in at least 60 reasons. The lists below search every reason, and the title of every page the models were shown.</div>`;
    file.innerHTML = h;
  }
  function renderFile() {
    if (S.free) return renderFree();
    const t = S.sel, q = stat(t), term = V[t][0], kindName = ['plain word', 'party word', 'name or place'][['w', 'p', 'n'].indexOf(V[t][1])];
    const col = Math.abs(q.lr) < .2 ? '#121315' : q.lr > 0 ? '#1C48B0' : '#C21F36';
    let h = `<div class="wf-k">Word file · ${isPhrase(t) ? 'phrase' : kindName}${S.who ? ' · ' + MFULL[S.who - 1] : ''}${S.st ? ' · ' + STEPS[S.st - 1] : ''}</div>
      <div class="wf-w">“${esc(term)}”</div><div class="wf-v" style="color:${col}">${ratioTxt(q)}</div>
      <div class="wf-n"><div><b>${q.n.toLocaleString()}</b><span>reasons</span></div><div><b style="color:#1C48B0">${pct(q.pd)}</b><span>of D-leaning</span></div><div><b style="color:#C21F36">${pct(q.pr)}</b><span>of R-leaning</span></div></div>`;
    // by model, at the chosen stage
    const rows = MN.map((n, m) => ({ m, q: stat(t, (m + 1) * 4 + S.st) }));
    const lim = Math.max(2, Math.min(7, Math.ceil(Math.max(...rows.filter(r => r.q.n).map(r => Math.abs(r.q.lr)), 0))));
    const x0 = 70, x1 = 410, xc = (x0 + x1) / 2, X = lr => xc - Math.max(-lim, Math.min(lim, lr)) / lim * (xc - x0);
    let s = `<svg viewBox="0 0 420 ${7 * 19 + 22}" class="wf-svg">`;
    s += `<text x="${x0}" y="10" font-family="${MONO}" font-size="9" fill="#1C48B0">◀ D</text><text x="${x1}" y="10" text-anchor="end" font-family="${MONO}" font-size="9" fill="#C21F36">R ▶</text><line x1="${xc}" x2="${xc}" y1="14" y2="${7 * 19 + 18}" stroke="#121315" stroke-dasharray="3 3"/>`;
    const nmx = Math.max(1, ...rows.map(r => r.q.n));
    rows.forEach(({ m, q: r }, k) => {
      const y = 26 + k * 19;
      s += `<text x="0" y="${y + 4}" font-family="${MONO}" font-size="10.5" font-weight="${S.who === m + 1 ? 700 : 500}" fill="#121315">${MN[m]}</text><line x1="${x0}" x2="${x1}" y1="${y}" y2="${y}" stroke="#E4DFD3"/>`;
      if (r.n) s += `<circle class="wf-dot" data-m="${m}" cx="${X(r.lr).toFixed(1)}" cy="${y}" r="${(2.5 + 6 * Math.sqrt(r.n / nmx)).toFixed(1)}" fill="${MC[m]}" stroke="#FBFAF6"/>`;
      else s += `<text x="${xc + 6}" y="${y + 3}" font-family="${MONO}" font-size="9" fill="#9A958A">never used</text>`;
    });
    s += '</svg>';
    h += `<div class="sub wf-sub">By model${S.st ? ' · ' + STEPS[S.st - 1].toLowerCase() : ''}</div>${s}`;
    file.innerHTML = h;
    file.querySelectorAll('.wf-dot').forEach(c => {
      const m = +c.dataset.m, r = rows[m].q;
      c.addEventListener('mousemove', e => showTip(e, `<span class="t">${MFULL[m]}</span>“${esc(term)}” · ${ratioTxt(r)}<br><span class="mu">${r.n.toLocaleString()} reasons (${r.a} D-leaning, ${r.b} R-leaning)</span>`));
      c.addEventListener('mouseleave', hideTip);
      c.addEventListener('click', () => { S.who = m + 1; mSeg.set(S.who); update(); });
    });
  }

  /* grep: the term in context, half from each side */
  const gl = document.getElementById('wg-lines'), gs = document.getElementById('wg-sum'), gbox = document.getElementById('wgrep');
  let WHY = null; const cache = new Map();
  function rx(term) {
    const body = term.split(' ').map(p => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/'/g, "['’]")).join("(?:['’]s)?\\s+");
    return new RegExp(`(?<![\\p{L}\\p{N}_'’-])${body}(?![\\p{L}\\p{N}_-])`, 'iu');
  }
  function matches() {
    const key = (S.free ? 'f:' + S.free : S.sel) + ':' + S.who + ':' + S.st;
    if (cache.has(key)) return cache.get(key);
    const re = rx(S.free || V[S.sel][0]), d = [], r = [], R = WHY.r;
    for (let k = 0; k < R.length; k++) {
      const x = R[k]; if (!x) continue;
      const i = Math.floor(k / 105), rem = k % 105, m = Math.floor(rem / 15), s = rem % 3;
      if (S.who && m !== S.who - 1) continue;
      if (S.st && s !== S.st - 1) continue;
      if (RACES[i][3] === -2) continue;
      const p = D.traj[i][rem]; if (p < 0 || p === 500) continue;
      if (re.test(x)) (p > 500 ? d : r).push(k);
    }
    const out = { d, r, re }; cache.set(key, out); return out;
  }
  const shuf = a => { a = a.slice(); for (let k = a.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [a[k], a[j]] = [a[j], a[k]]; } return a; };
  // every match, D- and R-leaning lines alternating in random order, drawn in pages as the list scrolls
  let order = [], shown = 0, curRe = null;
  const PAGE = 40;
  function lineHtml(k) {
      const re = curRe, x = WHY.r[k], i = Math.floor(k / 105), rem = k % 105, m = Math.floor(rem / 15), w = Math.floor(rem % 15 / 3), s = rem % 3, p = D.traj[i][rem] / 1000;
      const mt = re.exec(x), a = mt.index, b = a + mt[0].length;
      let L = x.slice(Math.max(0, a - 90), a), Rt = x.slice(b, b + 90);
      if (a > 90) L = '…' + L.replace(/^\S*\s/, ''); if (b + 90 < x.length) Rt = Rt.replace(/\s\S*$/, '') + '…';
      return `<div class="gl" data-i="${i}" data-m="${m}" data-w="${w}"><span class="pv" style="background:${pcol(p)};color:${lum(p) ? '#121315' : '#fff'}">${lean(p, i)}</span><span class="tag" style="background:${MC[m]};color:${tagInk(m)}">${MN[m].toUpperCase()}</span><span class="gm">${WK[w]} · ${shortLabel(i)} · ${['before', 'searched', 'priced'][s]}</span><span class="gx">${esc(L)}<mark>${esc(mt[0])}</mark>${esc(Rt)}</span></div>`;
  }
  function more() {
    if (shown >= order.length) return;
    gl.insertAdjacentHTML('beforeend', order.slice(shown, shown + PAGE).map(lineHtml).join(''));
    shown = Math.min(order.length, shown + PAGE);
  }
  function grep() {
    if (!WHY) return;
    const { d, r, re } = matches();
    const a = shuf(d), b = shuf(r); order = [];
    for (let k = 0; k < Math.max(a.length, b.length); k++) { if (k < a.length) order.push(a[k]); if (k < b.length) order.push(b[k]); }
    curRe = re; shown = 0; gl.scrollTop = 0;
    gs.innerHTML = order.length ? `${order.length.toLocaleString()} matching reason${order.length === 1 ? '' : 's'} · <span style="color:#8FA6DC">${d.length.toLocaleString()} leaning D</span> · <span style="color:#E59AA4">${r.length.toLocaleString()} leaning R</span>` : '';
    if (!order.length) { gl.innerHTML = '<div class="whyload">no lines match here.<span class="cur"></span></div>'; return; }
    gl.innerHTML = ''; more();
  }
  gl.addEventListener('scroll', () => { if (gl.scrollTop + gl.clientHeight > gl.scrollHeight - 200) more(); });
  gl.addEventListener('click', e => { const n = e.target.closest('.gl'); if (n && window.showWhy) window.showWhy(+n.dataset.i, +n.dataset.m, +n.dataset.w); });
  onVisible(gbox, () => getWhy().then(x => { WHY = x; grep(); }).catch(() => { gl.innerHTML = '<div class="whyload">This browser could not unpack the reasoning.</div>'; }));

  /* pages: titles the models were shown that contain the term */
  const tl = document.getElementById('wt-lines'), ts = document.getElementById('wt-sum');
  let PAGES = null, hits = [], drawn = 0, tRe = null, week = 0;
  // like rx, but a hyphen ends a word ("anti-abortion") and a plural or possessive ending is allowed
  const rxT = term => new RegExp(rx(term).source.replace("_'’-])", "_'’])").replace(/\(\?!\[[^\]]*\]\)$/, "(?:['’]?s)?(?![\\p{L}\\p{N}_])"), 'iu');
  function pageHtml([title, url, reads]) {
    const mt = tRe.exec(title), a = mt.index, b = a + mt[0].length;
    const ms = [...new Set(reads.map(c => Math.floor(c % 35 / 5)))].sort((x, y) => x - y);
    const rs = [...new Set(reads.map(c => Math.floor(c / 35)))], c0 = reads[0];
    const ws = [...new Set(reads.map(c => c % 5))].sort((x, y) => x - y);
    const when = ws.length === 1 ? WK[ws[0]] : `${ws.length} weeks`;
    const where = shortLabel(rs[0]) + (rs.length > 1 ? ` +${rs.length - 1}` : '');
    const dom = url.replace(/^https?:\/\/(www\.)?/, '').split(/[/?#]/)[0];
    return `<div class="pl"><span class="tags">${ms.map(m => `<span class="tag" style="background:${MC[m]};color:${tagInk(m)}">${MN[m].toUpperCase()}</span>`).join('')}</span><button data-c="${c0}" title="Read the reasoning for this race">${when} · ${where}</button><span><a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(title.slice(0, a))}<mark>${esc(mt[0])}</mark>${esc(title.slice(b))}</a> <span class="dm">${esc(dom)}${reads.length > 1 ? ` · shown ${reads.length} times` : ''}</span></span></div>`;
  }
  function morePages() {
    if (drawn >= hits.length) return;
    tl.insertAdjacentHTML('beforeend', hits.slice(drawn, drawn + PAGE).map(pageHtml).join(''));
    drawn = Math.min(hits.length, drawn + PAGE);
  }
  function pages() {
    if (!PAGES) return;
    tRe = rxT(S.free || V[S.sel][0]); hits = []; drawn = 0; tl.scrollTop = 0;
    const races = new Set(); let n = 0;
    for (const [t, u, r] of PAGES) {
      if (!tRe.test(t)) continue;
      const k = r.filter(c => (!S.who || Math.floor(c % 35 / 5) === S.who - 1) && (!week || c % 5 === week - 1));
      if (!k.length) continue;
      hits.push([t, u, k]); n += k.length; k.forEach(c => races.add(Math.floor(c / 35)));
    }
    hits.sort((x, y) => y[2].length - x[2].length);
    const pl = (k, w) => `${k.toLocaleString()} ${w}${k === 1 ? '' : 's'}`;
    ts.textContent = hits.length ? `${pl(hits.length, 'page')} · shown ${pl(n, 'time')} · ${pl(races.size, 'race')}` : '';
    tl.innerHTML = hits.length ? '' : '<div class="whyload">no page titles match here.<span class="cur"></span></div>';
    morePages();
  }
  const loadPages = () => getTitles().then(T => { PAGES = T; pages(); }).catch(() => { tl.innerHTML = '<div class="whyload">The page titles could not be loaded.</div>'; });
  tl.addEventListener('scroll', () => { if (tl.scrollTop + tl.clientHeight > tl.scrollHeight - 200) morePages(); });
  tl.addEventListener('click', e => { const b = e.target.closest('button'); if (b && window.showWhy) { const c = +b.dataset.c; window.showWhy(Math.floor(c / 35), Math.floor(c % 35 / 5), c % 5); } });
  seg('w-week', ['All', ...WK], 0, k => { week = k; pages(); });
  onVisible(document.getElementById('wpages'), loadPages);

  function update() { render(); renderTug(); renderFile(); grep(); pages(); }
  function select(t, jump) {
    S.sel = t; S.free = null;
    if (jump) { const k = KINDS.findIndex(([, f]) => f(t)); if (k >= 0 && k !== S.kind) { S.kind = k; kSeg.set(k); } }
    update();
  }
  const mSeg = seg('w-model', ['All', ...MN.map((n, m) => `<span class="sw" style="background:${MC[m]}"></span>${n}`)], 0, k => { S.who = k; update(); });
  seg('w-step', STG, 0, k => { S.st = k; update(); });
  const kSeg = seg('w-kind', KINDS.map(k => k[0]), 0, k => {
    S.kind = k;
    if (!KINDS[k][1](S.sel)) { const P0 = pool().sort((x, y) => Math.abs(y[1].z) - Math.abs(x[1].z)); if (P0.length) S.sel = P0[0][0]; }
    update();
  });
  const find = document.getElementById('w-find'), dl = document.getElementById('w-list');
  dl.innerHTML = V.map(x => `<option value="${esc(x[0])}">`).join('');
  find.addEventListener('change', go); find.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
  function go() {
    const q = find.value.trim().toLowerCase().replace(/’/g, "'").replace(/\s+/g, ' '), t = TI[q];
    find.classList.remove('miss');
    if (t != null) { select(t, true); svg.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
    if (!q) return;
    // not in the word map: search every reason for it
    getWhy().then(x => {
      WHY = x; S.free = q; renderFile(); grep();
      gbox.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return loadPages();
    }).then(() => {
      if (S.free === q && !matches().d.length && !matches().r.length && !hits.length) find.classList.add('miss');
    });
  }
  find.addEventListener('input', () => find.classList.remove('miss'));
  renderTug(); renderFile(); grep();
  onVisible(svg, () => setTimeout(render, 120));
})();

/* ───────── 09 yes + no ───────── */
(function () {
  const svg = document.getElementById('coh');
  const ox = 160, x1 = 980, X = v => ox + v / 200 * (x1 - ox), rowH = 64, top = 16;
  const B = 100; const hists = D.models.map(mod => { const h = new Array(B).fill(0); D.coh[mod].forEach(s => h[Math.min(B - 1, Math.max(0, Math.floor(s / 2)))]++); return h; });
  const mx = Math.max(...hists.flat());
  hists.forEach((h, m) => {
    const base = top + m * rowH + 50;
    el('line', { x1: ox, x2: x1, y1: base + .5, y2: base + .5, stroke: '#D7D1C3' }, svg);
    el('rect', { x: 0, y: base - 20, width: 4, height: 16, fill: MC[m] }, svg);
    tx(svg, 12, base - 7, MN[m].toUpperCase(), { 'font-family': MONO, 'font-size': 11.5, 'font-weight': 700, fill: '#121315' });
    const n = D.coh[D.models[m]].length, on = D.coh[D.models[m]].filter(s => s === 100).length;
    tx(svg, 12, base + 8, `${Math.round(on / n * 100)}% exactly 100`, { 'font-family': MONO, 'font-size': 10, fill: '#6E6A61' });
    h.forEach((c, k) => { if (!c) return; const hh = Math.sqrt(c / mx) * 46; el('rect', { x: X(k * 2) + .5, y: base - hh, width: (x1 - ox) / B - 1, height: hh, fill: k === 50 ? '#121315' : MC[m] }, svg); });
  });
  const yb = top + 7 * rowH + 8;
  el('line', { x1: X(100), x2: X(100), y1: top, y2: yb - 10, stroke: '#D0021B', 'stroke-dasharray': '3 3' }, svg);
  [0, 50, 100, 150, 200].forEach(t => tx(svg, X(t), yb + 6, t, { 'text-anchor': 'middle', 'font-family': MONO, 'font-size': 10.5, fill: t === 100 ? '#D0021B' : '#9A958A' }));
  tx(svg, x1, yb + 22, 'P(YES) + P(NO), POINTS', { 'text-anchor': 'end', 'font-family': MONO, 'font-size': 9.5, fill: '#9A958A', 'letter-spacing': '.08em' });
})();

/* ───────── 10 scorecard ───────── */
(function () {
  const svg = document.getElementById('board');
  const ox = 178, cw = 162, rowH = 54, top = 46, sc = 140 / 8;
  WK.forEach((k, w) => {
    tx(svg, ox + w * cw, 18, k, { 'font-family': MONO, 'font-size': 12, 'font-weight': 700, fill: '#121315' });
  });
  el('line', { x1: 0, x2: 1000, y1: 30, y2: 30, stroke: '#121315' }, svg);
  D.models.forEach((mod, m) => {
    const y = top + m * rowH;
    if (m % 2 === 1) el('rect', { x: 0, y: y - 8, width: 1000, height: rowH, fill: '#F3F0E8' }, svg);
    el('rect', { x: 0, y: y + 4, width: 4, height: 22, fill: MC[m] }, svg);
    tx(svg, 12, y + 20, MFULL[m], { 'font-family': SERIF, 'font-size': 14.5, 'font-weight': 700, fill: '#121315' });
    D.sc[mod].forEach((row, w) => {
      const x = ox + w * cw;
      ['#BDB6A6', '#6E6A61', '#121315'].forEach((c, s) => {
        const val = row[s];
        const r = el('rect', { x, y: y + s * 12, width: 0, height: 9, fill: c, style: `transition:width .8s ${w * 80 + s * 60 + m * 30}ms ease` }, svg);
        r.dataset.w = Math.min(val, 8) * sc;
        const hit = el('rect', { x, y: y + s * 12 - 1.5, width: 150, height: 12, fill: 'transparent' }, svg);
        hit.addEventListener('mousemove', e => showTip(e, `<span class="t">${MFULL[m]}</span>${WK[w]} · ${STEPS[s]}<br>Brier ×100 <b>${val.toFixed(2)}</b><br><span class="mu">Market ${row[3].toFixed(2)}</span>`));
        hit.addEventListener('mouseleave', hideTip);
      });
      tx(svg, x + Math.min(row[2], 8) * sc + 6, y + 32, row[2].toFixed(2), { 'font-family': MONO, 'font-size': 10.5, 'font-weight': 700, fill: '#121315' });
      el('rect', { x: x + row[3] * sc - 1, y: y - 4, width: 2, height: 37, fill: '#D0021B' }, svg);
    });
  });
  const yb = top + 7 * rowH + 6;
  WK.forEach((_, w) => [0, 4, 8].forEach(t => tx(svg, ox + w * cw + t * sc, yb, t, { 'text-anchor': 'middle', 'font-family': MONO, 'font-size': 9.5, fill: '#9A958A' })));
  onVisible(svg, () => svg.querySelectorAll('rect[data-w]').forEach(r => r.setAttribute('width', r.dataset.w)));

  // calibration
  const cg = document.getElementById('calib');
  const S = 124, gap = (1000 - 7 * S) / 6;
  D.models.forEach((mod, m) => {
    const x0 = m * (S + gap), y0 = 26, s = S - 8;
    tx(cg, x0, 14, MN[m].toUpperCase(), { 'font-family': MONO, 'font-size': 11, 'font-weight': 700, fill: '#121315' });
    el('rect', { x: x0, y: 18, width: 24, height: 3, fill: MC[m] }, cg);
    el('rect', { x: x0, y: y0, width: s, height: s, fill: '#F3F0E8', stroke: '#D7D1C3' }, cg);
    el('line', { x1: x0, y1: y0 + s, x2: x0 + s, y2: y0, stroke: '#121315', 'stroke-dasharray': '2 3', 'stroke-opacity': .5 }, cg);
    const bins = D.cal[mod].filter(b => b[0] > 0);
    const mx = Math.max(...D.cal[mod].map(b => b[0]));
    let p = ''; bins.forEach((b, k) => { p += (k ? 'L' : 'M') + (x0 + b[2] * s).toFixed(1) + ',' + (y0 + (1 - b[1]) * s).toFixed(1); });
    el('path', { d: p, fill: 'none', stroke: MC[m], 'stroke-width': 1.6 }, cg);
    bins.forEach(b => { const c = el('circle', { cx: x0 + b[2] * s, cy: y0 + (1 - b[1]) * s, r: 1.8 + Math.sqrt(b[0] / mx) * 6, fill: MC[m], stroke: '#FBFAF6', 'stroke-width': 1 }, cg); c.addEventListener('mousemove', e => showTip(e, `<span class="t">${MFULL[m]}</span>Said ${P(b[2])}% D on average<br>Democrat won <b>${P(b[1])}%</b><br><span class="mu">${b[0]} races</span>`)); c.addEventListener('mouseleave', hideTip); });
    tx(cg, x0, y0 + s + 13, '0', { 'font-family': MONO, 'font-size': 9, fill: '#9A958A' });
    tx(cg, x0 + s, y0 + s + 13, '100', { 'text-anchor': 'end', 'font-family': MONO, 'font-size': 9, fill: '#9A958A' });
  });
  tx(cg, 1000, 196, 'SAID → · HAPPENED ↑ · % DEMOCRAT', { 'text-anchor': 'end', 'font-family': MONO, 'font-size': 9.5, fill: '#9A958A', 'letter-spacing': '.06em' });
})();

/* ───────── cite ───────── */
(function () {
  const b = document.getElementById('cite-copy'), t = document.getElementById('cite-bib');
  b.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(t.textContent); b.textContent = 'Copied'; }
    catch (e) { getSelection().selectAllChildren(t); b.textContent = 'Selected'; }  // clipboard blocked: select it instead
    setTimeout(() => { b.textContent = 'Copy'; }, 2000);
  });
})();
