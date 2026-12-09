/* PAN 앱 튜토리얼 — 게임 튜토리얼처럼 실제 화면의 버튼을 하이라이트하고 "등고"가 하나씩 설명해요.
   시작: 앱 위쪽 [튜토리얼] 버튼 · 주소에 ?tour=1 · 콘솔에서 startTour()
   키보드: → / Enter 다음 · ← 이전 · Esc 끝내기 */
(function () {
  const $ = id => document.getElementById(id);
  const STEPS = [
    { c: 1, t: 'PAN 사용 안내', p: '지도에서 고른 땅을 <b>판(MDF) 몇 장</b>으로 만드는 과정을 화면을 짚어 가며 안내합니다. 약 3분 걸려요.', tab: 'vMap' },
    { sel: '#searchbar', t: '① 장소 찾기', p: '학교·주소·건물 이름을 치면 지도가 그곳으로 날아가요. 지도를 <b>더블클릭</b>해도 그 자리로 대상지가 옮겨가요.', tab: 'vMap', side: 'bottom' },
    { sel: '.vf', alt: '#siteChip', t: '② 이 틀이 판 한 장입니다', p: '틀 안이 곧 대상지예요. <b>스크롤</b>하거나 <b>모서리를 끌면</b> 범위가 넓어지고 좁아져요(판 크기는 그대로, 축척만 바뀌어요). 위쪽 동그란 손잡이로 <b>돌리고</b>, Q·E 키로 1°씩 맞춰요.', tab: 'vMap', side: 'right' },
    { sel: '#drawbar', t: '③ 범위를 직접 그리기', p: '<b>사각형·다각형·자유곡선·원</b>으로 원하는 모양을 그릴 수 있어요. <b>맞춤</b>은 대상지가 화면에 꽉 차게, <b>내 위치</b>는 지금 있는 곳으로 가요.', tab: 'vMap', side: 'right' },
    { sel: '#fitChips', t: '④ 판 크기 고르기', p: '쓸 판 크기를 누르면 그 판 <b>한 장에 전체가 들어가게</b> 축척이 자동으로 맞춰져요. 도시 전체든 건물 하나든 판은 같고 축척만 달라요.', tab: 'vMap', side: 'right' },
    { sel: '#go', t: '⑤ 모형 만들기', p: '지형·건물·도로를 받아 몇 초 안에 3D로 쌓아요. 누르면 자동으로 <b>2단계 3D 미리보기</b>로 넘어가요. (이 튜토리얼에서는 누르지 않아도 돼요)', tab: 'vMap', side: 'top' },
    { sel: '.tabs [data-v=v3d]', t: '⑥ 3D 미리보기', p: '돌리고 확대하며 확인해요. 건물을 <b>누르면</b> 옮기기·크기·높이·지우기, <b>G·R·S</b> 키로 블렌더처럼 다룰 수 있어요.', tab: 'v3d', side: 'bottom' },
    { sel: '#tool3d', alt: '#three', t: '⑦ 보기 도구', p: '<b>대지만 / 매스만</b> 보기, 매스 띄우기, <b>조립 단계</b>와 <b>분해 보기</b> 슬라이더로 판이 어떻게 쌓이는지 볼 수 있어요. 아래 <b>판 크기</b> 버튼으로 축척도 다시 맞춰요.', tab: 'v3d', side: 'top' },
    { sel: '#lookGo', alt: '#lookCard', t: '⑧ 한 번에 다듬기', p: '지형을 부드럽게 정리하고 나무를 심고 위성사진을 입혀 줘요. <b>목업 스타일</b>(화이트·우드·다크…)을 고르면 마감까지 한 번에!', tab: 'v3d', side: 'right' },
    { sel: '#massChips', alt: '#massTxt', t: '⑨ 원하는 매스 넣기', p: '예시 카드(아파트·타워·상가·빌라…)를 누르거나 <b>"20층 아파트 3동"</b>처럼 적고 3D 화면에서 놓을 곳을 클릭해요. <b>빈 땅 채우기</b>는 위성사진을 보고 주변 건물을 자동으로 채워 줘요.', tab: 'v3d', side: 'right' },
    { sel: '#mdlBtn', t: '⑩ 내 모델 불러오기', p: '<b>GLB · OBJ · STL</b>에 더해 <b>라이노(.3dm)</b>, <b>스케치업(.dae)</b> 파일도 올릴 수 있어요. 블렌더·스케치업 원본은 변환 방법을 알려 줄게요. 3D 화면에 끌어다 놓아도 돼요.', tab: 'v3d', side: 'right' },
    { sel: '#sheets', t: '⑪ 제작 파일', p: '조각을 판 안에 빽빽하게 배치해요. <b>빨강 = 자르기, 파랑 = 각인</b>. 판 빈 곳에는 <b>SCALE 1:n</b>이 영어로 새겨지고, 끌어서 옮기거나 모서리 점으로 키우고 ✕로 뺄 수 있어요. SVG·DXF로 받아요.', tab: 'vSheets', side: 'left' },
    { c: 1, t: '준비 끝', p: '장소를 찾고, 판 크기를 고르고, <b>모형 만들기</b>를 누르면 시작됩니다. 위쪽 <b>튜토리얼</b> 버튼으로 언제든 다시 볼 수 있어요.', tab: 'vMap', done: 1 },
  ];
  let ov, dim, ring, bub, cur = -1, resizeT = 0, tgt = null, curR = null, raf = 0;
  const css = `
  .tour{position:fixed;inset:0;z-index:99990;pointer-events:none}
  .tour .catch{position:absolute;inset:0;pointer-events:auto;cursor:default}
  .tour .dim{position:absolute;inset:0;background:rgba(8,9,12,.72);animation:tourDim .3s ease both}
  @keyframes tourDim{from{opacity:0}}
  .tour .ring{position:absolute;left:0;top:0;border-radius:14px;border:2px solid #c9b8f5;box-shadow:0 0 0 5px rgba(201,184,245,.16);pointer-events:none;opacity:0;transition:opacity .25s;will-change:transform}
  .tour .bub{transition:left .38s cubic-bezier(.23,1,.32,1),top .38s cubic-bezier(.23,1,.32,1)}
  .tour .bub{position:absolute;width:min(340px,calc(100vw - 24px));padding:16px 16px 14px;border-radius:20px;background:#17181d;color:#f4f4f5;box-shadow:inset 0 0 0 1px rgba(255,255,255,.14),0 24px 60px -20px #000;pointer-events:auto;font:500 14px/1.6 Pretendard,"Malgun Gothic",system-ui,sans-serif;transition:left .45s cubic-bezier(.23,1,.32,1),top .45s cubic-bezier(.23,1,.32,1);animation:tourIn .35s cubic-bezier(.34,1.56,.64,1)}
  @keyframes tourIn{from{opacity:0;transform:translateY(8px) scale(.96)}}
  .tour .bub.center{left:50%!important;top:50%!important;transform:translate(-50%,-50%)}
  .tour .hd{display:flex;align-items:center;gap:10px;margin-bottom:6px}
  .tour .av{width:36px;height:36px;border-radius:12px;background:#111216;display:grid;place-items:center;flex:none;box-shadow:inset 0 0 0 1px rgba(255,255,255,.14)}
  .tour .av img{width:26px;height:26px}
  .tour h4{margin:0;font-size:16px;font-weight:800;letter-spacing:-.02em}
  .tour p{margin:0 0 12px;color:#c9ccd2}.tour p b{color:#fff}
  .tour .bar{display:flex;gap:4px;margin-bottom:12px}.tour .bar i{flex:1;height:5px;border-radius:9px;background:rgba(255,255,255,.14);transition:background .3s}.tour .bar i.on{background:linear-gradient(90deg,#c9b8f5,#f7b98f)}
  .tour .ft{display:flex;align-items:center;gap:8px}.tour .ft .cnt{margin-right:auto;font:700 12px Inter,sans-serif;color:#8a8d93;font-feature-settings:"tnum" 1}
  .tour button{font:700 13px Pretendard,system-ui,sans-serif;border:0;border-radius:99px;height:36px;padding:0 16px;cursor:pointer;background:rgba(255,255,255,.1);color:#f4f4f5}
  .tour button:hover{background:rgba(255,255,255,.17)}.tour button.pri{background:#c9b8f5;color:#0e0f11}.tour button.pri:hover{background:#d8cbf8}
  .tour button.skip{background:none;color:#8a8d93;padding:0 8px}.tour button:disabled{opacity:.35;cursor:default}
  .tour .spark{position:absolute;pointer-events:none;width:8px;height:8px;border-radius:50%;animation:tourSp 1.1s ease-out forwards}
  @keyframes tourSp{to{transform:translate(var(--dx),var(--dy)) scale(0);opacity:0}}
  .tourbtn{cursor:pointer}
  @media (prefers-reduced-motion:reduce){.tour *{animation:none!important;transition:none!important}}`;
  function build() {
    if (ov) return; const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    ov = document.createElement('div'); ov.className = 'tour'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', 'PAN 사용 튜토리얼');
    ov.innerHTML = '<div class="catch"></div><div class="dim"></div><div class="ring"></div><div class="bub"></div>'; document.body.appendChild(ov);
    dim = ov.querySelector('.dim'); ring = ov.querySelector('.ring'); bub = ov.querySelector('.bub');
  }
  const vis = el => { if (!el) return null; const r = el.getBoundingClientRect(); return r.width > 4 && r.height > 4 && getComputedStyle(el).visibility !== 'hidden' && r.bottom > 0 && r.right > 0 && r.left < innerWidth && r.top < innerHeight ? r : null; };
  function spark() { const n = 18, r = bub.getBoundingClientRect(); for (let i = 0; i < n; i++) { const s = document.createElement('i'); s.className = 'spark'; const a = Math.random() * Math.PI * 2, d = 60 + Math.random() * 90; s.style.cssText = `left:${r.left + r.width / 2}px;top:${r.top + 20}px;background:${['#c9b8f5', '#f7b98f', '#8fc7b1', '#fff'][i % 4]};--dx:${Math.cos(a) * d}px;--dy:${Math.sin(a) * d}px`; ov.appendChild(s); setTimeout(() => s.remove(), 1200); } }
  const paint = () => {
    const { x, y, w, h } = curR, r = 14, W = innerWidth, H = innerHeight;
    ring.style.transform = 'translate(' + x + 'px,' + y + 'px)'; ring.style.width = w - 4 + 'px'; ring.style.height = h - 4 + 'px';
    dim.style.clipPath = "path(evenodd,'M0 0H" + W + 'V' + H + 'H0Z M' + (x + r) + ' ' + y + 'H' + (x + w - r) + 'Q' + (x + w) + ' ' + y + ' ' + (x + w) + ' ' + (y + r) + 'V' + (y + h - r) + 'Q' + (x + w) + ' ' + (y + h) + ' ' + (x + w - r) + ' ' + (y + h) + 'H' + (x + r) + 'Q' + x + ' ' + (y + h) + ' ' + x + ' ' + (y + h - r) + 'V' + (y + r) + 'Q' + x + ' ' + y + ' ' + (x + r) + ' ' + y + "Z')";
  };
  const stepAnim = () => { raf = 0; if (!tgt || !curR) return; let mv = false; for (const p of ['x', 'y', 'w', 'h']) { const d = tgt[p] - curR[p]; if (Math.abs(d) > .4) { curR[p] += d * .24; mv = true; } else curR[p] = tgt[p]; } paint(); if (mv) raf = requestAnimationFrame(stepAnim); };
  function setHole(r) {
    if (!r) { tgt = null; curR = null; ring.style.opacity = 0; dim.style.clipPath = 'none'; return; }
    tgt = r; ring.style.opacity = 1; if (!curR) curR = Object.assign({}, r);
    if (!raf) raf = requestAnimationFrame(stepAnim);
  }
  function place(step) {
    let r = null, el = null;
    if (step.sel) { el = document.querySelector(step.sel); r = vis(el); if (!r && step.alt) { el = document.querySelector(step.alt); r = vis(el); } }
    if (el && !r) { try { el.scrollIntoView({ block: 'center', behavior: 'instant' }); } catch (e) { } r = vis(el); }
    else if (el && r && (r.top < 70 || r.bottom > innerHeight - 70)) { try { el.scrollIntoView({ block: 'center', behavior: 'instant' }); } catch (e) { } r = vis(el) || r; }
    if (r && r.width > innerWidth * .85 && r.height > innerHeight * .75) r = null;   // 화면 전체면 강조 없이 가운데 설명
    if (!r) { setHole(null); bub.classList.add('center'); return; }
    bub.classList.remove('center');
    const pad = 8; setHole({ x: r.left - pad, y: r.top - pad, w: r.width + pad * 2, h: r.height + pad * 2 });
    const bw = Math.min(340, innerWidth - 24), bh = bub.offsetHeight || 190, gap = 18, want = step.side || 'bottom';
    const fits = { right: r.right + gap + bw < innerWidth - 8, left: r.left - gap - bw > 8, bottom: r.bottom + gap + bh < innerHeight - 8, top: r.top - gap - bh > 8 };
    const order = [want, 'right', 'bottom', 'left', 'top']; const side = order.find(s => fits[s]) || 'bottom'; let x, y;
    if (side === 'right') { x = r.right + gap; y = r.top + r.height / 2 - bh / 2; } else if (side === 'left') { x = r.left - gap - bw; y = r.top + r.height / 2 - bh / 2; }
    else if (side === 'bottom') { x = r.left + r.width / 2 - bw / 2; y = r.bottom + gap; } else { x = r.left + r.width / 2 - bw / 2; y = r.top - gap - bh; }
    x = Math.max(12, Math.min(innerWidth - bw - 12, x)); y = Math.max(12, Math.min(innerHeight - bh - 12, y));
    bub.style.left = x + 'px'; bub.style.top = y + 'px';
  }
  function show(i) {
    i = Math.max(0, Math.min(STEPS.length - 1, i)); cur = i; const s = STEPS[i];
    if (s.tab && typeof showTab === 'function' && (typeof S === 'undefined' || (S.tab || 'vMap') !== s.tab)) { try { showTab(s.tab); } catch (e) { } }
    const html = `<div class="bar">${STEPS.map((_, k) => `<i class="${k <= i ? 'on' : ''}"></i>`).join('')}</div>
      <div class="hd"><span class="av"><img src="assets/logo-mark.svg" alt=""></span><h4>${s.t}</h4></div><p>${s.p}</p>
      <div class="ft"><span class="cnt">${i + 1} / ${STEPS.length}</span>${i < STEPS.length - 1 ? '<button class="skip" data-a="end">건너뛰기</button>' : ''}<button data-a="prev" ${i ? '' : 'disabled'}>이전</button><button class="pri" data-a="next">${i === STEPS.length - 1 ? '시작하기' : '다음'}</button></div>`;
    bub.innerHTML = html;
    bub.querySelectorAll('[data-a]').forEach(b => b.onclick = () => ({ next, prev, end })[b.dataset.a]());
    requestAnimationFrame(() => requestAnimationFrame(() => { place(s); if (s.done) spark(); })); if (s.tab) setTimeout(() => ov && cur === i && place(s), 420);   // 탭이 바뀌었을 때만 화면이 자리 잡은 뒤 한 번 더
    window.SFX && SFX.play && SFX.play('tick');
  }
  const next = () => cur >= STEPS.length - 1 ? end() : show(cur + 1);
  const prev = () => show(cur - 1);
  function end() { if (!ov) return; cancelAnimationFrame(raf); raf = 0; tgt = curR = null; ov.remove(); ov = null; document.removeEventListener('keydown', key, true); removeEventListener('resize', onResize); try { localStorage.setItem('smm_tour_done', '1'); } catch (e) { } if (typeof showTab === 'function') { try { showTab('vMap'); } catch (e) { } } cur = -1; }
  const key = e => { if (!ov) return; if (e.key === 'Escape') { e.preventDefault(); end(); } else if (e.key === 'ArrowRight' || e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); next(); } else if (e.key === 'ArrowLeft') { e.preventDefault(); e.stopPropagation(); prev(); } };
  const onResize = () => { clearTimeout(resizeT); resizeT = setTimeout(() => ov && cur >= 0 && place(STEPS[cur]), 120); };
  window.startTour = function (from) { if (ov) end(); build(); document.addEventListener('keydown', key, true); addEventListener('resize', onResize); show(from || 0); };
  // 헤더에 [튜토리얼] 버튼
  const right = document.querySelector('.hdr-right');
  if (right && !right.querySelector('.tourbtn')) { const b = document.createElement('button'); b.type = 'button'; b.className = 'hbtn tourbtn'; b.innerHTML = '▶ 튜토리얼'; b.title = '화면을 하나씩 짚어 주는 3분 튜토리얼'; b.onclick = () => startTour(); right.insertBefore(b, right.firstChild); }
  // 홈에서 ?tour=1 로 들어오면 바로 시작
  if (/[?&]tour=1/.test(location.search)) { addEventListener('load', () => setTimeout(() => startTour(), 900)); }
})();

// 홈에서 넘어오면 어두운 커튼이 원으로 걷히며 앱이 나타나요
(function () {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !/[?&]from=home/.test(location.search)) return;
  const st = document.createElement('style');
  st.textContent = '.pgin{position:fixed;inset:0;z-index:99999;background:#0b0c0f;pointer-events:none;display:grid;place-items:center;animation:pgOpen .7s .08s cubic-bezier(.65,0,.35,1) forwards}.pgin img{width:64px;height:64px;animation:pgLogo .5s cubic-bezier(.34,1.56,.64,1)}@keyframes pgOpen{from{clip-path:circle(150% at 50% 50%)}to{clip-path:circle(0% at 50% 50%)}}@keyframes pgLogo{from{transform:scale(.6);opacity:0}}';
  document.head.appendChild(st);
  const d = document.createElement('div'); d.className = 'pgin'; d.innerHTML = '<img src="assets/logo-mark.svg" alt="">'; document.body.appendChild(d);
  setTimeout(() => d.remove(), 900);
})();
