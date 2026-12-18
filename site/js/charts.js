// Small SVG plotting primitives for the measured series and course diagrams.
(() => {
  'use strict';
  const { $, t, gate } = Q;
  const colors = {
    blue: '#8eb8ff',
    cobalt: '#5489fc',
    gray: '#a2adbf',
    white: '#f4f6fa',
    panel: '#df8784',
    green: '#80daba',
    warm: '#e9b581',
  };
  const { blue, cobalt, gray, white, panel, green } = colors;
  const time = (t) => t.toFixed(2) + ' s';
  const fmt = (v) => String(+v.toFixed(3));
  const seq = (start, end, step) =>
    Array.from(
      { length: 1 + Math.floor((end - start) / step + 1e-6) },
      (_, i) => +(start + i * step).toFixed(6),
    );
  const legend = (name, color, dash = false) =>
    '<span class="legend"><b style="border-color:' +
    color +
    ';border-top-style:' +
    (dash ? 'dashed' : 'solid') +
    '"></b>' +
    name +
    '</span>';
  const rect = (x, y, w, h, fill, stroke = 'none') =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" stroke="${stroke}"/>`;
  const circle = (x, y, r, c, extra = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" ${extra}/>`;
  const txt = (x, y, text, align = 'middle', cls = '') =>
    `<text x="${x}" y="${y}" text-anchor="${align}" class="${cls}">${text}</text>`;
  const line = (x1, y1, x2, y2, color = '#2b3747', width = 1, dash = '') =>
    `<path d="M${x1} ${y1}L${x2} ${y2}" fill="none" stroke="${color}" stroke-width="${width}" stroke-dasharray="${dash}" stroke-linecap="round"/>`;
  function chart(id, { x, y, xt, yt, xlabel, ylabel, equal = false, height, title }) {
    const el = $(id),
      w = Math.max(el.clientWidth, 220),
      l = 43,
      r = w - 13,
      top = 26;
    const k = (r - l) / (x[1] - x[0]);
    const bot = equal ? top + (y[1] - y[0]) * k : (height || Math.min(310, Math.max(220, w * 0.45))) + top;
    const h = bot + 40;
    const X = (n) => l + k * (n - x[0]),
      Y = (n) => bot - ((bot - top) * (n - y[0])) / (y[1] - y[0]);
    const path = (points, c, width = 2, dash = '') =>
      `<path d="${points.map(([a, b], i) => (i ? 'L' : 'M') + X(a).toFixed(2) + ' ' + Y(b).toFixed(2)).join('')}" stroke="${c}" stroke-width="${width}" stroke-dasharray="${dash}" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`;
    let base = txt(l, 13, ylabel, 'start', 'axis') + txt((l + r) / 2, h - 3, xlabel, 'middle', 'axis');
    for (const v of xt) base += line(X(v), top, X(v), bot) + txt(X(v), bot + 17, fmt(v));
    for (const v of yt) base += line(l, Y(v), r, Y(v)) + txt(l - 8, Y(v) + 4, fmt(v), 'end');
    const pixels = [];
    function hint(a, b, text) {
      pixels.push([X(a), Y(b), text]);
    }
    function display(content, byX = false, onSelect) {
      const clip = 'clip-' + id;
      el.innerHTML = `<svg viewBox="0 0 ${w} ${h}" role="img" tabindex="0" aria-label="${title}. ${t('Use arrow keys to inspect values.', '按方向键查看数值。')}">
        <defs><clipPath id="${clip}">${rect(l - 1, top - 1, r - l + 2, bot - top + 2, 'white')}</clipPath></defs>
        ${base}<g clip-path="url(#${clip})">${content}</g><g class="cursor"></g><g class="hover"></g></svg><div class="tip" hidden></div>`;
      const svg = el.firstChild,
        tip = el.lastChild,
        hover = svg.querySelector('.hover');
      if (!pixels.length) {
        svg.removeAttribute('tabindex');
        return;
      }
      let index = 0;
      const show = () => {
        const [a, b, str] = pixels[index];
        tip.innerHTML = str;
        tip.hidden = false;
        tip.style.left = Math.max(0, Math.min(w - tip.offsetWidth, a + 12)) + 'px';
        tip.style.top = Math.max(0, Math.min(h - tip.offsetHeight, b - 10 - tip.offsetHeight)) + 'px';
        hover.innerHTML =
          (byX ? line(a, top, a, bot, '#b4cded80', 1, '3 3') : '') +
          circle(a, b, 4, '#0c1016', 'stroke="#eff6ff" stroke-width="2"');
        svg.setAttribute('aria-label', title + ' · ' + tip.innerText);
      };
      const hide = () => {
        tip.hidden = true;
        hover.replaceChildren();
      };
      function inspect(e) {
        const box = svg.getBoundingClientRect(),
          mx = ((e.clientX - box.left) * w) / box.width,
          my = ((e.clientY - box.top) * h) / box.height;
        let best = Infinity;
        pixels.forEach(([a, b], i) => {
          const d = (mx - a) ** 2 + (byX ? 0 : (my - b) ** 2);
          if (d < best) {
            best = d;
            index = i;
          }
        });
        show();
      }
      svg.onpointermove = inspect;
      svg.onpointerleave = hide;
      svg.onblur = hide;
      svg.onclick = (e) => {
        inspect(e);
        onSelect?.(index);
      };
      svg.onkeydown = (e) => {
        if (e.key === 'Escape') {
          hide();
          return;
        }
        if (e.key === 'Enter') {
          onSelect?.(index);
          return;
        }
        if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key)) return;
        e.preventDefault();
        const n =
          e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? pixels.length - 1
              : index + (['ArrowLeft', 'ArrowDown'].includes(e.key) ? -1 : 1);
        index = Math.max(0, Math.min(pixels.length - 1, n));
        show();
      };
    }
    return {
      X,
      Y,
      w,
      h,
      top,
      bot,
      l,
      r,
      path,
      hint,
      display,
      cursor: (html) => (el.querySelector('.cursor').innerHTML = html),
    };
  }
  function course(id, title, series, buffer = false) {
    const c = chart(id, {
      title,
      x: [-1.32, 5.17],
      y: [-1.04, 2.75],
      xt: seq(-1, 5, 1),
      yt: seq(-1, 2, 1),
      xlabel: 'x (m)',
      ylabel: 'y (m)',
      equal: true,
    });
    const { X, Y, hint, path, display } = c;
    let svg = '';
    LAP.panels.forEach(([x, y], i) => {
      const dx = i === 4 ? 0 : 0.5,
        dy = i === 4 ? 0.5 : 0;
      const points = [X(x - dx), Y(y - dy), X(x + dx), Y(y + dy)];
      if (buffer) svg += line(...points, '#d878772e', X(0.4) - X(0));
      svg += line(...points, panel, 3.5);
      hint(x, y, t('Panel ', '障碍板 ') + (i + 1) + ' · (' + x + ', ' + y + ') m');
    });
    LAP.gates.forEach(([x, y], i) => {
      svg += line(X(x - 0.5), Y(y), X(x + 0.5), Y(y), cobalt, 3.5);
      hint(x, y, gate(i) + ' · (' + x + ', ' + y + ') m');
    });
    for (const { points, name, color, dash, width } of series) {
      svg += path(points, color, width || 2.3, dash);
      points.forEach(([x, y]) =>
        hint(x, y, name + '<br>x ' + x.toFixed(3) + ' m · y ' + y.toFixed(3) + ' m'),
      );
    }
    LAP.gates.forEach(([x, y], i) => {
      const dx = c.w < 430 ? 8 : 14;
      const a = X(x) + (i === 4 ? -dx : dx),
        b = Y(y) + (i === 4 ? 17 : -15);
      svg += circle(a, b, 9, '#203858') + txt(a, b + 3.5, i + 1, 'middle', 'axis');
    });
    svg += circle(X(0), Y(0), 4, green) + txt(X(0), Y(0) + 19, t('Origin', '原点'), 'middle', 'axis');
    display(svg);
  }
  function graph(id, title, lines, x, y, xt, yt, ylabel, extra = {}) {
    const c = chart(id, {
      title,
      x,
      y,
      xt,
      yt,
      xlabel: t('Simulation time (s)', '仿真时间 (s)'),
      ylabel,
      height: extra.height,
    });
    const { X, Y, l, r, top, bot } = c;
    let svg = '';
    if (extra.band) {
      const [lo, hi] = extra.band;
      svg +=
        rect(l, Y(hi), r - l, Y(lo) - Y(hi), '#70c5af18') +
        line(l, Y(hi), r, Y(hi), '#80daba', 1.2, '5 4') +
        line(l, Y(lo), r, Y(lo), '#80daba', 1.2, '5 4');
    }
    if (extra.markers)
      for (const [sec, color] of extra.markers) svg += line(X(sec), top, X(sec), bot, color, 1, '4 4');
    for (const { points, color, dash, width } of lines) svg += c.path(points, color, width || 2.3, dash);
    // Use the densest series as the horizontal cursor and sample other lines at matching times.
    const master = lines.reduce((p, l) => (p.length > l.points.length ? p : l.points), []);
    const cursor = lines.map(() => 0);
    master.forEach(([sec, value]) => {
      if (sec < x[0] || sec > x[1]) return;
      let html = sec.toFixed(extra.precision ?? 2) + ' s';
      lines.forEach(({ points, name, color }, i) => {
        while (cursor[i] + 1 < points.length && points[cursor[i] + 1][0] <= sec) cursor[i]++;
        const a = points[cursor[i]],
          b = points[cursor[i] + 1] || a;
        if (sec < a[0] || sec > b[0]) return;
        const v = a === b ? a[1] : a[1] + ((sec - a[0]) * (b[1] - a[1])) / (b[0] - a[0]);
        html +=
          '<br><span style="color:' +
          color +
          '">' +
          name +
          ' ' +
          v.toFixed(extra.digits ?? 3) +
          ' ' +
          (extra.unit || 'm') +
          '</span>';
      });
      c.hint(sec, Math.min(y[1], Math.max(y[0], value)), html);
    });
    c.display(svg, true, extra.select);
    return c;
  }
  function clearances(id, title) {
    const c = chart(id, {
      title,
      x: [0.5, 10.5],
      y: [0, 500],
      xt: seq(1, 10, 1),
      yt: seq(0, 500, 100),
      xlabel: t('Frames 1–5 · Panels 6–10', '门框 1–5 · 障碍板 6–10'),
      ylabel: t('Lower bound (mm)', '间隙下界 (mm)'),
    });
    let svg = '';
    LAP.bounds.forEach(([lo, hi], i) => {
      const x = c.X(i + 1),
        y = c.Y(lo * 1000),
        width = (c.X(2) - c.X(1)) * 0.55;
      svg += rect(x - width / 2, y, width, c.bot - y, i < 5 ? blue : cobalt);
      c.hint(
        i + 1,
        lo * 1000,
        (i < 5 ? gate(i) : t('Panel ', '障碍板 ') + (i - 4)) +
          '<br>' +
          t('Lower bound ', '下界 ') +
          (Math.floor(lo * 1e6) / 1000).toFixed(3) +
          ' mm<br>' +
          t('Upper bound ', '上界 ') +
          (Math.ceil(hi * 1e6) / 1000).toFixed(3) +
          ' mm',
      );
    });
    c.display(svg, true);
  }
  function distribution(id, title) {
    const c = chart(id, {
      title,
      x: [0, 24],
      y: [6.35, 7],
      xt: seq(1, 23, $(id).clientWidth < 440 ? 4 : 2),
      yt: seq(6.4, 7, 0.1),
      xlabel: t('Trial number', '试验编号'),
      ylabel: t('First entry (s)', '首次进入 (s)'),
    });
    let svg = '';
    for (const { id, finish, accepted, clearance } of STUDY.trials) {
      const x = c.X(id),
        y = c.Y(finish);
      svg += circle(x, y, accepted ? 6 : 4.3, accepted ? green : gray);
      if (id === 3) svg += circle(x, y, 9, 'none', 'stroke="' + white + '"');
      c.hint(
        id,
        finish,
        t('Trial ', '试验 ') +
          id +
          ' · ' +
          (accepted ? t('Accepted', '通过') : t('Exited', '越界')) +
          '<br>' +
          t('Entry ', '进入 ') +
          time(finish) +
          '<br>' +
          t('Clearance ≥ ', '间隙下界 ') +
          (Math.floor(clearance * 100) / 100).toFixed(2) +
          ' mm',
      );
    }
    c.display(svg);
  }
  Object.assign(Q, {
    colors,
    legend,
    course,
    graph,
    chart,
    clearances,
    distribution,
    seq,
    rect,
    line,
    circle,
  });
})();
