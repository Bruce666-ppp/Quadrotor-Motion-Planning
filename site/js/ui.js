// Shared interface, translation and keyboard helpers.
(() => {
  'use strict';
  const icons = {
    play: '<path fill="currentColor" stroke="none" d="M5.5 3.7a1.2 1.2 0 0 1 1.85-1L21 11a1.2 1.2 0 0 1 0 2L7.35 21.3a1.2 1.2 0 0 1-1.85-1Z"/>',
    pause: '<path stroke-width="4" d="M7 5v14M17 5v14"/>',
    reset: '<path d="M3 10a9 9 0 1 1 2 8M3 4v6h6M12 9v6m-3-3h6"/>',
    restart: '<path d="M4 10a8.5 8.5 0 1 1 2 8M4 4v6h6"/>',
    layers: '<path d="m2 7 10-5 10 5-10 5ZM2 12l10 5 10-5M2 17l10 5 10-5"/>',
    check: '<circle cx="12" cy="12" r="10"/><path d="m7 12 3 3 7-7"/>',
    right: '<path d="M4 12h16m-7-7 7 7-7 7"/>',
    left: '<path d="M20 12H4m7-7-7 7 7 7"/>',
    menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
    close: '<path d="m5 5 14 14M19 5 5 19"/>',
    external: '<path d="M5 19 19 5M7 5h12v12"/>',
    expand: '<path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/>',
    shrink: '<path d="M9 3v6H3m18 0h-6V3M3 15h6v6m6 0v-6h6"/>',
    language: '<path d="M2 5h12M8 2v3m3 0q-.6 8-9 12m2-9 7 7m1 6 5-12 5 12m-8-4h6"/>',
    route:
      '<circle cx="5" cy="18" r="2.6"/><circle cx="19" cy="6" r="2.6"/><path d="M7.6 18H18a3 3 0 0 0 0-6H6a3 3 0 0 1 0-6h10"/>',
    top: '<path d="M3 3h18v18H3zM3 12h18M12 3v18"/>',
    cube: '<path d="m12 1 9.5 5.5v11L12 23l-9.5-5.5v-11ZM2.5 6.5 12 12l9.5-5.5M12 12v11"/>',
    info: '<circle cx="12" cy="12" r="10"/><path d="M12 11v5m0-9v.3"/>',
    timer: '<circle cx="12" cy="14" r="8.4"/><path d="M10 2h4m-2 3V2m0 12 3-4m3-3 2-2"/>',
    target:
      '<circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="12" r="5.5"/><circle cx="12" cy="12" r="1.4"/>',
    measure: '<path d="M3 4v16M21 4v16M6 12h12m-9-3-3 3 3 3m6-6 3 3-3 3"/>',
    wave: '<path d="M1 12h5l3-9 5 18 3-9h6"/>',
    download: '<path d="M3 14v6h18v-6M12 3v12m-5-5 5 5 5-5"/>',
    plus: '<path d="M4 12h16M12 4v16"/>',
    minus: '<path d="M4 12h16"/>',
  };
  const $ = (id) => document.getElementById(id);
  function icon(name) {
    return (
      '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.75">' +
      icons[name] +
      '</svg>'
    );
  }
  const label = (el, s) => {
    el.title = s;
    el.setAttribute('aria-label', s);
  };
  const range = (el) =>
    el.style.setProperty('--played', (100 * (el.value - el.min)) / (el.max - el.min) + '%');
  let cn = false;
  try {
    cn = localStorage.getItem('quadrotor.language') === 'zh';
  } catch {}
  const t = (en, zh) => (cn ? zh : en);
  const gate = (i) =>
    t(
      ['Ring 1', 'Gate 1', 'Ring 2', 'Ring 3', 'Gate 2'][i],
      ['圆环 1', '方门 1', '圆环 2', '圆环 3', '方门 2'][i],
    );
  document.querySelectorAll('[data-icon]').forEach((el) => (el.innerHTML = icon(el.dataset.icon)));
  function translate() {
    document.documentElement.lang = t('en', 'zh-CN');
    document.title = t('Quadrotor Motion Planning', '四旋翼运动规划') + ' · Boyang Wan';
    document.querySelectorAll('[data-zh]').forEach((el) => {
      el.dataset.en ??= el.textContent;
      el.textContent = t(el.dataset.en, el.dataset.zh);
    });
    document.querySelectorAll('[data-label]').forEach((el) => {
      el.dataset.original ??= el.getAttribute('aria-label');
      const description = t(el.dataset.original, el.dataset.label);
      el.setAttribute('aria-label', description);
      if (el.matches('button, select')) el.title = description;
    });
    const lang = $('language').lastElementChild;
    lang.lang = t('zh-CN', 'en');
    lang.textContent = t('中文', 'English');
    $('brief').href = 'brief-' + t('en', 'zh') + '.pdf';
    window.dispatchEvent(new Event('translate'));
  }
  function menu(open) {
    $('nav').classList.toggle('open', open);
    $('menu').setAttribute('aria-expanded', open);
    $('menu').firstElementChild.innerHTML = icon(open ? 'close' : 'menu');
  }
  // Link widths depend on the active language and loaded fonts.
  const bar = $('nav').parentElement;
  function fitNavigation() {
    bar.classList.remove('compact');
    const compact = matchMedia('(max-width: 48rem)').matches || bar.scrollWidth > bar.clientWidth;
    bar.classList.toggle('compact', compact);
    if (!compact && $('nav').classList.contains('open')) menu(false);
  }
  new ResizeObserver(fitNavigation).observe(bar);
  document.fonts.ready.then(fitNavigation);
  window.addEventListener('translate', fitNavigation);
  $('menu').onclick = () => menu(!$('nav').classList.contains('open'));
  document.addEventListener('click', (e) => {
    if (!e.composedPath().includes($('menu')) && $('nav').classList.contains('open')) menu(false);
  });
  $('menu').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      const opening = !$('nav').classList.contains('open');
      menu(opening);
      if (opening) $('nav').querySelector('a').focus();
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && $('nav').classList.contains('open')) {
      menu(false);
      $('menu').focus();
    }
  });
  $('language').onclick = () => {
    cn = !cn;
    try {
      localStorage.setItem('quadrotor.language', t('en', 'zh'));
    } catch {}
    const anchor = [...document.querySelectorAll('main > *')]
      .reverse()
      .find((e) => e.getBoundingClientRect().top < 120);
    const top = anchor?.getBoundingClientRect().top;
    translate();
    if (anchor && scrollY > 100)
      scrollBy({ top: anchor.getBoundingClientRect().top - top, behavior: 'instant' });
  };
  window.Q = { $, t, gate, icon, label, range };
  translate();
})();
