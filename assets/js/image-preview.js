/* Shared, offline image viewer: fit, original pixels, zoom, drag and pinch. */
(function () {
  'use strict';
  let dialog = document.querySelector('.case-lightbox');
  if (!dialog) {
    dialog = document.createElement('dialog');
    dialog.className = 'case-lightbox';
    dialog.setAttribute('aria-label', '图片预览');
    dialog.innerHTML = '<button class="lightbox-close" type="button" aria-label="关闭大图"></button><img alt="">';
    document.body.append(dialog);
  }
  const image = dialog.querySelector('img');
  const close = dialog.querySelector('.lightbox-close');
  // Inline the existing exported close icon so file:// previews need no mask fetch.
  close.innerHTML = "<svg preserveAspectRatio=\"none\" overflow=\"visible\" style=\"display: block;\" width=\"16\" height=\"16\" viewBox=\"0 0 16 16\" fill=\"none\" xmlns=\"http://www.w3.org/2000/svg\">\n<g id=\"tips/close\">\n<path id=\"Vector\" fill-rule=\"evenodd\" clip-rule=\"evenodd\" d=\"M7.05719 8L2.81455 3.75736L3.75736 2.81455L8 7.05719L12.2426 2.81455L13.1854 3.75736L8.94281 8L13.1854 12.2426L12.2426 13.1854L8 8.94281L3.75736 13.1854L2.81455 12.2426L7.05719 8Z\" fill=\"#4E5969\"/>\n</g>\n</svg>";
  close.firstElementChild.setAttribute('aria-hidden', 'true');
  close.firstElementChild.setAttribute('focusable', 'false');
  const toolbar = document.createElement('div');
  toolbar.className = 'lightbox-toolbar';
  toolbar.setAttribute('role', 'toolbar');
  toolbar.setAttribute('aria-label', '图片缩放');
  toolbar.innerHTML = '<button type="button" data-view="out" aria-label="缩小图片">−</button>' +
    '<output class="lightbox-scale" aria-label="缩放比例" aria-live="polite">—</output>' +
    '<button type="button" data-view="in" aria-label="放大图片">＋</button>' +
    '<button type="button" data-view="fit">适应</button>' +
    '<button type="button" data-view="original" aria-label="按原图尺寸查看">原图</button>';
  toolbar.append(close);
  const viewport = document.createElement('div');
  viewport.className = 'lightbox-viewport';
  viewport.tabIndex = 0;
  viewport.setAttribute('role', 'region');
  viewport.setAttribute('aria-label', '图片预览，可拖动及双指缩放');
  image.draggable = false;
  viewport.append(image);
  const hint = document.createElement('p');
  hint.className = 'lightbox-hint';
  hint.textContent = '双指或滚轮缩放 · 拖动查看 · 双击切换原图';
  dialog.replaceChildren(toolbar, viewport, hint);
  const output = toolbar.querySelector('output');
  const smaller = toolbar.querySelector('[data-view="out"]');
  const larger = toolbar.querySelector('[data-view="in"]');
  const pointers = new Map();
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  let source, releaseScroll, parentDialog, parentScroll, request = 0;
  let ready = false, mode = 'fit';
  let scale = 1, fitScale = 1, x = 0, y = 0;
  let previousGesture;
  const maxScale = 4;
  const measureFit = () => Math.min(viewport.clientWidth / image.naturalWidth, viewport.clientHeight / image.naturalHeight, 1);
  const paint = () => {
    if (!ready) return;
    const maxX = Math.max(0, (image.naturalWidth * scale - viewport.clientWidth) / 2);
    const maxY = Math.max(0, (image.naturalHeight * scale - viewport.clientHeight) / 2);
    x = clamp(x, -maxX, maxX); y = clamp(y, -maxY, maxY);
    image.style.transform = `translate(-50%, -50%) translate(${x}px, ${y}px) scale(${scale})`;
    output.value = Math.round(scale * 100) + '%';
    smaller.disabled = scale <= fitScale + .0001;
    larger.disabled = scale >= maxScale - .0001;
    toolbar.querySelector('[data-view="fit"]').setAttribute('aria-pressed', String(mode === 'fit'));
    toolbar.querySelector('[data-view="original"]').setAttribute('aria-pressed', String(Math.abs(scale - 1) < .0001));
    viewport.classList.toggle('can-pan', maxX > 0 || maxY > 0);
    dialog.dataset.scale = scale.toFixed(5);
  };
  const point = event => {
    const rect = viewport.getBoundingClientRect();
    return { x: event.clientX - rect.left - rect.width / 2, y: event.clientY - rect.top - rect.height / 2 };
  };
  const zoom = (nextScale, anchor = { x: 0, y: 0 }) => {
    if (!ready) return;
    nextScale = clamp(nextScale, fitScale, maxScale);
    const ratio = nextScale / scale;
    x = anchor.x - (anchor.x - x) * ratio;
    y = anchor.y - (anchor.y - y) * ratio;
    scale = nextScale; mode = scale === fitScale ? 'fit' : 'custom';
    paint();
  };
  const fit = () => {
    if (!ready) return;
    fitScale = measureFit(); scale = fitScale; x = y = 0; mode = 'fit'; paint();
  };
  toolbar.addEventListener('click', event => {
    const action = event.target.closest('[data-view]')?.dataset.view;
    if (action === 'in') zoom(scale * 1.5);
    if (action === 'out') zoom(scale / 1.5);
    if (action === 'fit') fit();
    if (action === 'original') { zoom(1); }
  });
  const gesture = () => {
    const points = [...pointers.values()];
    if (!points.length) return null;
    if (points.length === 1) return { ...points[0], distance: 0 };
    return { x: (points[0].x + points[1].x) / 2, y: (points[0].y + points[1].y) / 2, distance: Math.hypot(points[1].x - points[0].x, points[1].y - points[0].y) };
  };
  viewport.addEventListener('pointerdown', event => {
    if (!ready || (event.pointerType === 'mouse' && event.button !== 0)) return;
    event.preventDefault();
    viewport.focus({ preventScroll: true });
    pointers.set(event.pointerId, point(event));
    viewport.setPointerCapture(event.pointerId);
    previousGesture = gesture();
    viewport.classList.add('is-dragging');
  });
  viewport.addEventListener('pointermove', event => {
    if (!pointers.has(event.pointerId)) return;
    pointers.set(event.pointerId, point(event));
    const next = gesture();
    const nextScale = previousGesture.distance && next.distance
      ? clamp(scale * next.distance / previousGesture.distance, fitScale, maxScale) : scale;
    const ratio = nextScale / scale;
    x = next.x - (previousGesture.x - x) * ratio;
    y = next.y - (previousGesture.y - y) * ratio;
    scale = nextScale; mode = scale === fitScale ? 'fit' : 'custom';
    previousGesture = next;
    paint();
  });
  const releasePointer = event => {
    pointers.delete(event.pointerId);
    previousGesture = gesture();
    if (!pointers.size) viewport.classList.remove('is-dragging');
  };
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(type => viewport.addEventListener(type, releasePointer));
  viewport.addEventListener('wheel', event => {
    event.preventDefault();
    const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? viewport.clientHeight : 1);
    zoom(scale * Math.exp(-clamp(delta, -500, 500) * .002), point(event));
  }, { passive: false });
  viewport.addEventListener('dblclick', event => {
    event.preventDefault();
    if (scale > fitScale + .0001) fit();
    else zoom(Math.max(1, fitScale * 2), point(event));
  });
  dialog.addEventListener('keydown', event => {
    if (!ready || event.target.closest('button')) return;
    const pan = event.shiftKey ? 120 : 40;
    if (['+', '=', '-', '0', '1', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) event.preventDefault();
    if (event.key === '+' || event.key === '=') zoom(scale * 1.5);
    if (event.key === '-') zoom(scale / 1.5);
    if (event.key === '0') fit();
    if (event.key === '1') zoom(1);
    if (event.key === 'ArrowLeft') x += pan;
    if (event.key === 'ArrowRight') x -= pan;
    if (event.key === 'ArrowUp') y += pan;
    if (event.key === 'ArrowDown') y -= pan;
    paint();
  });
  new ResizeObserver(() => {
    if (!dialog.open || !ready) return;
    fitScale = measureFit();
    if (mode === 'fit') fit();
    else { scale = clamp(scale, fitScale, maxScale); paint(); }
  }).observe(viewport);
  const registered = new WeakSet();
  const register = (container = document) => container.querySelectorAll('[data-zoomable] img, .more-modal-figure img').forEach(original => {
    if (registered.has(original)) return;
    registered.add(original);
    original.tabIndex = 0;
    original.setAttribute('role', 'button');
    original.setAttribute('aria-haspopup', 'dialog');
    original.setAttribute('aria-label', '放大查看：' + original.alt);
    const open = async () => {
      if (dialog.open) return;
      source = original;
      parentDialog = original.closest('dialog[open]');
      const scroller = original.closest('.more-dialog-body');
      parentScroll = scroller ? { scroller, top: scroller.scrollTop, left: scroller.scrollLeft } : null;
      if (parentScroll) {
        scroller.scrollTo({ top: parentScroll.top, left: parentScroll.left, behavior: 'instant' });
        scroller.classList.add('has-image-preview');
      }
      parentDialog?.querySelectorAll('video, audio').forEach(media => media.pause());
      const currentRequest = ++request;
      releaseScroll = window.portfolioUI.scroll.lock();
      ready = false;
      dialog.setAttribute('aria-busy', 'true');
      toolbar.querySelectorAll('[data-view]').forEach(button => { button.disabled = true; });
      output.value = '—';
      hint.textContent = '正在加载图片…';
      image.style.visibility = 'hidden';
      image.src = original.currentSrc || original.src;
      image.alt = original.alt;
      dialog.showModal();
      close.focus({ preventScroll: true });
      try {
        await image.decode();
        if (!dialog.open || currentRequest !== request) return;
        image.style.width = image.naturalWidth + 'px';
        image.style.height = image.naturalHeight + 'px';
        toolbar.querySelectorAll('[data-view]').forEach(button => { button.disabled = false; });
        ready = true; fit();
        image.style.visibility = '';
        hint.textContent = '双指或滚轮缩放 · 拖动查看 · 双击切换原图';
      } catch {
        if (dialog.open && currentRequest === request) hint.textContent = '图片加载失败，请关闭后重试';
      } finally {
        if (currentRequest === request) dialog.setAttribute('aria-busy', 'false');
      }
    };
    original.addEventListener('click', open);
    original.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); open(); }
    });
  });
  window.portfolioUI.imagePreview = { register };
  register();
  close.addEventListener('click', () => dialog.close());
  let backdropDown = false;
  dialog.addEventListener('pointerdown', event => { backdropDown = event.target === dialog; });
  dialog.addEventListener('click', event => { if (backdropDown && event.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => {
    ++request;
    ready = false; pointers.clear(); previousGesture = null;
    viewport.classList.remove('is-dragging');
    releaseScroll?.(); releaseScroll = null;
    parentScroll?.scroller.classList.remove('has-image-preview');
    if (source?.isConnected && (!parentDialog || parentDialog.open)) source.focus({ preventScroll: true });
    if (parentScroll && parentDialog?.open) {
      parentScroll.scroller.scrollTo({ top: parentScroll.top, left: parentScroll.left, behavior: 'instant' });
    }
    parentScroll = parentDialog = null;
  });
  document.addEventListener('close', event => {
    if (dialog.open && event.target === parentDialog) dialog.close();
  }, true);
  document.addEventListener('portfolio:theme', () => { if (dialog.open) dialog.close(); });
})();
