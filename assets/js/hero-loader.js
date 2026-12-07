/* Load the desktop scene only when its responsive layout is visible. */
(function () {
  'use strict';
  const desktop = matchMedia('(min-width: 980px)');
  let started = false;
  const loadScript = src => new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.onload = resolve;
    script.onerror = () => reject(new Error('Unable to load ' + src));
    document.body.appendChild(script);
  });
  async function loadDesktopScene() {
    if (!desktop.matches || started) return;
    started = true;
    try {
      await loadScript('assets/hero-3d/scene.js');
      await loadScript('assets/js/hero-contours.js');
      await loadScript('assets/js/hero-3d.js');
    } catch (error) {
      const host = document.getElementById('hero-model');
      host.dataset.status = 'error';
      host.querySelector('.hero-model-status').textContent = '3D 场景暂时无法显示，请刷新页面重试。';
      console.error('Portfolio scene loading:', error);
    }
  }
  desktop.addEventListener('change', loadDesktopScene);
  loadDesktopScene();
})();
