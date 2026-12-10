/* ==========================================================================
   LIFEOPT — tiny dependency-free SVG chart library
   ========================================================================== */
var Charts = (function () {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const COLORS = {
    act: { sleep: '#6C86D6', skills: '#C98A2B', essential: '#8C93A0', family: '#E2705C', work: '#2EA89F', leisure: '#AD84D6', exercise: '#74AE45', care: '#D0699B' },
    obj: { wealth: '#C98A2B', career: '#2EA89F', relationships: '#E2705C', wellbeing: '#74AE45', happiness: '#AD84D6', freedom: '#6C86D6' },
    fin: { essential: '#8C93A0', discretionary: '#AD84D6', savings: '#2EA89F', debt: '#E2705C', education: '#C98A2B' }
  };
  const ACT_ORDER = ['sleep', 'skills', 'essential', 'family', 'work', 'leisure', 'exercise', 'care'];
  const css = { grid: 'var(--grid)', axis: 'var(--text-3)', text: 'var(--text-2)' };

  /* ---------- helpers ------------------------------------------------------ */
  const el = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); if (attrs) for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };
  const txt = (parent, x, y, s, attrs) => { const t = el('text', Object.assign({ x, y, fill: css.text, 'font-size': 11 }, attrs || {}), parent); t.textContent = s; return t; };
  function niceTicks(min, max, n) {
    if (max === min) { max = min + 1; }
    const span = max - min, step0 = span / Math.max(1, n), mag = Math.pow(10, Math.floor(Math.log10(step0)));
    const norm = step0 / mag, step = (norm < 1.5 ? 1 : norm < 3 ? 2 : norm < 7 ? 5 : 10) * mag;
    const t0 = Math.ceil(min / step) * step, out = [];
    for (let v = t0; v <= max + step * 1e-6; v += step) out.push(+v.toFixed(10));
    return out;
  }
  const fmtMoney = v => { const a = Math.abs(v); const s = a >= 1e6 ? '$' + (a / 1e6).toFixed(a >= 1e7 ? 0 : 1).replace(/\.0$/, '') + 'M' : a >= 1e3 ? '$' + Math.round(a / 1e3) + 'k' : '$' + Math.round(a); return v < 0 ? '−' + s : s; };
  const fmtHrs = v => { v = +v; const a = Math.abs(v), m = Math.round(a * 60); return (a < 1 && m < 60 && m > 0) ? (v < 0 ? '−' : '') + m + ' min' : v.toFixed(1) + ' h'; };
  const fmtMoneyFull = v => (v < 0 ? '−' : '') + '$' + Math.abs(Math.round(v)).toLocaleString('en-US');
  const roMap = new WeakMap();
  let ro = null;
  function onResize(host, fn) {
    if (typeof ResizeObserver === 'undefined') return;
    if (!ro) ro = new ResizeObserver(entries => entries.forEach(en => { const f = roMap.get(en.target); if (f && Math.abs((f.w || 0) - en.contentRect.width) > 4) { f.w = en.contentRect.width; f.fn(); } }));
    roMap.set(host, { fn, w: host.clientWidth }); ro.observe(host);
  }
  function prep(host) { host.innerHTML = ''; host.classList.add('chart-host'); const tt = document.createElement('div'); tt.className = 'tt'; return tt; }
  function placeTip(host, tt, x, y, html) {
    tt.innerHTML = html; tt.style.display = 'block';
    const w = tt.offsetWidth, W = host.clientWidth;
    let left = x + 14; if (left + w > W) left = x - w - 14; if (left < 0) left = 0;
    tt.style.left = left + 'px'; tt.style.top = Math.max(0, y - tt.offsetHeight / 2) + 'px';
  }

  /* ---------- line chart --------------------------------------------------- */
  function line(host, o) {
    const render = () => {
      const tt = prep(host);
      const W = Math.max(280, host.clientWidth || 640), H = o.height || 260;
      const m = { l: o.yFmt === fmtMoney ? 52 : 40, r: 14, t: 10, b: o.xLabel ? 44 : 28 };
      const hidden = host._hidden || (host._hidden = new Set());
      if (o.legend !== false && o.series.length > 1) {
        const lg = document.createElement('div'); lg.className = 'legend';
        o.series.forEach(s => {
          const b = document.createElement('button'); b.type = 'button'; b.className = 'lg-item' + (hidden.has(s.key) ? ' off' : '');
          b.innerHTML = '<i style="background:' + s.color + (s.dash ? ';opacity:.7' : '') + '"></i>' + s.label;
          b.onclick = () => { hidden.has(s.key) ? hidden.delete(s.key) : hidden.add(s.key); render(); };
          lg.appendChild(b);
        });
        host.appendChild(lg);
      }
      const wrap = document.createElement('div'); wrap.className = 'svg-wrap'; host.appendChild(wrap);
      const svg = el('svg', { viewBox: '0 0 ' + W + ' ' + H, width: W, height: H, role: 'img', 'aria-label': o.label || 'Line chart' }); wrap.appendChild(svg); wrap.appendChild(tt);
      const vis = o.series.filter(s => !hidden.has(s.key));
      const xs = o.xs, x0 = xs[0], x1 = xs[xs.length - 1];
      let ymin = o.yMin != null ? o.yMin : Infinity, ymax = o.yMax != null ? o.yMax : -Infinity;
      vis.forEach(s => s.values.forEach(v => { if (v == null) return; if (o.yMin == null && v < ymin) ymin = v; if (o.yMax == null && v > ymax) ymax = v; }));
      if (!isFinite(ymin)) { ymin = 0; ymax = 1; }
      if (o.yMin == null && ymin > 0 && o.zero !== false) ymin = 0;
      const ticks = niceTicks(ymin, ymax, 4); if (o.yMax == null) ymax = Math.max(ymax, ticks[ticks.length - 1]); if (o.yMin == null) ymin = Math.min(ymin, ticks[0]);
      const X = v => m.l + (v - x0) / (x1 - x0 || 1) * (W - m.l - m.r), Y = v => H - m.b - (v - ymin) / (ymax - ymin || 1) * (H - m.t - m.b);
      ticks.forEach(t => { el('line', { x1: m.l, x2: W - m.r, y1: Y(t), y2: Y(t), stroke: css.grid, 'stroke-width': t === 0 ? 1.2 : 1 }, svg); txt(svg, m.l - 6, Y(t) + 4, (o.yFmt || (v => v))(t), { 'text-anchor': 'end', fill: css.axis }); });
      const xt = niceTicks(x0, x1, Math.max(3, Math.floor((W - m.l) / 70)));
      xt.forEach(t => txt(svg, X(t), H - 8, (o.xFmt || (v => v))(t), { 'text-anchor': 'middle', fill: css.axis }));
      if (o.xLabel) txt(svg, W - m.r, H - 4, o.xLabel, { 'text-anchor': 'end', fill: css.axis, 'font-size': 10 });
      if (o.split != null) {
        el('rect', { x: m.l, y: m.t, width: Math.max(0, X(o.split) - m.l), height: H - m.t - m.b, fill: 'var(--teal)', opacity: 0.05 }, svg);
        el('line', { x1: X(o.split), x2: X(o.split), y1: m.t, y2: H - m.b, stroke: 'var(--text-3)', 'stroke-dasharray': '3 3' }, svg);
        txt(svg, X(o.split) - 6, m.t + 10, 'lived', { 'text-anchor': 'end', fill: css.axis, 'font-size': 10 }); txt(svg, X(o.split) + 6, m.t + 10, 'projected', { fill: css.axis, 'font-size': 10 });
      }
      (o.bands || []).forEach(b => { el('rect', { x: X(b.from), y: m.t, width: Math.max(0, X(b.to) - X(b.from)), height: H - m.t - m.b, fill: b.color || 'var(--text-3)', opacity: 0.07 }, svg); });
      (o.marks || []).forEach(mk => {
        el('line', { x1: X(mk.x), x2: X(mk.x), y1: m.t, y2: H - m.b, stroke: mk.color || 'var(--amber)', 'stroke-dasharray': '2 3', opacity: 0.8 }, svg);
        if (mk.label) txt(svg, X(mk.x) + 4, m.t + (mk.dy || 22), mk.label, { fill: mk.color || 'var(--amber)', 'font-size': 10 });
      });
      vis.forEach(s => {
        let d = '', pen = false;
        s.values.forEach((v, i) => { if (v == null) { pen = false; return; } d += (pen ? 'L' : 'M') + X(xs[i]).toFixed(1) + ' ' + Y(v).toFixed(1); pen = true; });
        if (o.area && vis.length === 1) {
          const a = el('path', { d: d + 'L' + X(xs[xs.length - 1]).toFixed(1) + ' ' + Y(Math.max(ymin, 0)).toFixed(1) + 'L' + X(xs[0]).toFixed(1) + ' ' + Y(Math.max(ymin, 0)).toFixed(1) + 'Z', fill: s.color, opacity: 0.08 }, svg);
        }
        el('path', { d, fill: 'none', stroke: s.color, 'stroke-width': s.width || 2, 'stroke-dasharray': s.dash || '', 'stroke-linejoin': 'round', 'stroke-linecap': 'round', opacity: s.opacity || 1 }, svg);
        // end label (direct label)
        if (o.endLabels !== false && vis.length <= 6) {
          let li = s.values.length - 1; while (li > 0 && s.values[li] == null) li--;
          if (li >= 0 && s.values[li] != null && !s.dash) el('circle', { cx: X(xs[li]), cy: Y(s.values[li]), r: 3, fill: s.color, stroke: 'var(--panel)', 'stroke-width': 2 }, svg);
        }
      });
      // hover
      const cross = el('line', { y1: m.t, y2: H - m.b, stroke: 'var(--text-3)', 'stroke-width': 1, visibility: 'hidden' }, svg);
      const dots = vis.map(s => el('circle', { r: 4, fill: s.color, stroke: 'var(--panel)', 'stroke-width': 2, visibility: 'hidden' }, svg));
      const hit = el('rect', { x: m.l, y: m.t, width: W - m.l - m.r, height: H - m.t - m.b, fill: 'transparent', style: 'cursor:crosshair' }, svg);
      const move = ev => {
        const r = svg.getBoundingClientRect(); const px = (ev.clientX - r.left) * (W / r.width);
        const xv = x0 + (px - m.l) / (W - m.l - m.r) * (x1 - x0);
        let bi = 0, bd = Infinity; xs.forEach((x, i) => { const dd = Math.abs(x - xv); if (dd < bd) { bd = dd; bi = i; } });
        cross.setAttribute('x1', X(xs[bi])); cross.setAttribute('x2', X(xs[bi])); cross.setAttribute('visibility', 'visible');
        let html = '<b>' + (o.tipX ? o.tipX(xs[bi]) : 'Age ' + Math.round(xs[bi])) + '</b>';
        vis.forEach((s, i) => { const v = s.values[bi]; if (v == null) { dots[i].setAttribute('visibility', 'hidden'); return; } dots[i].setAttribute('cx', X(xs[bi])); dots[i].setAttribute('cy', Y(v)); dots[i].setAttribute('visibility', 'visible'); html += '<div><i style="background:' + s.color + '"></i>' + s.label + '<span>' + (o.tipFmt || o.yFmt || (v => v))(v) + '</span></div>'; });
        placeTip(wrap, tt, X(xs[bi]), (ev.clientY - r.top), html);
      };
      hit.addEventListener('pointermove', move);
      hit.addEventListener('pointerleave', () => { cross.setAttribute('visibility', 'hidden'); dots.forEach(d => d.setAttribute('visibility', 'hidden')); tt.style.display = 'none'; });
    };
    render(); onResize(host, render);
  }

  /* ---------- stacked horizontal bar --------------------------------------- */
  function stackBar(host, o) {
    const render = () => {
      const tt = prep(host);
      const W = Math.max(280, host.clientWidth || 640), H = o.height || 56, gap = 2;
      const wrap = document.createElement('div'); wrap.className = 'svg-wrap'; host.appendChild(wrap);
      const svg = el('svg', { viewBox: '0 0 ' + W + ' ' + H, width: W, height: H, role: 'img', 'aria-label': o.label || 'Stacked bar' }); wrap.appendChild(svg); wrap.appendChild(tt);
      const total = o.total || o.segments.reduce((a, s) => a + s.value, 0);
      let x = 0; const bh = H - 6;
      o.segments.forEach(s => {
        const w = s.value / total * W; if (w <= 0.01) return;
        const g = el('g', { class: 'seg' }, svg);
        const r = el('rect', { x: x + (x ? gap / 2 : 0), y: 3, width: Math.max(0, w - gap), height: bh, fill: s.color, rx: 4 }, g);
        if (w > 44) { txt(g, x + w / 2, 3 + bh / 2 + 4, (o.unit === ' h' ? fmtHrs(s.value) : (+s.value).toFixed(1) + (o.unit || '')), { 'text-anchor': 'middle', fill: '#0C1624', 'font-size': 11, 'font-weight': 600 }); }
        g.addEventListener('pointermove', ev => { const rr = wrap.getBoundingClientRect(); r.setAttribute('opacity', .85); placeTip(wrap, tt, ev.clientX - rr.left, ev.clientY - rr.top, '<b>' + s.label + '</b><div>' + (o.unit === ' h' ? fmtHrs(s.value) : (+s.value).toFixed(2) + (o.unit || '')) + ' · ' + Math.round(s.value / total * 100) + '%</div>' + (s.tip ? '<div class="tt-note">' + s.tip + '</div>' : '')); });
        g.addEventListener('pointerleave', () => { r.setAttribute('opacity', 1); tt.style.display = 'none'; });
        x += w;
      });
      if (o.legend !== false) {
        const lg = document.createElement('div'); lg.className = 'legend wrap'; lg.style.marginTop = '8px';
        o.segments.forEach(s => { const d = document.createElement('span'); d.className = 'lg-item static'; d.innerHTML = '<i style="background:' + s.color + '"></i>' + s.label + (s.value > 0 ? ' <b>' + (o.unit === ' h' ? fmtHrs(s.value) : (+s.value).toFixed(1) + (o.unit || '')) + '</b>' : ''); lg.appendChild(d); });
        host.appendChild(lg);
      }
    };
    render(); onResize(host, render);
  }

  /* ---------- donut -------------------------------------------------------- */
  function donut(host, o) {
    const render = () => {
      const tt = prep(host);
      const S = o.size || 180, r0 = S / 2 - 6, r1 = r0 * 0.62, cx = S / 2, cy = S / 2;
      const wrap = document.createElement('div'); wrap.className = 'donut-wrap'; host.appendChild(wrap);
      const holder = document.createElement('div'); holder.className = 'svg-wrap'; holder.style.width = S + 'px'; wrap.appendChild(holder);
      const svg = el('svg', { viewBox: '0 0 ' + S + ' ' + S, width: S, height: S, role: 'img', 'aria-label': o.label || 'Donut' }); holder.appendChild(svg); holder.appendChild(tt);
      const total = o.segments.reduce((a, s) => a + s.value, 0) || 1; let a0 = -Math.PI / 2;
      o.segments.forEach(s => {
        if (s.value <= 0) return;
        const a1 = a0 + s.value / total * Math.PI * 2 - 0.03, big = a1 - a0 > Math.PI ? 1 : 0;
        const p = (r, a) => [cx + r * Math.cos(a), cy + r * Math.sin(a)];
        const [x0, y0] = p(r0, a0), [x1, y1] = p(r0, a1), [x2, y2] = p(r1, a1), [x3, y3] = p(r1, a0);
        const path = el('path', { d: `M${x0} ${y0}A${r0} ${r0} 0 ${big} 1 ${x1} ${y1}L${x2} ${y2}A${r1} ${r1} 0 ${big} 0 ${x3} ${y3}Z`, fill: s.color }, svg);
        path.addEventListener('pointermove', ev => { const rr = holder.getBoundingClientRect(); placeTip(holder, tt, ev.clientX - rr.left, ev.clientY - rr.top, '<b>' + s.label + '</b><div>' + (o.fmt ? o.fmt(s.value) : s.value.toFixed(1)) + ' · ' + Math.round(s.value / total * 100) + '%</div>'); });
        path.addEventListener('pointerleave', () => { tt.style.display = 'none'; });
        a0 += s.value / total * Math.PI * 2;
      });
      if (o.center) { txt(svg, cx, cy - 2, o.center[0], { 'text-anchor': 'middle', fill: 'var(--text-1)', 'font-size': 20, 'font-weight': 600 }); txt(svg, cx, cy + 14, o.center[1], { 'text-anchor': 'middle', fill: css.axis, 'font-size': 10 }); }
      const lg = document.createElement('div'); lg.className = 'legend col';
      o.segments.forEach(s => { const d = document.createElement('div'); d.className = 'lg-row'; d.innerHTML = '<i style="background:' + s.color + '"></i><span>' + s.label + '</span><b>' + (o.fmt ? o.fmt(s.value) : s.value.toFixed(1)) + '</b>'; lg.appendChild(d); });
      wrap.appendChild(lg);
    };
    render();
  }

  /* ---------- radar -------------------------------------------------------- */
  function radar(host, o) {
    const render = () => {
      const tt = prep(host);
      const S = Math.min(host.clientWidth || 360, o.size || 360), cx = S / 2, cy = S / 2 + 4, R = S / 2 - (o.pad || 62), n = o.axes.length;
      const svg = el('svg', { viewBox: '0 0 ' + S + ' ' + S, width: S, height: S, role: 'img', 'aria-label': o.label || 'Radar chart' }); host.appendChild(svg);
      const ang = i => -Math.PI / 2 + i * 2 * Math.PI / n, P = (i, f) => [cx + R * f * Math.cos(ang(i)), cy + R * f * Math.sin(ang(i))];
      [0.25, 0.5, 0.75, 1].forEach(f => el('polygon', { points: o.axes.map((_, i) => P(i, f).join(',')).join(' '), fill: 'none', stroke: css.grid }, svg));
      o.axes.forEach((a, i) => { const [x, y] = P(i, 1); el('line', { x1: cx, y1: cy, x2: x, y2: y, stroke: css.grid }, svg); const [lx, ly] = P(i, o.lab || 1.2); const anchor = Math.abs(lx - cx) < 8 ? 'middle' : lx > cx ? 'start' : 'end'; txt(svg, lx, ly + 4, a.label, { 'text-anchor': anchor, fill: 'var(--text-2)', 'font-size': 11 }); });
      o.series.forEach(s => {
        const pts = s.values.map((v, i) => P(i, Math.max(0.02, v)));
        el('polygon', { points: pts.map(p => p.join(',')).join(' '), fill: s.color, 'fill-opacity': s.fill == null ? 0.18 : s.fill, stroke: s.color, 'stroke-width': 2, 'stroke-dasharray': s.dash || '' }, svg);
        pts.forEach((p, i) => { const c = el('circle', { cx: p[0], cy: p[1], r: 4, fill: s.color, stroke: 'var(--panel)', 'stroke-width': 2 }, svg); c.addEventListener('pointermove', ev => { const rr = host.getBoundingClientRect(); host.style.position = 'relative'; placeTip(host, tt, ev.clientX - rr.left, ev.clientY - rr.top, '<b>' + o.axes[i].label + '</b><div>' + (o.fmt ? o.fmt(s.values[i]) : Math.round(s.values[i] * 100) + '%') + '</div>'); }); c.addEventListener('pointerleave', () => tt.style.display = 'none'); });
      });
      host.appendChild(tt);
    };
    render();
  }

  /* ---------- horizontal bars ---------------------------------------------- */
  function hbars(host, o) {
    host.innerHTML = '';
    const max = o.max || Math.max.apply(null, o.items.map(i => i.value)) || 1;
    o.items.forEach(it => {
      const row = document.createElement('div'); row.className = 'hb-row';
      row.innerHTML = '<span class="hb-label">' + it.label + '</span><div class="hb-track"><div class="hb-fill" style="width:' + Math.min(100, Math.max(0, it.value / max * 100)) + '%;background:' + it.color + '"></div>' + (it.ghost != null ? '<div class="hb-ghost" style="left:' + it.ghost / max * 100 + '%"></div>' : '') + '</div><b class="hb-val">' + (o.fmt ? o.fmt(it.value) : it.value) + '</b>';
      if (it.tip) row.title = it.tip;
      host.appendChild(row);
    });
  }

  /* ---------- diverging bars (signed deltas) -------------------------------- */
  function diverge(host, o) {
    host.innerHTML = '';
    const mx = Math.max(o.minScale || 0.5, ...o.items.map(i => Math.abs(i.value)));
    o.items.forEach(it => {
      const row = document.createElement('div'); row.className = 'dv-row';
      const pct = Math.abs(it.value) / mx * 50, pos = it.value >= 0;
      row.innerHTML = '<span class="dv-label">' + it.label + '</span><div class="dv-track"><i class="dv-mid"></i><div class="dv-fill" style="' + (pos ? 'left:50%' : 'right:50%') + ';width:' + pct + '%;background:' + it.color + '"></div></div><b class="dv-val ' + (Math.abs(it.value) < 0.05 ? '' : pos ? 'up' : 'down') + '">' + (o.fmt ? o.fmt(it.value) : (pos ? '+' : '') + it.value.toFixed(1)) + '</b>';
      host.appendChild(row);
    });
  }

  /* ---------- horizontal timeline ------------------------------------------ */
  function timeline(host, o) {
    const render = () => {
      const tt = prep(host);
      const W = Math.max(320, host.clientWidth || 700), H = o.height || 150, pad = 28;
      const wrap = document.createElement('div'); wrap.className = 'svg-wrap'; host.appendChild(wrap);
      const svg = el('svg', { viewBox: '0 0 ' + W + ' ' + H, width: W, height: H, role: 'img', 'aria-label': o.label || 'Timeline' }); wrap.appendChild(svg); wrap.appendChild(tt);
      const a0 = o.age0, a1 = o.target, X = a => pad + (a - a0) / (a1 - a0 || 1) * (W - 2 * pad), yAxis = H / 2 + 2;
      el('rect', { x: pad, y: yAxis - 3, width: W - 2 * pad, height: 6, rx: 3, fill: 'var(--panel-3)' }, svg);
      if (o.progress != null) el('rect', { x: pad, y: yAxis - 3, width: Math.max(0, X(o.progress) - pad), height: 6, rx: 3, fill: 'var(--teal)' }, svg);
      niceTicks(a0, a1, Math.max(4, Math.floor(W / 90))).forEach(t => { el('line', { x1: X(t), x2: X(t), y1: yAxis + 6, y2: yAxis + 11, stroke: css.axis }, svg); txt(svg, X(t), H - 4, t, { 'text-anchor': 'middle', fill: css.axis, 'font-size': 10 }); });
      txt(svg, pad, 12, 'Age ' + a0, { fill: 'var(--text-1)', 'font-size': 11, 'font-weight': 600 }); txt(svg, W - pad, 12, 'Age ' + a1, { 'text-anchor': 'end', fill: 'var(--text-1)', 'font-size': 11, 'font-weight': 600 });
      const ms = (o.milestones || []).slice().sort((a, b) => a.age - b.age);
      if (o.icon) {   // icon bubbles on staggered stems so neighbouring milestones never collide
        const lastX = [-99, -99, -99, -99]; let prevLv = 3;
        ms.forEach(m => {
          const x = X(m.age), color = (o.typeColor && o.typeColor[m.type]) || 'var(--teal)';
          let lv = [1, 2, 3, 0].map(d => (prevLv + d) % 4).find(l => x - lastX[l] >= 28);   // alternate above / below the line
          if (lv === undefined) lv = lastX.indexOf(Math.min.apply(null, lastX));
          lastX[lv] = x; prevLv = lv; const up = lv % 2 === 0, yy = up ? yAxis - 32 - Math.floor(lv / 2) * 32 : yAxis + 32 + Math.floor(lv / 2) * 32;
          el('line', { x1: x, x2: x, y1: yAxis, y2: yy, stroke: color, opacity: 0.55, 'stroke-width': 1.5 }, svg);
          el('circle', { cx: x, cy: yAxis, r: 3.5, fill: color }, svg);
          const g = el('g', { style: 'cursor:pointer' }, svg);
          el('circle', { cx: x, cy: yy, r: 14, fill: 'var(--panel)', stroke: color, 'stroke-width': 2 }, g);
          txt(g, x, yy + 5.5, o.icon(m), { 'text-anchor': 'middle', 'font-size': 15 });
          g.addEventListener('pointermove', ev => { const rr = wrap.getBoundingClientRect(); placeTip(wrap, tt, ev.clientX - rr.left, ev.clientY - rr.top, '<b>' + m.title + '</b><div>Age ' + (+m.age).toFixed(0) + '</div><div class="tt-note">' + (m.detail || '') + '</div>'); });
          g.addEventListener('pointerleave', () => tt.style.display = 'none');
        });
      }
      const lastX = [-99, -99, -99];
      (o.icon ? [] : ms).forEach((m, i) => {
        const x = X(m.age), color = (o.typeColor && o.typeColor[m.type]) || 'var(--teal)';
        let lv = 0; for (let l = 0; l < 3; l++) { if (x - lastX[l] >= 24) { lv = l; break; } lv = l; if (l === 2) { lv = lastX.indexOf(Math.min.apply(null, lastX)); } }
        lastX[lv] = x; const up = lv % 2 === 0, dy = 14 + Math.floor(lv / 1) * 9 + (lv === 2 ? 6 : 0);
        const yy = up ? yAxis - 14 - lv * 10 : yAxis + 18 + lv * 8;
        el('line', { x1: x, x2: x, y1: yAxis, y2: up ? yy : yy, stroke: color, opacity: 0.55 }, svg);
        const c = el('circle', { cx: x, cy: yAxis, r: 5.5, fill: m.status === 'missed' ? 'var(--panel)' : color, stroke: color, 'stroke-width': 2, style: 'cursor:pointer' }, svg);
        const hover = ev => { const rr = wrap.getBoundingClientRect(); placeTip(wrap, tt, ev.clientX - rr.left, ev.clientY - rr.top, '<b>' + m.title + '</b><div>Age ' + (+m.age).toFixed(0) + '</div><div class="tt-note">' + (m.detail || '') + '</div>'); };
        c.addEventListener('pointermove', hover); c.addEventListener('pointerleave', () => tt.style.display = 'none');
      });
      (o.events || []).forEach(e => { const x = X(e.age); el('path', { d: `M${x} ${yAxis - 10}l4 -6 -8 0z`, fill: 'var(--amber)' }, svg); const t = el('rect', { x: x - 6, y: yAxis - 18, width: 12, height: 14, fill: 'transparent' }, svg); t.addEventListener('pointermove', ev => { const rr = wrap.getBoundingClientRect(); placeTip(wrap, tt, ev.clientX - rr.left, ev.clientY - rr.top, '<b>' + e.title + '</b><div>Age ' + Math.round(e.age) + '</div>'); }); t.addEventListener('pointerleave', () => tt.style.display = 'none'); });
    };
    render(); onResize(host, render);
  }

  /* ---------- sparkline, gauge -------------------------------------------- */
  function spark(host, values, color, w, h) {
    w = w || 120; h = h || 28; const mn = Math.min.apply(null, values), mx = Math.max.apply(null, values);
    const X = i => i / Math.max(1, values.length - 1) * w, Y = v => h - 2 - (v - mn) / (mx - mn || 1) * (h - 4);
    host.innerHTML = '<svg viewBox="0 0 ' + w + ' ' + h + '" width="' + w + '" height="' + h + '"><path d="' + values.map((v, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1)).join('') + '" fill="none" stroke="' + (color || 'var(--teal)') + '" stroke-width="1.5"/></svg>';
  }
  function gauge(host, value, bands) {
    const S = 200, cx = 100, cy = 100, r = 78, a = v => Math.PI * (1 - v / 100);
    const P = (v, rr) => [cx + rr * Math.cos(a(v)), cy - rr * Math.sin(a(v))];
    let svg = '<svg viewBox="0 0 200 118" width="200" height="118" role="img" aria-label="Adherence score ' + Math.round(value) + '">';
    const edges = [0, 70, 82, 90, 100], cols = ['var(--red)', 'var(--amber)', 'var(--teal-d)', 'var(--teal)'];
    for (let i = 0; i < 4; i++) { const [x0, y0] = P(edges[i] + 0.4, r), [x1, y1] = P(edges[i + 1] - 0.4, r); svg += `<path d="M${x0} ${y0}A${r} ${r} 0 0 1 ${x1} ${y1}" fill="none" stroke="${cols[i]}" stroke-width="9" opacity=".75"/>`; }
    const [nx, ny] = P(value, r - 14), [bx, by] = P(value, r + 9);
    svg += `<line x1="${cx}" y1="${cy}" x2="${nx}" y2="${ny}" stroke="var(--text-1)" stroke-width="2" stroke-linecap="round"/><circle cx="${cx}" cy="${cy}" r="4" fill="var(--text-1)"/>`;
    svg += `<text x="${cx}" y="${cy - 26}" text-anchor="middle" fill="var(--text-1)" font-size="28" font-weight="600">${Math.round(value)}</text></svg>`;
    host.innerHTML = svg;
  }

  return { COLORS, ACT_ORDER, line, stackBar, donut, radar, hbars, diverge, timeline, spark, gauge, fmtMoney, fmtMoneyFull, fmtHrs, niceTicks };
})();
