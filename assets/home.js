// 홈: 등각 적층 다이어그램 · 등고 캐릭터 · 튜토리얼(화면 와이어프레임) · 재료 카드 · 등장 효과
(function () {
  const $ = id => document.getElementById(id), NS = 'http://www.w3.org/2000/svg';
  const el = (tag, at, parent) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); parent && parent.appendChild(e); return e; };

  // ── 등각 적층: 층마다 등고선 모양(울퉁불퉁한 원)이 줄어들며 쌓임
  function isoStack(svg, o) {
    const g = o.group || el('g', {}, svg), N = o.n, cx = o.cx, cy = o.cy, S = o.s, T = o.t;
    const P = (x, y, z) => [cx + (x - y) * .866 * S, cy + (x + y) * .5 * S - z];
    const blob = (k, seed) => { const pts = []; for (let i = 0; i < 48; i++) { const a = i / 48 * Math.PI * 2; const r = (1 - k * .82) * (1 + .13 * Math.sin(a * 3 + seed) + .07 * Math.sin(a * 5 + seed * 2) + .05 * Math.cos(a * 2 - seed)); pts.push([Math.cos(a) * r + k * .06, Math.sin(a) * r - k * .1]); } return pts; };
    const out = [];
    for (let i = 0; i < N; i++) {
      const k = i / N, z = i * T, b = blob(k, 1.3), ly = el('g', { class: 'ly' }, g);
      const top = b.map(([x, y]) => P(x, y, z + T)), bot = b.map(([x, y]) => P(x, y, z));
      // 옆면(두께): 아래 윤곽 + 위 윤곽을 이어 칠함
      el('path', { d: 'M' + bot.map(p => p.join(',')).join('L') + 'Z', fill: '#a8714a', stroke: '#6e4428', 'stroke-width': .8 }, ly); for (let t2 = 1; t2 < 4; t2++) { const mid = b.map(([x, y]) => P(x, y, z + T * t2 / 4)); el('path', { d: 'M' + mid.map(p => p.join(',')).join('L') + 'Z', fill: '#b47c55' }, ly); }
      el('path', { d: 'M' + top.map(p => p.join(',')).join('L') + 'Z', fill: 'url(#gMdf)', stroke: '#7a4c2e', 'stroke-width': .8 }, ly);
      if (o.labels) { const c = P(.75 - k * .5, -.6 + k * .3, z + T); el('text', { x: c[0], y: c[1] + 3, class: 'dimt', 'text-anchor': 'middle', fill: '#3b2416' }, ly).textContent = i + 1; }
      ly.style.transform = `translateY(-${30 + i * 4}px)`; out.push(ly);
    }
    return out;
  }
  // 히어로: 위에서 떨어지듯 한 층씩 쌓임 → 다 쌓이면 등고가 올라서 있음
  const heroL = !$('layers') ? [] : isoStack($('layers').ownerSVGElement, { group: $('layers'), n: 9, cx: 260, cy: 236, s: 150, t: 13 });
  const dropAll = () => heroL.forEach((ly, i) => setTimeout(() => { ly.classList.add('in'); ly.style.transform = 'none'; $('layerChip').textContent = `${i + 1}층`; if (i % 3 === 0 && window.SFX && SFX._armed) SFX.play('tick'); }, 280 + i * 140));
  if (heroL.length) dropAll();
  // 히어로 그림을 누르면 다시 쌓기
  $('heroStage').addEventListener('click', e => { if (!heroL.length) { const b = $('bubble'), m = ['이 언덕, 판 <b>41장</b>이면 돼.', '도로는 판에 <b>각인</b>으로 새겨.', '건물은 폼보드로, <b>소켓</b>에 끼우면 끝.', '지도를 움직이고 <b>맞춤</b>을 누르면 그 화면이 대상지야.']; b.dataset.i = ((+b.dataset.i || 0) + 1) % m.length; b.innerHTML = m[b.dataset.i]; b.style.animation = 'none'; void b.offsetWidth; b.style.animation = ''; window.SFX && SFX.play('pop'); return; } if (e.target.closest('.bubble')) return; heroL.forEach(ly => { ly.classList.remove('in'); ly.style.transform = 'translateY(-60px)'; }); window.SFX && SFX.play('pop'); setTimeout(dropAll, 200);
    const msgs = ['판 <b>9장</b>이면 이 언덕이 돼.', '층을 줄이고 싶으면 <b>판 층 수</b>를 정해 봐.', '지도를 움직이고 <b>맞춤</b>을 누르면 그 화면이 대상지야.', '빨강은 자르기, 파랑은 각인!'];
    $('bubble').innerHTML = msgs[(+($('bubble').dataset.i || 0) + 1) % msgs.length]; $('bubble').dataset.i = (+($('bubble').dataset.i || 0) + 1) % msgs.length;
    $('bubble').style.animation = 'none'; void $('bubble').offsetWidth; $('bubble').style.animation = ''; });
  // 등고 캐릭터 (3D)
  const mountM = () => { if (!window.mountMascot || !window.THREE || !THREE.GLTFLoader) return setTimeout(mountM, 120); mountMascot($('heroMascot'), { mode: 'follow' });
    const end = $('endMascot'), go = () => mountMascot(end, { mode: 'follow' }); if ('IntersectionObserver' in window) { const io2 = new IntersectionObserver(es => { if (es[0].isIntersecting) { io2.disconnect(); go(); } }, { rootMargin: '600px' }); io2.observe(end); } else go(); };
  // 첫 화면(렌더·글꼴)이 먼저 그려진 뒤 마스코트를 불러와요
  (window.requestIdleCallback || (f => setTimeout(f, 400)))(() => setTimeout(mountM, 200), { timeout: 1500 });

  // ── 튜토리얼: 앱 화면 와이어프레임에서 누를 곳을 밝힘
  const STEPS = [
    { t: '장소 찾기', lab: '1단계 · 대상지', h: '장소를 검색해요', z: ['search'], tap: [360, 65],
      p: '위쪽 검색창에 학교·주소·건물 이름을 치면 바로 찾아줘요. 고르면 지도가 그 자리로 날아가요.',
      tips: ['지도를 <b>더블클릭</b>하면 그 자리로 대상지가 옮겨가요', '<kbd>F</kbd> 대상지로 돌아가기 · <b>내 위치</b> 버튼도 있어요'] },
    { t: '보이는 곳 맞춤', lab: '1단계 · 대상지', h: '화면을 맞추고 맞춤을 눌러요', z: ['tools', 'box'], tap: [191, 150],
      p: '지도를 확대·축소해서 원하는 만큼 보이게 한 다음 왼쪽 도구의 <b>맞춤</b>을 누르면, 보이는 곳이 대상지가 되고 판 크기에 맞는 축척이 정해져요.',
      tips: ['모형 크기는 그대로, 축척만 바뀌어요 — 동네 전체든 건물 하나든', '모서리를 끌면 늘어나고 위 동그라미로 돌아가요 · <kbd>Q</kbd> <kbd>E</kbd>', '축척 칩에 마우스를 올리면 모형 크기를 미리 보여줘요'] },
    { t: '재료와 판', lab: '1단계 · 대상지', h: '재료와 판 크기를 골라요', z: ['right'], tap: [558, 170],
      p: '오른쪽에서 MDF · 두께 · 판 크기를 골라요. 목록에 없으면 <b>직접</b>을 눌러 300×400처럼 넣으면 돼요.',
      tips: ['판 한 장이 실제 몇 m 높이인지 바로 보여줘요'] },
    { t: '모형 만들기', lab: '2단계 · 3D 미리보기', h: '모형 만들기를 눌러요', z: ['go', 'stack'], tap: [89, 359],
      p: '지형·건물·도로를 받아 몇 초 안에 3D로 쌓아요. 판 층 수, 매스, 도로는 다시 받지 않고 바로 바뀌어요.',
      tips: ['판이 너무 많으면 <b>판 층 수</b>에서 6 · 8 · 12층', '<b>한 번에 다듬기</b> = 지형 부드럽게 + 나무 심기', '건물을 누르면 옮기기 · 크기 · 높이 · 지우기'] },
    { t: '파일 받기', lab: '3단계 · 제작 파일', h: '판별 파일을 받아요', z: ['sheets', 'left'], tap: [285, 147],
      p: '조각을 판 안에 빽빽하게 배치하고 마지막 판의 남는 곳까지 줄여요. 레이저 프로그램엔 <b>판별 SVG</b>, 캐드엔 <b>DXF</b>.',
      tips: ['빨강 = 자르기 · 파랑 = 각인 · 빗금 = 자투리', '예상 판 수 · 커팅 시간 · 재료비가 같이 나와요'] },
    { t: '자르고 쌓기', lab: '3단계 · 제작 파일', h: '번호대로 자르고 쌓아요', z: ['sheets'], tap: [405, 147],
      p: '재료를 누르면 레이저 시작값과 살 곳이 떠요. 판 구석에서 시험 컷을 한 뒤 1번부터 잘라, 위치선에 맞춰 붙여요.',
      tips: ['목공풀은 얇게 · 무거운 책으로 눌러 두면 덜 휘어요'] },
  ];
  const tl = document.querySelector('.tut-steps');
  tl.innerHTML = STEPS.map((s, i) => `<button role="tab" data-i="${i}"><span>${i + 1}</span>${s.t}</button>`).join('');
  const tabs = [...tl.children], zones = [...document.querySelectorAll('#wire [data-z]')], tap = $('tap'); let cur = -1;
  const show = (i, focus) => {
    i = Math.max(0, Math.min(STEPS.length - 1, i)); if (i === cur) return; cur = i; const s = STEPS[i];
    tabs.forEach((t, k) => { t.setAttribute('aria-selected', k === i); t.tabIndex = k === i ? 0 : -1; }); if (focus) tabs[i].focus();
    zones.forEach(z => z.classList.toggle('on', s.z.includes(z.dataset.z)));
    tap.style.transform = `translate(${s.tap[0]}px,${s.tap[1]}px)`;
    const tx = document.querySelector('.tut-txt'); tx.classList.remove('tut-swap'); void tx.offsetWidth; tx.classList.add('tut-swap');
    $('tutLab').textContent = s.lab; $('tutH').textContent = s.h; $('tutP').innerHTML = s.p; $('tutTips').innerHTML = s.tips.map(t => `<li>${t}</li>`).join('');
    $('tutCnt').textContent = `${i + 1} / ${STEPS.length}`; $('tutPrev').disabled = i === 0; $('tutNext').disabled = i === STEPS.length - 1;
  };
  tabs.forEach(t => t.onclick = () => show(+t.dataset.i));
  $('tutPrev').onclick = () => show(cur - 1); $('tutNext').onclick = () => show(cur + 1);
  document.querySelector('.tut').addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (d) { e.preventDefault(); show(cur + d, true); window.SFX && SFX.play('tab'); } });
  show(0);

  // ── 재료 카드
  const enc = encodeURIComponent, ext = '<svg class="ic"><use href="#i-ext"/></svg>';
  const MATS = [
    ['MDF 3T', 'linear-gradient(135deg,#e9b98d,#c98b5c)', '가장 무난 · 단면이 타서 등고선이 또렷', '15~20mm/s · 60~70%', 'MDF 3T 600x400'],
    ['MDF 2.5T', 'linear-gradient(135deg,#efc49c,#d29766)', '층이 촘촘해 경사가 부드러움', '18~22mm/s · 55~65%', 'MDF 2.5T'],
    ['하드보드지 2mm', 'linear-gradient(135deg,#e7ded0,#bfb39f)', '싸고 가벼움 · 불 조심', '25~35mm/s · 40~50%', '하드보드지 2mm'],
    ['아크릴 3T', 'linear-gradient(135deg,rgba(214,236,244,.9),rgba(150,190,205,.6))', '투명 · 필름 붙인 채 자르기', '6~10mm/s · 80~90%', '아크릴판 3T 투명'],
    ['폼보드 5T', 'linear-gradient(135deg,#f6f6f3,#d9d9d4)', '건물 매스용 · 칼로 자르기', '레이저 비추천', '폼보드 5mm'],
  ];
  $('mats').innerHTML = MATS.map(([n, bg, d, set, q]) => `<article class="card mat"><div class="sw" style="background:${bg}"></div><h3>${n}</h3><p>${d}</p>
    <div class="set"><span>자르기</span><b class="num">${set}</b></div>
    <div class="buy"><a href="https://search.shopping.naver.com/search/all?query=${enc(q)}" target="_blank" rel="noopener">네이버${ext}</a><a href="https://www.coupang.com/np/search?q=${enc(q)}" target="_blank" rel="noopener">쿠팡${ext}</a><a href="https://search.11st.co.kr/Search.tmall?kwd=${enc(q)}" target="_blank" rel="noopener">11번가${ext}</a></div></article>`).join('');

  // ── 스크롤 등장
  const els = document.querySelectorAll('.sec-h,.bento figure,.flow .card,.tut-w,.mat,.faq details,.end');
  els.forEach(e => e.classList.add('rv'));
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
  els.forEach((e, i) => { e.style.transitionDelay = (i % 3) * 70 + 'ms'; io.observe(e); });
  addEventListener('pointerdown', () => { if (window.SFX) SFX._armed = true; }, { once: true });
})();
// (v26) 히어로 모형 마우스 기울기 제거 — 흔들림 방지

// 앱으로 넘어갈 때: 누른 자리에서 어두운 원이 퍼지며 로고가 뜨고, 그다음 이동
(function () {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('a[href^="app.html"]'); if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button || a.target === '_blank') return;
    e.preventDefault(); if (document.querySelector('.pgx')) return;
    const r = a.getBoundingClientRect(), x = e.clientX || r.left + r.width / 2, y = e.clientY || r.top + r.height / 2;
    const d = document.createElement('div'); d.className = 'pgx'; d.style.setProperty('--x', x + 'px'); d.style.setProperty('--y', y + 'px'); d.innerHTML = '<img src="assets/logo-mark.svg" alt="">'; document.body.appendChild(d);
    void d.offsetWidth; d.classList.add('go'); window.SFX && SFX._armed && SFX.play('pop');
    setTimeout(() => { location.href = a.href; }, 560);
  });
  addEventListener('pageshow', e => { if (e.persisted) document.querySelectorAll('.pgx').forEach(n => n.remove()); }); // 뒤로가기 시 커튼 제거
})();
