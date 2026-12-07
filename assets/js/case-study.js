(function () {
  'use strict';
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const toc = document.querySelector('.case-toc');
  const toggle = document.querySelector('.toc-toggle');
  const compactToc = matchMedia('(max-width: 979.98px)');
  const tocLinks = document.getElementById('case-toc-links');
  const links = [...document.querySelectorAll('[data-toc-link]')];
  const sections = [...document.querySelectorAll('[data-section]')];
  const stickyCards = [...document.querySelectorAll('.case-content :is(.strategy-card, .scenario-card, .validation-card, .recap-card, .business-card, .result-card)')].map(card => {
    const header = card.querySelector(':scope > header, :scope > h3');
    if (!header || getComputedStyle(header).position !== 'sticky') return null;
    card.classList.add('case-sticky-card');
    return { card, header, inset: 0 };
  }).filter(Boolean);
  const updateStickyCards = () => {
    // Read every position before writing the clips, including when the header
    // is pushed upward by the end of its own card.
    const positions = stickyCards.map(entry => ({
      entry,
      inset: Math.max(0, entry.header.getBoundingClientRect().top - entry.card.getBoundingClientRect().top - 1)
    }));
    positions.forEach(({ entry, inset }) => {
      if (Math.abs(inset - entry.inset) < .01) return;
      entry.inset = inset;
      entry.card.style.setProperty('--case-card-inset', inset + 'px');
    });
  };
  const setActive = id => {
    let matched = false;
    links.forEach(link => {
      const active = link.hash === '#' + id && !matched;
      if (active) matched = true;
      link.classList.toggle('is-active', active);
      if (active) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  };
  const setTocExpanded = expanded => {
    toc.classList.toggle('is-open', expanded);
    toggle.setAttribute('aria-expanded', String(expanded));
    if (expanded) {
      const active = tocLinks.querySelector('.is-active');
      // Scroll only the directory, so opening it never moves the article.
      tocLinks.scrollTop = active ? tocLinks.scrollTop + active.getBoundingClientRect().top - tocLinks.getBoundingClientRect().top - 16 : 0;
    }
  };
  toggle.addEventListener('click', () => setTocExpanded(!toc.classList.contains('is-open')));
  document.addEventListener('click', event => {
    if (compactToc.matches && !toc.contains(event.target)) setTocExpanded(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && compactToc.matches && toc.classList.contains('is-open')) {
      setTocExpanded(false);
      toggle.focus({ preventScroll: true });
    }
  });
  compactToc.addEventListener('change', () => setTocExpanded(false));
  document.querySelectorAll('a[href^="#"]').forEach(link => link.addEventListener('click', event => {
    const target = document.getElementById(link.hash.slice(1));
    if (!target) return;
    event.preventDefault();
    if (toc.classList.contains('is-open')) setTocExpanded(false);
    target.scrollIntoView({ behavior: reducedMotion.matches ? 'instant' : 'smooth', block: 'start' });
    history.replaceState(history.state, '', location.pathname + location.search + link.hash);
    setActive(target.id);
  }));
  let scrollFrame;
  const updateActive = () => {
    scrollFrame = 0;
    let current = sections[0];
    for (const section of sections) if (section.getBoundingClientRect().top <= 164) current = section;
    if (current) setActive(current.id);
    updateStickyCards();
    window.portfolioUI.refreshEyes();
  };
  const scheduleUpdate = () => { if (!scrollFrame) scrollFrame = requestAnimationFrame(updateActive); };
  window.addEventListener('scroll', scheduleUpdate, { passive: true });
  window.addEventListener('resize', scheduleUpdate, { passive: true });
  window.addEventListener('pageshow', scheduleUpdate);
  const cardResizeObserver = new ResizeObserver(scheduleUpdate);
  stickyCards.forEach(({ card }) => cardResizeObserver.observe(card));
  updateActive();
})();
