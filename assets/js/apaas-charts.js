(function () {
  'use strict';
  const charts = [...document.querySelectorAll('.apaas-page #validation .satisfaction-chart, .apaas-page #validation .coverage-chart')];
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  if (!charts.length || reducedMotion.matches || !('IntersectionObserver' in window)) return;

  const duration = 1200;
  const states = charts.map((chart, index) => ({
    chart,
    delay: index * 120,
    elapsed: 0,
    visible: false,
    complete: false,
    bars: [...chart.querySelectorAll('.bar-column')].map(column => {
      const label = column.querySelector(':scope > span');
      const bar = column.querySelector('.bar');
      return { label, bar, text: label.textContent, value: parseFloat(label.textContent), height: bar.getBoundingClientRect().height };
    })
  }));
  const ease = value => 1 - Math.pow(1 - Math.max(0, Math.min(1, value)), 3);
  const render = state => {
    const time = state.elapsed - state.delay;
    state.chart.style.setProperty('--chart-progress', ease(time / duration));
    state.bars.forEach(({ bar, label, height, value }, index) => {
      const progress = ease((time - index * 80) / duration);
      bar.style.transform = `scaleY(${progress})`;
      label.style.transform = `translateY(${(1 - progress) * height}px)`;
      label.style.opacity = Math.min(1, progress * 5);
      label.textContent = Math.round(value * progress) + '%';
    });
  };
  const finish = state => {
    state.complete = true;
    state.chart.dataset.chartMotion = 'complete';
    state.chart.classList.remove('chart-motion');
    state.chart.style.removeProperty('--chart-progress');
    state.bars.forEach(({ bar, label, text }) => {
      bar.style.removeProperty('transform');
      label.style.removeProperty('transform');
      label.style.removeProperty('opacity');
      label.textContent = text;
    });
    observer.unobserve(state.chart);
  };

  let frame = 0;
  let lastTime = 0;
  const tick = now => {
    frame = 0;
    const delta = lastTime ? Math.min(now - lastTime, 64) : 0;
    lastTime = now;
    states.forEach(state => {
      if (!state.visible || state.complete) return;
      state.chart.dataset.chartMotion = 'running';
      state.elapsed += delta;
      render(state);
      if (state.elapsed >= state.delay + duration + Math.max(0, state.bars.length - 1) * 80) finish(state);
    });
    schedule();
  };
  const schedule = () => {
    if (document.hidden || !states.some(state => state.visible && !state.complete)) {
      cancelAnimationFrame(frame);
      frame = 0;
      lastTime = 0;
      return;
    }
    if (!frame) frame = requestAnimationFrame(tick);
  };
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      const state = states.find(item => item.chart === entry.target);
      state.visible = entry.isIntersecting && entry.intersectionRatio >= .25;
    });
    schedule();
  }, { threshold: [0, .25], rootMargin: '0px 0px -24px 0px' });

  states.forEach(state => {
    state.chart.classList.add('chart-motion');
    state.chart.dataset.chartMotion = 'ready';
    render(state);
    observer.observe(state.chart);
  });
  document.addEventListener('visibilitychange', schedule);
  reducedMotion.addEventListener('change', () => {
    if (!reducedMotion.matches) return;
    states.forEach(finish);
    schedule();
  });
})();
