/* Shared navigation, theme, eye animation and contact actions for the homepage
   and the case-study pages. Classic scripts keep file:// fully supported. */
(function () {
  'use strict';
  const body = document.body;
  const main = document.querySelector('.main');
  const narrowLayout = matchMedia('(max-width: 979.98px)');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let scrollLock = null;
  const lockOwners = new Set();
  const scrollRoot = () => main && !narrowLayout.matches ? main : window;
  const scrollPosition = () => {
    if (scrollLock) return { ...scrollLock.position };
    const root = scrollRoot();
    return root === window ? { x: scrollX, y: scrollY } : { x: root.scrollLeft, y: root.scrollTop };
  };
  const scrollToPosition = (position, behavior = 'instant') => scrollRoot().scrollTo({ left: position.x || 0, top: Math.max(0, position.y || 0), behavior });
  const scrollToTarget = (target, behavior = reducedMotion.matches ? 'instant' : 'smooth') => {
    if (!target) return;
    const root = scrollRoot();
    const edge = root === window ? 0 : root.getBoundingClientRect().top;
    const inset = (document.querySelector('.pill')?.getBoundingClientRect().bottom || 68) + 16;
    // Align the visible heading below the menu, including its section padding.
    // offsetTop uses layout coordinates, so the reveal animation cannot shift the landing point.
    const headingOffset = target.querySelector(':scope > .section-heading')?.offsetTop || 0;
    scrollToPosition({ y: scrollPosition().y + target.getBoundingClientRect().top + headingOffset - edge - inset }, behavior);
  };
  const lockScroll = () => {
    const owner = {};
    lockOwners.add(owner);
    if (!scrollLock) {
      const position = scrollPosition();
      scrollToPosition(position); // Stop any in-flight smooth scroll before freezing it.
      const properties = ['position', 'top', 'left', 'width'];
      scrollLock = { position, styles: properties.map(name => [name, body.style.getPropertyValue(name), body.style.getPropertyPriority(name)]) };
      // A fixed body also locks touch scrolling in Safari, while the dialog's
      // own scroll area remains usable. Desktop keeps its independent scroller.
      if (scrollRoot() === window) {
        body.style.position = 'fixed';
        body.style.top = -position.y + 'px';
        body.style.left = -position.x + 'px';
        body.style.width = '100%';
      }
      document.documentElement.classList.add('portfolio-scroll-locked');
    }
    return () => {
      if (!lockOwners.delete(owner) || lockOwners.size) return;
      const saved = scrollLock;
      saved.styles.forEach(([name, value, priority]) => value ? body.style.setProperty(name, value, priority) : body.style.removeProperty(name));
      document.documentElement.classList.remove('portfolio-scroll-locked');
      scrollLock = null;
      scrollToPosition(saved.position);
    };
  };
  const themeButton = document.querySelector('.theme-toggle');
  const themeKey = 'portfolio-theme';
  const themeStateKey = themeKey + '-state';
  const pages = new Set(['portfolio-v2.html', 'approval.html', 'apaas.html', 'components.html', 'standards.html', 'website.html']);
  const isTheme = theme => theme === 'dark' || theme === 'light';
  const readSavedTheme = () => { try { return localStorage.getItem(themeKey); } catch { return null; } };
  const isThemeState = state => state && isTheme(state.theme) && Number.isSafeInteger(state.revision) && state.revision > 0 && typeof state.source === 'string';
  const readSavedState = () => {
    try {
      const state = JSON.parse(localStorage.getItem(themeStateKey));
      return isThemeState(state) ? state : null;
    } catch { return null; }
  };
  const saveTheme = state => {
    try {
      localStorage.setItem(themeStateKey, JSON.stringify(state));
      localStorage.setItem(themeKey, state.theme);
    } catch { /* Navigation and BroadcastChannel also carry the theme on file URLs. */ }
  };
  const source = globalThis.crypto?.randomUUID?.() || Date.now() + '-' + Math.random().toString(36).slice(2);
  let latestState = readSavedState();
  let appliedTheme;
  const currentTheme = () => body.classList.contains('dark-theme') ? 'dark' : 'light';
  const themeURL = (href) => {
    const url = new URL(href, location.href);
    url.searchParams.set('theme', currentTheme());
    return url;
  };
  const syncLinks = () => {
    document.querySelectorAll('a[href]').forEach(link => {
      const href = link.getAttribute('href');
      if (!href || href.startsWith('#')) return;
      const url = new URL(href, location.href);
      if (url.protocol !== location.protocol || url.host !== location.host || !pages.has(url.pathname.split('/').pop())) return;
      url.searchParams.set('theme', currentTheme());
      link.href = url.href;
    });
  };
  const applyTheme = (theme, updateURL = false) => {
    theme = theme === 'dark' ? 'dark' : 'light';
    if (updateURL) {
      try {
        const url = new URL(location.href);
        url.searchParams.set('theme', theme);
        if (url.href !== location.href) history.replaceState(history.state, '', url);
      } catch { /* Restricted file hosts can still use themed links. */ }
    }
    if (theme === appliedTheme) return;
    appliedTheme = theme;
    const dark = theme === 'dark';
    body.classList.toggle('dark-theme', dark);
    document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
    themeButton?.setAttribute('aria-pressed', String(dark));
    themeButton?.setAttribute('aria-label', dark ? '切换亮色主题' : '切换暗色主题');
    document.querySelectorAll('.home-theme-light, .theme-light').forEach(image => image.setAttribute('aria-hidden', String(dark)));
    document.querySelectorAll('.home-theme-dark, .theme-dark').forEach(image => image.setAttribute('aria-hidden', String(!dark)));
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', body.classList.contains('case-study-page') ? (dark ? '#17171a' : '#ffffff') : (dark ? '#6279ff' : '#576af7'));
    syncLinks();
    document.dispatchEvent(new CustomEvent('portfolio:theme', { detail: { dark } }));
  };
  const queryTheme = new URLSearchParams(location.search).get('theme');
  applyTheme(isTheme(queryTheme) ? queryTheme : latestState?.theme || readSavedTheme());
  const receiveTheme = state => {
    if (!isThemeState(state)) return;
    // Storage and BroadcastChannel can deliver the same change, or deliver
    // older changes after a newer click. Only the newest revision may render.
    if (latestState && (state.revision < latestState.revision ||
      (state.revision === latestState.revision && state.source <= latestState.source))) return;
    latestState = state;
    applyTheme(state.theme, true);
  };
  let channel;
  try { channel = new BroadcastChannel('portfolio-theme-sync'); } catch { /* Optional live tab synchronization. */ }
  themeButton?.addEventListener('click', () => {
    const state = {
      theme: currentTheme() === 'dark' ? 'light' : 'dark',
      revision: Math.max(Date.now(), (latestState?.revision || 0) + 1, (readSavedState()?.revision || 0) + 1),
      source
    };
    latestState = state;
    applyTheme(state.theme, true);
    // Only an explicit local click writes or broadcasts. Receiving a change
    // must never echo it back into storage and start a cross-tab feedback loop.
    saveTheme(state);
    channel?.postMessage(state);
  });
  if (channel) channel.onmessage = event => {
    receiveTheme(event.data);
  };
  window.addEventListener('storage', event => {
    if (event.key !== themeStateKey) return;
    // Read the current snapshot rather than replaying a queued stale event.
    receiveTheme(readSavedState());
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted) receiveTheme(readSavedState());
  });
  document.querySelector('[data-home-href]')?.addEventListener('click', event => {
    location.href = themeURL(event.currentTarget.dataset.homeHref).href;
  });

  // Existing homepage interactions are included below and used by both pages.
  /* Bottom contact actions: click-to-copy with hover tooltip + toast feedback.
     The WeChat button also embeds a QR code inside its tooltip. */
  const buildCopyToast = () => {
    const toast = document.createElement('div');
    toast.className = 'copy-toast';
    toast.setAttribute('role', 'status');
    toast.setAttribute('aria-live', 'polite');
    toast.innerHTML =
      '<svg class="toast-icon" viewBox="0 0 20 20" aria-hidden="true" fill="none">' +
        '<circle cx="10" cy="10" r="9" fill="#00b42a"/>' +
        '<path d="M6 10.4l2.4 2.4L14 7.4" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>' +
      '</svg>' +
      '<span class="toast-text">复制成功</span>';
    document.body.appendChild(toast);
    let timer = null;
    const hide = () => {
      toast.classList.remove('is-show');
      if (timer) { clearTimeout(timer); timer = null; }
    };
    const show = () => {
      if (timer) clearTimeout(timer);
      // 连续点击时先隐藏再强制 reflow，重新触发淡入动画，形成"新的提示"。
      toast.classList.remove('is-show');
      void toast.offsetWidth;
      toast.classList.add('is-show');
      timer = setTimeout(hide, 2000);
    };
    return show;
  };
  const showCopyToast = buildCopyToast();

  const copyText = (text) => {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      // writeText resolves undefined on success — normalize to a boolean so
      // the caller can reliably decide whether to show the success toast.
      return navigator.clipboard.writeText(text).then(() => true).catch(() => fallbackCopy(text));
    }
    return Promise.resolve(fallbackCopy(text));
  };
  const fallbackCopy = (text) => {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    textarea.remove();
    return ok;
  };

  /* Hover tooltip: applies to every element with data-tooltip — the email
     <a> link uses it for「点击唤起邮箱」, the phone/WeChat <button>s use it
     for their copy hints. */
  document.querySelectorAll('[data-tooltip]').forEach((btn) => {
    const tooltipText = btn.getAttribute('data-tooltip') || '';
    const qrSrc = btn.getAttribute('data-qr');

    const tooltip = document.createElement('span');
    tooltip.className = 'contact-tooltip';
    tooltip.setAttribute('role', 'tooltip');
    tooltip.textContent = tooltipText;
    if (qrSrc) {
      const img = document.createElement('img');
      img.src = qrSrc;
      img.alt = '微信二维码';
      tooltip.appendChild(img);
    }
    btn.appendChild(tooltip);

    const showTooltip = () => {
      tooltip.classList.add('is-show');
      if (btn.classList.contains('hero-download')) {
        tooltip.style.setProperty('--download-tooltip-shift', '0px');
        const rect = tooltip.getBoundingClientRect();
        const shift = Math.max(12 - rect.left, Math.min(0, document.documentElement.clientWidth - 12 - rect.right));
        tooltip.style.setProperty('--download-tooltip-shift', shift + 'px');
      }
    };
    btn.addEventListener('mouseenter', showTooltip);
    btn.addEventListener('mouseleave', () => tooltip.classList.remove('is-show'));
    btn.addEventListener('focus', showTooltip);
    btn.addEventListener('blur', () => tooltip.classList.remove('is-show'));
    if (btn.classList.contains('hero-download')) window.addEventListener('resize', () => {
      if (tooltip.classList.contains('is-show')) showTooltip();
    });
  });

  /* Full labels for truncated page and modal anchors. Keep the bubble outside
     the scrolling TOC; a manual popover also clears the modal's clipping. */
  const anchorSelector = '[data-toc-link], [data-more-anchor]';
  const anchorTooltip = document.createElement('span');
  anchorTooltip.id = 'anchor-tooltip';
  anchorTooltip.className = 'anchor-tooltip';
  anchorTooltip.setAttribute('role', 'tooltip');
  anchorTooltip.hidden = true;
  const hasPopover = typeof anchorTooltip.showPopover === 'function';
  if (hasPopover) anchorTooltip.setAttribute('popover', 'manual');
  body.appendChild(anchorTooltip);
  let tooltipAnchor = null;
  let tooltipHideTimer;
  const hideAnchorTooltip = () => {
    clearTimeout(tooltipHideTimer);
    if (tooltipAnchor) {
      const descriptions = (tooltipAnchor.getAttribute('aria-describedby') || '').split(/\s+/).filter(id => id && id !== anchorTooltip.id);
      if (descriptions.length) tooltipAnchor.setAttribute('aria-describedby', descriptions.join(' '));
      else tooltipAnchor.removeAttribute('aria-describedby');
    }
    tooltipAnchor = null;
    if (hasPopover && anchorTooltip.matches(':popover-open')) anchorTooltip.hidePopover();
    anchorTooltip.classList.remove('is-show');
    anchorTooltip.hidden = true;
  };
  const showAnchorTooltip = link => {
    clearTimeout(tooltipHideTimer);
    if (tooltipAnchor === link) return;
    hideAnchorTooltip();
    if (!link.clientWidth || link.scrollWidth <= link.clientWidth || getComputedStyle(link).textOverflow !== 'ellipsis') return;
    tooltipAnchor = link;
    anchorTooltip.textContent = link.textContent.trim();
    // Modal descendants stay accessible while the rest of the document is inert.
    (link.closest('dialog[open]') || body).appendChild(anchorTooltip);
    const descriptions = (link.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean);
    link.setAttribute('aria-describedby', [...new Set([...descriptions, anchorTooltip.id])].join(' '));
    anchorTooltip.hidden = false;
    if (hasPopover) anchorTooltip.showPopover();
    const rect = link.getBoundingClientRect();
    const bubble = anchorTooltip.getBoundingClientRect();
    const edge = 12;
    const left = Math.max(edge, Math.min(rect.left + (rect.width - bubble.width) / 2, document.documentElement.clientWidth - bubble.width - edge));
    const below = rect.bottom + 6;
    const top = below + bubble.height <= window.innerHeight - edge ? below : Math.max(edge, rect.top - bubble.height - 6);
    anchorTooltip.style.left = left + 'px';
    anchorTooltip.style.top = top + 'px';
    anchorTooltip.classList.add('is-show');
  };
  const scheduleTooltipHide = () => {
    clearTimeout(tooltipHideTimer);
    tooltipHideTimer = setTimeout(() => {
      if (!tooltipAnchor?.matches(':hover, :focus-visible') && !anchorTooltip.matches(':hover')) hideAnchorTooltip();
    }, 120);
  };
  // Delegation also covers the AI article inserted when its dialog opens.
  document.addEventListener('pointerover', event => {
    if (event.pointerType === 'touch') return;
    const link = event.target.closest?.(anchorSelector);
    if (link) showAnchorTooltip(link);
  });
  document.addEventListener('pointerout', event => {
    if (tooltipAnchor && event.target.closest?.(anchorSelector) === tooltipAnchor) scheduleTooltipHide();
  });
  document.addEventListener('focusin', event => {
    const link = event.target.closest?.(anchorSelector);
    if (link) showAnchorTooltip(link);
  });
  document.addEventListener('focusout', event => {
    if (event.target === tooltipAnchor) scheduleTooltipHide();
  });
  anchorTooltip.addEventListener('pointerenter', () => clearTimeout(tooltipHideTimer));
  anchorTooltip.addEventListener('pointerleave', scheduleTooltipHide);
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !tooltipAnchor) return;
    hideAnchorTooltip();
    event.preventDefault();
    event.stopPropagation();
  }, true);
  document.addEventListener('click', hideAnchorTooltip, true);
  document.addEventListener('scroll', hideAnchorTooltip, { capture: true, passive: true });
  document.addEventListener('close', hideAnchorTooltip, true);
  window.addEventListener('resize', hideAnchorTooltip, { passive: true });
  window.addEventListener('blur', hideAnchorTooltip);

  /* Click-to-copy: only elements with data-copy (phone / WeChat). */
  document.querySelectorAll('[data-copy]').forEach((btn) => {
    const copyValue = btn.getAttribute('data-copy') || '';
    btn.addEventListener('click', () => {
      copyText(copyValue).then((ok) => {
        if (ok) showCopyToast();
      });
    });
  });

  const mouse = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
  const navEyes = [...document.querySelectorAll('.eye-nav span, .hero-eyes .tracking-eye')];
  let pupilFrame = 0;
  const updatePupils = () => {
    pupilFrame = 0;
    navEyes.forEach((eye) => {
      const rect = eye.getBoundingClientRect();
      if (!rect.width) return;
      const dx = mouse.x - (rect.left + rect.width / 2);
      const dy = mouse.y - (rect.top + rect.height / 2);
      const distance = Math.hypot(dx, dy) || 1;
      const reach = Math.min(distance / 220, 1);
      const maxReach = eye.classList.contains('tracking-eye') ? rect.width * .15 : 2.3;
      const tx = (dx / distance) * maxReach * reach;
      const ty = (dy / distance) * maxReach * reach;
      eye.style.setProperty('--nav-px', `${tx.toFixed(1)}px`);
      eye.style.setProperty('--nav-py', `${ty.toFixed(1)}px`);
    });
  };
  window.addEventListener('mousemove', (event) => {
    mouse.x = event.clientX;
    mouse.y = event.clientY;
    if (!pupilFrame) pupilFrame = requestAnimationFrame(updatePupils);
  }, { passive: true });

  window.addEventListener('blur', () => {
    mouse.x = window.innerWidth / 2;
    mouse.y = window.innerHeight / 2;
    if (!pupilFrame) pupilFrame = requestAnimationFrame(updatePupils);
  });

  const blink = () => {
    navEyes.forEach((eye) => eye.classList.add('is-blinking'));
    window.setTimeout(() => {
      navEyes.forEach((eye) => eye.classList.remove('is-blinking'));
    }, 160);
    window.setTimeout(blink, 2000 + Math.random() * 4000);
  };
  window.setTimeout(blink, 2600);


  window.portfolioUI = {
    refreshEyes: () => { if (!pupilFrame) pupilFrame = requestAnimationFrame(updatePupils); },
    scroll: { root: scrollRoot, position: scrollPosition, to: scrollToPosition, toTarget: scrollToTarget, lock: lockScroll }
  };
})();
