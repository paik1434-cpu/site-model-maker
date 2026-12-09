/* 마스코트 "등고" — Meshy로 만든 3D 모델(assets/mascot.glb)을 three.js로 띄움
   mountMascot(canvas, { mode: 'follow' | 'spin', hop: true }) */
(function () {
  const cache = {};
  const glbOnce = src => cache[src] || (cache[src] = new Promise((res, rej) => new THREE.GLTFLoader().load(src, res, undefined, rej)));  // 여러 마스코트가 같은 파일을 한 번만 받음
  window.mountMascot = function (canvas, o = {}) {
    if (!window.THREE || !THREE.GLTFLoader) return null;
    const r = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
    r.setPixelRatio(Math.min(2, devicePixelRatio)); r.outputEncoding = THREE.sRGBEncoding;
    r.setClearColor(0x000000, 0);
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(28, 1, .01, 100);
    cam.position.set(0, .06, 2.7);
    scene.add(new THREE.HemisphereLight(0xffffff, 0xaebfc6, 1.15));
    const key = new THREE.DirectionalLight(0xfff6ea, 1.25); key.position.set(1.6, 2.4, 3); scene.add(key);
    const rim = new THREE.DirectionalLight(0xcfe3f0, .8); rim.position.set(-2.5, 1.2, -2); scene.add(rim);
    // 바닥 그림자 대신 부드러운 원형 그림자
    const sh = new THREE.Mesh(new THREE.CircleGeometry(.36, 40), new THREE.MeshBasicMaterial({ color: 0x14303e, transparent: true, opacity: .18, depthWrite: false }));
    sh.rotation.x = -Math.PI / 2; sh.position.y = -.5; scene.add(sh);
    const pivot = new THREE.Group(); scene.add(pivot);
    const body = new THREE.Group(); pivot.add(body);
    let ready = false, mx = 0, my = 0, onScreen = true;
    glbOnce(o.src || 'assets/mascot.glb').then(g => {
      const m = g.scene.clone(true);
      const box = new THREE.Box3().setFromObject(m), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
      m.position.set(-c.x, -box.min.y, -c.z);              // 발이 바닥(0)에
      const s = 1 / Math.max(size.x, size.y, size.z); body.scale.setScalar(s);
      body.position.y = -.5; body.add(m); ready = true;
      canvas.classList.add('ready');
    });
    addEventListener('pointermove', e => { mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5; }, { passive: true });
    new IntersectionObserver(es => { onScreen = es[0].isIntersecting; }).observe(canvas);
    const t0 = performance.now();
    (function loop(t) {
      requestAnimationFrame(loop);
      if (!ready || !onScreen || canvas.offsetParent === null) return;
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (w && h && (canvas.width !== Math.round(w * r.getPixelRatio()) || canvas.height !== Math.round(h * r.getPixelRatio()))) { r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
      const k = (t - t0) / 1000;
      if (o.mode === 'spin') pivot.rotation.y = k * 1.6;
      else { pivot.rotation.y += ((mx * 1.2 + Math.sin(k * .7) * .25) - pivot.rotation.y) * .06; pivot.rotation.x += (my * .25 - pivot.rotation.x) * .06; }
      // 통통 튀기 (착지할 때 살짝 눌림)
      const period = o.mode === 'spin' ? .55 : 2.4, ph = (k % period) / period;
      const hop = o.hop === false ? 0 : Math.max(0, Math.sin(ph * Math.PI * 2)) * (o.mode === 'spin' ? .08 : .045);
      const squash = 1 - Math.max(0, -Math.sin(ph * Math.PI * 2)) * .05;
      body.position.y = -.5 + hop; body.scale.y = body.scale.x * squash;
      sh.scale.setScalar(1 - hop * 2.2); sh.material.opacity = .18 - hop * .8;
      r.render(scene, cam);
    })(t0);
    return { renderer: r };
  };
})();
