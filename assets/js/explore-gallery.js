(function () {
  'use strict';
  const dialog = document.querySelector('.more-dialog');
  const track = document.querySelector('.marquee-track');
  if (!dialog || !track) return;
  const body = dialog.querySelector('.more-dialog-body');
  const title = dialog.querySelector('.more-dialog-title');
  const pageScroll = window.portfolioUI.scroll;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const compactToc = matchMedia('(max-width: 799.98px)');
  // Keep the modal's focus and internal scrolling outside the homepage scroller.
  document.body.append(dialog);
  let opener;
  let releaseScroll;
  let anchors = [];
  let headings = [];
  let anchorFrame = 0;
  let aiContent;
  const prepareAI = () => {
    if (!aiContent) {
      const template = document.getElementById('explore-template-ai');
      if (!template) return null;
      // Retain the player and its buffer across modal openings.
      // Import into the active document so detached media can load before opening.
      aiContent = document.importNode(template.content.firstElementChild, true);
      const video = aiContent.querySelector('video');
      video.load();
      const poster = new Image();
      poster.src = video.poster;
    }
    return aiContent;
  };
  const warmAI = () => { if (!navigator.connection?.saveData) prepareAI(); };
  // Metadata and the poster warm up near the gallery, after the hero has loaded.
  const mediaObserver = new IntersectionObserver(entries => {
    if (entries.some(entry => entry.isIntersecting)) {
      warmAI();
      mediaObserver.disconnect();
    }
  }, { rootMargin: '200px' });
  mediaObserver.observe(track);
  ['pointerover', 'focusin'].forEach(type => track.addEventListener(type, event => {
    if (event.target.closest('[data-explore="ai"]')) warmAI();
  }));
  const measureCycle = () => {
    const tiles = track.querySelectorAll('.marquee-tile');
    // Hidden duplicate cards have no offsets while the responsive grid is active.
    if (tiles[4]?.getClientRects().length === 0) return;
    if (tiles.length >= 8) track.style.setProperty('--marquee-cycle', (tiles[4].offsetLeft - tiles[0].offsetLeft) + 'px');
  };
  new ResizeObserver(measureCycle).observe(track.firstElementChild);
  measureCycle();
  const updateAnchors = () => {
    anchorFrame = 0;
    const edge = body.getBoundingClientRect().top + 48;
    let current = headings[0];
    headings.forEach(heading => { if (heading.getBoundingClientRect().top <= edge) current = heading; });
    anchors.forEach(link => {
      const active = link.hash === '#' + current?.id;
      link.classList.toggle('is-active', active);
      if (active) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  };
  const setTocExpanded = expanded => {
    const toc = body.querySelector('.more-modal-toc');
    if (!toc) return;
    const toggle = toc.querySelector('.more-toc-toggle');
    toc.classList.toggle('is-open', expanded);
    toggle.setAttribute('aria-expanded', String(expanded));
    if (expanded) {
      const nav = toc.querySelector('nav'), active = nav.querySelector('.is-active');
      // Reveal the current item inside the directory without moving the article.
      nav.scrollTop = active ? nav.scrollTop + active.getBoundingClientRect().top - nav.getBoundingClientRect().top - 12 : 0;
    }
  };
  compactToc.addEventListener('change', () => {
    setTocExpanded(false);
    if (dialog.open) updateAnchors();
  });
  dialog.addEventListener('cancel', event => {
    if (compactToc.matches && body.querySelector('.more-modal-toc.is-open')) {
      event.preventDefault();
      setTocExpanded(false);
      body.querySelector('.more-toc-toggle').focus({ preventScroll: true });
    }
  });
  body.addEventListener('scroll', () => { if (!anchorFrame) anchorFrame = requestAnimationFrame(updateAnchors); }, { passive: true });
  body.addEventListener('play', event => {
    if (!event.target.matches('video, audio')) return;
    body.querySelectorAll('video, audio').forEach(media => { if (media !== event.target) media.pause(); });
  }, true);
  track.addEventListener('click', event => {
    const tile = event.target.closest('[data-explore]');
    if (!tile) return;
    const template = document.getElementById('explore-template-' + tile.dataset.explore);
    if (!template) return;
    opener = tile;
    if (dialog.open) return;
    releaseScroll = pageScroll.lock();
    title.textContent = template.dataset.title;
    body.replaceChildren(tile.dataset.explore === 'ai' ? prepareAI() : template.content.cloneNode(true));
    window.portfolioUI.imagePreview.register(body);
    const video = body.querySelector('video');
    if (video) video.preload = 'auto';
    anchors = [...body.querySelectorAll('[data-more-anchor]')];
    headings = [...body.querySelectorAll('.more-modal-heading')];
    setTocExpanded(false);
    document.body.classList.add('has-more-dialog');
    dialog.showModal();
    body.scrollTop = 0;
    updateAnchors();
  });
  dialog.querySelector('.more-dialog-close').addEventListener('click', () => dialog.close());
  let backdropDown = false;
  dialog.addEventListener('pointerdown', event => { backdropDown = event.target === dialog; });
  dialog.addEventListener('click', event => { if (backdropDown && event.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => {
    body.querySelectorAll('video, audio').forEach(media => media.pause());
    setTocExpanded(false);
    body.replaceChildren();
    anchors = []; headings = [];
    cancelAnimationFrame(anchorFrame); anchorFrame = 0;
    document.body.classList.remove('has-more-dialog');
    releaseScroll?.();
    releaseScroll = null;
    const target = opener?.getAttribute('aria-hidden') === 'true'
      ? track.querySelector('[data-explore="' + opener.dataset.explore + '"]:not([aria-hidden])') : opener;
    target?.focus({ preventScroll: true });
  });
  body.addEventListener('click', event => {
    const toggle = event.target.closest('.more-toc-toggle');
    if (toggle) {
      setTocExpanded(!toggle.closest('.more-modal-toc').classList.contains('is-open'));
      return;
    }
    const link = event.target.closest('[data-more-anchor]');
    if (!link) {
      if (compactToc.matches && !event.target.closest('.more-modal-toc')) setTocExpanded(false);
      return;
    }
    const target = headings.find(heading => '#' + heading.id === link.hash);
    if (!target) return;
    event.preventDefault();
    setTocExpanded(false);
    body.scrollTo({ top: body.scrollTop + target.getBoundingClientRect().top - body.getBoundingClientRect().top - 20, behavior: reducedMotion.matches ? 'instant' : 'smooth' });
  });
})();
