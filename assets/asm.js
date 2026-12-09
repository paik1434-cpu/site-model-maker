/* ── 초보자용: 결합 방법 그림 + 선 읽는 법 (제작 파일 탭) ── */
function assembleHTML(M) {
  const st = M.st, L = M.laser, fix = S.massFix, hasM = M.bld.some(b => !b.model), tol = st.tol;
  // 판 한 장(옆면 포함)을 위에서 비스듬히 본 모양. on = 위에 올라갈 판 자리(파란 점선) 비율
  const slab = (cx, y, w, k, on) => {
    const h = w * .32, t = 9;
    const top = `M${cx} ${y - h / 2} L${cx + w / 2} ${y} L${cx} ${y + h / 2} L${cx - w / 2} ${y} Z`;
    const ring = on ? `<path d="M${cx} ${y - h / 2 * on} L${cx + w / 2 * on} ${y} L${cx} ${y + h / 2 * on} L${cx - w / 2 * on} ${y} Z" fill="none" stroke="#1d4ed8" stroke-width="1.6" stroke-dasharray="4 3"/>` : '';
    return `<g><path d="M${cx - w / 2} ${y} L${cx - w / 2} ${y + t} L${cx} ${y + h / 2 + t} L${cx} ${y + h / 2} Z" fill="#c9a26b"/>` +
      `<path d="M${cx + w / 2} ${y} L${cx + w / 2} ${y + t} L${cx} ${y + h / 2 + t} L${cx} ${y + h / 2} Z" fill="#b58a52"/>` +
      `<path d="${top}" fill="#e6c391" stroke="#a07a45" stroke-width=".8"/>${ring}` +
      `<circle cx="${cx - w / 2 + 14}" cy="${y + t + 4}" r="8" fill="#1d4ed8"/><text x="${cx - w / 2 + 14}" y="${y + t + 7.5}" font-size="10" font-weight="800" text-anchor="middle" fill="#fff">${k}</text></g>`;
  };
  const stack = `<svg viewBox="0 0 340 250" class="as-svg" role="img" aria-label="판을 번호 순서대로 쌓는 그림">${slab(170, 205, 220, 1, .62)}${slab(170, 150, 170, 2, .6)}${slab(170, 95, 120, 3, .55)}${slab(170, 44, 70, 4, 0)}` +
    `<g stroke="#1d4ed8" stroke-width="1.4" fill="none"><path d="M300 190 L300 60" stroke-dasharray="4 3"/><path d="M295 68 L300 58 L305 68"/></g><text x="306" y="128" font-size="11" font-weight="700" fill="#1d4ed8">1번부터 위로</text></svg>`;
  const sock = `<svg viewBox="0 0 340 200" class="as-svg" role="img" aria-label="매스를 판의 구멍에 끼우는 그림">` +
    `<rect x="40" y="128" width="260" height="26" fill="#e6c391" stroke="#a07a45"/><rect x="40" y="154" width="260" height="26" fill="#d9b27a" stroke="#a07a45"/>` +
    `<rect x="128" y="128" width="84" height="26" fill="#fff" stroke="#c0392b" stroke-width="1.6" stroke-dasharray="4 3"/>` +
    `<rect x="133" y="26" width="74" height="92" rx="2" fill="#f4f1ea" stroke="#8a8478"/><rect x="137" y="118" width="66" height="28" fill="#f4f1ea" stroke="#8a8478" stroke-dasharray="3 2"/>` +
    `<path d="M170 8 L170 24" stroke="#1d4ed8" stroke-width="2"/><path d="M164 16 L170 26 L176 16" fill="#1d4ed8"/>` +
    `<text x="214" y="70" font-size="11" font-weight="700" fill="#444">매스(건물)</text><text x="214" y="140" font-size="11" font-weight="700" fill="#c0392b">소켓 구멍</text>` +
    `<text x="50" y="196" font-size="10.5" fill="#555">대지 판 (위 두 장 단면)</text><text x="40" y="110" font-size="10.5" fill="#555">아래 돌기가 구멍에 쏙 ↓</text></svg>`;
  const engr = `<svg viewBox="0 0 340 170" class="as-svg" role="img" aria-label="매스를 놓을 자리가 판에 새겨진 그림">` +
    `<rect x="30" y="20" width="280" height="130" rx="6" fill="#e6c391" stroke="#a07a45"/><rect x="92" y="52" width="90" height="58" fill="none" stroke="#1d4ed8" stroke-width="1.8"/>` +
    `<text x="137" y="87" font-size="15" font-weight="800" text-anchor="middle" fill="#1d4ed8">12</text><path d="M184 80 L204 80" stroke="#1d4ed8"/>` +
    `<text x="208" y="76" font-size="11" font-weight="700" fill="#1d4ed8">파란 테두리 = 놓을 자리</text><text x="208" y="92" font-size="11" font-weight="700" fill="#1d4ed8">숫자 = 매스 번호 B12</text></svg>`;
  const mFig = !hasM ? '' : fix === 'socket' ? sock : engr;
  const mTxt = !hasM ? '' : fix === 'socket'
    ? `<li><b>매스 번호 확인</b> 매스 조각(또는 STL)에 적힌 <code>B번호</code>와 같은 번호의 구멍을 찾아요.</li><li><b>구멍에 끼우기</b> 대지 판에는 건물 발자국보다 <b>${tol}mm</b> 큰 구멍이 뚫려 있어요. 매스 아래 돌기가 판 한 장 두께만큼 쏙 들어가서 풀 없이도 서 있어요. 빼서 다른 안으로 바꿀 수도 있어요.</li><li><b>구멍 둘레 파란 선</b> 구멍 바깥에 새긴 안내선과 번호로 어느 건물 자리인지 알 수 있어요.</li>`
    : `<li><b>매스 번호 확인</b> 매스 조각(또는 STL)에 적힌 <code>B번호</code>를 봐요.</li><li><b>파란 테두리에 붙이기</b> 대지 판 윗면에 새긴 파란 테두리가 건물 발자국이에요. 같은 번호의 매스를 그 안에 맞춰 풀로 붙여요.</li>`;
  const sw = (c, extra = '') => `<svg class="ln" viewBox="0 0 46 14"><path d="M2 7 H44" stroke="${c}" stroke-width="3" stroke-linecap="round" ${extra}/></svg>`;
  const rows = [
    [sw('#e03a2c'), '빨간 실선 · 자르기 (CUT)', '레이저가 <b>완전히 뚫어서 자르는</b> 선이에요. 판의 바깥 모양과 안쪽 구멍이에요. 구멍을 먼저, 바깥선을 나중에 잘라요 (파일에 순서가 이미 들어 있어요).'],
    [sw('#1d4ed8'), '파란 선 · 각인 (ENGRAVE)', '<b>겉만 살짝 태우는</b> 선이에요. 뚫리지 않아요. 위에 올라갈 다음 판의 경계, 건물 자리, 도로 선을 표시해서 <b>어디에 맞춰 붙일지</b> 알려줘요.'],
    [sw('#1d4ed8', 'stroke-dasharray="1 5"'), '파란 숫자 · 쌓는 순서', '조각마다 새긴 번호예요. <b>작은 번호가 아래</b>예요. 1번(바닥판)부터 차례로 올려요.'],
    ['<span class="ln tx">B12</span>', '건물 번호 (B○)', '건물 매스와 대지 판의 건물 자리를 이어주는 이름표예요. 같은 번호끼리 짝이에요.'],
    [`<span class="ln tx">1:${st.scale}</span>`, '스케일 각인', '이 모형의 축척이에요. 판 구석에 새겨져요. 필요 없으면 판 카드의 <b>스케일 각인 삭제</b>로 지울 수 있어요.'],
    ['<svg class="ln" viewBox="0 0 46 14"><path d="M2 4 H44 M2 10 H44" stroke="#1d4ed8" stroke-width="2"/></svg>', '두 줄 선 · 넓은 도로', '도로 폭이 넓으면 양쪽 경계를 두 줄로 새겨요. 좁은 길은 한 줄이에요.'],
  ];
  const mass = hasM ? `<div class="as-card"><h5>② 건물 매스를 올려요${fix === 'socket' ? ' (소켓 끼움)' : ' (자리 각인)'}</h5>${mFig}<ol class="as-ol">${mTxt}</ol></div>` : '';
  const n3 = hasM ? '④' : '③';
  const rd = `<div class="as-card as-rd"><h5>${n3} 레이저 프로그램(RDWorks)에서 설정해요</h5>
        <p class="as-note" style="margin-top:0">자르기와 각인은 <b>한 파일</b>로 같이 돌려요. 대신 프로그램에서 <b>색마다 따로</b> 정해 줘요.</p>
        <ol class="as-ol">
          <li><b>DXF로 받아요.</b> 위쪽 파일 받기에서 <b>DXF</b>를 골라요. RDWorks는 SVG를 잘 못 읽어요. DXF는 선 색이 이미 나뉘어 들어와요.</li>
          <li><b>색을 확인해요.</b> 빨강 = 자르기, 파랑 = 각인(건물 자리·도로·번호), 회색·초록 = 참고용이에요.</li>
          <li><b>파랑(각인)</b>: 속도는 빠르게, 출력은 약하게. 모드는 <b>Cut(선 따라가기)</b>로 둬요. 겉만 살짝 새겨져야 해요.</li>
          <li><b>빨강(자르기)</b>: 속도는 느리게, 출력은 재료 두께에 맞게 세게 해요.</li>
          <li><b>회색·초록은 출력 체크를 꺼요.</b> 안 끄면 판 테두리와 남는 선까지 같이 잘려요.</li>
          <li><b>순서는 파랑 → 빨강.</b> 각인을 먼저 하고 자르기를 나중에 해야 판이 움직여도 각인이 안 틀어져요. 최적화 옵션이 순서를 바꾸지 않는지 봐요.</li>
          <li><b>시험 컷 먼저.</b> 재료 조각에 작게 돌려서 새김 깊이와 잘림을 확인해요. 속도·출력 숫자는 기계와 재료마다 달라요.</li>
        </ol></div>`;
  return `<section class="asm-guide" id="asmGuide"><a class="as-book" href="https://yuidlaser.netlify.app" target="_blank" rel="noopener"><span class="bk-ic">📅</span><span class="bk-t"><b>학교 레이저 커팅기 예약하기</b><small>파일이 준비됐다면 예약부터 잡아요 · yuidlaser.netlify.app</small></span><span class="bk-go">예약하러 가기 →</span></a><div class="as-vid"><div class="as-vt"><b>레이저 커팅기 사용 영상</b><small>처음이라면 먼저 보세요. 누르면 큰 화면으로 재생돼요.</small></div><button type="button" class="ytcard" data-yt="kZMRARLpA4Q" aria-label="사용 영상 재생"><img src="https://i.ytimg.com/vi/kZMRARLpA4Q/hqdefault.jpg" alt="" loading="lazy"><span class="ytp"></span><span class="ytl">▶ 사용 영상 보기</span></button></div><details open><summary><b>이렇게 결합돼요 · 선 읽는 법</b><span>처음이라면 한 번 읽어 보세요</span></summary>
    <div class="as-grid">
      <div class="as-card"><h5>① 대지 판은 번호대로 쌓아요</h5>${stack}
        <ol class="as-ol"><li><b>1번</b>(가장 큰 바닥판)을 깔아요.</li><li><b>2번</b>을 1번 위의 <b>파란 점선 테두리</b>에 맞춰 올려요. 판마다 윗층이 올라갈 자리가 새겨져 있어요.</li><li>끝까지 반복하면 등고선 지형이 돼요. 층 하나는 실제 높이 <b>${M.I.toFixed(1)}m</b>예요.</li></ol></div>
      ${mass}
      <div class="as-card as-lines"><h5>${hasM ? '③' : '②'} 선과 글씨는 이런 뜻이에요</h5>
        <table class="as-tb">${rows.map(([a, t, d]) => `<tr><td>${a}</td><td><b>${t}</b><span>${d}</span></td></tr>`).join('')}</table>
        <p class="as-note">프로그램에서는 <b>색별로</b> 설정해요: 빨강 = 자르기, 파랑 = 각인. 판 위 그림에서도 같은 색이에요.</p></div>
      ${rd}
    </div></details></section>`;
}
{
  const og = renderSheets;
  renderSheets = function (M) {
    og(M);
    try {
      const g = document.getElementById('guide') || document.querySelector('#sheets .fabtop');
      if (g && M.laser && !document.getElementById('asmGuide')) g.insertAdjacentHTML('afterend', assembleHTML(M));
    } catch (e) { console.error('assembleHTML', e); }
  };
}
