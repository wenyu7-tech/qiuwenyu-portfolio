/* Animated terrain isolines, projected onto the same ground as the 3D model. */
(function () {
  'use strict';

  window.createPortfolioContours = ({ hero, reducedMotion }) => {
    const canvas = document.createElement('canvas');
    canvas.className = 'hero-contour-ground';
    canvas.setAttribute('aria-hidden', 'true');
    hero.appendChild(canvas);
    const context = canvas.getContext('2d');
    let projection = null, terrain = null, frame = 0, lastTime = 0;
    let elapsed = 0, visible = true, renderCount = 0;
    const edgePairs = [[], [3, 0], [0, 1], [3, 1], [1, 2], [], [0, 2], [3, 2],
      [2, 3], [0, 2], [], [1, 2], [1, 3], [0, 1], [3, 0], []];

    // A continuous height field makes nested hills, valleys and irregular ridges.
    // Sample it once; animate the resulting vector paths without rebuilding terrain.
    function heightAt(u, v) {
      return .95 * Math.sin(.085 * u + .38 * Math.sin(.075 * v))
        + .85 * Math.cos(.102 * v + .26 * Math.sin(.066 * u))
        + .34 * Math.sin(.12 * u + .14 * v)
        + .16 * Math.cos(.24 * u - .17 * v);
    }

    function buildTerrain(p) {
      const spacing = p.spacing;
      const minU = Math.floor(Math.min(...p.corners.map(point => point.u)) / spacing) - 24;
      const maxU = Math.ceil(Math.max(...p.corners.map(point => point.u)) / spacing) + 24;
      const minV = Math.floor(Math.min(...p.corners.map(point => point.v)) / spacing) - 24;
      const maxV = Math.ceil(Math.max(...p.corners.map(point => point.v)) / spacing) + 24;
      const step = .7;
      const columns = Math.ceil((maxU - minU) / step) + 1;
      const rows = Math.ceil((maxV - minV) / step) + 1;
      const samples = new Float32Array(columns * rows);
      for (let row = 0; row < rows; row++) {
        for (let column = 0; column < columns; column++) {
          samples[row * columns + column] = heightAt(minU + column * step, minV + row * step);
        }
      }
      const paths = [];
      const levelCount = 61;
      for (let levelIndex = 0; levelIndex < levelCount; levelIndex++) {
        // Cluster fine contours into bands while leaving wider intervals
        // between them; the terrain slope adds further local density variation.
        const t = levelIndex / (levelCount - 1);
        const distribution = t + .045 * Math.sin(t * Math.PI * 4);
        const level = -2.25 + distribution * 4.5;
        const path = new Path2D();
        for (let row = 0; row < rows - 1; row++) {
          for (let column = 0; column < columns - 1; column++) {
            const index = row * columns + column;
            const values = [samples[index], samples[index + 1], samples[index + columns + 1], samples[index + columns]];
            const mask = (values[0] > level ? 1 : 0) | (values[1] > level ? 2 : 0)
              | (values[2] > level ? 4 : 0) | (values[3] > level ? 8 : 0);
            if (mask === 0 || mask === 15) continue;
            let edges = edgePairs[mask];
            if (mask === 5 || mask === 10) {
              const centerAbove = (values[0] + values[1] + values[2] + values[3]) / 4 > level;
              edges = (mask === 5) === centerAbove ? [0, 1, 2, 3] : [3, 0, 1, 2];
            }
            const x = minU + column * step, y = minV + row * step;
            const interpolate = (a, b) => (level - a) / (b - a);
            const pointAt = (edge) => {
              if (edge === 0) return [(x + step * interpolate(values[0], values[1])) * spacing, y * spacing];
              if (edge === 1) return [(x + step) * spacing, (y + step * interpolate(values[1], values[2])) * spacing];
              if (edge === 2) return [(x + step * interpolate(values[3], values[2])) * spacing, (y + step) * spacing];
              return [x * spacing, (y + step * interpolate(values[0], values[3])) * spacing];
            };
            for (let edge = 0; edge < edges.length; edge += 2) {
              path.moveTo(...pointAt(edges[edge]));
              path.lineTo(...pointAt(edges[edge + 1]));
            }
          }
        }
        paths.push(path);
      }
      return { paths, spacing, minU, maxU, minV, maxV };
    }

    function draw() {
      if (!context || !projection || !terrain) return;
      const p = projection;
      const width = Math.round(p.width * p.ratio), height = Math.round(p.height * p.ratio);
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width; canvas.height = height;
      }
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.clearRect(0, 0, width, height);
      context.setTransform(p.ratio * p.ux, p.ratio * p.uy, p.ratio * p.vx, p.ratio * p.vy, p.ratio * p.originX, p.ratio * p.originY);
      context.lineCap = 'round';
      context.lineJoin = 'round';
      const pixelsPerUnit = Math.sqrt(Math.abs(p.ux * p.vy - p.uy * p.vx));
      const phase = (reducedMotion.matches ? 0 : elapsed) * .16;
      terrain.paths.forEach((path, index) => {
        const major = index % 7 === 0;
        const band = index * 26 / (terrain.paths.length - 1);
        const pulse = .88 + .12 * Math.sin(phase * 1.5 - band * .3);
        context.save();
        context.translate(p.spacing * .48 * Math.sin(phase + band * .12), p.spacing * .36 * Math.cos(phase * .8 + band * .12));
        const breathing = 1 + .004 * Math.sin(phase + band * .1);
        context.scale(breathing, breathing);
        context.lineWidth = (major ? 1.05 : .65) / pixelsPerUnit;
        context.strokeStyle = `rgba(87, 106, 247, ${(major ? .40 : .23) * pulse})`;
        context.stroke(path);
        context.restore();
      });
      renderCount++;
    }

    function running() { return context && projection && visible && !document.hidden && !reducedMotion.matches; }
    function tick(time) {
      frame = 0;
      if (!running()) { lastTime = 0; return; }
      // 24 fps is sufficient for the slow flow, independent of the WebGL renderer.
      if (!lastTime || time - lastTime >= 1000 / 24) {
        if (lastTime) elapsed += Math.min((time - lastTime) / 1000, .1);
        lastTime = time;
        draw();
      }
      frame = requestAnimationFrame(tick);
    }
    function syncPlayback() {
      if (running()) {
        if (!frame) frame = requestAnimationFrame(tick);
      } else {
        cancelAnimationFrame(frame);
        frame = lastTime = 0;
        if (visible && !document.hidden) draw();
      }
    }
    new IntersectionObserver(entries => { visible = entries[0].isIntersecting; syncPlayback(); }).observe(canvas);
    document.addEventListener('visibilitychange', syncPlayback);
    reducedMotion.addEventListener('change', syncPlayback);

    return {
      updateProjection(p) {
        if (!context) return;
        projection = p;
        const needsTerrain = !terrain || Math.abs(terrain.spacing - p.spacing) > .0001
          || p.corners.some(point => point.u / p.spacing < terrain.minU + 4 || point.u / p.spacing > terrain.maxU - 4
            || point.v / p.spacing < terrain.minV + 4 || point.v / p.spacing > terrain.maxV - 4);
        if (needsTerrain) terrain = buildTerrain(p);
        draw();
        syncPlayback();
      },
      getState: () => ({ ready: !!terrain, animated: !!running(), renderCount, levels: terrain?.paths.length || 0 })
    };
  };
})();
