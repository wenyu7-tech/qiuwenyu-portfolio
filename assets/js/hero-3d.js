/* Direct-open Three.js hero. No server, CDN, npm or build step is required. */
(async function () {
  'use strict';

  const host = document.getElementById('hero-model');
  if (!host) return;
  const status = host.querySelector('.hero-model-status');
  const assets = window.PORTFOLIO_3D_ASSETS;
  let renderer;

  try {
    if (!assets) throw new Error('Missing assets/hero-3d/scene.js');
    const loading = { encoding: assets.encoding || 'raw', sourceBytes: assets.originalBytes, modelBytes: assets.optimizedBytes, compressedBytes: assets.compressedBytes };
    async function decodeModel() {
      const started = performance.now();
      const encoded = assets.glb;
      let bytes;
      if (typeof Uint8Array.fromBase64 === 'function') {
        bytes = Uint8Array.fromBase64(encoded);
      } else {
        const padding = encoded.endsWith('==') ? 2 : encoded.endsWith('=') ? 1 : 0;
        bytes = new Uint8Array(encoded.length / 4 * 3 - padding);
        const chunkSize = 1024 * 1024;
        let offset = 0;
        for (let start = 0; start < encoded.length; start += chunkSize) {
          const chunk = atob(encoded.slice(start, start + chunkSize));
          for (let i = 0; i < chunk.length; i++) bytes[offset++] = chunk.charCodeAt(i);
          await new Promise(resolve => setTimeout(resolve, 0));
        }
      }
      delete assets.glb;
      const buffer = assets.encoding === 'gzip'
        ? await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
        : bytes.buffer;
      loading.decodeMs = performance.now() - started;
      return buffer;
    }
    // Local ES-module imports and fetch(GLB) are blocked by file:// in browsers.
    // Data modules + parseAsync(ArrayBuffer) keep every dependency fully offline.
    const map = document.createElement('script');
    map.type = 'importmap';
    map.textContent = JSON.stringify({ imports: assets.imports });
    document.head.appendChild(map);
    // Decode the compact model while the Three.js modules initialize.
    const [THREE, { GLTFLoader }, { OrbitControls }, modelBuffer] = await Promise.all([
      import('three'), import('gltf-loader'), import('orbit-controls'), decodeModel()
    ]);

    renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.VSMShadowMap;
    renderer.domElement.setAttribute('aria-hidden', 'true');
    host.appendChild(renderer.domElement);

    // Extend the scene's ground projection across the whole hero, including
    // the copy area above the model on narrow screens.
    const hero = host.closest('.hero') || host;

    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 2000);
    camera.position.set(0, 0, 100);
    // Never attach OrbitControls to a DOM element: no drag, touch, wheel or key
    // handlers, and no prevention of normal page scrolling.
    const controls = new OrbitControls(camera);
    controls.enabled = false;
    controls.enableRotate = false;
    controls.enableZoom = false;
    controls.enablePan = false;
    controls.enableDamping = false;
    controls.autoRotate = false;
    controls.target.set(0, 0, 0);
    controls.update();

    // The supplied scene was authored for this isometric reference view.
    // Present it front-on to the camera, then tilt about screen X/Y axes.
    const referenceView = new THREE.Matrix4().lookAt(
      new THREE.Vector3(.5836, .5646, .5836),
      new THREE.Vector3(), new THREE.Vector3(0, 1, 0)
    );
    const baseRotation = new THREE.Quaternion().setFromRotationMatrix(referenceView).invert();
    scene.add(new THREE.AmbientLight(0xe4eaff, 1.3));
    const hemisphere = new THREE.HemisphereLight(0xffffff, 0x8995cb, .55);
    hemisphere.position.set(-10, 30, 10);
    scene.add(hemisphere);
    // Screen-space upper left. Keeping this outside the tilted model makes the
    // direction of the light consistent while the sculpture follows the mouse.
    const key = new THREE.DirectionalLight(0xfff4e3, 4.2);
    key.position.set(-35, 48, 60);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.bias = -.00015;
    key.shadow.normalBias = .07;
    key.shadow.radius = 5;
    key.shadow.blurSamples = 12;
    scene.add(key);
    const fill = new THREE.DirectionalLight(0xcbd6ff, .3);
    fill.position.set(25, 5, 30);
    scene.add(fill);

    const parseStarted = performance.now();
    const gltf = await new GLTFLoader().parseAsync(modelBuffer, '');
    loading.parseMs = performance.now() - parseStarted;
    delete window.PORTFOLIO_3D_ASSETS;

    // Four discrete diffuse bands create cel shading, while the original maps
    // preserve the faces, clothing, illustrations and platform lettering.
    const gradient = new THREE.DataTexture(new Uint8Array([55, 115, 180, 255]), 4, 1, THREE.RedFormat);
    gradient.minFilter = gradient.magFilter = THREE.NearestFilter;
    gradient.generateMipmaps = false;
    gradient.needsUpdate = true;
    const toonMaterials = new Map();
    const meshes = [];
    gltf.scene.traverse(object => { if (object.isMesh) meshes.push(object); });
    function toToon(original) {
      if (toonMaterials.has(original)) return toonMaterials.get(original);
      const toon = new THREE.MeshToonMaterial({
        name: original.name + '_cel',
        color: original.color,
        map: original.map,
        gradientMap: gradient,
        side: original.side,
        opacity: original.opacity,
        transparent: original.transparent,
        alphaTest: original.alphaTest,
        alphaMap: original.alphaMap,
        vertexColors: original.vertexColors,
        emissive: original.emissive || new THREE.Color(0),
        emissiveMap: original.emissiveMap || null,
        emissiveIntensity: original.emissiveIntensity ?? 1
      });
      if (original.normalMap) {
        toon.normalMap = original.normalMap;
        toon.normalScale.copy(original.normalScale);
      }
      toonMaterials.set(original, toon);
      return toon;
    }
    for (const mesh of meshes) {
      mesh.material = Array.isArray(mesh.material) ? mesh.material.map(toToon) : toToon(mesh.material);
      // Platform decals sit almost flush on their solid tops; only the solids
      // cast shadows, preventing coplanar artwork from shadowing itself.
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      mesh.castShadow = !/platform_(top|upper_rim|lower_rim)$/.test(mesh.name)
        && !materials.every(material => material.name.includes('_ink'));
      mesh.receiveShadow = true;
    }

    const worldBounds = new THREE.Box3().setFromObject(gltf.scene, true);
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(150, 150),
      new THREE.ShadowMaterial({ color: 0x1e254a, opacity: .16, depthWrite: false })
    );
    ground.name = 'Transparent_shadow_ground';
    ground.rotation.x = -Math.PI / 2;
    ground.position.copy(worldBounds.getCenter(new THREE.Vector3()));
    ground.position.y = worldBounds.min.y - .16;
    ground.receiveShadow = true;

    const presentation = new THREE.Group();
    presentation.quaternion.copy(baseRotation);
    presentation.add(gltf.scene);
    const bounds = new THREE.Box3().setFromObject(presentation, true);
    const size = bounds.getSize(new THREE.Vector3());
    presentation.position.sub(bounds.getCenter(new THREE.Vector3()));
    // Add the transparent shadow receiver after measuring the sculpture, so
    // the large ground plane cannot shrink the composition during framing.
    gltf.scene.add(ground);
    const model = new THREE.Group();
    model.rotation.order = 'YXZ';
    model.add(presentation);
    const displayScale = 1.2;
    model.scale.setScalar(displayScale);
    scene.add(model);
    const shadowExtent = size.length() * displayScale * .7;
    Object.assign(key.shadow.camera, {
      left: -shadowExtent, right: shadowExtent, top: shadowExtent, bottom: -shadowExtent,
      near: .1, far: key.position.length() + shadowExtent * 3
    });
    key.shadow.camera.updateProjectionMatrix();
    camera.position.z = size.length() * 2;
    camera.far = Math.max(2000, size.length() * 4);
    controls.update();

    const limits = { yaw: THREE.MathUtils.degToRad(8), pitch: THREE.MathUtils.degToRad(5) };
    const target = { yaw: 0, pitch: 0 };
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const contours = window.createPortfolioContours?.({ hero, reducedMotion });
    let frame = 0, lastTime = 0, visible = true, renderCount = 0;
    const response = 5.5; // Exponential easing, consistent at different frame rates.
    let groundSpacing = 1;
    const referenceAxis = new THREE.Vector3(1, 0, 0).applyQuaternion(baseRotation);
    const referenceAxisLength = Math.hypot(referenceAxis.x, referenceAxis.y);
    const groundProjection = new THREE.Matrix4();
    const groundOrigin = new THREE.Vector3(), groundU = new THREE.Vector3(), groundV = new THREE.Vector3();

    function updateContourProjection() {
      if (!contours) return;
      const width = Math.max(1, hero.clientWidth), height = Math.max(1, hero.clientHeight);
      const ratio = Math.min(window.devicePixelRatio || 1, 2);

      // Project the real shadow ground's two axes through the same matrices as
      // the model. Orthographic projection keeps both grid directions parallel.
      groundProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(ground.matrixWorld);
      groundOrigin.set(0, 0, 0).applyMatrix4(groundProjection);
      groundU.set(1, 0, 0).applyMatrix4(groundProjection).sub(groundOrigin);
      groundV.set(0, 1, 0).applyMatrix4(groundProjection).sub(groundOrigin);
      const heroRect = hero.getBoundingClientRect(), hostRect = host.getBoundingClientRect();
      const originX = (groundOrigin.x + 1) * hostRect.width / 2 + hostRect.left - heroRect.left;
      const originY = (1 - groundOrigin.y) * hostRect.height / 2 + hostRect.top - heroRect.top;
      const ux = groundU.x * hostRect.width / 2, uy = -groundU.y * hostRect.height / 2;
      const vx = groundV.x * hostRect.width / 2, vy = -groundV.y * hostRect.height / 2;
      const determinant = ux * vy - uy * vx;
      if (Math.abs(determinant) < .0001) return;
      const corners = [[-4, -4], [width + 4, -4], [-4, height + 4], [width + 4, height + 4]].map(([x, y]) => {
        x -= originX; y -= originY;
        return { u: (x * vy - y * vx) / determinant, v: (ux * y - uy * x) / determinant };
      });
      contours.updateProjection({ width, height, ratio, originX, originY, ux, uy, vx, vy, corners, spacing: groundSpacing });
    }

    function render() {
      renderer.render(scene, camera);
      updateContourProjection();
      renderCount++;
    }
    function animate(time) {
      frame = 0;
      const delta = lastTime ? Math.min((time - lastTime) / 1000, .05) : 1 / 60;
      lastTime = time;
      model.rotation.x = THREE.MathUtils.damp(model.rotation.x, target.pitch, response, delta);
      model.rotation.y = THREE.MathUtils.damp(model.rotation.y, target.yaw, response, delta);
      const moving = Math.abs(model.rotation.x - target.pitch) + Math.abs(model.rotation.y - target.yaw) > .00005;
      if (!moving) {
        model.rotation.x = target.pitch;
        model.rotation.y = target.yaw;
      }
      render();
      if (moving) wake();
      else lastTime = 0;
    }
    function wake() {
      if (!frame && visible && host.clientWidth && !document.hidden) frame = requestAnimationFrame(animate);
    }
    function reset() {
      target.pitch = target.yaw = 0;
      if (reducedMotion.matches) model.rotation.x = model.rotation.y = 0;
      wake();
    }
    function resize() {
      if (!host.clientWidth || !host.clientHeight) return;
      const width = Math.max(1, host.clientWidth), height = Math.max(1, host.clientHeight);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(width, height, false);
      // Use the previous viewport as the scale reference. The expanded canvas
      // adds room, rather than auto-fitting away the requested 120% enlargement.
      const mobile = window.matchMedia('(max-width: 979.98px)').matches;
      const referenceWidth = mobile ? Math.max(1, width - 24) : width * .59;
      const referenceHeight = mobile ? height / displayScale : height - 110 - 24;
      const safeWidth = size.x + Math.sin(limits.yaw) * size.z;
      const safeHeight = size.y + Math.sin(limits.pitch) * size.z;
      const halfHeight = Math.max(safeHeight / 2, safeWidth / (2 * referenceWidth / referenceHeight)) * 1.08;
      const unitsPerPixel = 2 * halfHeight / referenceHeight;
      groundSpacing = (mobile ? 13 : 18) * unitsPerPixel / displayScale / referenceAxisLength;
      const anchorX = mobile ? .5 : .695;
      camera.left = -width * anchorX * unitsPerPixel;
      camera.right = width * (1 - anchorX) * unitsPerPixel;
      // Keep the previous model size and move its center up 20px. On desktop,
      // exclude the new 30px of hero space when finding that previous center.
      const anchorY = (height - (mobile ? 0 : 30)) / 2 - 20;
      camera.top = anchorY * unitsPerPixel;
      camera.bottom = -(height - anchorY) * unitsPerPixel;
      camera.updateProjectionMatrix();
      reset();
    }

    window.addEventListener('pointermove', event => {
      if (event.pointerType !== 'mouse' || event.buttons !== 0 || reducedMotion.matches) return;
      const x = THREE.MathUtils.clamp(event.clientX / window.innerWidth * 2 - 1, -1, 1);
      const y = THREE.MathUtils.clamp(event.clientY / window.innerHeight * 2 - 1, -1, 1);
      target.yaw = x * limits.yaw;
      target.pitch = y * limits.pitch;
      wake();
    }, { passive: true });
    window.addEventListener('pointerout', event => { if (!event.relatedTarget) reset(); }, { passive: true });
    window.addEventListener('blur', reset);
    reducedMotion.addEventListener('change', reset);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        cancelAnimationFrame(frame);
        frame = lastTime = 0;
        target.pitch = target.yaw = 0;
      } else reset();
    });
    new ResizeObserver(resize).observe(host);
    new ResizeObserver(wake).observe(hero);
    new IntersectionObserver(entries => {
      visible = entries[0].isIntersecting;
      if (visible) { lastTime = 0; wake(); }
      else { cancelAnimationFrame(frame); frame = lastTime = 0; }
    }).observe(host);

    // Read-only inspection for validating limits and input behavior.
    window.portfolioHero3D = Object.freeze({
      getState: () => ({
        ready: host.dataset.status === 'ready',
        rotation: { pitch: model.rotation.x, yaw: model.rotation.y },
        target: { ...target }, limits: { ...limits },
        camera: { position: camera.position.toArray(), zoom: camera.zoom },
        controls: { enabled: controls.enabled, rotate: controls.enableRotate, zoom: controls.enableZoom, pan: controls.enablePan, connected: controls.domElement !== null },
        reducedMotion: reducedMotion.matches, visible, renderCount,
        appearance: {
          scale: displayScale, material: 'MeshToonMaterial', toonBands: gradient.image.width,
          outlines: 0,
          keyLight: { position: key.position.toArray(), intensity: key.intensity },
          shadowMap: renderer.shadowMap.enabled, shadowResolution: key.shadow.mapSize.toArray(),
          shadowFilter: 'VSM', shadowRadius: key.shadow.radius, shadowBlurSamples: key.shadow.blurSamples,
          casters: meshes.filter(mesh => mesh.castShadow).length, receivers: meshes.filter(mesh => mesh.receiveShadow).length,
          ground: ground.receiveShadow,
          contours: contours?.getState() || null
        },
        modelSize: size.toArray(), sourceSHA256: assets.sha256,
        loading: { ...loading }, modelSHA256: assets.optimizedSHA256 || assets.sha256
      })
    });
    resize();
    const renderStarted = performance.now();
    render();
    loading.firstRenderMs = performance.now() - renderStarted;
    loading.readyMs = performance.now();
    host.dataset.status = 'ready';
    host.dispatchEvent(new CustomEvent('hero3dready'));
  } catch (error) {
    renderer?.dispose();
    host.dataset.status = 'error';
    if (status) status.textContent = '3D 场景暂时无法显示，请刷新页面重试。';
    console.error('Portfolio 3D hero:', error);
  }
})();
