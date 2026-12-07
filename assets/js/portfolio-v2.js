(function () {
  'use strict';

  const body = document.body;
  const main = document.querySelector('.main');
  if (!main) return;
  body.classList.add('js');
  if (performance.getEntriesByType('navigation')[0]?.type === 'back_forward') body.classList.add('has-restored-scroll');
  const pageScroll = window.portfolioUI.scroll;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const narrowLayout = matchMedia('(max-width: 979.98px)');
  const viewportRect = () => pageScroll.root() === window
    ? { top: 0, bottom: innerHeight, height: innerHeight }
    : main.getBoundingClientRect();

  const setRevealDelays = () => {
    document.querySelectorAll('.reveal').forEach((el, index) => {
      const parent = el.closest('.cards, .timeline, .contact-inner');
      const siblings = parent ? [...parent.querySelectorAll(':scope > .reveal')] : [];
      const localIndex = Math.max(0, siblings.indexOf(el));
      let delay = 0;
      /* Stagger within each visual group.  Using the document-wide index here
         made the third feature card and the About timeline wait 1–1.5 seconds
         after they were already in view, which looked like missing content
         during a fast scroll. */
      if (parent?.classList.contains('cards')) delay = localIndex * 110;
      else if (parent?.classList.contains('timeline')) delay = localIndex * 90;
      else if (parent?.classList.contains('contact-inner')) delay = localIndex * 55;
      else delay = Math.min(index * 45, 180);
      el.style.setProperty('--reveal-delay', delay + 'ms');
    });
  };
  setRevealDelays();

  const revealItems = [...document.querySelectorAll('.reveal')];
  let revealObserver;
  const observeReveals = () => {
    revealObserver?.disconnect();
    revealObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      });
    }, { root: pageScroll.root() === window ? null : main, threshold: 0.14, rootMargin: '0px 0px -5% 0px' });
    revealItems.filter(el => !el.classList.contains('is-visible')).forEach(el => revealObserver.observe(el));
  };
  observeReveals();
  narrowLayout.addEventListener('change', observeReveals);
  // The hero should never wait for a scroll event to become visible.
  requestAnimationFrame(() => {
    document.querySelectorAll('.hero .reveal').forEach((el) => el.classList.add('is-visible'));
    // Reveal content already in the first viewport even when the browser takes
    // a frame to report IntersectionObserver entries (notably in file:// mode).
    const viewport = viewportRect();
    revealItems.forEach((el) => {
      const rect = el.getBoundingClientRect();
      if (rect.top < viewport.bottom + 80 && rect.bottom > viewport.top - 40) el.classList.add('is-visible');
    });
  });

  document.querySelectorAll('a[href^="#"]').forEach((link) => {
    link.addEventListener('click', (event) => {
      const target = document.getElementById(link.hash.slice(1));
      if (!target) return;
      event.preventDefault();
      pageScroll.toTarget(target);
    });
  });
  document.querySelector('.eye-nav')?.addEventListener('click', () => {
    pageScroll.to({ y: 0 }, reducedMotion.matches ? 'instant' : 'smooth');
    if (location.hash) history.replaceState(history.state, '', location.pathname + location.search);
  });

  // Store the position on the current history entry, not one global "home"
  // position: opening a fresh home link must still start at its requested anchor.
  const savedPosition = history.state?.portfolioScroll;
  let restoringPosition = true;
  let saveTimer;
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  const savePosition = () => {
    clearTimeout(saveTimer);
    if (restoringPosition) return;
    try { history.replaceState({ ...history.state, portfolioScroll: pageScroll.position() }, ''); } catch { /* Some file hosts restrict history state. */ }
  };
  const scheduleSave = () => { clearTimeout(saveTimer); saveTimer = setTimeout(savePosition, 120); };
  main.addEventListener('scroll', scheduleSave, { passive: true });
  window.addEventListener('scroll', scheduleSave, { passive: true });
  document.addEventListener('click', event => {
    if (event.target.closest('a[href]:not([href^="#"])')) savePosition();
  }, true);
  window.addEventListener('pagehide', savePosition);
  window.addEventListener('pageshow', async event => {
    restoringPosition = true;
    if (event.persisted) body.classList.add('has-restored-scroll');
    await document.fonts.ready;
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const isBack = event.persisted || performance.getEntriesByType('navigation')[0]?.type === 'back_forward';
    const position = event.persisted ? history.state?.portfolioScroll : savedPosition;
    if (isBack && position && Number.isFinite(position.y)) pageScroll.to(position);
    else if (!isBack && location.hash) pageScroll.toTarget(document.getElementById(decodeURIComponent(location.hash.slice(1))), 'instant');
    restoringPosition = false;
    savePosition();
  });

  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  let scrollFrame = 0;
  const updateScrollMotion = () => {
    scrollFrame = 0;
    const viewport = viewportRect();
    const settings = {
      more: ['.more-cover', .07]
    };
    Object.entries(settings).forEach(([name, [selector, factor]]) => {
      const section = document.querySelector(`[data-plx-section="${name}"]`);
      const inner = section?.querySelector(selector);
      if (!section || !inner) return;
      const rect = section.getBoundingClientRect();
      const centerDistance = rect.top + rect.height / 2 - (viewport.top + viewport.height / 2);
      const y = clamp(-centerDistance * factor, -42, 42);
      inner.style.setProperty('--section-y', `${y.toFixed(1)}px`);
    });
    window.portfolioUI.refreshEyes();
  };
  const scheduleScrollMotion = () => {
    if (!scrollFrame) scrollFrame = requestAnimationFrame(updateScrollMotion);
  };
  main.addEventListener('scroll', scheduleScrollMotion, { passive: true });
  window.addEventListener('scroll', scheduleScrollMotion, { passive: true });
  window.addEventListener('resize', updateScrollMotion, { passive: true });
  updateScrollMotion();

  // Cycle the photos in the About section without changing the fan layout.
  document.querySelectorAll('[data-about-stack]').forEach((stack) => {
    stack.addEventListener('click', () => {
      const slides = [...stack.querySelectorAll('.about-photo-slide')];
      if (slides.length < 2) return;
      const classes = slides.map((slide) => {
        if (slide.classList.contains('is-active')) return 'is-active';
        if (slide.classList.contains('is-next')) return 'is-next';
        return 'is-back';
      });
      const rotated = [classes[classes.length - 1], ...classes.slice(0, -1)];
      slides.forEach((slide, index) => {
        slide.classList.remove('is-active', 'is-next', 'is-back');
        slide.classList.add(rotated[index]);
      });
    });
  });

})();
