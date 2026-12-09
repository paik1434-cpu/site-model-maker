/* =====================================================================
   도로 편집: 기존 도로 폭 바꾸기 · 이어서 그려 늘리기(폭이 이어지는 도로에 자동으로 맞춰짐) · 모서리 R · 시작/끝 폭이 다른 테이퍼
   판 밖으로 나가는 부분은 판 끝에 정확히 맞춰 잘림 (app.html의 clipLineMM)
   ===================================================================== */
function filletPts(pts, r) {
  if (!(r > 0) || pts.length < 3) return pts;
  const out = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const a = pts[i - 1], b = pts[i], c = pts[i + 1], l1 = Math.hypot(b[0] - a[0], b[1] - a[1]), l2 = Math.hypot(c[0] - b[0], c[1] - b[1]), t = Math.min(r, l1 / 2, l2 / 2);
    if (t < .01) { out.push(b); continue; }
    const p0 = [b[0] + (a[0] - b[0]) * t / l1, b[1] + (a[1] - b[1]) * t / l1], p1 = [b[0] + (c[0] - b[0]) * t / l2, b[1] + (c[1] - b[1]) * t / l2];
    for (let k = 0; k <= 8; k++) { const u = k / 8, v = 1 - u; out.push([v * v * p0[0] + 2 * u * v * b[0] + u * u * p1[0], v * v * p0[1] + 2 * u * v * b[1] + u * u * p1[1]]); }
  }
  out.push(pts[pts.length - 1]); return out;
}
// 지도 데이터 도로 + 폭 덮어쓰기 + 직접 그린 도로(R 적용 · 폭 테이퍼)를 한 목록으로
function buildRoadList(d, ed) {
  const rw = (ed && ed.rw) || {}, out = d.osm.roads.map((r, i) => rw[i] > 0 ? Object.assign({}, r, { width: rw[i] }) : r);
  for (const u of (ed && ed.rd) || []) {
    const P = filletPts(u.pts, u.r || 0); if (P.length < 2) continue;
    const cum = [0]; for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    const L = cum[cum.length - 1], w1 = u.w1 > 0 ? u.w1 : u.w0;
    const at = l => { let i = 1; while (i < cum.length - 1 && cum[i] < l) i++; const t = (l - cum[i - 1]) / ((cum[i] - cum[i - 1]) || 1); return [P[i - 1][0] + (P[i][0] - P[i - 1][0]) * t, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * t]; };
    const steps = Math.abs(w1 - u.w0) < .5 ? 1 : Math.max(2, Math.min(40, Math.ceil(L / 6)));
    for (let s = 0; s < steps; s++) {
      const l0 = L * s / steps, l1 = L * (s + 1) / steps, seg = [at(l0)];
      for (let i = 1; i < P.length - 1; i++) if (cum[i] > l0 + 1e-6 && cum[i] < l1 - 1e-6) seg.push(P[i]);
      seg.push(at(l1)); out.push({ pts: seg, type: 'user', width: u.w0 + (w1 - u.w0) * ((s + .5) / steps), name: '추가 도로' });
    }
  }
  return out;
}
(function roadTool() {
  const host = () => $('three') && $('three').parentElement, tool = $('tool3d');
  if (!tool || !host()) return;
  const btnG = document.createElement('div'); btnG.className = 'grp'; btnG.innerHTML = '<button id="roadTool" title="도로 폭 바꾸기 · 이어 그려 늘리기">도로 편집</button>';
  const sep = document.createElement('div'); sep.className = 'vsep';
  tool.insertBefore(sep, tool.children[1] || null); tool.insertBefore(btnG, sep);
  const card = document.createElement('div'); card.className = 'float roadcard'; card.hidden = true; host().appendChild(card);
  let draft = [], drawing = false, selId = null, ov = null;   // selId: 'o3'(지도 도로 번호) | 'u1'(직접 그린 도로)
  const ed = () => (S.edit = S.edit || { del: new Set(), h: {}, repl: {}, add: [] });
  const toM = pt => { const lp = R.siteGroup.worldToLocal(pt.clone()), M = S.model, k = M.st.scale / 1000; return [lp.x * k - M.d.W / 2, M.d.H / 2 - lp.z * k]; };
  const wOf = r => roadWidthM(r);
  const segDist = (pts, x, y) => { let bd = 1e9, bp = null; for (let i = 1; i < pts.length; i++) { const [ax, ay] = pts[i - 1], [bx, by] = pts[i], dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L2)), dd = Math.hypot(x - ax - t * dx, y - ay - t * dy); if (dd < bd) { bd = dd; bp = [ax + t * dx, ay + t * dy]; } } return { d: bd, p: bp }; };
  const nearestOsm = (x, y) => { let best = null, bd = 1e9, bi = -1; S.model.d.osm.roads.forEach((r, ri) => { const s = segDist(r.pts, x, y); if (s.d < bd) { bd = s.d; best = r; bi = ri; } }); return { r: best, i: bi, d: bd }; };
  const snapEnd = (x, y) => {   // 도로의 끝점에 붙이기 (12m 안)
    let bp = null, bd = 12, bw = 8;
    const test = (p, w) => { const dd = Math.hypot(p[0] - x, p[1] - y); if (dd < bd) { bd = dd; bp = p; bw = w; } };
    S.model.d.osm.roads.forEach(r => { test(r.pts[0], wOf(r)); test(r.pts[r.pts.length - 1], wOf(r)); });
    (ed().rd || []).forEach(u => { test(u.pts[0], u.w0); test(u.pts[u.pts.length - 1], u.w1 || u.w0); });
    return bp ? { p: bp, w: bw } : null;
  };
  const clear3 = () => { if (ov && ov.parent) ov.parent.remove(ov); ov = null; };
  const draw3 = () => {
    clear3(); const M = S.model; if (!M || !R || !R.siteGroup) return;
    const list = drawing ? draft : (selId && selId[0] === 'u' ? (ed().rd[+selId.slice(1)] || {}).pts : null);
    if (!list || !list.length) { R.dirty = true; return; }
    const k = M.st.scale / 1000, y = (M.N + 1) * M.st.t + 1.2, pts = list.map(([x, ym]) => new THREE.Vector3((x + M.d.W / 2) / k, y, (M.d.H / 2 - ym) / k));
    const g = new THREE.Group();
    if (pts.length > 1) g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0xe2603a, depthTest: false })));
    pts.forEach(p => { const m = new THREE.Mesh(new THREE.SphereGeometry(1.2, 10, 8), new THREE.MeshBasicMaterial({ color: 0xe2603a, depthTest: false })); m.position.copy(p); g.add(m); });
    g.renderOrder = 999; ov = g; R.siteGroup.add(g); R.dirty = true;
  };
  const finish = () => {
    if (draft.length < 2) { toast('점을 두 개 이상 찍어 주세요.', 'warn'); return; }
    const a = draft[0], z = draft[draft.length - 1], sa = snapEnd(a[0], a[1]), sz = snapEnd(z[0], z[1]), na = nearestOsm(a[0], a[1]), nz = nearestOsm(z[0], z[1]);
    const pts = draft.map(p => p.slice()); if (sa) pts[0] = sa.p.slice(); if (sz) pts[pts.length - 1] = sz.p.slice();
    // 이어지는 도로 폭에 자동으로 맞춤: 시작은 붙은 도로, 끝은 닿은 도로(없으면 시작 폭)
    const w0 = sa ? sa.w : (na.d < 15 ? wOf(na.r) : 8), w1 = sz ? sz.w : (nz.d < 15 ? wOf(nz.r) : w0);
    pushHist(); ed().rd = ed().rd || []; ed().rd.push({ pts, w0: +w0.toFixed(1), w1: +w1.toFixed(1), r: 8 });
    selId = 'u' + (ed().rd.length - 1); drawing = false; draft = []; panel(); draw3(); liveRebuild();
    toast('도로를 늘렸어요. 폭 ' + w0.toFixed(0) + 'm → ' + w1.toFixed(0) + 'm (이어지는 도로에 맞춤) · 판 밖으로 나가면 판 끝에서 잘려요.', 'ok');
  };
  const panel = () => {
    const M = S.model, rd = ed().rd || [], rw = ed().rw || {}; let sel = '';
    if (selId && selId[0] === 'o' && M.d.osm.roads[+selId.slice(1)]) {
      const i = +selId.slice(1), r = M.d.osm.roads[i], w = rw[i] || wOf(r);
      sel = '<div class="rc-s"><b>' + (r.name || '지도 도로') + '</b><label>폭 <em id="rcWv">' + w.toFixed(1) + 'm</em></label><input type="range" id="rcW" min="2" max="40" step="0.5" value="' + w + '"><div class="row"><button class="btn" id="rcWreset">원래 폭</button></div></div>';
    } else if (selId && selId[0] === 'u' && rd[+selId.slice(1)]) {
      const u = rd[+selId.slice(1)];
      sel = '<div class="rc-s"><b>내가 그린 도로 ' + (+selId.slice(1) + 1) + '</b>' +
        '<label>시작 폭 <em id="rcA">' + u.w0 + 'm</em></label><input type="range" id="rcW0" min="2" max="40" step="0.5" value="' + u.w0 + '">' +
        '<label>끝 폭 <em id="rcB">' + (u.w1 || u.w0) + 'm</em></label><input type="range" id="rcW1" min="2" max="40" step="0.5" value="' + (u.w1 || u.w0) + '">' +
        '<label>모서리 R <em id="rcR">' + (u.r || 0) + 'm</em></label><input type="range" id="rcRr" min="0" max="40" step="1" value="' + (u.r || 0) + '">' +
        '<div class="row"><button class="btn danger" id="rcDel">이 도로 지우기</button></div></div>';
    }
    card.innerHTML = '<div class="rc-h"><b>도로</b><button class="btn" id="rcX" aria-label="닫기">✕</button></div>' +
      '<div class="rc-b"><button class="btn ' + (drawing ? 'pri' : '') + '" id="rcDraw">' + (drawing ? '그리는 중… 점 ' + draft.length + '개' : '＋ 이어서 그려 늘리기') + '</button>' + (drawing ? '<button class="btn pri" id="rcOk">완료 (Enter)</button>' : '') + '</div>' +
      '<div class="hint">' + (drawing ? '3D 땅을 눌러 점을 찍어요. 도로 끝 가까이에서 시작하면 그 도로에 이어 붙고 폭도 맞춰져요. 판 밖으로 나가면 판 끝에서 잘려요. Esc 취소.' : '도로를 누르면 폭을 바꿀 수 있고, “이어서 그려 늘리기”로 꺾이는 도로도 그릴 수 있어요.') + '</div>' +
      (rd.length ? '<div class="rc-l">' + rd.map((u, i) => '<button class="btn ' + (selId === 'u' + i ? 'on' : '') + '" data-u="' + i + '">그린 도로 ' + (i + 1) + '</button>').join('') + '</div>' : '') + sel;
    card.querySelector('#rcX').onclick = () => setMode(false);
    card.querySelector('#rcDraw').onclick = () => { drawing = !drawing; draft = []; if (drawing) selId = null; panel(); draw3(); };
    if (card.querySelector('#rcOk')) card.querySelector('#rcOk').onclick = finish;
    card.querySelectorAll('[data-u]').forEach(b => b.onclick = () => { selId = 'u' + b.dataset.u; drawing = false; panel(); draw3(); });
    const q = id => card.querySelector('#' + id), live = fn => { pushHist(); fn(); liveRebuild(); }, U = () => ed().rd[+selId.slice(1)];
    if (q('rcW')) { q('rcW').oninput = () => { q('rcWv').textContent = (+q('rcW').value).toFixed(1) + 'm'; }; q('rcW').onchange = () => live(() => { ed().rw = ed().rw || {}; ed().rw[+selId.slice(1)] = +q('rcW').value; }); q('rcWreset').onclick = () => live(() => { delete (ed().rw || {})[+selId.slice(1)]; panel(); }); }
    if (q('rcW0')) { q('rcW0').oninput = () => { q('rcA').textContent = q('rcW0').value + 'm'; }; q('rcW0').onchange = () => live(() => { U().w0 = +q('rcW0').value; }); }
    if (q('rcW1')) { q('rcW1').oninput = () => { q('rcB').textContent = q('rcW1').value + 'm'; }; q('rcW1').onchange = () => live(() => { U().w1 = +q('rcW1').value; }); }
    if (q('rcRr')) { q('rcRr').oninput = () => { q('rcR').textContent = q('rcRr').value + 'm'; }; q('rcRr').onchange = () => live(() => { U().r = +q('rcRr').value; }); }
    if (q('rcDel')) q('rcDel').onclick = () => live(() => { ed().rd.splice(+selId.slice(1), 1); selId = null; panel(); draw3(); });
  };
  const setMode = on => {
    if (on && !S.model) { toast('먼저 모형을 만들어 주세요.', 'warn'); return; }
    S.roadMode = on; card.hidden = !on; $('roadTool').classList.toggle('on', on); drawing = false; draft = [];
    if (!on) { selId = null; clear3(); } else { S.placing = null; if (typeof renderPlaceHint === 'function') renderPlaceHint(); panel(); }
  };
  $('roadTool').onclick = () => setMode(!S.roadMode);
  window.__roadClick = pt => {
    if (!S.model || !R || !R.siteGroup) return;
    const [x, y] = toM(pt);
    if (drawing) { draft.push([x, y]); panel(); draw3(); return; }
    const rd = ed().rd || []; let bestU = -1, bd = 10;   // 내가 그린 도로 먼저, 없으면 지도 도로
    rd.forEach((u, ui) => { const s = segDist(u.pts, x, y); if (s.d < bd) { bd = s.d; bestU = ui; } });
    if (bestU >= 0) selId = 'u' + bestU; else { const n = nearestOsm(x, y); selId = n.r && n.d < Math.max(8, wOf(n.r) * .8) ? 'o' + n.i : null; if (!selId) toast('도로 위를 눌러 주세요.'); }
    panel(); draw3();
  };
  document.addEventListener('keydown', e => {
    if (!S.roadMode || /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) return;
    if (e.key === 'Enter' && drawing) { e.preventDefault(); finish(); }
    else if (e.key === 'Escape') { e.preventDefault(); if (drawing) { drawing = false; draft = []; panel(); draw3(); } else setMode(false); }
  }, true);
  { const og = showTab; showTab = function (v) { og(v); if (v !== 'v3d' && S.roadMode) setMode(false); }; }
})();
