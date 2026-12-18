// All time arguments are seconds on the Simulink clock.
(() => {
  'use strict';
  const { $, t, gate, icon, label, range } = Q;
  const screen = $('screen'),
    box = $('simulation'),
    status = $('status'),
    slider = $('time');
  const log = window.LAP;
  if (!log || log.xyz?.length !== 3001 || log.passages?.length !== 5) {
    const error = () =>
      (status.textContent = t(
        'Flight log unavailable. Reload to try again.',
        '无法读取飞行记录，请重新加载。',
      ));
    error();
    addEventListener('translate', error);
    box.querySelectorAll('button,input,select').forEach((el) => (el.disabled = true));
    $('play-hero').disabled = true;
    return;
  }
  const { xyz, passages } = log;
  function sample(points, seconds) {
    const at = Math.min(points.length - 1, Math.max(0, seconds * 100));
    if (Math.abs(at - Math.round(at)) < 1e-10) return points[Math.round(at)].slice();
    const i = Math.floor(at),
      f = at - i,
      a = points[i],
      b = points[Math.min(points.length - 1, i + 1)];
    return a.map((v, j) => v + f * (b[j] - v));
  }
  function speed(seconds) {
    const a = Math.max(0, seconds - 0.01),
      b = Math.min(30, seconds + 0.01);
    const p = sample(xyz, a),
      q = sample(xyz, b);
    return Math.hypot(...p.map((v, j) => q[j] - v)) / (b - a);
  }
  const inside = ([x, y, z]) => Math.abs(x) < 0.1 && Math.abs(y) < 0.1 && z > 0 && z < 0.1;
  const options = ['route', 'reference', 'grid', 'walls', 'labels', 'follow'];
  const state = { time: 0, playing: false, top: false };
  let view,
    raf = 0,
    last = null,
    visible = true;
  const markers = [0, 1, 2, 3, 4, 5].map((i) => {
    const button = document.createElement('button');
    button.className = i === 5 ? 'marker home' : 'marker';
    button.textContent = i + 1;
    button.hidden = true;
    button.onclick = () => seek(i < 5 ? passages[i][0] : 6.9);
    $('markers').append(button);
    return button;
  });
  const setIcon = (button, name, title) => {
    button.innerHTML = '<i>' + icon(name) + '</i>';
    label(button, title);
  };
  function render() {
    const s = state.time,
      p = sample(xyz, s),
      n = passages.filter((r) => r[0] <= s).length;
    const ok = n === 5 && inside(p);
    Object.assign(state, { p, n, ok, speed: speed(s) });
    for (const key of options) state[key] = $(key).checked;
    slider.value = s;
    range(slider);
    $('clock').textContent = s.toFixed(3) + ' s';
    slider.setAttribute('aria-valuetext', s.toFixed(3) + ' s');
    $('count').textContent = n + ' / 5';
    $('height').textContent = p[2].toFixed(2) + ' m';
    $('speed').textContent = state.speed.toFixed(2) + ' m/s';
    $('inside').textContent = ok ? t('Inside', '已进入') : t('Outside', '未进入');
    $('inside').classList.toggle('good', ok);
    const step = n < 5 ? gate(n) : t('Return', '返航区');
    const message = ok
      ? t('Holding inside since 6.90 s', '自 6.90 s 起持续停留')
      : t('Next · ', '下一站 · ') + step + '  ' + (n < 5 ? passages[n][0].toFixed(3) : '6.90') + ' s';
    if ($('next').textContent !== message) $('next').textContent = message;
    markers.forEach((m, i) => m.classList.toggle('passed', i === 5 ? ok : i < n));
    if (view) view.draw();
  }
  function actions() {
    const on = state.playing;
    const title = on ? t('Pause', '暂停') : t('Play', '播放');
    setIcon($('play'), on ? 'pause' : 'play', title);
    $('play-hero').innerHTML =
      '<i>' +
      icon(on ? 'pause' : 'play') +
      '</i>' +
      (on ? t('Pause flight replay', '暂停回放') : t('Play flight replay', '回放飞行记录'));
    const full = document.fullscreenElement === box || box.classList.contains('expanded');
    setIcon(
      $('expand'),
      full ? 'shrink' : 'expand',
      full ? t('Exit fullscreen', '退出全屏') : t('Fullscreen', '全屏'),
    );
    $('top').setAttribute('aria-pressed', state.top);
    setIcon(
      $('top'),
      state.top ? 'cube' : 'top',
      state.top ? t('Perspective view', '透视图') : t('Top view', '俯视图'),
    );
  }
  function frame(now) {
    if (!visible || document.hidden) {
      pause();
      return;
    }
    if (last !== null)
      state.time = Math.min(+slider.max, state.time + (now - last) * 0.001 * Number($('rate').value));
    last = now;
    render();
    if (state.time >= +slider.max) pause();
    else raf = requestAnimationFrame(frame);
  }
  function pause() {
    cancelAnimationFrame(raf);
    last = null;
    state.playing = false;
    actions();
  }
  function play() {
    if (state.time >= +slider.max) state.time = 0;
    if (!state.playing) {
      state.playing = true;
      actions();
      raf = requestAnimationFrame(frame);
    }
  }
  function toggle() {
    state.playing ? pause() : play();
  }
  function seek(s) {
    pause();
    state.time = Math.max(0, Math.min(s, +slider.max));
    render();
  }
  function ticks() {
    $('ticks').innerHTML = [...passages.map((row) => row[0]), 6.9]
      .map((sec) => '<i style="left:' + (100 * sec) / slider.max + '%"></i>')
      .join('');
  }
  function guide() {
    markers[5].textContent = t('Start / Return', '起点 / 返航');
    $('jumps').replaceChildren();
    markers.forEach((marker, i) => {
      const btn = document.createElement('button');
      btn.textContent =
        (i === 5 ? t('Return', '返航') : gate(i)) +
        ' · ' +
        (i === 5 ? '6.90' : passages[i][0].toFixed(3)) +
        ' s';
      label(marker, btn.textContent);
      btn.onclick = marker.onclick;
      $('jumps').append(btn);
    });
    if (view?.flat) status.textContent = t('2D replay · WebGL unavailable', '二维回放 · WebGL 不可用');
    actions();
    render();
  }
  $('play').onclick = toggle;
  $('play-hero').onclick = () => {
    if (box.getBoundingClientRect().bottom > innerHeight || box.getBoundingClientRect().top < 64) {
      box.scrollIntoView({ behavior: 'instant', block: 'center' });
      visible = true;
    }
    toggle();
  };
  $('restart').onclick = () => {
    seek(0);
    play();
  };
  slider.oninput = () => seek(+slider.value);
  $('duration').onchange = () => {
    slider.max = $('duration').value;
    ticks();
    seek(state.time);
  };
  options.forEach((key) => ($(key).onchange = render));
  function camera(top) {
    state.top = top;
    $('follow').checked = false;
    view?.reset?.();
    actions();
    render();
  }
  $('reset').onclick = () => camera(false);
  $('top').onclick = () => camera(!state.top);
  function disclose(trigger, id, show) {
    $(trigger).setAttribute('aria-expanded', show);
    $(id).hidden = !show;
  }
  $('layers').onclick = () => disclose('layers', 'settings', $('settings').hidden);
  $('about').onclick = () => disclose('about', 'replay-help', $('replay-help').hidden);
  document.addEventListener('pointerdown', (e) => {
    if (!e.target.closest('#layers,#settings')) disclose('layers', 'settings', false);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (!$('settings').hidden) {
      disclose('layers', 'settings', false);
      $('layers').focus();
    } else if (box.classList.contains('expanded')) $('expand').click();
  });
  screen.onkeydown = (e) => {
    if (e.code === 'Space') {
      e.preventDefault();
      toggle();
    } else if (e.key === 'Home') {
      e.preventDefault();
      camera(false);
    }
  };
  $('expand').onclick = async () => {
    try {
      if (document.fullscreenElement === box) await document.exitFullscreen();
      else if (box.classList.contains('expanded')) box.classList.remove('expanded');
      else if (box.requestFullscreen) await box.requestFullscreen();
      else box.classList.add('expanded');
    } catch {
      box.classList.toggle('expanded');
    }
    actions();
  };
  document.addEventListener('fullscreenchange', actions);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (!visible && state.playing) pause();
    if (visible) render();
  }).observe(box);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state.playing) pause();
  });
  addEventListener('translate', guide);
  new ResizeObserver(() => view?.resize()).observe(screen);
  // Reuse the same data model for WebGL, flat replay and the terminal study.
  Object.assign(Q, {
    state,
    sample,
    inside,
    markers,
    screen,
    actions,
    install(renderer) {
      view = renderer;
      status.hidden = !view.flat;
      status.classList.toggle('fallback', !!view.flat);
      screen.classList.toggle('flat', !!view.flat);
      if (view.flat) {
        for (const id of ['top', 'reset', 'follow']) $(id).disabled = true;
        const intro = $('replay-help').querySelector('p');
        intro.dataset.en =
          'The browser is using a 2D top view of the flight. With the view focused, use Space to play or pause. Select a number to jump to its crossing.';
        intro.dataset.zh =
          '当前浏览器采用二维俯视图。选中画面后，按空格键播放或暂停。点击编号跳转到相应的穿越时刻。';
        intro.textContent = t(intro.dataset.en, intro.dataset.zh);
        screen.dataset.label = '平面飞行轨迹。空格播放或暂停。';
        screen.dataset.original = '2D trajectory. Space plays or pauses.';
        screen.setAttribute('aria-label', t(screen.dataset.original, screen.dataset.label));
      }
      view.resize();
      guide();
    },
  });
  ticks();
  guide();
})();
