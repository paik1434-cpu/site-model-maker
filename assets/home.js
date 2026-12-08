// 홈: 튜토리얼 단계 · 사러 가기 링크 · 스크롤 등장
(function () {
  const STEPS = [
    { lab: 'STEP 1 · 대상지', h: '장소를 검색해요', img: 'map.jpg', pos: '50% 30%',
      p: '위쪽 검색창에 학교·주소·건물 이름을 치면 바로 찾아줘요. 고르면 지도가 그 자리로 날아가고 대상지 상자가 가운데 놓여요.',
      tips: ['지도를 <b>더블클릭</b>하면 그 자리로 상자가 옮겨가요', '<kbd>F</kbd> 키 = 대상지 전체 보기 · <b>내 위치</b> 버튼도 있어요'] },
    { lab: 'STEP 1 · 대상지', h: '범위를 잡고 판 크기를 골라요', img: 'map.jpg', pos: '10% 50%',
      p: '상자의 모서리를 끌면 늘어나고, 위 동그라미를 끌면 돌아가요. 왼쪽 <b>판 크기에 맞추기</b>에서 600×400 같은 판을 누르면 그 범위가 판에 꼭 맞는 축척을 찾아줘요.',
      tips: ['축척 칩에 <b>마우스를 올리면</b> 모형 크기·한 층 높이·사람 크기가 미리 떠요', '<kbd>Q</kbd> <kbd>E</kbd> 로 상자 회전 · <kbd>Shift</kbd> 누르면 15°씩', '오른쪽 <b>재료 · 판</b>에서 MDF 3T · 300×400처럼 직접 넣을 수도 있어요'] },
    { lab: 'STEP 2 · 3D 미리보기', h: '모형 만들기를 눌러요', img: 'raw3d.jpg', pos: '55% 50%',
      p: '지형·건물·도로를 받아 몇 초 안에 3D로 쌓아 보여줘요. 판 층 수, 매스 디테일, 도로 각인을 바꾸면 다시 받지 않고 바로 바뀌어요.',
      tips: ['층이 너무 많으면 <b>판 층 수</b>에서 6 · 8 · 12층을 골라 높이를 눌러 담아요', '아래 도구에서 사선 · 위 · 정면 보기와 이미지 저장'] },
    { lab: 'STEP 2 · 3D 미리보기', h: '다듬고, 옮기고, 넣어요', img: 'look3d.jpg', pos: '50% 50%',
      p: '<b>한 번에 다듬기</b>는 거친 지형을 자연스러운 경사로 정리하고 위성사진으로 나무 자리를 찾아 심어요. "나무 많이, 배경 어둡게"처럼 글로 적거나 참고 이미지를 올려도 돼요.',
      tips: ['건물을 누르면 오른쪽 카드에서 옮기기 · 크기 · 방향 · 높이를 바꿔요', '내 모델(GLB · OBJ · STL)은 <b>원본 축척</b>(예: 1:200)을 넣으면 지금 축척으로 맞춰져요', '<kbd>Del</kbd> 지우기 · <kbd>Ctrl</kbd>+<kbd>Z</kbd> 되돌리기'] },
    { lab: 'STEP 3 · 제작 파일', h: '판별 파일을 받아요', img: 'sheets.jpg', pos: '50% 20%',
      p: '조각을 판 안에 빽빽하게 배치하고 마지막 판의 남는 부분까지 줄여요. 레이저 프로그램에는 <b>판별 SVG</b>, 캐드에는 <b>대지 판 DXF</b>를 쓰면 돼요.',
      tips: ['빨강 = 자르기 · 파랑 = 각인 · 빗금 = 남는 자투리', '예상 판 수 · 커팅 시간 · 재료비가 같이 나와요'] },
    { lab: 'STEP 3 · 제작 파일', h: '자르고, 번호대로 쌓아요', img: 'guide.jpg', pos: '50% 60%',
      p: '<b>무엇으로 자를까요</b>에서 쓰는 재료를 누르면 레이저 시작값, 준비할 판 수, 사러 가는 링크가 바로 떠요. 판 구석에서 시험 컷을 한 다음 대지 1번부터 잘라요.',
      tips: ['각 층에 다음 층 위치선과 번호가 각인돼 있어서 맞춰 붙이기만 하면 돼요', '목공풀은 얇게 · 무거운 책으로 눌러 두면 덜 휘어요'] },
  ];
  const $ = id => document.getElementById(id), tabs = [...document.querySelectorAll('.tut-steps button')];
  let cur = 0;
  const show = (i, focus) => {
    cur = Math.max(0, Math.min(STEPS.length - 1, i)); const s = STEPS[cur], img = $('tutImg');
    tabs.forEach((t, k) => { t.setAttribute('aria-selected', k === cur); t.tabIndex = k === cur ? 0 : -1; });
    if (focus) tabs[cur].focus();
    const src = 'assets/shots/' + s.img;
    if (!img.src.endsWith(src)) { img.classList.add('swap'); setTimeout(() => { img.src = src; img.onload = () => img.classList.remove('swap'); }, 160); }
    img.style.setProperty('--pos', s.pos); img.alt = s.h + ' 화면';
    $('tutLab').textContent = s.lab; $('tutH').textContent = s.h; $('tutP').innerHTML = s.p;
    $('tutTips').innerHTML = s.tips.map(t => `<li>${t}</li>`).join('');
    $('tutCnt').textContent = `${cur + 1} / ${STEPS.length}`; $('tutPrev').disabled = cur === 0; $('tutNext').disabled = cur === STEPS.length - 1;
  };
  tabs.forEach(t => t.onclick = () => show(+t.dataset.i));
  $('tutPrev').onclick = () => show(cur - 1); $('tutNext').onclick = () => show(cur + 1);
  document.querySelector('.tut').addEventListener('keydown', e => { if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); show(cur + 1, true); } if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); show(cur - 1, true); } });
  show(0);
  // 사러 가기
  const enc = encodeURIComponent;
  document.querySelectorAll('.buy[data-q]').forEach(el => { const q = enc(el.dataset.q);
    el.innerHTML = [['네이버', `https://search.shopping.naver.com/search/all?query=${q}`], ['쿠팡', `https://www.coupang.com/np/search?q=${q}`], ['11번가', `https://search.11st.co.kr/Search.tmall?kwd=${q}`]]
      .map(([t, u]) => `<a href="${u}" target="_blank" rel="noopener">${t} ↗</a>`).join(''); });
  // 스크롤 등장
  const els = document.querySelectorAll('.sec-h,.flow li,.tut-w,.mat-t,.gal figure,.faq details,.end>*');
  els.forEach(e => e.classList.add('rv'));
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
  els.forEach(e => io.observe(e));
})();
