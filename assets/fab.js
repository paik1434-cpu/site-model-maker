/* =====================================================================
   사이트 모형 메이커 · 제작(fab) 모듈 v1.2
   - 등고 정리 / 건물 자리 평평하게 (계산은 app.html rebuild)
   - 대지 ↔ 건물 매스 분리: 보기 전환, 매스 띄우기, 하나씩 선택·삭제·높이 수정
   - 매스 재료(3D 프린트 · 아이소핑크 · 폼보드 · MDF · 아크릴), 끼움 소켓 + 공차
   - 내 모델(GLB/OBJ/STL) 올려서 건물 교체 또는 빈 곳에 놓기
   - 실제 모양 기준 판 배치(회전·빈틈 채우기), 판 사용률
   - 재료비 견적(온라인몰 시세 기준, 단가 수정 가능), 쌓는 순서 번호(선 글꼴 각인)
   ===================================================================== */
'use strict';

/* ── 매스 재료 ── */
const FAB_MASS = [
  { id: 'foam5', name: '폼보드 5mm', short: '폼보드 5T', how: 'stack', t: 5, color: '#f4f3ef', price: { w: 610, h: 910, won: 3500, src: '추정' },
    hint: '가장 흔한 학생 매스 재료예요. 칼로 자르기 쉽고 가벼워요. 레이저로 자르면 단면이 녹을 수 있어서 학교 랩 규정을 먼저 확인하세요. 1:1 재단 도안도 같이 받아요.' },
  { id: 'isopink', name: '아이소핑크 (스티로폼)', short: '아이소핑크', how: 'block', t: 30, color: '#f3c3cf', price: { w: 900, h: 600, won: 5000, src: '추정' },
    hint: '열선 커터로 덩어리째 잘라요. 매스 스터디에 빠르고 싸요. 1:1 재단 도안을 종이로 뽑아 블록에 붙이고 따라 자르면 돼요. 높이가 블록 두께보다 크면 두 장을 붙여요.' },
  { id: 'print', name: '3D 프린트 (PLA)', short: '3D 프린트', how: 'print', t: 0, color: '#f6f4f0', price: { perKg: 20000, src: '추정' },
    hint: '정확한 모양 그대로 뽑아요. 내 모델로 바꾼 건물도 이 방식으로 나와요. 소켓 깊이와 공차가 STL에 들어가요.' },
  { id: 'mdf3', name: 'MDF 3mm 적층', short: 'MDF 3T', how: 'stack', t: 3, color: '#d9b48a', price: { w: 600, h: 400, won: 5500, src: '11번가 MDF 3T 600×400 1장 5,500원 (2026-12 검색)' },
    hint: '대지와 같은 재료로 통일감 있게 쌓아요. 레이저로 깨끗하게 잘려요.' },
  { id: 'acr3', name: '아크릴 3mm (백색·투명)', short: '아크릴 3T', how: 'stack', t: 3, color: '#e9f1f4', price: { w: 600, h: 400, won: 12000, src: '추정' },
    hint: '계획 건물을 돋보이게 할 때 좋아요. 투명 아크릴은 기존 건물과 구분돼요.' },
  { id: 'none', name: '매스 안 만듦', short: '없음', how: 'none', t: 0, color: '#ffffff', hint: '건물 자리만 각인하거나 소켓 구멍만 뚫어 둬요.' },
];
function massMat(id) { return FAB_MASS.find(m => m.id === id) || FAB_MASS[0]; }

/* ── 대지 판 재료 시세 (판 1장, 원). 출처가 없는 값은 추정이라 화면에서 고칠 수 있어요 ── */
const FAB_SHEET_PRICE = [
  { key: 'MDF 3mm', w: 600, h: 400, won: 5500, src: '11번가 MDF 3T 600×400 5,500원 (2026-12 검색)' },
  { key: 'MDF 2.5mm', w: 600, h: 400, won: 5000, src: '추정' },
  { key: 'MDF 5mm', w: 600, h: 400, won: 8000, src: '추정' },
  { key: '하드보드지 2mm', w: 600, h: 400, won: 2500, src: '추정' },
  { key: '우드락 5mm', w: 600, h: 900, won: 2000, src: '추정' },
  { key: '아크릴 3mm', w: 600, h: 400, won: 12000, src: '추정' },
  { key: '골판지 3mm', w: 600, h: 400, won: 1500, src: '추정' },
];
const fabStore = { get: (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { } } };
const wonFmt = n => '₩' + (Math.round(n / 100) * 100).toLocaleString('ko-KR');

/* ── 공통 기하 ── */
function boxBlur(E, nx, ny, r) {
  const tmp = new Float64Array(E.length);
  for (let j = 0; j < ny; j++) { // 가로
    const o = j * nx; let s = 0, c = 0;
    for (let i = -r; i <= r; i++) { const ii = clamp(i, 0, nx - 1); s += E[o + ii]; c++; }
    for (let i = 0; i < nx; i++) {
      tmp[o + i] = s / c;
      s += E[o + clamp(i + r + 1, 0, nx - 1)] - E[o + clamp(i - r, 0, nx - 1)];
    }
  }
  for (let i = 0; i < nx; i++) { // 세로
    let s = 0, c = 0;
    for (let j = -r; j <= r; j++) { s += tmp[clamp(j, 0, ny - 1) * nx + i]; c++; }
    for (let j = 0; j < ny; j++) {
      E[j * nx + i] = s / c;
      s += tmp[clamp(j + r + 1, 0, ny - 1) * nx + i] - tmp[clamp(j - r, 0, ny - 1) * nx + i];
    }
  }
}
// 구멍 포함 폴리곤 [outer, hole...] 안인지 (짝홀 규칙)
function inPoly(poly, p) { let inside = false; for (const r of poly) if (d3.polygonContains(r, p)) inside = !inside; return inside; }
function islandAt(isl, p) { return isl.find(pc => inPoly(pc.polys[0], p)) || null; }
function assignLine(isl, line) {
  if (line.length < 2) return;
  let pc = islandAt(isl, line[line.length >> 1]) || islandAt(isl, line[0]);
  if (!pc && isl.length === 1) pc = isl[0];
  if (pc) pc.engrave.push(line);
}

/* ── 선 글꼴 (레이저 각인용 한 줄 글자: 숫자 · 영문 대문자 · 기호) 4×6 격자 ── */
const FAB_GLYPH = (() => {
  const O = [[1, 0], [3, 0], [4, 1], [4, 5], [3, 6], [1, 6], [0, 5], [0, 1], [1, 0]];
  const P = [[0, 6], [0, 0], [3, 0], [4, 1], [4, 2], [3, 3], [0, 3]];
  return {
    '0': [O, [[1, 5], [3, 1]]], '1': [[[1, 1], [2, 0], [2, 6]], [[1, 6], [3, 6]]], '2': [[[0, 1], [1, 0], [3, 0], [4, 1], [4, 2], [0, 6], [4, 6]]],
    '3': [[[0, 0], [4, 0], [2, 2.5], [3, 2.5], [4, 3.5], [4, 5], [3, 6], [1, 6], [0, 5]]], '4': [[[3, 6], [3, 0], [0, 4], [4, 4]]],
    '5': [[[4, 0], [0, 0], [0, 2.5], [3, 2.5], [4, 3.5], [4, 5], [3, 6], [0, 6]]], '6': [[[3, 0], [1, 0], [0, 1], [0, 5], [1, 6], [3, 6], [4, 5], [4, 3.5], [3, 2.5], [0, 2.5]]],
    '7': [[[0, 0], [4, 0], [1.5, 6]]], '8': [[[1, 0], [3, 0], [4, 1], [4, 2], [3, 3], [1, 3], [0, 4], [0, 5], [1, 6], [3, 6], [4, 5], [4, 4], [3, 3], [1, 3], [0, 2], [0, 1], [1, 0]]],
    '9': [[[4, 3.5], [1, 3.5], [0, 2.5], [0, 1], [1, 0], [3, 0], [4, 1], [4, 5], [3, 6], [1, 6]]],
    '-': [[[.5, 3], [3.5, 3]]], '.': [[[1.7, 5.4], [2.3, 5.4], [2.3, 6], [1.7, 6], [1.7, 5.4]]], ':': [[[2, 1.5], [2, 2]], [[2, 4.5], [2, 5]]], '/': [[[0, 6], [4, 0]]],
    'A': [[[0, 6], [2, 0], [4, 6]], [[.7, 4], [3.3, 4]]], 'B': [P.slice(0, 6).concat([[3, 3], [0, 3]]), [[3, 3], [4, 4], [4, 5], [3, 6], [0, 6]]],
    'C': [[[4, 1], [3, 0], [1, 0], [0, 1], [0, 5], [1, 6], [3, 6], [4, 5]]], 'D': [[[0, 0], [0, 6], [2.5, 6], [4, 4.5], [4, 1.5], [2.5, 0], [0, 0]]],
    'E': [[[4, 0], [0, 0], [0, 6], [4, 6]], [[0, 3], [3, 3]]], 'F': [[[4, 0], [0, 0], [0, 6]], [[0, 3], [3, 3]]],
    'G': [[[4, 1], [3, 0], [1, 0], [0, 1], [0, 5], [1, 6], [3, 6], [4, 5], [4, 3.5], [2.5, 3.5]]], 'H': [[[0, 0], [0, 6]], [[4, 0], [4, 6]], [[0, 3], [4, 3]]],
    'I': [[[1, 0], [3, 0]], [[2, 0], [2, 6]], [[1, 6], [3, 6]]], 'J': [[[4, 0], [4, 5], [3, 6], [1, 6], [0, 5]]], 'K': [[[0, 0], [0, 6]], [[4, 0], [0, 3.5]], [[1.3, 2.7], [4, 6]]],
    'L': [[[0, 0], [0, 6], [4, 6]]], 'M': [[[0, 6], [0, 0], [2, 3], [4, 0], [4, 6]]], 'N': [[[0, 6], [0, 0], [4, 6], [4, 0]]], 'O': [O], 'P': [P],
    'Q': [O, [[2.5, 4.5], [4, 6]]], 'R': [P, [[2, 3], [4, 6]]], 'S': [[[4, 1], [3, 0], [1, 0], [0, 1], [0, 2], [1, 3], [3, 3], [4, 4], [4, 5], [3, 6], [1, 6], [0, 5]]],
    'T': [[[0, 0], [4, 0]], [[2, 0], [2, 6]]], 'U': [[[0, 0], [0, 5], [1, 6], [3, 6], [4, 5], [4, 0]]], 'V': [[[0, 0], [2, 6], [4, 0]]],
    'W': [[[0, 0], [1, 6], [2, 3], [3, 6], [4, 0]]], 'X': [[[0, 0], [4, 6]], [[4, 0], [0, 6]]], 'Y': [[[0, 0], [2, 3], [4, 0]], [[2, 3], [2, 6]]], 'Z': [[[0, 0], [4, 0], [0, 6], [4, 6]]],
  };
})();
/* 컷으로 뽑을 때 쓰는 글꼴: 닫힌 고리(0·4·6·8·9·A·B·D·O·P·Q·R)는 한 군데를 열어 두어서 안쪽 조각이 떨어지지 않고 붙어 있게 함 (스텐실 글자) */
const FAB_GLYPH_CUT = (() => {
  const G = FAB_GLYPH, O = [[2.5, 0], [3, 0], [4, 1], [4, 5], [3, 6], [1, 6], [0, 5], [0, 1], [1, 0], [1.5, 0]];
  const P = [[0, 6], [0, 0], [3, 0], [4, 1], [4, 2], [3, 3], [0.8, 3]];
  return Object.assign({}, G, {
    '0': [O, [[1, 5], [3, 1]]], 'O': [O], 'Q': [O, [[2.5, 4.5], [4, 6]]],
    '4': [[[3, 6], [3, 0], [0, 4], [2.3, 4]], [[3.6, 4], [4, 4]]],
    '6': [[[3, 0], [1, 0], [0, 1], [0, 5], [1, 6], [3, 6], [4, 5], [4, 3.5], [3, 2.5], [0.8, 2.5]]],
    '9': [[[3.2, 3.5], [1, 3.5], [0, 2.5], [0, 1], [1, 0], [3, 0], [4, 1], [4, 5], [3, 6], [1, 6]]],
    '8': [[[2.5, 0], [3, 0], [4, 1], [4, 2], [3, 3], [1, 3], [0, 2], [0, 1], [1, 0], [1.5, 0]], [[3, 3], [4, 4], [4, 5], [3, 6], [2.5, 6]], [[1.5, 6], [1, 6], [0, 5], [0, 4], [1, 3]]],
    'A': [[[0, 6], [2, 0], [4, 6]], [[.7, 4], [2.6, 4]]],
    'B': [[[0, 6], [0, 0], [3, 0], [4, 1], [4, 2], [3, 3], [0.8, 3]], [[3, 3], [4, 4], [4, 5], [3, 6], [0.8, 6]]],
    'D': [[[0, 0], [0, 6], [2.5, 6], [4, 4.5], [4, 1.5], [2.5, 0], [1.2, 0]]],
    'P': [P], 'R': [P, [[2, 3], [4, 6]]],
  });
})();
const strokeWidth = (txt, h) => { const s = h / 6; return Math.max(0, txt.length * 5.4 * s - 1.4 * s); };
// (x, y) = 글자 왼쪽 아래(기준선). 선 목록을 돌려줘요
function strokeText(txt, x, y, h, cut) {
  const s = h / 6, out = [], GL = cut ? FAB_GLYPH_CUT : FAB_GLYPH; let cx = x;
  for (const ch of String(txt).toUpperCase()) {
    const g = GL[ch];
    if (g) for (const st of g) out.push(st.map(([gx, gy]) => [cx + gx * s, y - h + gy * s]));
    cx += 5.4 * s;
  }
  return out;
}

/* 순서 번호: 각인(파랑) 또는 컷(빨강, 닫힌 글자는 한 군데 열린 글꼴). 글자 정보를 남겨 두어 모드를 바꾸면 다시 만들어요 */
function addLabel(pc, txt, x, y, h) { (pc.labelSpec = pc.labelSpec || []).push({ txt, x, y, h }); pc.labels.push(...strokeText(txt, x, y, h, S.labelCut)); }
function relabel(M) {
  const L = M && M.laser; if (!L) return;
  const all = [...(L.pieces || []), ...(L.bldPieces || [])]; for (const k of ['sheets', 'tSheets', 'mSheets']) for (const sh of L[k] || []) for (const e of sh.items) all.push(e.it);
  const seen = new Set();
  for (const it of all) {
    if (seen.has(it)) continue; seen.add(it); it._clip_labels = null;
    if (!it.labelSpec || !it.labelSpec.length) continue;
    it.labels.length = 0; for (const t of it.labelSpec) it.labels.push(...strokeText(t.txt, t.x, t.y, t.h, S.labelCut));
  }
}

/* ── 래스터 (판 배치·라벨 자리 찾기용) ── */
// polys: [[outer, hole...], ...]  → c(mm) 격자. cons=true면 조금이라도 걸치는 칸까지 칠함
function rasterPolys(polys, c, gw, gh, cons) {
  const m = new Uint8Array(gw * gh), subs = cons ? [.08, .5, .92] : [.5];
  const rings = []; for (const p of polys) for (const r of p) rings.push(r);
  for (let j = 0; j < gh; j++) for (const sy of subs) {
    const y = (j + sy) * c, xs = [];
    for (const r of rings) for (let a = 0, b = r.length - 1; a < r.length; b = a++) {
      const [ax, ay] = r[a], [bx, by] = r[b];
      if ((ay <= y) !== (by <= y)) xs.push(ax + (y - ay) * (bx - ax) / (by - ay));
    }
    xs.sort((u, v) => u - v);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      let i0, i1;
      if (cons) { i0 = Math.floor(xs[k] / c); i1 = Math.floor(xs[k + 1] / c); }
      else { i0 = Math.ceil(xs[k] / c - .5); i1 = Math.floor(xs[k + 1] / c - .5); }
      for (let i = Math.max(0, i0); i <= Math.min(gw - 1, i1); i++) m[j * gw + i] = 1;
    }
  }
  return m;
}
function maskRuns(m, w, h) {
  const rows = [];
  for (let j = 0; j < h; j++) {
    const rr = []; let i = 0;
    while (i < w) { if (!m[j * w + i]) { i++; continue; } const a = i; while (i < w && m[j * w + i]) i++; rr.push(a, i); }
    rows.push(rr);
  }
  return rows;
}
function dilate(m, w, h, d) { // 정사각형 팽창 (가로 → 세로), 크기는 (w+2d, h+2d)
  const W = w + 2 * d, H = h + 2 * d, a = new Uint8Array(W * H), b = new Uint8Array(W * H);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (m[j * w + i]) a[(j + d) * W + i + d] = 1;
  for (let j = 0; j < H; j++) { let cnt = 0; const o = j * W; for (let i = -d; i < W; i++) { if (i + d < W) cnt += a[o + i + d]; if (i - d - 1 >= 0) cnt -= a[o + i - d - 1]; if (i >= 0) b[o + i] = cnt > 0 ? 1 : 0; } }
  a.fill(0);
  for (let i = 0; i < W; i++) { let cnt = 0; for (let j = -d; j < H; j++) { if (j + d < H) cnt += b[(j + d) * W + i]; if (j - d - 1 >= 0) cnt -= b[(j - d - 1) * W + i]; if (j >= 0) a[j * W + i] = cnt > 0 ? 1 : 0; } }
  return a;
}

/* ── 순서 번호 자리: 조각 안쪽, 가운데에 가까운 빈자리 ── */
function placeLabelPoly(pc, txt, h) {
  const poly = pc.polys[0], outer = poly[0];
  const xs = outer.map(p => p[0]), ys = outer.map(p => p[1]);
  const x0 = Math.min(...xs), y0 = Math.min(...ys), bw = Math.max(...xs) - x0, bh = Math.max(...ys) - y0;
  for (const hh of [h, h * .75, h * .55]) {
    const w = strokeWidth(txt, hh), pad = .9;
    if (w + 2 * pad > bw || hh + 2 * pad > bh) continue;
    const c = Math.max(.4, Math.max(bw, bh) / 260), gw = Math.ceil(bw / c), gh = Math.ceil(bh / c);
    const m = rasterPolys([poly.map(r => r.map(([x, y]) => [x - x0, y - y0]))], c, gw, gh, false);
    const S2 = new Int32Array((gw + 1) * (gh + 1));
    for (let j = 0; j < gh; j++) { let row = 0; for (let i = 0; i < gw; i++) { row += m[j * gw + i]; S2[(j + 1) * (gw + 1) + i + 1] = S2[j * (gw + 1) + i + 1] + row; } }
    const nw = Math.ceil((w + 2 * pad) / c) + 1, nh = Math.ceil((hh + 2 * pad) / c) + 1;
    const [cx, cy] = d3.polygonCentroid(outer);
    let best = null, bd = Infinity;
    for (let j = 0; j + nh <= gh; j++) for (let i = 0; i + nw <= gw; i++) {
      const s = S2[(j + nh) * (gw + 1) + i + nw] - S2[j * (gw + 1) + i + nw] - S2[(j + nh) * (gw + 1) + i] + S2[j * (gw + 1) + i];
      if (s !== nw * nh) continue;
      const mx = x0 + (i + nw / 2) * c, my = y0 + (j + nh / 2) * c, dd = (mx - cx) ** 2 + (my - cy) ** 2;
      if (dd < bd) { bd = dd; best = [mx, my]; }
    }
    if (best) { addLabel(pc, txt, best[0] - w / 2, best[1] + hh / 2, hh); pc.labelAt = best; return true; }
  }
  pc.noLabel = true; return false;
}

/* ── 판 배치: 실제 모양 래스터로 빈틈에 끼워 넣기 (회전 0/90/180/270°) ── */
function rotPt(r, u, v, bw, bh) { return r === 0 ? [u, v] : r === 1 ? [bh - v, u] : r === 2 ? [bw - u, bh - v] : [v, bw - u]; }
function xfItem(e) {
  const { bx, by, bw, bh } = e.it, r = e.r || 0;
  return p => { const q = rotPt(r, p[0] - bx, p[1] - by, bw, bh); return [q[0] + e.X, q[1] + e.Y]; };
}
/* 판 배치 v2 (빠르게 + 판 적게)
   - 같은 모양(매스 판 복사본)은 래스터 마스크를 한 번만 만들고 다시 씀
   - 같은 모양을 다시 찾을 땐 지난번에 찾은 줄부터 (그 앞은 이미 막혀 있어서 결과는 같고 훨씬 빠름)
   - 남은 칸 수가 조각보다 적은 판은 바로 건너뜀
   - 시간 기준으로만 화면에 양보 (조각마다 양보하던 지연 제거)
   - nestBest: 여러 정렬 순서(넓이·긴 변·높이·둘레)로 배치해 보고 판이 가장 적은 결과를 고름 */
async function nestPieces(items, W, H, margin, gap, onProg, opt = {}) {
  const c = clamp(Math.max(W, H) / (opt.fine || 420), .6, 3), gen = FAB_GEN;
  const Gw = Math.floor(W / c), Gh = Math.floor(H / c), mg = Math.ceil(margin / c), dg = Math.max(1, Math.ceil(gap / c));
  const sheets = [], cache = opt.cache || new Map();
  // rowMax = 그 줄에서 가장 긴 빈칸 길이 → 조각의 가장 긴 줄보다 짧은 줄은 X를 훑지 않고 건너뜀
  const rfRow = (sh, y) => { const o = y * Gw; let run = 0, mx = 0; for (let x = Gw - 1; x >= 0; x--) { run = sh.occ[o + x] ? 0 : run + 1; sh.rf[o + x] = run; if (run > mx) mx = run; } sh.rowMax[y] = mx; };
  const newSheet = () => {
    const sh = { items: [], occ: new Uint8Array(Gw * Gh), rf: new Int32Array(Gw * Gh), rowMax: new Int32Array(Gh), area: 0, free: (Gw - 2 * mg) * (Gh - 2 * mg), last: new Map() };
    for (let y = 0; y < Gh; y++) for (let x = 0; x < Gw; x++) if (x < mg || y < mg || x >= Gw - mg || y >= Gh - mg) sh.occ[y * Gw + x] = 1;
    for (let y = 0; y < Gh; y++) rfRow(sh, y);
    sheets.push(sh); return sh;
  };
  const masksOf = it => {
    const ck = it.shapeKey ? it.shapeKey + '|' + it.bw.toFixed(2) + '|' + it.bh.toFixed(2) + '|' + c : null;
    if (ck && cache.has(ck)) return cache.get(ck);
    const out = [];
    for (const r of [0, 1, 2, 3]) {
      const rw = r % 2 ? it.bh : it.bw, rh = r % 2 ? it.bw : it.bh;
      const w = Math.ceil(rw / c) + 1, h = Math.ceil(rh / c) + 1;
      if (w > Gw - 2 * mg || h > Gh - 2 * mg) continue;
      const polys = it.polys.map(p => p.map(ring => ring.map(([x, y]) => rotPt(r, x - it.bx, y - it.by, it.bw, it.bh))));
      const m = rasterPolys(polys, c, w, h, true);
      let cells = 0; for (let k = 0; k < m.length; k++) cells += m[k];
      const dm = dilate(m, w, h, dg);
      const runs = maskRuns(m, w, h), need = new Int32Array(h);
      runs.forEach((rr, y) => { let mx = 0; for (let k = 0; k < rr.length; k += 2) mx = Math.max(mx, rr[k + 1] - rr[k]); need[y] = mx; });
      out.push({ r, w, h, cells, runs, need, druns: maskRuns(dm, w + 2 * dg, h + 2 * dg) });
    }
    // 정사각형·대칭에 가까운 모양은 180°가 0°와 거의 같아서 빼도 됨 (속도)
    if (ck) cache.set(ck, out);
    return out;
  };
  const find = (sh, mk, limit, y0) => {
    const { w, h, runs, need } = mk, rf = sh.rf, rm = sh.rowMax;
    rows: for (let Y = y0; Y + h <= Gh; Y++) {
      if (Y * Gw >= limit) return null;
      for (let r = 0; r < h; r++) if (rm[Y + r] < need[r]) continue rows;
      let X = 0;
      scan: while (X + w <= Gw) {
        for (let r = 0; r < h; r++) {
          const rr = runs[r], o = (Y + r) * Gw + X;
          for (let k = 0; k < rr.length; k += 2) {
            const f = rf[o + rr[k]];
            if (f < rr[k + 1] - rr[k]) { X += f + 1; continue scan; }
          }
        }
        return { X, Y, score: Y * Gw + X };
      }
    }
    return null;
  };
  const put = (sh, it, mk, X, Y) => {
    const { druns } = mk;
    for (let r = 0; r < druns.length; r++) {
      const y = Y + r - dg; if (y < 0 || y >= Gh) continue;
      const rr = druns[r];
      for (let k = 0; k < rr.length; k += 2) for (let x = Math.max(0, X + rr[k] - dg); x < Math.min(Gw, X + rr[k + 1] - dg); x++) sh.occ[y * Gw + x] = 1;
      rfRow(sh, y);
    }
    sh.items.push({ it, X: X * c, Y: Y * c, r: mk.r });
    sh.area += pieceArea(it); sh.free -= mk.cells;
  };
  const tryOn = (sh, it, mks) => {
    let best = null;
    for (const mk of mks) {
      if (mk.cells > sh.free) continue;
      const lk = it.shapeKey ? it.shapeKey + '|' + mk.r : null, y0 = lk ? (sh.last.get(lk) || 0) : 0;
      const lim = best ? best.score : Infinity, p = find(sh, mk, lim, y0);
      // 이 줄 앞은 다음 복사본도 안 들어감 (끝까지 못 본 경우엔 본 데까지만)
      if (lk) sh.last.set(lk, p ? p.Y : (lim === Infinity ? Gh : Math.max(y0, Math.floor(lim / Gw))));
      if (p && (!best || p.score < best.score)) best = Object.assign(p, { mk });
    }
    return best;
  };
  const order = opt.order ? items.slice().sort(opt.order) : items.slice().sort((a, b) => b.bw * b.bh - a.bw * a.bh);
  const startOf = {};
  let tY = performance.now();
  for (let n = 0; n < order.length; n++) {
    const it = order[n];
    if (performance.now() - tY > 40) { onProg && onProg(n / order.length); await yieldUI(); tY = performance.now(); if (gen !== FAB_GEN) throw new Error('cancel'); }
    const mks = masksOf(it);
    if (!mks.length) { // 작업판보다 큰 조각: 따로 한 장
      it.oversize = true; const sh = newSheet(); sh.items.push({ it, X: margin, Y: margin, r: 0 }); sh.area += pieceArea(it); sh.full = true; continue;
    }
    let done = false;
    for (let si = startOf[it.shapeKey] || 0; si < sheets.length && !done; si++) {
      const sh = sheets[si]; if (sh.full) continue;
      if (opt.fast && (sh.fails || 0) > 150) continue;   // 조각이 아주 많을 땐: 여러 번 실패한 판은 닫아서 다시 훑지 않음 (속도)
      const best = tryOn(sh, it, mks);
      if (best) { put(sh, it, best.mk, best.X, best.Y); if (it.shapeKey) startOf[it.shapeKey] = si; done = true; }
      else if (opt.fast) sh.fails = (sh.fails || 0) + 1;
    }
    if (!done) {
      const sh = newSheet(), best = tryOn(sh, it, mks);
      if (best) put(sh, it, best.mk, best.X, best.Y);
      else { sh.items.push({ it, X: margin, Y: margin, r: 0 }); it.oversize = true; }
      if (it.shapeKey) startOf[it.shapeKey] = sheets.length - 1;
    }
  }
  onProg && onProg(1);
  for (const sh of sheets) sh.use = sh.area / (W * H);
  if (opt.keep) { // 마지막 판 줄이기에서 앞 판 빈틈에 더 넣을 수 있게 격자를 남겨 둠
    sheets.placeOn = (it, upto) => {
      const mks = masksOf(it); if (!mks.length) return false;
      for (let si = 0; si < upto; si++) { const sh = sheets[si]; if (sh.full) continue; const b = tryOn(sh, it, mks); if (b) { put(sh, it, b.mk, b.X, b.Y); sh.use = sh.area / (W * H); return true; } }
      return false;
    };
    return sheets;
  }
  dropGrid(sheets);
  return sheets;
}
function dropGrid(sheets) { for (const sh of sheets) { delete sh.occ; delete sh.rf; delete sh.last; delete sh.rowMax; } delete sheets.placeOn; }

/* ── 마지막 판 낭비 줄이기 ──
   1) 마지막 판 조각을 앞 판 빈틈으로 옮김 (통째로)
   2) 그래도 남으면 조각을 반씩 잘라 끼워 봄 → 마지막 판이 통째로 없어질 때만 채택 (괜히 조각만 늘지 않게)
   3) 남은 조각은 판 한쪽 끝으로 몰아서, 나머지를 깨끗한 직사각형 자투리로 남김 */
function halvePiece(it) {
  if ((it.cut2 || 0) >= 2 || Math.max(it.bw, it.bh) < 24 || !window.polygonClipping || it.kind === 'bld') return null;
  const vert = it.bw >= it.bh, m = vert ? it.bx + it.bw / 2 : it.by + it.bh / 2;
  const x0 = it.bx - 1, y0 = it.by - 1, x1 = it.bx + it.bw + 1, y1 = it.by + it.bh + 1;
  const rects = vert ? [[x0, y0, m, y1], [m, y0, x1, y1]] : [[x0, y0, x1, m], [x0, m, x1, y1]];
  const root = it.parent || it, subs = [];
  try {
    for (const [a, b, c, d] of rects) for (const poly of polygonClipping.intersection(it.polys, [[[a, b], [c, b], [c, d], [a, d], [a, b]]])) {
      const sub = Object.assign({}, it, { polys: [poly], engrave: clipLines(it.engrave, a, b, c, d), labels: [], labelSpec: [], noLabel: false, parent: root, cut2: (it.cut2 || 0) + 1, oversize: false });
      if (pieceArea(sub) < 2) continue;
      let p = Infinity, q = Infinity, r = -Infinity, s = -Infinity;
      for (const [x, y] of poly[0]) { p = Math.min(p, x); q = Math.min(q, y); r = Math.max(r, x); s = Math.max(s, y); }
      Object.assign(sub, { bx: p, by: q, bw: r - p, bh: s - q });
      placeLabelPoly(sub, root.name, 2.4);
      subs.push(sub);
    }
  } catch (e) { return null; }
  return subs.length >= 2 ? subs : null;
}
async function squeezeLast(sheets, W, H, margin, gap, canSplit) {
  const gen = FAB_GEN;
  const fin = () => { dropGrid(sheets); for (const s of sheets) s.use = s.area / (W * H); return sheets; };
  if (!sheets.placeOn || !sheets.length) return fin();
  let tY = performance.now();
  const breathe = async () => { if (performance.now() - tY > 40) { await yieldUI(); tY = performance.now(); if (gen !== FAB_GEN) throw new Error('cancel'); } };
  const last = sheets.at(-1);
  if (sheets.length > 1 && !last.full) {
    const n = sheets.length - 1;
    // 1) 통째로 옮기기
    const stay = [];
    for (const e of last.items.slice().sort((a, b) => pieceArea(b.it) - pieceArea(a.it))) { await breathe(); if (!sheets.placeOn(e.it, n)) stay.push(e); }
    last.items = stay; last.area = stay.reduce((s, e) => s + pieceArea(e.it), 0);
    // 2) 반씩 잘라서 옮기기 (전부 들어갈 때만)
    if (stay.length && canSplit) {
      const snap = sheets.slice(0, n).map(s => ({ s, occ: s.occ.slice(), rf: s.rf.slice(), rm: s.rowMax.slice(), items: s.items.slice(), area: s.area, free: s.free, last: new Map(s.last) }));
      const queue = stay.map(e => e.it); let ok = true;
      while (queue.length && ok) {
        await breathe();
        const it = queue.shift();
        if (sheets.placeOn(it, n)) continue;
        const h = halvePiece(it); if (h) queue.unshift(...h); else ok = false;
      }
      if (ok) {
        sheets.pop();
        for (const s of sheets) for (const e of s.items) if (e.it.cut2 && e.it.parent) e.it.parent.split = e.it.parent.split || 2;
      } else snap.forEach(o => Object.assign(o.s, { occ: o.occ, rf: o.rf, rowMax: o.rm, items: o.items, area: o.area, free: o.free, last: o.last }));
    }
    if (sheets.at(-1) === last && !last.items.length) sheets.pop();
  }
  // 3) 마지막 판 조각을 한쪽 끝으로 몰기 → 남는 부분이 통째 직사각형
  const L2 = sheets.at(-1);
  if (L2 && !L2.full && L2.items.length && L2.use < .7) {
    const its = L2.items.map(e => e.it);
    const fits = async (w, h) => { await breathe(); const r = await nestPieces(its, w, h, margin, gap, null, { fine: 420 * Math.max(w, h) / Math.max(W, H) }); const bad = r.length !== 1 || r[0].items.some(e => e.it.oversize); its.forEach(it => { it.oversize = false; }); return bad ? null : r[0]; };
    const shrink = async axis => { // axis 'y' = 세로를 줄임, 'x' = 가로를 줄임
      let lo = 2 * margin + 4, hi = axis === 'y' ? H : W, best = null;
      for (let k = 0; k < 7 && hi - lo > 6; k++) {
        const mid = (lo + hi) / 2, r = await fits(axis === 'y' ? W : mid, axis === 'y' ? mid : H);
        if (r) { best = r; hi = mid; } else lo = mid;
      }
      if (!best) return null;
      let ux = 0, uy = 0;
      for (const e of best.items) { ux = Math.max(ux, e.X + (e.r % 2 ? e.it.bh : e.it.bw)); uy = Math.max(uy, e.Y + (e.r % 2 ? e.it.bw : e.it.bh)); }
      const cut = (axis === 'y' ? uy : ux) + Math.max(gap, 3);
      const left = axis === 'y' ? W * (H - cut) : H * (W - cut);
      return { best, axis, cut, left };
    };
    try {
      const a = await shrink('y'), b = await shrink('x');
      const pick = [a, b].filter(Boolean).sort((p, q) => q.left - p.left)[0];
      if (pick && pick.left > W * H * .12) {
        Object.assign(L2, { items: pick.best.items, trim: { axis: pick.axis, cut: pick.cut, w: pick.axis === 'y' ? W : W - pick.cut, h: pick.axis === 'y' ? H - pick.cut : H } });
      }
    } catch (e) { if (e.message === 'cancel') throw e; }
  }
  return fin();
}
// 여러 순서로 배치해 보고 판이 가장 적은(같으면 마지막 판이 가장 빈) 결과
const NEST_ORDERS = [
  (a, b) => b.bw * b.bh - a.bw * a.bh,
  (a, b) => Math.max(b.bw, b.bh) - Math.max(a.bw, a.bh),
  (a, b) => Math.min(b.bw, b.bh) - Math.min(a.bw, a.bh),
  (a, b) => (b.bw + b.bh) - (a.bw + a.bh) || b.bw * b.bh - a.bw * a.bh,
];
async function nestBest(items, W, H, margin, gap, onProg, tries, keep) {
  // 조각이 아주 많으면(산 지형 등) 격자를 거칠게, 정렬은 한 가지로만 → 몇 시간 걸리던 계산이 몇 분 안으로
  const heavy = items.length > 1200, mid = !heavy && items.length > 400, n = tries || (heavy ? 1 : mid ? 2 : items.length > 150 ? 3 : 4), cache = new Map();
  let best = null;
  for (let k = 0; k < n; k++) {
    const sh = await nestPieces(items, W, H, margin, gap, p => onProg && onProg((k + p) / n), { order: NEST_ORDERS[k], cache, keep, fine: heavy ? 300 : mid ? 360 : undefined, fast: heavy });
    const score = sh.length * 10 + (sh.length ? sh.at(-1).use : 0);
    if (!best || score < best.score) best = { sh, score, k };
  }
  return best.sh;
}
function pieceArea(it) { let a = 0; for (const p of it.polys) p.forEach((r, i) => { a += (i ? -1 : 1) * ringArea(r); }); return Math.max(0, a); }

/* ── 각인·번호선을 실제 컷 윤곽(커프 보정 포함) 안쪽으로 딱 맞게 자르기 ──
   조각 가장자리를 넘어가거나 구멍(소켓) 안으로 들어가는 선은 윤곽선과 만나는 점에서 끊어요. */
function clipLinesToRegion(lines, region) {
  if (!lines || !lines.length) return [];
  const rings = [];
  for (const poly of region) for (const r of poly) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const p of r) { if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; }
    rings.push({ r, x0, y0, x1, y1 });
  }
  const inside = p => { for (const poly of region) if (inPoly(poly, p)) return true; return false; };
  const out = [], EPS = 1e-9;
  for (const l of lines) {
    let cur = null;
    for (let i = 1; i < l.length; i++) {
      const a = l[i - 1], b = l[i], dx = b[0] - a[0], dy = b[1] - a[1];
      const sx0 = Math.min(a[0], b[0]), sx1 = Math.max(a[0], b[0]), sy0 = Math.min(a[1], b[1]), sy1 = Math.max(a[1], b[1]);
      const ts = [0, 1];
      for (const g of rings) {
        if (g.x1 < sx0 || g.x0 > sx1 || g.y1 < sy0 || g.y0 > sy1) continue;
        const r = g.r;
        for (let k = 1; k < r.length; k++) {
          const c = r[k - 1], d = r[k], ex = d[0] - c[0], ey = d[1] - c[1];
          if (Math.max(c[0], d[0]) < sx0 || Math.min(c[0], d[0]) > sx1 || Math.max(c[1], d[1]) < sy0 || Math.min(c[1], d[1]) > sy1) continue;
          const den = dx * ey - dy * ex; if (Math.abs(den) < EPS) continue;   // 나란한 선은 건너뜀
          const t = ((c[0] - a[0]) * ey - (c[1] - a[1]) * ex) / den, u = ((c[0] - a[0]) * dy - (c[1] - a[1]) * dx) / den;
          if (t > 0 && t < 1 && u >= 0 && u <= 1) ts.push(t);
        }
      }
      ts.sort((p, q) => p - q);
      for (let k = 1; k < ts.length; k++) {
        const t0 = ts[k - 1], t1 = ts[k]; if (t1 - t0 < 1e-7) continue;
        const tm = (t0 + t1) / 2;
        if (!inside([a[0] + dx * tm, a[1] + dy * tm])) { cur = null; continue; }
        const p0 = [a[0] + dx * t0, a[1] + dy * t0], p1 = [a[0] + dx * t1, a[1] + dy * t1];
        if (cur && Math.hypot(cur.at(-1)[0] - p0[0], cur.at(-1)[1] - p0[1]) < 1e-6) cur.push(p1);
        else { cur = [p0, p1]; out.push(cur); }
      }
    }
  }
  return out.filter(l => l.length >= 2);
}
/* ── 스캔용 각인: 선에 굵기를 줘서 닫힌 도형(면)으로 바꾸기 ──
   레이저 프로그램의 파란 레이어가 '스캔' 모드면 열린 선은 새겨지지 않아요(채울 면이 없어서). 선마다 폭 w(mm)의 띠를 만들고 합쳐서 닫힌 도형으로 내보내요. */
function safeUnion(list) {   // polygon-clipping은 아주 가까운 선에서 가끔 실패해요 → 쪼개서 다시, 끝까지 안 되면 합치지 않고 그대로 둠
  if (list.length === 1) return list[0];
  try { return polygonClipping.union(...list); } catch (e) {
    const m = list.length >> 1, a = safeUnion(list.slice(0, m)), b = safeUnion(list.slice(m));
    try { return polygonClipping.union(a, b); } catch (e2) { return a.concat(b); }
  }
}
function thickenToRings(lines, w, region) {
  if (!lines || !lines.length || !window.polygonClipping) return null;
  const h = w / 2, quads = [];
  for (const l of lines) for (let i = 1; i < l.length; i++) {
    const a = l[i - 1], b = l[i], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy); if (L < 1e-6) continue;
    const ux = dx / L * h, uy = dy / L * h, nx = -dy / L * h, ny = dx / L * h;   // 끝은 반 굵기만큼 연장(꺾임·끝이 메워지게)
    const p0 = [a[0] - ux, a[1] - uy], p1 = [b[0] + ux, b[1] + uy];
    quads.push([[[p0[0] + nx, p0[1] + ny], [p1[0] + nx, p1[1] + ny], [p1[0] - nx, p1[1] - ny], [p0[0] - nx, p0[1] - ny], [p0[0] + nx, p0[1] + ny]]]);
  }
  if (!quads.length) return [];
  let mp = null;
  for (let i = 0; i < quads.length; i += 400) {   // 한꺼번에 말고 나눠서 합쳐요 (빠르고 안전)
    const part = safeUnion(quads.slice(i, i + 400));
    mp = mp ? safeUnion([mp, part]) : part;
  }
  if (region && mp && mp.length) { try { mp = polygonClipping.intersection(mp, region); } catch (e) { /* 자르기 실패 시 그대로 (앞 단계에서 이미 윤곽 안으로 잘라 둠) */ } }   // 컷 윤곽 밖으로 번지지 않게 다시 한 번 자름
  const rings = []; for (const poly of mp || []) for (const r of poly) if (r.length >= 4) rings.push(r);
  return rings;
}
function solidOf(it, kerf, key, w) {   // 조각마다 한 번만 계산
  const src = it[key] || [], c = it['_solid_' + key];
  if (c && c.src === src && c.n === src.length && c.kerf === kerf && c.w === w && c.polys === it.polys) return c.rings;
  let rings;
  try { rings = thickenToRings(clippedOf(it, kerf, key), w, cutPolysOf(it, kerf)); } catch (e) { rings = null; }
  it['_solid_' + key] = { src, n: src.length, kerf, w, polys: it.polys, rings };
  return rings;
}
/* ── 스캔용 각인(학교 레이저처럼 파란 레이어가 '스캔'으로 고정된 곳) ──
   판 한 장을 0.1mm 격자로 그려서 정리한 뒤 닫힌 윤곽으로 되돌려요.
   · 겹친 도로 줄무늬(채움선)를 하나의 도로 모양으로 합치고, 줄 끝의 삐죽한 부분은 정리
   · 'outline' = 도로 같은 면은 가장자리 띠(0.3mm)만 / 'fill' = 면 전체
   · 컷선에서 0.2mm 안쪽까지만, 컷 영역 밖으로는 나가지 않음
   · 번호는 지우지 않고, 면·컷선과 겹치면 가까운 빈자리로 옮김 */
function scanEngraveRings(sheet, W, H, kerf, mode, coarse) {
  const C = coarse || (W * H > 300000 ? .15 : .1), GW = Math.ceil(W / C), GH = Math.ceil(H / C), N = GW * GH, cells = mm => Math.max(1, Math.round(mm / C));
  const mk = () => new Uint8Array(N);
  const disk = r => { const o = []; for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (dx * dx + dy * dy <= r * r + .5) o.push([dx, dy]); return o; };
  const stampLine = (m, a, b, D) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(L / (C * .5)));
    for (let k = 0; k <= n; k++) { const x = Math.floor((a[0] + (b[0] - a[0]) * k / n) / C), y = Math.floor((a[1] + (b[1] - a[1]) * k / n) / C); for (const [dx, dy] of D) { const i = x + dx, j = y + dy; if (i >= 0 && j >= 0 && i < GW && j < GH) m[j * GW + i] = 1; } }
  };
  const stampLines = (m, lines, rc) => { const D = disk(rc); for (const l of lines) for (let i = 1; i < l.length; i++) stampLine(m, l[i - 1], l[i], D); };
  const evenodd = rings => {
    const m = mk(), R = rings.map(r => r.map(p => [p[0] / C, p[1] / C]));
    for (let j = 0; j < GH; j++) {
      const y = j + .5, xs = [];
      for (const r of R) for (let i = 0, k = r.length - 1; i < r.length; k = i++) { const a = r[i], b = r[k]; if ((a[1] <= y) !== (b[1] <= y)) xs.push(a[0] + (y - a[1]) * (b[0] - a[0]) / (b[1] - a[1])); }
      xs.sort((a, b) => a - b);
      for (let q = 0; q + 1 < xs.length; q += 2) for (let x = Math.max(0, Math.ceil(xs[q] - .5)); x < Math.min(GW, xs[q + 1] - .5 + 1e-9); x++) m[j * GW + x] ^= 1;
    }
    return m;
  };
  const win = (m, r, all) => {   // 정사각 창 침식/팽창 (분리형 슬라이딩 합)
    const w = 2 * r + 1, tmp = new Uint8Array(N), out = mk();
    for (let j = 0; j < GH; j++) { let s = 0; const o = j * GW; for (let i = -r; i <= r; i++) s += (i >= 0 && i < GW) ? m[o + i] : 0; for (let i = 0; i < GW; i++) { tmp[o + i] = all ? (s === w ? 1 : 0) : (s > 0 ? 1 : 0); const a = i + r + 1, b = i - r; s += (a < GW ? m[o + a] : 0) - (b >= 0 ? m[o + b] : 0); } }
    for (let i = 0; i < GW; i++) { let s = 0; for (let j = -r; j <= r; j++) s += (j >= 0 && j < GH) ? tmp[j * GW + i] : 0; for (let j = 0; j < GH; j++) { out[j * GW + i] = all ? (s === w ? 1 : 0) : (s > 0 ? 1 : 0); const a = j + r + 1, b = j - r; s += (a < GH ? tmp[a * GW + i] : 0) - (b >= 0 ? tmp[b * GW + i] : 0); } }
    return out;
  };
  const erode = (m, r) => win(m, r, true), dilate = (m, r) => win(m, r, false);
  const comps = (m, fn) => {
    const seen = new Uint8Array(N), st = new Int32Array(N);
    for (let s = 0; s < N; s++) {
      if (!m[s] || seen[s]) continue;
      let sp = 0, n = 0, x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1; const list = [];
      st[sp++] = s; seen[s] = 1;
      while (sp) {
        const k = st[--sp], i = k % GW, j = (k / GW) | 0; list.push(k); n++;
        if (i < x0) x0 = i; if (i > x1) x1 = i; if (j < y0) y0 = j; if (j > y1) y1 = j;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; const a = i + dx, b = j + dy; if (a < 0 || b < 0 || a >= GW || b >= GH) continue; const q = b * GW + a; if (m[q] && !seen[q]) { seen[q] = 1; st[sp++] = q; } }
      }
      fn(list, n, [x0, y0, x1, y1]);
    }
  };
  const vectorize = m => {   // 칸 경계 → 닫힌 고리
    const next = new Map(), W1 = GW + 1, add = (a, b) => { let l = next.get(a); if (!l) next.set(a, l = []); l.push(b); };
    for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
      if (!m[j * GW + i]) continue;
      if (j === 0 || !m[(j - 1) * GW + i]) add(j * W1 + i, j * W1 + i + 1);
      if (i === GW - 1 || !m[j * GW + i + 1]) add(j * W1 + i + 1, (j + 1) * W1 + i + 1);
      if (j === GH - 1 || !m[(j + 1) * GW + i]) add((j + 1) * W1 + i + 1, (j + 1) * W1 + i);
      if (i === 0 || !m[j * GW + i - 1]) add((j + 1) * W1 + i, j * W1 + i);
    }
    const rings = [];
    for (const s0 of next.keys()) {
      while (next.get(s0) && next.get(s0).length) {
        let cur = s0; const ring = [];
        for (; ;) { const l = next.get(cur); if (!l || !l.length) break; const nx = l.pop(); ring.push(cur); cur = nx; if (cur === s0) break; }
        if (ring.length >= 4) rings.push(ring.map(v => [(v % W1) * C, ((v / W1) | 0) * C]));
      }
    }
    return rings;
  };
  const rdp = (p, tol) => {
    if (p.length < 3) return p;
    const n = p.length; let b = 0, dm = -1;
    for (let i = 1; i < n; i++) { const d = Math.hypot(p[i][0] - p[0][0], p[i][1] - p[0][1]); if (d > dm) { dm = d; b = i; } }
    const f = (s, e) => {
      if (e <= s + 1) return []; let mi = -1, md = 0; const A = p[s], B = p[e], dx = B[0] - A[0], dy = B[1] - A[1], L = Math.hypot(dx, dy) || 1e-9;
      for (let i = s + 1; i < e; i++) { const d = Math.abs((p[i][0] - A[0]) * dy - (p[i][1] - A[1]) * dx) / L; if (d > md) { md = d; mi = i; } }
      return md > tol ? [...f(s, mi), mi, ...f(mi, e)] : [];
    };
    return [...new Set([0, ...f(0, b), b, ...f(b, n - 1), n - 1])].map(i => p[i]);
  };
  const bbp = r => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of r) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } return [x0, y0, x1, y1]; };
  const closeR = p => (p[0][0] !== p.at(-1)[0] || p[0][1] !== p.at(-1)[1]) ? [...p, p[0]] : p;

  // 판 위 좌표로: 컷 고리, 각인선, 번호선
  const cutRings = [], eng = [], lab = [];
  for (const e of sheet.items) {
    const T = xfItem(e), it = e.it;
    for (const p of cutPolysOf(it, kerf)) for (const r of p) cutRings.push(closeR(r.map(T)));
    for (const l of it.engrave || []) eng.push(l.map(T));
    if (!S.labelCut) for (const l of it.labels || []) lab.push(l.map(T));
  }
  const region = evenodd(cutRings);
  const bandM = mk(); stampLines(bandM, cutRings, cells(.2));            // 컷선에서 0.2mm 이내는 비움
  const raw = mk(); stampLines(raw, eng, Math.max(1, Math.round(Math.min(Math.max(.1, +S.engW || .3), 1) / 2 / C)));
  let Cm = erode(dilate(raw, cells(1)), cells(1));                          // 겹친 줄무늬 틈 메우기
  const fat = dilate(erode(Cm, cells(.5)), cells(.5));                      // 두꺼운 면(도로)만 남김
  const thinAll = mk(); for (let k = 0; k < N; k++) thinAll[k] = Cm[k] && !fat[k] ? 1 : 0;
  const fatTouch = dilate(fat, cells(.4)), keep = mk();
  comps(thinAll, (list, n, b) => {                                            // 면에 붙은 짧은 삐죽 조각은 삭제, 떨어진 가는 선은 유지
    let touch = false; for (const k of list) if (fatTouch[k]) { touch = true; break; }
    const big = Math.max(b[2] - b[0], b[3] - b[1]) * C;
    if (touch && big < 8 && n * C * C < 6) return; for (const k of list) keep[k] = 1;
  });
  const M = mk(); for (let k = 0; k < N; k++) M[k] = (fat[k] || keep[k]) && region[k] && !bandM[k] ? 1 : 0;
  comps(M, (list, n) => { if (n * C * C < .3) for (const k of list) M[k] = 0; });   // 0.3mm² 미만 부스러기 삭제

  // 번호: 지우지 않고, 겹치면 가까운 빈자리로
  const grp = lab.map((_, i) => i), fd = i => grp[i] === i ? i : (grp[i] = fd(grp[i])), bbs = lab.map(bbp);
  for (let i = 0; i < lab.length; i++) for (let j = i + 1; j < lab.length; j++) { const a = bbs[i], b = bbs[j]; if (a[0] - .9 <= b[2] && b[0] - .9 <= a[2] && a[1] - .9 <= b[3] && b[1] - .9 <= a[3]) grp[fd(i)] = fd(j); }
  const groups = {}; lab.forEach((l, i) => (groups[fd(i)] = groups[fd(i)] || []).push(l));
  const labM = mk();
  if (lab.length) {
    const Md = dilate(M, cells(.3)), blk = new Int32Array((GW + 1) * (GH + 1));
    for (let j = 0; j < GH; j++) { let row = 0; for (let i = 0; i < GW; i++) { const k = j * GW + i; row += (region[k] && !bandM[k] && !Md[k]) ? 0 : 1; blk[(j + 1) * (GW + 1) + i + 1] = blk[j * (GW + 1) + i + 1] + row; } }
    const free = (x0, y0, x1, y1) => { const i0 = Math.floor(x0 / C), j0 = Math.floor(y0 / C), i1 = Math.ceil(x1 / C), j1 = Math.ceil(y1 / C); if (i0 < 0 || j0 < 0 || i1 > GW || j1 > GH) return false; return blk[j1 * (GW + 1) + i1] - blk[j0 * (GW + 1) + i1] - blk[j1 * (GW + 1) + i0] + blk[j0 * (GW + 1) + i0] === 0; };
    const out = [];
    for (const g of Object.values(groups)) {
      const B = g.map(bbp).reduce((a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]), pad = .45, test = (dx, dy) => free(B[0] + dx - pad, B[1] + dy - pad, B[2] + dx + pad, B[3] + dy + pad);
      let off = [0, 0];
      if (!test(0, 0)) { let best = null; for (let dy = -25; dy <= 25; dy += .5) for (let dx = -25; dx <= 25; dx += .5) { const d = dx * dx + dy * dy; if (best && d >= best.d) continue; if (test(dx, dy)) best = { d, dx, dy }; } if (best) off = [best.dx, best.dy]; }
      for (const l of g) out.push(l.map(p => [p[0] + off[0], p[1] + off[1]]));
    }
    stampLines(labM, out, 1);
  }
  const F = mk();
  if (mode === 'outline') { const inner = erode(M, cells(.3)); for (let k = 0; k < N; k++) F[k] = M[k] && !inner[k] ? 1 : 0; }   // 면의 가장자리 0.3mm 띠만
  else F.set(M);
  for (let k = 0; k < N; k++) if (labM[k]) F[k] = 1;
  const rings = [];
  for (const r of vectorize(F)) { const s = rdp([...r, r[0]], .05); if (s.length >= 4) rings.push(s.slice(0, -1)); }
  return rings;
}
function scanOf(sheet, W, H, kerf, mode) {   // 판마다 한 번만 계산 (다시 받을 때는 그대로)
  const key = [mode, kerf, W, H, S.engW, !!S.labelCut, sheet.items.length, sheet.items.map(e => e.X.toFixed(1) + e.Y.toFixed(1) + (e.r || 0) + e.it.engrave.length + (e.it.labels || []).length).join('|')].join('~');
  if (sheet._scan && sheet._scan.key === key) return sheet._scan.rings;
  let rings = null; try { rings = scanEngraveRings(sheet, W, H, kerf, mode); } catch (err) { console.warn('scan engrave failed', err); }
  sheet._scan = { key, rings }; return rings;
}

/* ── 판당 예상 시간 (컷 + 각인) ──
   컷 = 컷 길이 ÷ 커팅 속도. 각인(스캔) = 스캔 줄마다 헤드가 지나가는 거리 ÷ 스캔 속도 (빈 곳 건너뛰기를 켜면 새기는 구간만) */
const LASER_PRESETS = {
  none: { name: '직접 설정' },
  yu: { name: '영남대 레이저커팅기', scanSpeed: 300, scanGap: .1, power: 10, hint: '파란 레이어 = 스캔(300mm/s · 파워 10% · 간격 0.1mm)으로 고정, 빨강 = 컷. 그래서 각인을 닫힌 도형(스캔 테두리)으로 내보내요. 레이저 프로그램의 레이어 파라미터에서 <b>Enable blank</b>를 체크해야 아래 시간대로 끝나요 (안 하면 빈 곳까지 훑어서 몇 배 오래 걸려요).' }
};
function scanSeconds(rings, speed, gap, blank) {
  const R = rings.map(r => r.map(p => [p[0] / gap, p[1] / gap])); let minY = 1e9, maxY = -1e9;
  for (const r of R) for (const p of r) { if (p[1] < minY) minY = p[1]; if (p[1] > maxY) maxY = p[1]; }
  let rows = 0, span = 0, seg = 0;
  for (let j = Math.floor(minY); j <= Math.ceil(maxY); j++) {
    const y = j + .5, xs = [];
    for (const r of R) for (let i = 0, k = r.length - 1; i < r.length; k = i++) { const a = r[i], b = r[k]; if ((a[1] <= y) !== (b[1] <= y)) xs.push(a[0] + (y - a[1]) * (b[0] - a[0]) / (b[1] - a[1])); }
    if (xs.length < 2) continue; xs.sort((a, b) => a - b); rows++; span += (xs.at(-1) - xs[0]) * gap;
    for (let q = 0; q + 1 < xs.length; q += 2) seg += (xs[q + 1] - xs[q]) * gap;
  }
  return blank ? seg / speed * 1.3 + rows * .02 : span / speed * 1.3;
}
function sheetTime(sheet, W, H, kerf) {
  let cutLen = 0;
  for (const e of sheet.items) for (const p of cutPolysOf(e.it, kerf)) for (const r of p) for (let i = 1; i < r.length; i++) cutLen += Math.hypot(r[i][0] - r[i - 1][0], r[i][1] - r[i - 1][1]);
  const cutSec = cutLen / Math.max(1, +(document.getElementById('speed') || {}).value || 20), P = LASER_PRESETS[S.laserPreset] || LASER_PRESETS.none;
  let engSec = 0;
  if (P.scanSpeed) {   // 스캔 고정 레이저: 정리된 각인 도형으로 계산 (견적용이라 거친 격자)
    const mode = S.engMode !== 'line' ? S.engMode : 'outline', key = [mode, kerf, W, H, S.engW, !!S.labelCut, sheet.items.length].join('~');
    if (!sheet._scanEst || sheet._scanEst.key !== key) { let rings = []; try { rings = scanEngraveRings(sheet, W, H, kerf, mode, .2); } catch (e) { } sheet._scanEst = { key, rings }; }
    engSec = scanSeconds(sheet._scanEst.rings, P.scanSpeed, P.scanGap, S.laserBlank !== false);
  } else {   // 선 각인: 선 길이 ÷ 각인 속도(300mm/s 가정)
    let len = 0; for (const e of sheet.items) for (const k of ['engrave', 'labels']) for (const l of e.it[k] || []) for (let i = 1; i < l.length; i++) len += Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]);
    engSec = len / 300 * 1.3;
  }
  return { cutSec, engSec, cutLen };
}
const fmtSec = s => s < 60 ? '1분 미만' : s < 3600 ? Math.round(s / 60) + '분' : (s / 3600).toFixed(1) + '시간';
function fillSheetTimes(M) {
  const tok = S._stTok = (S._stTok || 0) + 1, L = M && M.laser; if (!L || L.pending) return;
  const st = M.st, kerf = settings().kerf, list = L.sheets; let tot = 0, cutTot = 0, done = 0;
  const stat = document.getElementById('statTime');
  list.forEach((s, i) => { const el = document.querySelector('[data-stime="' + i + '"]'); if (el) el.textContent = '⏱ 계산 중…'; });
  let i = 0;
  const step = () => {
    if (tok !== S._stTok) return;
    if (i >= list.length) { if (stat) stat.innerHTML = fmtSec(tot) + (LASER_PRESETS[S.laserPreset].scanSpeed ? '<small> 컷 ' + fmtSec(cutTot) + ' + 각인 ' + fmtSec(tot - cutTot) + '</small>' : ''); return; }
    const s = list[i], el = document.querySelector('[data-stime="' + i + '"]');
    try { const t = sheetTime(s, s.bw || st.bedW, s.bh || st.bedH, kerf); tot += t.cutSec + t.engSec; cutTot += t.cutSec; if (el) el.textContent = '⏱ 약 ' + fmtSec(t.cutSec + t.engSec) + ' (컷 ' + fmtSec(t.cutSec) + ' · 각인 ' + fmtSec(t.engSec) + ')'; } catch (e) { if (el) el.textContent = ''; }
    i++; setTimeout(step, 0);
  };
  setTimeout(step, 30);
}
function clippedOf(it, kerf, key) {   // 조각마다 한 번만 계산해 두고 다시 써요
  const src = it[key] || [], c = it['_clip_' + key];
  if (c && c.src === src && c.n === src.length && c.kerf === kerf && c.polys === it.polys) return c.lines;
  let lines;
  try { lines = clipLinesToRegion(src, cutPolysOf(it, kerf)); } catch (e) { lines = src; }
  it['_clip_' + key] = { src, n: src.length, kerf, polys: it.polys, lines };
  return lines;
}

/* ── SVG / DXF 내보내기 (각인 → 번호 → 안쪽 자르기 → 바깥 자르기 순서) ── */
function sheetSVG(sheet, W, H, forScreen, kerf = 0) {
  const ve = forScreen ? ' vector-effect="non-scaling-stroke"' : '';
  let eng = '', lab = '', cin = '', cout = '', fill = '';
  for (const e of sheet.items) {
    const T = xfItem(e), it = e.it, map = r => r.map(T);
    for (const l of clippedOf(it, kerf, 'engrave')) eng += `<path d="${pathD(map(l), false)}"${ve}/>`;
    for (const l of clippedOf(it, kerf, 'labels')) lab += `<path d="${pathD(map(l), false)}"${ve}/>`;
    const cp = cutPolysOf(it, kerf);
    for (const p of cp) p.forEach((r, i) => { const d = `<path d="${pathD(map(r), true)}"${ve}/>`; if (i) cin += d; else cout += d; });
    if (forScreen) for (const p of it.polys) fill += `<path d="${p.map(r => pathD(map(r), true)).join('')}"/>`;
  }
  const sw = forScreen ? 1 : 0.1, bg = forScreen ? (sheet.group === 'mass' ? '#eef0ee' : '#ead9c2') : null;
  let off = '';
  if (forScreen && sheet.trim) { const t = sheet.trim, x = t.axis === 'x' ? t.cut : 0, y = t.axis === 'y' ? t.cut : 0;
    off = `<g class="offcut"><rect x="${x}" y="${y}" width="${t.w}" height="${t.h}" fill="url(#offHatch)"/><path d="${t.axis === 'y' ? `M0 ${y}H${W}` : `M${x} 0V${H}`}" stroke="#1c2d36" stroke-width="1.2" stroke-dasharray="6 4" vector-effect="non-scaling-stroke" fill="none"/><text x="${x + t.w / 2}" y="${y + t.h / 2}" text-anchor="middle" dominant-baseline="middle" font-size="${Math.max(10, Math.min(t.w, t.h) / 7)}" fill="#1c2d36" opacity=".55" font-family="Pretendard, sans-serif">남는 자투리 ${t.w.toFixed(0)}×${t.h.toFixed(0)}</text></g>`; }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}mm" height="${H}mm" viewBox="0 0 ${W} ${H}">` +
    (forScreen ? `<defs><pattern id="offHatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="8" height="8" fill="#f6f1e8"/><path d="M0 0V8" stroke="#cdbfa8" stroke-width="2"/></pattern></defs><rect width="${W}" height="${H}" fill="${bg}"/>${off}<g fill="${sheet.group === 'mass' ? 'rgba(255,255,255,.75)' : 'rgba(255,248,238,.55)'}" fill-rule="evenodd">${fill}</g>` : '') +
    `<g id="1_engrave" fill="none" stroke="#0000ff" stroke-width="${sw * (forScreen ? .7 : 1)}">${eng}</g>` +
    `<g id="2_labels" fill="none" stroke="${S.labelCut ? '#ff0000' : '#0000ff'}" stroke-width="${sw * (forScreen ? .6 : 1)}" stroke-linecap="round">${lab}</g>` +
    `<g id="3_cut_inner" fill="none" stroke="#ff0000" stroke-width="${sw}">${cin}</g>` +
    `<g id="4_cut_outer" fill="none" stroke="#ff0000" stroke-width="${sw}">${cout}</g></svg>`;
}
function dxfSheet(out, sheet, ox, oy, W, H, kerf, outline) {
  if (outline) dxfPoly(out, 'SHEET', [[0, 0], [W, 0], [W, H], [0, H]], true, ox, oy, H);
  if (sheet.trim) { const t = sheet.trim; dxfPoly(out, 'OFFCUT', t.axis === 'y' ? [[0, t.cut], [W, t.cut]] : [[t.cut, 0], [t.cut, H]], false, ox, oy, H); }
  const items = sheet.items.map(e => ({ e, T: xfItem(e) }));
  const scan = S.engMode && S.engMode !== 'line' ? scanOf(sheet, W, H, kerf, S.engMode) : null;   // 스캔용: 정리된 닫힌 도형 (번호 포함)
  if (scan) for (const r of scan) dxfPoly(out, 'ENGRAVE', r, true, ox, oy, H);
  else for (const { e, T } of items) for (const l of clippedOf(e.it, kerf, 'engrave')) dxfPoly(out, 'ENGRAVE', l.map(T), false, ox, oy, H);
  if (!scan || S.labelCut) for (const { e, T } of items) for (const l of clippedOf(e.it, kerf, 'labels')) dxfPoly(out, S.labelCut ? 'CUT' : 'LABEL', l.map(T), false, ox, oy, H);
  for (const { e, T } of items) for (const p of cutPolysOf(e.it, kerf)) p.forEach((r, i) => { if (i) dxfPoly(out, 'CUT', r.map(T), true, ox, oy, H); });
  for (const { e, T } of items) for (const p of cutPolysOf(e.it, kerf)) dxfPoly(out, 'CUT', p[0].map(T), true, ox, oy, H);
}

/* ── 블록 재료(아이소핑크 등)·폼보드용 1:1 재단 도안 (종이 A4 가로) ── */
async function massTemplates(M, MASS) {
  const { st } = M, items = [], list = [];
  for (const b of M.bld) {
    if (b.model) continue;
    if (ringArea(b.pts) < 1) continue;
    const F = massForm(b, st, S.lod);
    const parts = F.tiers.map((t, i) => ({ ring: t.ring, hmm: t.z1 - t.z0 + (i === 0 ? (b.sink || 0) : 0) + (i === 0 && F.roof ? (F.roof.z1 - F.roof.z0) : 0), tag: F.tiers.length > 1 ? `-${i + 1}` : '', roof: i === 0 && F.roof ? F.roof.type : '' }));
    if (F.core) parts.push({ ring: F.core.ring, hmm: F.core.z1 - F.core.z0, tag: '-R', roof: '' });
    for (const pt of parts) {
      const ring = pt.ring, xs = ring.map(p => p[0]), ys = ring.map(p => p[1]), mx = Math.min(...xs), my = Math.min(...ys);
      const pr = ring.map(([x, y]) => [x - mx, y - my]), hmm = pt.hmm;
      const cnt = MASS.how === 'block' ? Math.max(1, Math.ceil(hmm / MASS.t - .02)) : Math.max(1, Math.round(hmm / MASS.t));
      list.push({ n: b.n, hmm, cnt });
      const it = { polys: [[pr.concat([pr[0]])]], engrave: [], labels: [], texts: [], bx: 0, by: 0, bw: Math.max(...xs) - mx, bh: Math.max(...ys) - my, n: b.n + pt.tag, hmm, cnt, roof: pt.roof };
      if (!placeLabelPoly(it, `B${b.n}${pt.tag}`, 2.2)) it.noLabel = true;
      items.push(it);
    }
  }
  if (!items.length) return null;
  const sheets = await nestPieces(items, 297, 210, 10, 4, null, { fine: 300 });
  return { sheets, list, W: 297, H: 210 };
}
function templateSVG(t, i, MASS, st) {
  const sh = t.sheets[i]; let lines = '', txt = '';
  for (const e of sh.items) {
    const T = xfItem(e), it = e.it;
    lines += `<path d="${pathD(it.polys[0][0].map(T), true)}"/>`;
    for (const l of it.labels) lines += `<path d="${pathD(l.map(T), false)}" stroke-width=".25"/>`;
    const [x, y] = T([it.bw / 2, it.bh]);
    txt += `<text x="${f2(x)}" y="${f2(y + 3.6)}" text-anchor="middle">B${it.n} 높이 ${it.hmm.toFixed(1)}mm${it.cnt > 1 ? ` (${MASS.t}mm × ${it.cnt}장)` : ''}${it.roof ? ' · ' + (it.roof === 'hip' ? '모임' : '박공') + '지붕은 깎아서' : ''}</text>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="297mm" height="210mm" viewBox="0 0 297 210">` +
    `<rect width="297" height="210" fill="#fff"/><g fill="none" stroke="#111" stroke-width=".3">${lines}</g>` +
    `<g font-family="Pretendard, Malgun Gothic, sans-serif" font-size="2.6" fill="#333">${txt}</g>` +
    `<g font-family="Pretendard, Malgun Gothic, sans-serif" font-size="3" fill="#111"><text x="10" y="6.5">매스 재단 도안 ${i + 1}/${t.sheets.length} · 1:${st.scale} · ${MASS.name} · 100% 크기로 인쇄</text></g>` +
    `<g stroke="#111" stroke-width=".3"><path d="M247 203h40M247 201v4M287 201v4"/></g><text x="267" y="200" font-size="2.6" text-anchor="middle" font-family="sans-serif">40mm (인쇄 확인용)</text></svg>`;
}

/* ── 재료비 견적 ── */
function priceOf(id, def) { const ov = +fabStore.get('smm_price_' + id, 0); return ov > 0 ? { v: ov, own: true } : { v: def, own: false }; }
function massVolume(M) { let v = 0; for (const b of M.bld) v += ringArea(b.pts) * (b.h * 1000 / M.st.scale + (b.sink || 0)); return v; } // mm³
// 줄 = { id, what, qty, qtyTxt, base(기준 단가), baseTxt(기준 크기), unit(실제 단가), src }
function fabCost(M) {
  const st = M.st, L = M.laser, lines = [];
  if (L && L.tSheets.length) {
    const ref = FAB_SHEET_PRICE.find(p => st.matName.startsWith(p.key)) || { key: st.matName, w: 600, h: 400, won: 5000, src: '추정' };
    const p = priceOf(ref.key, ref.won);
    const grp = new Map(); L.tSheets.forEach(x => { const k = bedKey(st, x); grp.set(k, (grp.get(k) || 0) + 1); });
    for (const [k, n] of grp) { const [bw, bh] = k.split('x').map(Number); lines.push({ id: ref.key, what: '대지 · ' + st.matName + (grp.size > 1 ? ' · ' + bw + '×' + bh : ''), qty: n, qtyTxt: n + '장', base: p.v, baseTxt: ref.w + '×' + ref.h, unit: p.v * bw * bh / (ref.w * ref.h), src: p.own ? '직접 입력' : ref.src }); }
  }
  const MS = massMat(st.massMat), nb = M.bld.filter(b => !b.model).length;
  if (MS.how === 'stack' && L && L.mSheets.length) {
    const p = priceOf(MS.id, MS.price.won);
    lines.push({ id: MS.id, what: '매스 · ' + MS.name, qty: L.mSheets.length, qtyTxt: L.mSheets.length + '장', base: p.v, baseTxt: MS.price.w + '×' + MS.price.h, unit: p.v * st.bedW * st.bedH / (MS.price.w * MS.price.h), src: p.own ? '직접 입력' : MS.price.src });
  } else if (MS.how === 'block' && nb) {
    const p = priceOf(MS.id, MS.price.won), n = Math.max(1, Math.ceil(massVolume(M) / (MS.price.w * MS.price.h * MS.t) / .55));
    lines.push({ id: MS.id, what: '매스 · ' + MS.name, qty: n, qtyTxt: n + '장', base: p.v, baseTxt: MS.price.w + '×' + MS.price.h + '×' + MS.t + 'T', unit: p.v, src: p.own ? '직접 입력' : MS.price.src });
  }
  if ((MS.how === 'print' && M.bld.length) || M.bld.some(b => b.model)) {
    const vol = MS.how === 'print' ? massVolume(M) : M.bld.filter(b => b.model).reduce((s, b) => s + ringArea(b.pts) * (b.hModel || b.h) * 1000 / st.scale, 0);
    const g = Math.max(1, Math.round(vol / 1000 * 1.24 * .35)), pr = FAB_MASS.find(m => m.id === 'print'), p = priceOf('print', pr.price.perKg);
    lines.push({ id: 'print', what: '매스 · PLA 필라멘트', qty: g, qtyTxt: g + 'g', base: p.v, baseTxt: '1kg', unit: p.v / 1000, src: p.own ? '직접 입력' : pr.price.src + ' · 채움 약 35%' });
  }
  const rate = +fabStore.get('smm_laser_rate', 0), mins = L ? L.cutLen / st.speed / 60 : 0;
  if (rate > 0 && mins) lines.push({ id: 'laser', what: '레이저 이용료', qty: Math.ceil(mins), qtyTxt: Math.ceil(mins) + '분', unit: rate, src: '직접 입력', fixed: true });
  return { lines, total: lines.reduce((s, l) => s + l.qty * l.unit, 0), mins, rate };
}
// 쿠팡 검색 주소: 재료 이름 + 크기로 찾기 (주문은 쿠팡에서 직접)
function coupangURL(l) {
  const mat = String(l.what).replace(/^.*·\s*/, '').replace(/(\d)\s*mm\b/i, '$1T').trim();
  const sz = l.id === 'print' ? '' : String(l.baseTxt || '').replace(/×/g, 'x');
  const q = l.id === 'print' ? 'PLA 필라멘트 1.75mm 1kg' : (mat + ' ' + sz).trim();
  return 'https://www.coupang.com/np/search?q=' + encodeURIComponent(q);
}
function costHTML(M, compact) {
  const C = fabCost(M);
  if (!C.lines.length) return '';
  if (compact) return `<div class="ih"><svg class="i"><use href="#i-file"/></svg>예상 재료비<span class="tag">대략</span></div>
    <div class="cost-total">${wonFmt(C.total)}</div>
    <div class="cost-mini">${C.lines.map(l => `<div><span>${l.what}</span><b>${l.qtyTxt}</b></div>`).join('')}</div>
    ${C.lines.some(l => !l.fixed) ? `<a class="cp-btn" href="${coupangURL(C.lines.find(l => !l.fixed))}" target="_blank" rel="noopener">쿠팡에서 재료 찾기 ↗</a>` : ''}
    <div class="hint">온라인몰 시세로 낸 대략값이에요. 단가는 오른쪽 표에서 고칠 수 있어요.</div>`;
  return `<div class="costcard"><div class="cc-head"><a class="cc-total" ${C.lines.some(l => !l.fixed) ? `href="${coupangURL(C.lines.find(l => !l.fixed))}" target="_blank" rel="noopener" title="누르면 쿠팡에서 이 재료를 검색해요"` : ''}><small>예상 재료비 · 대략 · 눌러서 쿠팡에서 찾기 ↗</small><b>${wonFmt(C.total)}</b></a>
      <label class="cc-rate">레이저 이용료<span class="unit"><input id="laserRate" type="number" min="0" step="100" value="${C.rate || ''}" placeholder="0"><span>원/분</span></span></label></div>
    <table class="cc"><tr><th>항목</th><th>수량</th><th>기준 단가</th><th>금액</th></tr>
    ${C.lines.map(l => `<tr><td>${l.what}<small class="src">${l.src}</small>${l.fixed ? '' : `<a class="cp-link" href="${coupangURL(l)}" target="_blank" rel="noopener">쿠팡에서 찾기 ↗</a>`}</td><td>${l.qtyTxt}</td>
      <td>${l.fixed ? wonFmt(l.unit) + '/분' : `<span class="pinw"><input class="pin" data-pid="${l.id}" type="number" min="0" step="100" value="${Math.round(l.base)}" aria-label="${l.what} 단가"><small>/${l.baseTxt}</small></span>`}</td>
      <td><b>${wonFmt(l.qty * l.unit)}</b></td></tr>`).join('')}</table>
    <div class="hint">작업판이 기준 크기와 다르면 넓이 비율로 바꿔 계산해요. 배송비는 빠져 있고, 10장 이상 묶음으로 사면 보통 장당 값이 내려가요.</div></div>`;
}
/* ── 제작 파일 화면 ── */
function renderSheets(M) {
  const { st, laser, N, I } = M;
  const box = $('sheets');
  const mins = laser.cutLen / st.speed / 60;
  const tS = laser.tSheets, mS = laser.mSheets, MS = laser.MASS;
  const usedA = tS.reduce((s, x) => s + x.area, 0), allA = tS.reduce((s, x) => s + (x.bw || st.bedW) * (x.bh || st.bedH), 0), useAll = tS.length ? usedA / allA : 0;
  const bedOfS = x => [x.bw || st.bedW, x.bh || st.bedH];
  const mixed = new Set(tS.map(x => bedKey(st, x))).size > 1;
  const last = tS.at(-1);
  const warns = [];
  if (N > 40) warns.push(`층이 ${N + 1}장으로 많아요. 등고 정리를 <b>단순</b>으로 하거나, 축척을 줄이거나, 두꺼운 판을 써 보세요.`);
  if (N === 0) warns.push('대상지가 거의 평지라서 등고선 층이 없어요. 수직 과장을 높여 보세요.');
  if (laser.bldPieces.length >= 3000) warns.push('매스 판이 너무 많아서 3000장에서 멈췄어요. 매스는 3D 프린트나 아이소핑크를 추천해요.');
  if (laser.sheets.some(s => s.items.some(x => x.it.oversize))) warns.push('작업판보다 큰 조각이 있어요. 작업판 크기를 키우거나 범위를 줄여 주세요.');
  const noLabel = laser.pieces.filter(p => p.noLabel).length;
  if (noLabel) warns.push(`${noLabel}개 조각은 너무 작아서 번호를 못 새겼어요. 아래 쌓는 순서표를 보고 맞춰 주세요.`);
  if (last && last.trim) warns.push(`마지막 판(대지 ${tS.length})은 조각을 한쪽으로 몰아서 <b>${last.trim.w.toFixed(0)}×${last.trim.h.toFixed(0)}mm 자투리</b>가 통째로 남아요. 점선을 따라 먼저 잘라 두면 다음 작업에 다시 쓸 수 있어요.`);
  else if (last && tS.length > 1 && last.use < .22) warns.push(`마지막 판은 ${(last.use * 100).toFixed(0)}%만 써요. 작업판을 한 단계 큰 것으로 바꾸거나, 등고 정리를 <b>단순</b>으로 하면 한 장 줄어들 수 있어요.`);

  const fmtMin = m => m < 60 ? m.toFixed(0) + '분' : (m / 60).toFixed(1) + '시간';
  let html = `<div class="toolbar"><h3>제작 파일</h3>
    <button class="btn pri" id="dlDxfAll"><svg class="i"><use href="#i-down"/></svg>대지 판 DXF</button>
    <button class="btn" id="dlAll"><svg class="i"><use href="#i-down"/></svg>판별 SVG</button>
    <button class="btn" id="dlAsm"><svg class="i"><use href="#i-file"/></svg>쌓는 순서표</button>
    <button class="btn" id="dlGuide" title="커팅한 뒤 어떻게 쌓고 끼우는지, 인쇄하거나 PDF로 저장하는 안내서"><svg class="i"><use href="#i-file"/></svg>조립 가이드</button>
    ${mS.length ? `<button class="btn" id="dlMassDxf"><svg class="i"><use href="#i-down"/></svg>매스 판 DXF</button>` : ''}
    ${M.templates ? `<button class="btn" id="dlMassTpl"><svg class="i"><use href="#i-down"/></svg>매스 재단 도안</button>` : ''}
    ${M.bld.length ? `<button class="btn" id="dlBldStl"><svg class="i"><use href="#i-cube"/></svg>매스 STL</button>` : ''}</div>
  <div class="fabtop">
    <div class="stats">
      <div class="stat"><div class="k">모형 크기</div><div class="v">${M.mw.toFixed(0)}×${M.mh.toFixed(0)}<small>mm</small></div></div>
      <div class="stat"><div class="k">대지 층 수</div><div class="v">${N + 1}<small>층</small></div></div>
      <div class="stat"><div class="k">완성 높이</div><div class="v">${((N + 1) * st.t).toFixed(0)}<small>mm</small></div></div>
      <div class="stat"><div class="k">등고 간격</div><div class="v">${I.toFixed(1)}<small>m</small></div></div>
      <div class="stat hl"><div class="k">대지 판</div><div class="v">${tS.length}<small>장</small></div></div>
      <div class="stat hl"><div class="k">판 사용률</div><div class="v">${(useAll * 100).toFixed(0)}<small>%</small></div></div>
      <div class="stat"><div class="k">자르는 길이</div><div class="v">${(laser.cutLen / 1000).toFixed(1)}<small>m</small></div></div>
      <div class="stat"><div class="k">예상 작업 시간</div><div class="v" id="statTime">${fmtMin(mins)}</div></div>
    </div>
    <div id="costMain">${costHTML(M)}</div>
  </div>`;
  html += warns.map(w => `<div class="warnbox"><svg class="i"><use href="#i-warn"/></svg><span>${w}</span></div>`).join('');
  html += `<div class="legend">
    <span><i style="background:var(--cut)"></i>자르기 <code>CUT</code> 안쪽 구멍 먼저, 바깥선 나중</span>
    <span><i style="background:var(--eng)"></i>각인 <code>ENGRAVE</code> 윗층 자리·건물·도로</span>
    <span><i style="background:var(--eng);opacity:.6"></i>번호 <code>LABEL</code> 쌓는 순서</span>
    <span>커프 보정 <b id="kerfNote"></b></span></div>`;
  const sheetCard = (s, i, gi, label) => {
    const names = [...new Set(s.items.map(x => x.it.name || x.it.label))];
    return `<div class="sheet"><div class="head"><b>${label} ${gi + 1}</b><span class="stime" data-stime="${i}" style="font-size:11px;opacity:.85;margin:0 6px"></span><em class="use" style="--u:${(s.use * 100).toFixed(0)}%">${(s.use * 100).toFixed(0)}%</em>${s.trim ? `<em class="offtag">자투리 ${s.trim.w.toFixed(0)}×${s.trim.h.toFixed(0)}</em>` : ''}${label === '대지' ? `<button class="bedtag${mixed ? ' mix' : ''}" data-bedpick="${gi}" title="눌러서 이 판 크기를 바꿔요">${bedOfS(s).join('×')}<i>▾</i></button>` : ''}<span><button data-sheet="${i}">SVG</button> <button data-dxf="${i}">DXF</button></span></div>
      ${sheetSVG(s, ...bedOfS(s), true)}
      <div class="parts">${names.slice(0, 30).join(' ')}${names.length > 30 ? ` 외 ${names.length - 30}개` : ''}</div></div>`;
  };
  html += `<h4 class="sub">대지 판 <small>${st.matName} · ${tS.length}장${mixed ? ' · ' + [...new Set(tS.map(x => bedKey(st, x).replace('x', '×')))].join(' + ') : ''} · 숫자 = 쌓는 순서 · 판 크기 태그를 누르면 그 판만 다른 크기로 바꿔요</small></h4><div class="sheetgrid">${tS.map((s, gi) => sheetCard(s, gi, gi, '대지')).join('')}</div>`;
  if (mS.length) html += `<h4 class="sub">매스 판 <small>${MS.name} · ${mS.length}장 · B번호 = 건물</small></h4><div class="sheetgrid">${mS.map((s, gi) => sheetCard(s, tS.length + gi, gi, '매스')).join('')}</div>`;
  if (M.templates) html += `<h4 class="sub">매스 재단 도안 <small>${MS.name} · A4 ${M.templates.sheets.length}장 · 종이에 100%로 인쇄해 붙이고 자르기</small></h4>
    <div class="sheetgrid tpl">${M.templates.sheets.map((s, i) => `<div class="sheet"><div class="head"><b>도안 ${i + 1}</b><span><button data-tpl="${i}">SVG</button></span></div>${templateSVG(M.templates, i, MS, st)}</div>`).join('')}</div>`;

  // 쌓는 순서
  const where = new Map(), whereAll = new Map();
  laser.sheets.forEach((s, i) => s.items.forEach(x => { const p = x.it.parent || x.it; where.set(x.it, i + 1); if (!where.has(p)) where.set(p, i + 1); if (!whereAll.has(p)) whereAll.set(p, new Set()); whereAll.get(p).add(i + 1); }));
  html += `<div class="howto"><div class="order"><h4 class="sub">쌓는 순서 <small>판에 새긴 숫자대로 1번(바닥판)부터</small></h4><table class="asm"><tr><th>순서</th><th>조각</th><th>판</th><th>올라가는 매스</th></tr>`;
  for (let k = 0; k <= N; k++) {
    const ps = laser.pieces.filter(p => p.layer === k); if (!ps.length) continue;
    const bs = M.bld.filter(b => b.k === k);
    html += `<tr><td><span class="ord">${k + 1}</span></td><td>${ps.length}개${ps.some(p => p.split) ? ' <small>(네 쪽으로 나눔)</small>' : ''}${ps.some(p => p.tile) ? ` <small>(${[...new Set(ps.map(p => p.tile))].join(' ')})</small>` : ''}${ps.some(p => p.noLabel) ? ' <small>번호 없는 작은 조각 포함</small>' : ''}</td><td>${[...new Set(ps.flatMap(p => [...(whereAll.get(p) || [])]))].sort((a, b) => a - b).filter(n => n <= tS.length).join(', ')}</td><td>${bs.length ? bs.slice(0, 8).map(b => 'B' + b.n).join(' ') + (bs.length > 8 ? ` 외 ${bs.length - 8}` : '') : ''}</td></tr>`;
  }
  html += `</table></div><div class="tips"><h4 class="sub">효율적으로 뽑는 순서</h4><ol>
    <li><b>판 번호 순서대로</b> 잘라요. 파일 안에서도 각인 → 번호 → 안쪽 구멍 → 바깥선 순서라서 조각이 중간에 빠지지 않아요.</li>
    <li>작은 조각은 큰 조각의 빈틈과 구멍 안에 들어가 있어요. <b>판에서 뗄 때 숫자별로 바로 모아</b> 두면 잃어버리지 않아요.</li>
    <li>판이 휘면 초점이 어긋나요. 모서리를 마스킹테이프나 핀으로 고정하고, 첫 판은 시험 컷으로 출력 세기를 맞춰요.</li>
    <li>쌓을 때는 <b>1번부터</b>, 아래 판에 새겨진 파란 위치선에 다음 번호 조각을 맞춰 목공풀을 얇게 발라요.</li>
    <li>매스는 ${MS.how === 'none' ? '만들지 않아요.' : `<b>${MS.name}</b>로 따로 만들고, ${st.massFix === 'socket' ? `대지의 소켓 구멍(공차 ${st.tol}mm)에 끼워요. 풀 없이 빼고 끼울 수 있어서 대안 비교에 좋아요.` : '각인된 자리에 맞춰 붙여요.'}`}</li>
  </ol></div></div>`;
  html += siteExportHTML(M);
  box.innerHTML = html;
  bindSiteExport(M);
  fillSheetTimes(M);
  const kerf = () => settings().kerf;
  const showKerf = () => { const k = kerf(); $('kerfNote').textContent = k > 0 ? `${k}mm (받는 파일에만)` : '꺼짐'; };
  showKerf(); $('kerf').oninput = showKerf;
  const pre = (i) => i < tS.length ? 'site' : 'mass';
  const name = (i, ext) => `${pre(i)}_1-${st.scale}_${laser.sheets[i].t}mm_sheet${String((i < tS.length ? i : i - tS.length) + 1).padStart(2, '0')}.${ext}`;
  const svgOf = i => sheetSVG(laser.sheets[i], ...bedOfS(laser.sheets[i]), false, kerf());
  const dxfOf = i => { const [w, h] = bedOfS(laser.sheets[i]); return dxfDoc(out => dxfSheet(out, laser.sheets[i], 0, 0, w, h, kerf(), false), w, h); };
  box.querySelectorAll('button[data-sheet]').forEach(b => b.onclick = () => { const i = +b.dataset.sheet; download(name(i, 'svg'), svgOf(i), 'image/svg+xml'); });
  box.querySelectorAll('button[data-dxf]').forEach(b => b.onclick = () => { const i = +b.dataset.dxf; download(name(i, 'dxf'), dxfOf(i), 'application/dxf'); });
  box.querySelectorAll('button[data-tpl]').forEach(b => b.onclick = () => { const i = +b.dataset.tpl; download(`mass_template_${i + 1}.svg`, templateSVG(M.templates, i, MS, st), 'image/svg+xml'); });
  $('dlAll').onclick = async () => { for (let i = 0; i < laser.sheets.length; i++) { download(name(i, 'svg'), svgOf(i), 'image/svg+xml'); await sleep(350); } };
  const allDxf = (list, fname) => {
    const gapX = 30; let cx = 0; const xs = list.map(s => { const o = cx; cx += bedOfS(s)[0] + gapX; return o; }), maxH = Math.max(...list.map(s => bedOfS(s)[1]));
    const doc = dxfDoc(out => list.forEach((s, i) => {
      const [w, h] = bedOfS(s);
      dxfSheet(out, s, xs[i], 0, w, h, kerf(), true);
      out.push('0', 'TEXT', '8', 'SHEET', '10', String(xs[i]), '20', String(h + 8), '30', '0', '40', '10', '1', `SHEET ${i + 1}`);
    }), cx, maxH + 20);
    download(fname, doc, 'application/dxf');
  };
  $('dlDxfAll').onclick = () => allDxf(tS, `site_1-${st.scale}_${st.t}mm_all_sheets.dxf`);
  if ($('dlMassDxf')) $('dlMassDxf').onclick = () => allDxf(mS, `mass_1-${st.scale}_${MS.t}mm_all_sheets.dxf`);
  if ($('dlMassTpl')) $('dlMassTpl').onclick = async () => { for (let i = 0; i < M.templates.sheets.length; i++) { download(`mass_template_${i + 1}.svg`, templateSVG(M.templates, i, MS, st), 'image/svg+xml'); await sleep(300); } };
  if ($('dlBldStl')) $('dlBldStl').onclick = () => {
    const grp = new THREE.Group(); addBuildings3d(grp, M, () => 0, 0, true);
    download(`mass_1-${st.scale}_${M.bld.length}.stl`, stlFrom(grp, () => true), 'model/stl');
  };
  $('dlGuide').onclick = () => openAssemblyGuide(M);
  $('dlAsm').onclick = () => {
    let csv = '﻿순서,조각,구역,판번호,올라가는 매스\n';
    for (const p of laser.pieces) csv += `${p.order},${p.name},${p.tile || '전체'},${where.get(p)},${M.bld.filter(b => b.k === p.layer).map(b => 'B' + b.n).join(' ')}\n`;
    const seen = new Set();
    for (const p of laser.bldPieces) { if (seen.has(p.label)) continue; seen.add(p.label); csv += `매스,${p.label},${p.count}장 쌓기,${where.get(p)},\n`; }
    download('stacking_order.csv', csv, 'text/csv');
  };
  bindCost(M);
  bindBedPick(M);
}
function bindCost(M) {
  const refresh = () => { const c = $('costMain'); if (c) { c.innerHTML = costHTML(M); bindCost(M); } const sd = $('costSide'); if (sd) sd.innerHTML = costHTML(M, true); };
  document.querySelectorAll('#costMain input.pin').forEach(inp => inp.onchange = () => { fabStore.set('smm_price_' + inp.dataset.pid, Math.max(0, +inp.value || 0)); refresh(); });
  if ($('laserRate')) $('laserRate').onchange = () => { fabStore.set('smm_laser_rate', Math.max(0, +$('laserRate').value || 0)); refresh(); };
  const sd = $('costSide'); if (sd) sd.innerHTML = costHTML(M, true);
}
// 3D 프린트 모드: 견적은 PLA 기준
window.renderPrintPanel = (orig => function (M) { orig(M); const sd = $('costSide'); if (sd) sd.innerHTML = costHTML(M, true); })(window.renderPrintPanel);
// 3D 프린트 모드도 대지/매스 구분 · 선택 · 시점 유지
window.buildPrint = (orig => async function (M) {
  const keep = R && R.keepCam && R.frame ? { p: R.camera.position.clone(), t: R.controls.target.clone() } : null;
  await orig(M);
  if (M.print) M.print.group.traverse(o => { if (!o.userData.bld && (o.isMesh || o.isLineSegments)) { let p = o.parent, inB = false; while (p) { if (p.userData && p.userData.bld) inB = true; p = p.parent; } if (!inB) o.userData.terrain = true; } });
  if (keep) { R.camera.position.copy(keep.p); R.controls.target.copy(keep.t); R.dirty = true; }
  R.keepCam = false; fabAfter3d(M);
})(window.buildPrint);

/* ── 3D 미리보기: 대지 + 매스 (따로 보기 · 띄우기 · 선택) ── */
function render3dLaser(M) {
  const keep = R && R.keepCam && R.frame ? { p: R.camera.position.clone(), t: R.controls.target.clone() } : null;
  clear3d();
  const { st, laser, mw, mh } = M;
  const mat = new THREE.MeshStandardMaterial({ color: st.matColor, roughness: .85 });
  const matEdge = new THREE.LineBasicMaterial({ color: 0x6b4a2b, transparent: true, opacity: .32 });
  const g = new THREE.Group(); g.position.set(-mw / 2, 0, -mh / 2); g.userData.site = true;
  const layers = d3.range(M.N + 1).map(k => { const lg = new THREE.Group(); lg.position.y = k * st.t; g.add(lg); return lg; });
  for (const pc of laser.pieces) {
    const geo = new THREE.ExtrudeGeometry(pc.polys.map(shapeFrom), { depth: st.t, bevelEnabled: false, curveSegments: 1 });
    geo.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true;
    m.position.set(pc.ox, 0, pc.oy); m.userData.terrain = true;
    m.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo, 30), matEdge));
    layers[pc.layer].add(m);
  }
  const tmp = new THREE.Group();
  addBuildings3d(tmp, M, () => 0);
  [...tmp.children].forEach(m => { const k = m.userData.b.k ?? M.layerOf(m.userData.b.e); m.position.y = st.t; m.userData.baseY = m.position.y; layers[k].add(m); });
  if (M.roads.length) addRoads3d(M, layers, st.t);
  if (M.gone && M.gone.length) addGone3d(M, layers, st.t);
  R.root.add(g); R.siteGroup = g;
  R.layers = layers; R.t = st.t;
  $('stackR').max = M.N; $('stackR').value = M.N; $('expR').value = 0; applyStack();
  ['grpStack', 'grpExp', 'sepExp'].forEach(id => $(id).style.display = '');
  $('tool3d').style.display = '';
  frame3d(mw, mh, (M.N + 1) * st.t);
  if (keep) { R.camera.position.copy(keep.p); R.controls.target.copy(keep.t); R.dirty = true; }
  R.keepCam = false;
  $('ov3d').style.display = '';
  const MS = massMat(st.massMat);
  $('ov3d').innerHTML = `<b>레이저 적층</b> · ${st.matName} ${M.N + 1}층 · 높이 ${((M.N + 1) * st.t).toFixed(0)}mm<br>` +
    `<span>매스 ${M.bld.length}동 · ${MS.short}${st.massFix === 'socket' ? ` · 소켓 공차 ${st.tol}mm` : ''}</span><br>` +
    (() => { const q = roadModeTxt(M); return M.roads.length ? `<span>도로 ${q.edge ? `넓은 길 ${q.edge}개는 양쪽 경계선` : ''}${q.edge && q.one ? ' · ' : ''}${q.one ? `좁은 길 ${q.one}개는 한 줄` : ''}${q.skip ? ` · 작은 길 ${q.skip}개 생략` : ''}</span><br>` : ''; })() +
    `<span class="sub">클릭 선택 · 휠끌기 돌리기 · Ctrl+끌기 옮기기 · Del 지우기</span>`;
  fabAfter3d(M);
}
function addBuildings3d(g, M, zOf, sinkAdd = 0, forStl = false) {
  const { st } = M;
  if (!M.bld.length) return;
  const MS = massMat(st.massMat);
  const mat = new THREE.MeshStandardMaterial({ color: MS.how === 'none' ? 0xffffff : MS.color, roughness: .7, transparent: MS.how === 'none', opacity: MS.how === 'none' ? .35 : 1 });
  for (const b of M.bld) {
    const sink = (b.sink || 0) + sinkAdd;
    let m;
    if (b.model && S.models && S.models[b.model.id]) m = modelMesh(b, M, mat, sink);
    else {
      if (openRing(b.pts).length < 3 || ringArea(b.pts) < .3) continue;
      m = formMesh(massForm(b, st, S.lod), mat, sink);
    }
    if (forStl) m.position.y = sink; else m.position.y = zOf(b);
    m.userData.bld = true; m.userData.b = b; m.userData.key = b.key;
    g.add(m);
  }
}
// 올린 모델을 건물 자리에 맞춰 배치 (모델 원점: 바닥 가운데, Y 위)
function modelMesh(b, M, mat, sink) {
  const md = S.models[b.model.id], st = M.st, rot = b.model.rot || 0;
  const xs = b.pts.map(p => p[0]), ys = b.pts.map(p => p[1]);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  let k;
  if (b.model.fit === 'real') k = b.model.k * 1000 / st.scale;
  else {
    const fw = Math.max(...xs) - Math.min(...xs), fd = Math.max(...ys) - Math.min(...ys);
    const sw = Math.abs(Math.cos(rot)) > .5 ? md.size.x : md.size.z, sd = Math.abs(Math.cos(rot)) > .5 ? md.size.z : md.size.x;
    k = Math.min(fw / sw, fd / sd);
  }
  const grp = new THREE.Group();
  const inner = md.obj.clone(true);
  inner.traverse(o => { if (o.isMesh) { o.material = mat; o.castShadow = o.receiveShadow = true; } });
  inner.scale.setScalar(k);
  const trx = b.model.rx || 0, trz = b.model.rz || 0;
  if (b.model.fit === 'real') inner.rotation.set(trx, rot, trz, 'YXZ'); else inner.rotation.y = -rot;
  grp.add(inner);
  let tiltH = null;
  if (b.model.fit === 'real' && (trx || trz)) { inner.updateMatrixWorld(true); const tb = new THREE.Box3().setFromObject(inner); inner.position.y -= tb.min.y; tiltH = tb.max.y - tb.min.y; }
  // 소켓에 박히는 받침: 발자국 그대로 sink 깊이
  if (sink > 0) {
    let pts = b.pts.slice(); if (pts[0][0] === pts.at(-1)[0] && pts[0][1] === pts.at(-1)[1]) pts.pop();
    const geo = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x - cx, -(y - cy)))), { depth: sink, bevelEnabled: false });
    geo.rotateX(-Math.PI / 2); geo.translate(0, -sink, 0);
    const plug = new THREE.Mesh(geo, mat); grp.add(plug);
  }
  grp.position.set(cx, 0, cy);
  b.hModel = (tiltH != null ? tiltH : md.size.y * k) * st.scale / 1000;
  return grp;
}

/* ── 보기 전환 · 매스 띄우기 · 선택 ── */
S.view = 'all'; S.sel = null; S.models = S.models || {}; S.massFix = S.massFix || 'socket'; S.simp = S.simp ?? 1;
function massMeshes() { const out = []; if (R && R.root) R.root.traverse(o => { if (o.userData && o.userData.bld) out.push(o); }); return out; }
function applyView() {
  if (!R || !R.root) return;
  const lift = (+$('liftR').value / 100) * ((R.frame ? R.frame.z : 20) * 1.4 + 20);
  R.root.traverse(o => {
    if (!o.userData) return;
    if (o.userData.terrain) o.visible = S.view !== 'mass';
    if (o.userData.bld) {
      o.visible = S.view !== 'site';
      // 절대값(baseY+lift)으로 덮어쓰면, 기즈모 받침(pivot) 아래 좌표계에 있을 때 모델이 아래로 튐 → 바뀐 양만 더함 (어느 좌표계든 안전)
      const prevL = o.userData.liftApplied || 0; o.position.y += lift - prevL; o.userData.liftApplied = lift;
    }
  });
  // 매스를 띄우면 대지 판도 한 장씩 벌어져서 같이 떠오름 (맨 위 판이 매스 높이의 60%만큼)
  R.liftGap = R.layers && R.layers.length > 1 ? lift * .6 / (R.layers.length - 1) : 0;
  if (R.layers && typeof applyStack === 'function') applyStack();
  highlightSel();
  R.dirty = true;
}
function selKeys() { const k = new Set(S.multi || []); if (S.sel) k.add(S.sel); return k; }
function highlightSel() {
  const ks = selKeys();
  for (const m of massMeshes()) {
    const on = ks.has(m.userData.key), hv = !on && FX.hover === m.userData.key;
    m.traverse(o => {
      if (!o.isMesh) return;
      if (!o.userData.baseMat) o.userData.baseMat = o.material;
      const bm = o.userData.baseMat;
      if (on) { if (!o.userData.selMat) { const x = bm.clone(); x.color = new THREE.Color('#e2603a'); x.emissive = new THREE.Color('#5a1d0b'); x.transparent = false; x.opacity = 1; o.userData.selMat = x; } o.material = o.userData.selMat; }
      else if (hv) { if (!o.userData.hovMat) { const x = bm.clone(); x.color = bm.color.clone().lerp(new THREE.Color('#e2603a'), .3); x.emissive = new THREE.Color('#2b1208'); o.userData.hovMat = x; } o.material = o.userData.hovMat; }
      else o.material = bm;
    });
  }
  if (R) R.dirty = true;
}
function fabAfter3d(M) {
  document.querySelectorAll('#viewSeg button').forEach(b => b.classList.toggle('on', b.dataset.view === S.view));
  if (S.sel && !M.bld.some(b => b.key === S.sel)) S.sel = null;
  if (S.multi) { const have = new Set(M.bld.map(b => b.key)); S.multi = new Set([...S.multi].filter(k => have.has(k))); }
  applyView(); renderSel(); renderEditSum();
  $('massCount').textContent = `${M.bld.length}동`;
  initPicking();
}
document.querySelectorAll('#viewSeg button').forEach(b => b.onclick = () => { S.view = b.dataset.view; document.querySelectorAll('#viewSeg button').forEach(x => x.classList.toggle('on', x === b)); applyView(); });
$('liftR').oninput = applyView;
// app의 조립 단계/분해 보기 후에도 띄우기 유지
{ const sR = $('stackR'), eR = $('expR'); const re = () => setTimeout(applyView, 0); sR.addEventListener('input', re); eR.addEventListener('input', re); }

let fabPickInit = false;
const FX = { hover: null, anim: new Set(), hist: [], raf: 0 };
function fxAdd(fn) { FX.anim.add(fn); if (!FX.raf) FX.raf = requestAnimationFrame(fxLoop); }
function fxLoop(now) { for (const f of [...FX.anim]) if (f(now) === false) FX.anim.delete(f); if (R) R.dirty = true; FX.raf = FX.anim.size ? requestAnimationFrame(fxLoop) : 0; }
const ease = t => 1 - Math.pow(1 - t, 3);
function buzz(ms = 6) { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) { } }
// 선택할 때 위로 살짝 늘었다가 통 하고 제자리
function popMesh(m) { const t0 = performance.now(), sy = m.userData.sy || (m.userData.sy = m.scale.y); fxAdd(now => { const t = Math.min(1, (now - t0) / 380); m.scale.y = sy * (1 + .09 * Math.exp(-5 * t) * Math.sin(t * Math.PI * 2.6)); if (t >= 1) { m.scale.y = sy; return false; } }); }
function dropMesh(m, y0) { const t0 = performance.now(), y1 = m.position.y, sy = m.userData.sy || m.scale.y; fxAdd(now => { const t = Math.min(1, (now - t0) / 240); m.position.y = y0 + (y1 - y0) * (1 - t) * (1 - t); m.scale.y = sy * (t > .65 ? 1 - .06 * Math.sin((t - .65) / .35 * Math.PI) : 1); if (t >= 1) { m.position.y = y0; m.scale.y = sy; return false; } }); }
function meshOf(key) { return massMeshes().find(m => m.userData.key === key); }
function snapEdit() { const e = S.edit; return JSON.stringify({ del: [...e.del], h: e.h, repl: e.repl, add: e.add, roof: e.roof || {}, mv: e.mv || {}, ext: e.ext || [], rd: e.rd || [], rw: e.rw || {} }); }
function pushHist() { if (!S.edit) return; FX.hist.push(snapEdit()); if (FX.hist.length > 60) FX.hist.shift(); }
function undoEdit() {
  const j = FX.hist.pop(); if (!j) { toast('되돌릴 게 없어요.'); return; }
  const o = JSON.parse(j); S.edit = { del: new Set(o.del), h: o.h, repl: o.repl, add: o.add, roof: o.roof, mv: o.mv || {}, ext: o.ext || [], rd: o.rd || [], rw: o.rw || {} };
  toast('한 단계 되돌렸어요.', 'ok'); liveRebuild();
}
function initPicking() {
  if (fabPickInit || !R) return; fabPickInit = true;
  const el = R.renderer.domElement, host = el.parentElement, ray = new THREE.Raycaster(), v = new THREE.Vector2();
  let down = null, marq = null;
  const setRay = e => { const r = el.getBoundingClientRect(); v.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(v, R.camera); };
  const massOf = o => { while (o && !(o.userData && o.userData.bld)) o = o.parent; return o; };
  const pickMass = () => { const hit = ray.intersectObjects(massMeshes().filter(m => m.visible), true)[0]; return hit ? massOf(hit.object) : null; };
  const groundHit = () => { const t = []; R.root.traverse(o => { if (o.isMesh && o.visible && !o.userData.ghost && !massOf(o)) t.push(o); }); return ray.intersectObjects(t, false)[0]; };
  host.addEventListener('pointerdown', e => {
    // 마우스: 왼쪽 = 고르기(빈 곳 끌면 네모 선택) · 가운데(휠) 끌기 = 돌려 보기 · Ctrl+왼쪽 끌기 = 화면 옮기기 · 휠 = 확대
    if (e.target !== el || e.button !== 0) return;
    if (window.__tc && __tc.axis && __tc.object) return; // 기즈모 손잡이 위
    down = [e.clientX, e.clientY];
    if (S.placing || S.roadMode || e.ctrlKey || e.metaKey) return;
    setRay(e);
    const m = pickMass();
    if (!m || e.shiftKey || !(m.userData.b.placed || (S.sel === m.userData.key && !(S.multi && S.multi.size)))) {
      e.stopPropagation(); hideTip(); // 왼쪽은 더 이상 돌리지 않음
      if (!m) {
        const r = host.getBoundingClientRect();
        marq = { x0: e.clientX, y0: e.clientY, add: e.shiftKey, div: document.createElement('div') };
        marq.div.className = 'marq'; marq.div.style.left = (e.clientX - r.left) + 'px'; marq.div.style.top = (e.clientY - r.top) + 'px';
        host.appendChild(marq.div);
      }
      return;
    }
    e.stopPropagation(); // 궤도 돌리기 대신 집어서 옮기기
    const wp = m.getWorldPosition(new THREE.Vector3()), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -wp.y), p = new THREE.Vector3();
    if (!ray.ray.intersectPlane(plane, p)) return;
    const par = m.parent;
    FX.drag = { m, b: m.userData.b, plane, par, start: par.worldToLocal(p.clone()), base: m.position.clone(), target: m.position.clone().setY(m.position.y + 1.2), moved: false, x0: e.clientX, y0: e.clientY };
    if (S.sel !== m.userData.key || (S.multi && S.multi.size)) { S.multi = new Set(); S.sel = m.userData.key; highlightSel(); renderSel(); buzz(); }
    el.style.cursor = 'grabbing';
    fxAdd(() => { const d = FX.drag; if (!d || d.m !== m) return false; if (m.parent !== d.par) return false; /* 기즈모가 붙으면서 부모가 바뀌면 좌표계가 달라지니 멈춤 */ m.position.lerp(d.target, .32); });
  }, { capture: true });
  window.addEventListener('pointermove', e => {
    if (marq) {
      const r = host.getBoundingClientRect(), x = Math.min(marq.x0, e.clientX), y = Math.min(marq.y0, e.clientY);
      Object.assign(marq.div.style, { left: (x - r.left) + 'px', top: (y - r.top) + 'px', width: Math.abs(e.clientX - marq.x0) + 'px', height: Math.abs(e.clientY - marq.y0) + 'px' });
      return;
    }
    const d = FX.drag;
    if (d) {
      hideTip(); setRay(e); const p = new THREE.Vector3();
      if (ray.ray.intersectPlane(d.plane, p)) {
        const l = d.par.worldToLocal(p); let dx = l.x - d.start.x, dz = l.z - d.start.z;
        if (e.shiftKey) { const g = 1000 / S.model.st.scale; dx = Math.round(dx / g) * g; dz = Math.round(dz / g) * g; } // Shift = 1m 칸에 맞춤
        d.target.set(d.base.x + dx, d.base.y + 1.2, d.base.z + dz);
        if (Math.hypot(e.clientX - d.x0, e.clientY - d.y0) > 4) d.moved = true;
      }
      return;
    }
    if (e.target !== el) { hideTip(); if (FX.hover) { FX.hover = null; highlightSel(); } return; }
    if (FX.hq) return;
    FX.hq = requestAnimationFrame(() => {
      FX.hq = 0; setRay(e);
      if (S.placing) {
        const pm = pickMass(), pb = pm && pm.userData.b;
        if (pb && S.model && !pb.placed) {
          const c = new THREE.Box3().setFromObject(pm).getCenter(new THREE.Vector3()), r = obbOf(openRing(pb.pts));
          ghostAt({ point: c }); if (FX.ghost) FX.ghost.rotation.y = r ? Math.atan2(-r.uy, r.ux) : 0;
          if (FX.hover !== pb.key) { FX.hover = pb.key; highlightSel(); } el.style.cursor = 'copy';
        } else {
          if (FX.hover) { FX.hover = null; highlightSel(); }
          ghostAt(groundHit()); if (FX.ghost) FX.ghost.rotation.y = 0; el.style.cursor = 'crosshair';
        }
        return;
      }
      if (e.buttons) { hideTip(); return; }
      const m = pickMass(), k = m ? m.userData.key : null;
      showTip(e, m, m ? null : groundHit());
      el.style.cursor = m ? (m.userData.b.placed || S.sel === m.userData.key ? 'grab' : 'pointer') : (e.ctrlKey || e.metaKey ? 'move' : 'crosshair');
      if (k !== FX.hover) { FX.hover = k; highlightSel(); }
    });
  });
  window.addEventListener('pointerup', e => {
    if (marq) {
      const m0 = marq; marq = null; m0.div.remove();
      const r = el.getBoundingClientRect(), x0 = Math.min(m0.x0, e.clientX), x1 = Math.max(m0.x0, e.clientX), y0 = Math.min(m0.y0, e.clientY), y1 = Math.max(m0.y0, e.clientY);
      const ks = m0.add ? selKeys() : new Set(), bx = new THREE.Box3(), c = new THREE.Vector3();
      if (x1 - x0 > 4 || y1 - y0 > 4) for (const m of massMeshes()) {
        if (!m.visible) continue;
        bx.setFromObject(m).getCenter(c); c.project(R.camera);
        const sx = r.left + (c.x + 1) / 2 * r.width, sy = r.top + (1 - c.y) / 2 * r.height;
        if (sx >= x0 && sx <= x1 && sy >= y0 && sy <= y1 && c.z < 1) ks.add(m.userData.key);
      }
      S.multi = ks; S.sel = ks.size === 1 ? [...ks][0] : null; if (ks.size === 1) S.multi = new Set();
      highlightSel(); renderSel(); if (ks.size) buzz();
      return;
    }
    const d = FX.drag;
    if (d) {
      FX.drag = null; el.style.cursor = 'grab';
      if (d.m.parent !== d.par) {   // 누르는 사이 기즈모 받침(pivot)으로 옮겨졌으면: 원래 자리로 정확히 되돌리고 끝 (이전엔 다른 좌표를 덮어써서 모델이 멀리 날아갔음)
        const w0 = d.par.localToWorld(d.base.clone()); d.m.position.copy(d.m.parent.worldToLocal(w0)); R.dirty = true; return;
      }
      const dx = d.target.x - d.base.x, dz = d.target.z - d.base.z;
      d.m.position.x = d.target.x; d.m.position.z = d.target.z; dropMesh(d.m, d.base.y);
      if (d.moved && Math.hypot(dx, dz) > .05) {
        const M = S.model, sc = M.st.scale / 1000;
        pushHist();
        if (d.b.placed) { const a = S.edit.add[+d.b.key.slice(1)]; a.x = clamp(a.x + dx * sc, -M.d.W / 2, M.d.W / 2); a.y = clamp(a.y - dz * sc, -M.d.H / 2, M.d.H / 2); }
        else { const mv = mvOf(d.b.key); mv.dx += dx * sc; mv.dy -= dz * sc; }
        buzz(10); liveRebuild();
      } else popMesh(d.m);
      return;
    }
    if (e.target !== el || !down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return;
    setRay(e);
    if (S.roadMode) { const hit = groundHit(); if (hit && window.__roadClick) window.__roadClick(hit.point); return; }
    if (S.placing) {
      const pm = pickMass(), pb = pm && pm.userData.b;
      if (pb && S.model) {   // 매스를 누르면: 그 매스를 없애고 같은 자리·같은 각도에 모델을 놓음
        if (pb.placed) { const a = S.edit.add[+pb.key.slice(1)]; if (a) { pushHist(); a.id = S.placing; buzz(10); toast('그 자리 모델을 바꿨어요.', 'ok'); liveRebuild(); } }
        else replaceReal(pb, S.placing);
        S.placing = null; FX.hover = null; renderPlaceHint(); return;
      }
      const hit = groundHit(); if (hit) placeModelAt(hit.point); return;   // 빈 땅이면 그 자리에
    }
    const m = pickMass(), k = m ? m.userData.key : null;
    if (e.shiftKey && k) { // Shift 클릭 = 더하기/빼기
      const ks = selKeys(); ks.has(k) ? ks.delete(k) : ks.add(k);
      S.multi = ks; S.sel = null; if (ks.size === 1) { S.sel = [...ks][0]; S.multi = new Set(); }
    } else { S.multi = new Set(); S.sel = k; }
    highlightSel(); renderSel(); if (m) { popMesh(m); buzz(); }
  });
  window.addEventListener('keydown', e => {
    if (S.tab !== 'v3d' || /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); undoEdit(); return; }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a' && S.model) { e.preventDefault(); S.multi = new Set(S.model.bld.map(b => b.key)); S.sel = null; highlightSel(); renderSel(); return; }
    if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'c' || e.key.toLowerCase() === 'v') && S.model && S.edit) {
      e.preventDefault();
      const ed = S.edit;
      if (e.key.toLowerCase() === 'c') {
        const items = [];
        for (const k of selKeys()) {
          if (/^ad+$/.test(k)) { const a = ed.add[+k.slice(1)]; if (a) items.push({ t: 'a', a: Object.assign({}, a) }); continue; }
          const b = S.model.bld.find(q => q.key === k); if (!b || !b.src) continue;
          // 지도 건물/추가 매스: 지금 보이는 모양(옮김·크기 반영) 그대로 발자국을 복사
          let pts = null;
          if (k[0] === 'o') pts = b.src.pts; else if (k[0] === 'x') pts = (ed.ext || [])[+k.slice(1)] && ed.ext[+k.slice(1)].pts;
          if (!pts) continue;
          const mv = ed.mv && ed.mv[k];
          if (mv) { const c = centroid(pts), cs = Math.cos(mv.rot || 0), sn = Math.sin(mv.rot || 0), sc = mv.s || 1; pts = pts.map(([x, y]) => { const u = (x - c[0]) * sc, v = (y - c[1]) * sc; return [c[0] + u * cs - v * sn + (mv.dx || 0), c[1] + u * sn + v * cs + (mv.dy || 0)]; }); }
          items.push({ t: 'x', pts: pts.map(p => p.slice()), h: b.h, name: b.src.name });
        }
        if (!items.length) { toast('복사할 매스를 먼저 클릭해서 고르세요.', 'warn'); return; }
        S.clip = { items, n: 0 }; toast('매스 ' + items.length + '개 복사했어요. Ctrl+V로 붙여넣어요.', 'ok'); return;
      }
      if (!S.clip) return;
      const M = S.model, c = S.clip, off = 4 * ++c.n, ks = [];
      pushHist();
      c.items.forEach(it => {
        if (it.t === 'a') {
          const n = Object.assign({}, it.a, { x: clamp(it.a.x + off, -M.d.W / 2, M.d.W / 2), y: clamp(it.a.y - off, -M.d.H / 2, M.d.H / 2) });
          delete n.from; ed.add.push(n); ks.push('a' + (ed.add.length - 1));
        } else {
          ed.ext = ed.ext || [];
          ed.ext.push({ pts: it.pts.map(([x, y]) => [x + off, y + off]), h: it.h, name: it.name, kind: 'user' }); ks.push('x' + (ed.ext.length - 1));
        }
      });
      S.multi = new Set(ks.length > 1 ? ks : []); S.sel = ks.length === 1 ? ks[0] : null; buzz(10);
      toast('붙여넣었어요. 끌어서 옮기세요.', 'ok'); liveRebuild(); return;
    }
    if ((e.key === 'Delete' || e.key === 'Backspace') && selKeys().size) { e.preventDefault(); delSel(); return; }
    if (e.key === 'Escape') { S.sel = null; S.multi = new Set(); S.placing = null; highlightSel(); renderSel(); renderPlaceHint(); return; }
    const b = selB(); if (!b || !b.placed) return;
    const k = e.key.toLowerCase();
    if (k === 'q' || k === 'e') { e.preventDefault(); rotSel((k === 'q' ? 1 : -1) * (e.shiftKey ? 90 : 15)); }
    const step = e.shiftKey ? 5 : 1, mv = { arrowleft: [-step, 0], arrowright: [step, 0], arrowup: [0, step], arrowdown: [0, -step] }[k];
    if (mv) { e.preventDefault(); nudgeSel(mv[0], mv[1]); }
  });
}
function rotSel(deg) {
  const b = selB(); if (!b || !b.placed) return;
  const a = S.edit.add[+b.key.slice(1)], rad = deg * Math.PI / 180, m = meshOf(b.key);
  pushHist(); a.rot = ((a.rot || 0) + rad) % (2 * Math.PI);
  if (m) { const r0 = m.rotation.y, t0 = performance.now(); fxAdd(now => { const t = Math.min(1, (now - t0) / 220); m.rotation.y = r0 + rad * ease(t); if (t >= 1) return false; }); }
  buzz(); liveRebuild();
}
function nudgeSel(dxm, dym) {
  const b = selB(); if (!b || !b.placed) return;
  const M = S.model, a = S.edit.add[+b.key.slice(1)], m = meshOf(b.key), k = 1000 / M.st.scale;
  pushHist(); a.x = clamp(a.x + dxm, -M.d.W / 2, M.d.W / 2); a.y = clamp(a.y + dym, -M.d.H / 2, M.d.H / 2);
  if (m) { const p0 = m.position.clone(), t0 = performance.now(); fxAdd(now => { const t = Math.min(1, (now - t0) / 160); m.position.x = p0.x + dxm * k * ease(t); m.position.z = p0.z - dym * k * ease(t); if (t >= 1) return false; }); }
  liveRebuild();
}
// 놓기 전 미리보기: 실제 크기 그대로 커서를 따라다님
function clearGhost() { if (FX.ghost) { FX.ghost.parent && FX.ghost.parent.remove(FX.ghost); FX.ghost = null; if (R) R.dirty = true; } }
function ghostAt(hit) {
  const id = S.placing, par = R && R.siteGroup;
  if (!id || !hit || !par || par.parent !== R.root) { if (FX.ghost) { FX.ghost.visible = false; R.dirty = true; } return; }
  if (!FX.ghost || FX.ghost.userData.id !== id || FX.ghost.parent !== par) {
    clearGhost();
    const md = S.models[id], k = mdlK(md) * 1000 / S.model.st.scale;
    const gm = new THREE.MeshStandardMaterial({ color: '#e2603a', transparent: true, opacity: .5, depthWrite: false });
    const o = md.obj.clone(true); o.traverse(x => { if (x.isMesh) { x.material = gm; x.userData.ghost = true; } });
    o.scale.setScalar(k); o.userData.id = id; o.userData.ghost = true; par.add(o); FX.ghost = o;
  }
  FX.ghost.position.copy(par.worldToLocal(hit.point.clone())); FX.ghost.visible = true; R.dirty = true;
}
let fabLiveT = null, fabBusy = false, fabAgain = false;
function liveRebuild(keepCam = true, wait = 320) {
  if (!S.data) return;
  clearTimeout(fabLiveT);
  fabLiveT = setTimeout(async () => {
    if (fabBusy) { fabAgain = true; return; } // 계산 중이면 끝난 뒤 한 번만 더
    fabBusy = true; FAB_GEN++;
    document.body.classList.add('live');
    try { if (R) R.keepCam = keepCam; await rebuild(); }
    catch (e) { if (e.message !== 'cancel') setStatus('실패: ' + e.message, true); }
    finally { document.body.classList.remove('live'); fabBusy = false; if (fabAgain) { fabAgain = false; liveRebuild(keepCam, 0); } }
  }, wait);
}
function selB() { return S.model && S.model.bld.find(b => b.key === S.sel); }
function delSel() {
  const ks = selKeys(); if (!ks.size) return;
  pushHist();
  // 화면에서는 바로 사라지게 (등고·판 계산은 뒤에서)
  for (const k of ks) { S.edit.del.add(k); const m = meshOf(k); if (m) { const t0 = performance.now(), sy = m.scale.y; fxAdd(now => { const t = Math.min(1, (now - t0) / 160); m.scale.y = sy * (1 - ease(t)); if (t >= 1) { m.visible = false; return false; } }); } }
  const one = ks.size === 1 && selB();
  S.sel = null; S.multi = new Set(); FX.hover = null; renderSel(); buzz(8);
  toast(one ? `B${one.n} 건물을 지웠어요. Ctrl+Z로 되돌려요.` : `건물 ${ks.size}동을 지웠어요. Ctrl+Z로 되돌려요.`);
  liveRebuild(true, 700); // 연달아 지우면 한 번에 모아서 계산
}
function renderSel() {
  const box = $('selCard'), ks = selKeys();
  if (ks.size > 1) {
    box.hidden = false;
    box.innerHTML = `<div class="sc-head"><b>건물 ${ks.size}동 선택</b><span class="tag">여러 개</span><button class="x" id="scClose" aria-label="닫기">×</button></div>
      <div class="hint" style="margin:0 0 8px">빈 곳을 끌면 네모 선택 · Shift+클릭 더하기/빼기 · Ctrl+A 전체</div>
      <label>실제 높이 한꺼번에</label><div class="row"><div class="unit"><input id="scHm" type="number" min="1" max="600" step="0.5" placeholder="예: 12"><span>m</span></div><button class="btn" id="scHmGo">적용</button></div>
      <button class="btn danger" id="scDel" style="width:100%;justify-content:center;margin-top:10px"><svg class="i"><use href="#i-trash"/></svg>${ks.size}동 지우기 <kbd>Del</kbd></button>`;
    $('scClose').onclick = () => { S.multi = new Set(); S.sel = null; highlightSel(); renderSel(); };
    $('scDel').onclick = delSel;
    $('scHmGo').onclick = () => { const v = +$('scHm').value; if (!(v > 0)) return; pushHist(); for (const k of ks) if (k[0] === 'o') S.edit.h[k] = v; liveRebuild(); };
    return;
  }
  const b = selB();
  if (!b) { box.hidden = true; return; }
  const st = S.model.st, mdlIds = Object.keys(S.models);
  const hNow = b.model ? (b.hModel || b.h) : b.h;
  box.hidden = false;
  box.innerHTML = `<div class="sc-head"><b>건물 B${b.n}</b><span class="tag">${b.placed ? '내가 놓은 모델' : b.model ? '내 모델로 바꿈' : (b.src && b.src.name) || '기존 건물'}</span><button class="x" id="scClose" aria-label="닫기">×</button></div>
    <div class="sc-kv"><div><i>바닥</i><b>${(b.k ?? 0) + 1}번 판 위</b></div><div><i>모형 높이</i><b>${(hNow * 1000 / st.scale).toFixed(1)}mm</b></div></div>
    ${satThumb(...bLatLon(b))}
    <div class="sc-links"><a href="https://map.kakao.com/link/roadview/${bLatLon(b).map(v => v.toFixed(6)).join(',')}" target="_blank" rel="noopener">카카오 로드뷰</a><a href="https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${bLatLon(b).map(v => v.toFixed(6)).join(',')}" target="_blank" rel="noopener">구글 스트리트뷰</a></div>
    ${b.model ? '' : `<label>지붕 모양 <small class="auto">${S.lod < 2 ? '단순 단계에선 평지붕' : '자동: ' + ({ flat: '평지붕', gable: '박공', hip: '모임' }[b.roofAuto] || '평지붕')}</small></label><div class="chips roofc">${[['auto', '자동'], ['flat', '평지붕'], ['gable', '박공'], ['hip', '모임']].map(([v, t]) => `<button data-roof="${v}" class="${((S.edit.roof || {})[b.key] || 'auto') === v ? 'on' : ''}">${t}</button>`).join('')}</div>`}
    ${b.model ? '' : `<label>실제 높이</label><div class="row"><div class="unit"><input id="scH" type="number" min="1" max="600" step="0.5" value="${(+b.h).toFixed(1)}"><span>m</span></div><div class="sc-floors">약 ${Math.max(1, Math.round(b.h / 3))}층</div></div>`}
    ${b.placed ? placedHTML(b) : ''}
    <label>내 모델</label>
    ${b.placed ? '' : mdlIds.length ? `<div class="row"><select id="scMdl">${mdlIds.map(id => `<option value="${id}" ${b.model && b.model.id === id ? 'selected' : ''}>${S.models[id].name}</option>`).join('')}</select>
      </div>
      <div class="row" style="margin-top:6px"><button class="btn pri" id="scReal" title="모델 원래 크기를 축척에 맞춰서">실제 크기로 바꾸기</button><button class="btn" id="scRepl" title="이 건물 자리에 꽉 차게 늘리기">${b.model ? '다시 맞춤' : '자리에 맞추기'}</button></div>
      ${b.model ? `<div class="row" style="margin-top:6px"><button class="btn" id="scRot">90° 돌리기</button><button class="btn" id="scOrig">원래 매스로</button></div>` : ''}`
      : `<button class="btn" id="scUp" style="width:100%;justify-content:center"><svg class="i"><use href="#i-up"/></svg>모델 파일 올리기</button>`}
    <button class="btn danger" id="scDel" style="width:100%;justify-content:center;margin-top:10px"><svg class="i"><use href="#i-trash"/></svg>이 건물 지우기 <kbd>Del</kbd></button>`;
  $('scClose').onclick = () => { S.sel = null; highlightSel(); renderSel(); };
  $('scDel').onclick = delSel;
  bindPlaced(b);
  if ($('scReal')) $('scReal').onclick = () => replaceReal(b, $('scMdl').value);
  box.querySelectorAll('[data-roof]').forEach(x => x.onclick = () => { pushHist(); S.edit.roof = S.edit.roof || {}; if (x.dataset.roof === 'auto') delete S.edit.roof[b.key]; else S.edit.roof[b.key] = x.dataset.roof; if (S.lod < 2 && x.dataset.roof !== 'auto' && x.dataset.roof !== 'flat') { document.querySelector('#lodSeg button[data-v="2"]').click(); return; } liveRebuild(); });
  if ($('scH')) $('scH').onchange = () => { const v = +$('scH').value; if (v > 0) { pushHist(); S.edit.h[b.key] = v; liveRebuild(); } };
  if ($('scUp')) $('scUp').onclick = () => $('mdlFile').click();
  if ($('scRepl')) $('scRepl').onclick = () => {
    const id = $('scMdl').value; pushHist();
    if (b.placed) { const a = S.edit.add[+b.key.slice(1)]; a.id = id; }
    else S.edit.repl[b.key] = { id, rot: (S.edit.repl[b.key] || {}).rot || 0, fit: 'fit' };
    liveRebuild();
  };
  if ($('scRot')) $('scRot').onclick = () => {
    if (b.placed) { const a = S.edit.add[+b.key.slice(1)]; a.rot = (a.rot + Math.PI / 2) % (2 * Math.PI); }
    else { const r = S.edit.repl[b.key]; r.rot = ((r.rot || 0) + Math.PI / 2) % (2 * Math.PI); }
    liveRebuild();
  };
  if ($('scOrig')) $('scOrig').onclick = () => { pushHist(); delete S.edit.repl[b.key]; liveRebuild(); };
}
function renderEditSum() {
  const ed = S.edit; if (!ed) { $('editSum').innerHTML = ''; return; }
  const nd = ed.del.size, nr = Object.keys(ed.repl).length, nh = Object.keys(ed.h).length + Object.keys(ed.roof || {}).length, na = ed.add.length;
  if (!nd && !nr && !nh && !na) { $('editSum').innerHTML = `<div class="hint">3D 화면에서 건물을 누르면 지우거나 높이를 고치거나 내 모델로 바꿀 수 있어요.</div>`; return; }
  $('editSum').innerHTML = `<div class="edits">${nd ? `<span>지운 건물 <b>${nd}</b></span>` : ''}${nr ? `<span>바꾼 건물 <b>${nr}</b></span>` : ''}${nh ? `<span>높이 고침 <b>${nh}</b></span>` : ''}${na ? `<span>놓은 모델 <b>${na}</b></span>` : ''}
    <button class="btn" id="edUndo">모두 되돌리기</button></div>`;
  $('edUndo').onclick = () => { pushHist(); S.edit = { del: new Set(), h: {}, repl: {}, add: [], roof: {}, mv: {} }; S.sel = null; liveRebuild(); };
}

/* ── 내 모델 올리기 ── */
$('mdlBtn').onclick = () => $('mdlFile').click();
$('mdlFile').onchange = async () => {
  const f = $('mdlFile').files[0]; $('mdlFile').value = '';
  if (!f) return;
  const hideBusy = () => { const b = $('busy'); b && b.classList.remove('on'); };
  try {
    const ext = f.name.split('.').pop().toLowerCase();
    let obj, zUp = false, unit3 = null;
    setProgress(8, f.name + ' 읽는 중… (' + (f.size / 1048576).toFixed(1) + 'MB)'); await yieldUI();
    if (ext === 'glb' || ext === 'gltf') {
      const buf = await f.arrayBuffer(); setProgress(35, '모델 해석 중…'); await yieldUI();
      obj = await new Promise((res, rej) => new THREE.GLTFLoader().parse(buf, '', g => res(g.scene), rej));
    } else if (ext === 'obj') {
      obj = new THREE.OBJLoader().parse(await f.text());
    } else if (ext === 'stl') {
      const geo = new THREE.STLLoader().parse(await f.arrayBuffer());
      obj = new THREE.Mesh(geo, new THREE.MeshStandardMaterial()); zUp = true;
    } else if (ext === 'dae') {   // 스케치업 · 3ds Max · 블렌더 등에서 내보낸 COLLADA
      await loadScriptOnce('https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/loaders/ColladaLoader.js', () => THREE.ColladaLoader);
      const col = new THREE.ColladaLoader().parse(await f.text(), ''); obj = col.scene;
    } else if (ext === '3dm') {   // 라이노 원본 파일
      const r = await load3dm(f); obj = r.obj; unit3 = r.unit; zUp = true; // 라이노는 Z가 위 (rhino3dm은 좌표를 그대로 줌) → 세워서 땅에 눕힘
    } else throw new Error(nativeHelp(ext));
    setProgress(66, '모델 가볍게 만드는 중…'); await yieldUI();
    const opt = optimizeModel(obj); obj = opt.obj;
    setProgress(85, '크기·방향 맞추는 중…'); await yieldUI();
    const id = 'm' + Date.now().toString(36);
    S.models[id] = normModel(obj, zUp, f.name.replace(/\.[^.]+$/, ''));
    if (unit3) S.models[id].unit = unit3;
    renderMdlList();
    setProgress(100, '불러왔어요!'); setTimeout(hideBusy, 450);
    const _m = S.models[id], _k = mdlK(_m), _real = `실제 ${(_m.size.x * _k).toFixed(0)}×${(_m.size.z * _k).toFixed(0)}×${(_m.size.y * _k).toFixed(0)}m`;
    toast(`${_m.name} 모델을 올렸어요 (${_real}${S.model ? ' → 1:' + S.model.st.scale + ' 모형 ' + (_m.size.x * _k * 1000 / S.model.st.scale).toFixed(0) + '×' + (_m.size.z * _k * 1000 / S.model.st.scale).toFixed(0) + 'mm' : ''}).${opt.before > opt.after * 1.05 ? ` (면 ${(opt.before / 1000).toFixed(0)}천 → ${(opt.after / 1000).toFixed(0)}천개로 줄여 가볍게 했어요)` : ''} 3D 화면에서 건물을 눌러 바꾸거나, 빈 곳에 놓아 보세요.`, 'ok');
    if (S.sel) renderSel();
    if (S.model) { S.placing = id; showTab('v3d'); renderPlaceHint(); }
  } catch (e) { console.error(e); hideBusy(); toast('모델을 읽지 못했어요: ' + e.message, 'warn'); }
};
/* ── 원본 파일 지원: 라이노(.3dm)는 앱 안에서 바로 읽고, 스케치업(.skp)·블렌더(.blend)는 안내/변환 ── */
function loadScriptOnce(src, ready) {
  if (ready()) return Promise.resolve();
  return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = () => res(); s.onerror = () => rej(new Error('파일 읽는 도구를 못 받았어요. 인터넷 연결을 확인해 주세요.')); document.head.appendChild(s); });
}
function nativeHelp(ext) {
  if (ext === 'skp') return '스케치업(.skp) 원본은 브라우저에서 못 열어요. 스케치업에서 [파일 → 내보내기 → 3D 모델]로 COLLADA(.dae) 또는 OBJ로 저장해서 올려 주세요. (축척은 올린 뒤 단위에서 바꿀 수 있어요)';
  if (ext === 'blend') return '블렌더(.blend) 원본은 브라우저에서 못 열어요. 블렌더에서 [파일 → 내보내기 → glTF 2.0(.glb)]로 저장하거나, 저장소의 tools/blend_to_glb.bat 위에 .blend 파일을 끌어다 놓으면 GLB가 만들어져요.';
  return 'GLB · OBJ · STL · DAE(스케치업) · 3DM(라이노) 파일을 올릴 수 있어요. 스케치업·블렌더 원본은 내보내기로 변환해 주세요.';
}
const RH_UNITS = { 2: 'mm', 3: 'cm', 4: 'm', 8: 'in', 9: 'ft' };
async function load3dm(f) {
  setProgress(14, '라이노 파일 읽는 도구 받는 중… (처음 한 번)'); await yieldUI();
  await loadScriptOnce('https://cdn.jsdelivr.net/npm/rhino3dm@8.4.0/rhino3dm.min.js', () => window.rhino3dm);
  const rh = await (window.__rh3dm || (window.__rh3dm = rhino3dm({ locateFile: n => 'https://cdn.jsdelivr.net/npm/rhino3dm@8.4.0/' + n })));
  const doc = rh.File3dm.fromByteArray(new Uint8Array(await f.arrayBuffer())); if (!doc) throw new Error('3dm 파일이 아니거나 너무 새 버전이에요. 라이노에서 [다른 이름으로 저장 → 버전 7/8]로 저장해 보세요.');
  setProgress(52, '면을 3D로 바꾸는 중…'); await yieldUI();
  const grp = new THREE.Group(), mat = new THREE.MeshStandardMaterial({ color: 0xf3f1ec, side: THREE.DoubleSide, roughness: .8 });
  const addMesh = m => { if (!m) return; const g = new THREE.BufferGeometryLoader().parse(m.toThreejsJSON()); const mesh = new THREE.Mesh(g, mat); grp.add(mesh); };
  const objs = doc.objects(); let n = 0, skipped = 0, solids = 0;
  for (let i = 0; i < objs.count; i++) {
    const o = objs.get(i), g = o.geometry(), a = o.attributes();
    try { const ly = a.layerIndex >= 0 ? doc.layers().get(a.layerIndex) : null; if (ly && ly.visible === false) continue; } catch (e) { }
    const T = g.objectType;
    try {
      if (T === rh.ObjectType.Mesh) { addMesh(g); n++; }
      else if (T === rh.ObjectType.Brep || T === rh.ObjectType.Extrusion || T === rh.ObjectType.SubD) {
        const br = T === rh.ObjectType.Brep ? g : T === rh.ObjectType.Extrusion ? g.toBrep(true) : null;
        if (br) { const fc = br.faces(), before = grp.children.length; solids++; for (let k = 0; k < fc.count; k++) { const fm = fc.get(k).getMesh(rh.MeshType.Any); fm && addMesh(fm); } if (grp.children.length > before) n++; else skipped++; }
        else if (T === rh.ObjectType.SubD) { const m = rh.Mesh.createFromSubDControlNet ? rh.Mesh.createFromSubDControlNet(g, false) : null; if (m) { addMesh(m); n++; } else skipped++; }
      } else if (T !== rh.ObjectType.Curve && T !== rh.ObjectType.Point && T !== rh.ObjectType.Annotation) skipped++;
    } catch (e) { skipped++; }
  }
  if (!grp.children.length) throw new Error(solids ? '솔리드는 있는데 화면용 메시가 파일에 없어요. 라이노에서 Shaded(음영) 보기로 한 번 본 뒤 다시 저장하거나, [내보내기]로 OBJ/GLB 저장해서 올려 주세요.' : '보이는 솔리드·메시가 없어요. 곡선·점만 있으면 안 돼요 — 면이 있는 객체가 필요해요.');
  if (skipped) toast(`${n}개 객체를 읽었어요 (읽지 못한 ${skipped}개는 건너뜀).`, 'ok');
  let us = 4; try { us = doc.settings().modelUnitSystem; } catch (e) { }
  return { obj: grp, unit: RH_UNITS[us] || null };
}
/* ── 불러온 모델 가볍게: 조각(draw call) 하나로 합치고, 면이 너무 많으면 격자 군집으로 줄임 ── */
const MDL_TRI_MAX = 300000;   // 이보다 면이 많을 때만 줄임 (너무 줄이면 라이노 모델이 깨져 보여서 넉넉하게)
function optimizeModel(obj) {
  obj.updateMatrixWorld(true);
  const parts = []; let tri = 0;
  obj.traverse(o => { if (o.isMesh && o.geometry && o.geometry.attributes.position) { const g = o.geometry, n = g.index ? g.index.count : g.attributes.position.count; tri += n / 3; parts.push(o); } });
  if (!parts.length) return { obj, before: 0, after: 0 };
  const before = Math.round(tri);
  // 1) 월드 좌표로 풀어서 위치만 이어 붙임 (삼각형 수프)
  const pos = new Float32Array(before * 9); let w = 0; const v = new THREE.Vector3();
  for (const o of parts) {
    const g = o.geometry, pa = g.attributes.position, ix = g.index, m = o.matrixWorld, cnt = ix ? ix.count : pa.count;
    for (let i = 0; i < cnt; i++) { const k = ix ? ix.getX(i) : i; v.fromBufferAttribute(pa, k).applyMatrix4(m); pos[w++] = v.x; pos[w++] = v.y; pos[w++] = v.z; }
  }
  let P = pos.subarray(0, w), nTri = w / 9;
  // 2) 너무 무거우면 정점 군집(격자) 단순화: 격자를 점점 성기게 해 목표 이하가 될 때까지
  if (nTri > MDL_TRI_MAX) {
    let mn = [1e30, 1e30, 1e30], mx = [-1e30, -1e30, -1e30];
    for (let i = 0; i < P.length; i += 3) for (let a = 0; a < 3; a++) { const q = P[i + a]; if (q < mn[a]) mn[a] = q; if (q > mx[a]) mx[a] = q; }
    const ext = Math.max(mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]) || 1;
    let res = Math.min(1024, Math.round(Math.cbrt(MDL_TRI_MAX) * 5.5)), out = null;
    for (let tries = 0; tries < 6; tries++) {
      const cell = ext / res, map = new Map(), sums = [], idx = new Uint32Array(nTri * 3 > 0 ? P.length / 3 : 0);
      for (let i = 0, p = 0; i < P.length; i += 3, p++) {
        const key = (Math.floor((P[i] - mn[0]) / cell) * 1048576 + Math.floor((P[i + 1] - mn[1]) / cell)) * 1048576 + Math.floor((P[i + 2] - mn[2]) / cell);
        let id = map.get(key); if (id === undefined) { id = sums.length / 4; map.set(key, id); sums.push(0, 0, 0, 0); }
        sums[id * 4] += P[i]; sums[id * 4 + 1] += P[i + 1]; sums[id * 4 + 2] += P[i + 2]; sums[id * 4 + 3]++; idx[p] = id;
      }
      const keep = []; for (let t = 0; t < idx.length; t += 3) { const a = idx[t], b = idx[t + 1], c = idx[t + 2]; if (a !== b && b !== c && a !== c) keep.push(a, b, c); }
      out = { sums, keep };
      if (keep.length / 3 <= MDL_TRI_MAX || res < 24) break;
      res = Math.round(res * .78);
    }
    const nv = out.sums.length / 4, vp = new Float32Array(nv * 3);
    for (let i = 0; i < nv; i++) { const c = out.sums[i * 4 + 3]; vp[i * 3] = out.sums[i * 4] / c; vp[i * 3 + 1] = out.sums[i * 4 + 1] / c; vp[i * 3 + 2] = out.sums[i * 4 + 2] / c; }
    const flat = new Float32Array(out.keep.length * 3); for (let i = 0; i < out.keep.length; i++) { const a = out.keep[i]; flat[i * 3] = vp[a * 3]; flat[i * 3 + 1] = vp[a * 3 + 1]; flat[i * 3 + 2] = vp[a * 3 + 2]; }
    P = flat; nTri = flat.length / 9;
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3));
  geo.computeVertexNormals(); geo.computeBoundingBox(); geo.computeBoundingSphere();
  parts.forEach(o => { o.geometry.dispose && o.geometry.dispose(); });
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0xf3f1ec, roughness: .8, side: THREE.DoubleSide }));
  const grp = new THREE.Group(); grp.add(mesh);
  return { obj: grp, before, after: Math.round(nTri) };
}
function normModel(obj, zUp, name) {
  // 법선이 비었거나 0이면 다시 계산 (안 하면 새까맣게 보여요)
  obj.traverse(o => { if (!o.isMesh || !o.geometry) return; const n = o.geometry.attributes.normal; let ok = false; if (n) for (let i = 0; i < Math.min(n.count * 3, 300); i++) if (n.array[i]) { ok = true; break; } if (!ok) { o.geometry.deleteAttribute && o.geometry.deleteAttribute('normal'); o.geometry.computeVertexNormals(); } });
  const holder = new THREE.Group(), inner = new THREE.Group();
  inner.add(obj); if (zUp) inner.rotation.x = -Math.PI / 2;
  holder.add(inner); holder.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(holder), c = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3());
  inner.position.set(-c.x, -box.min.y, -c.z);
  const maxD = Math.max(size.x, size.y, size.z);
  const unit = maxD > 3000 ? 'mm' : maxD > 300 ? 'cm' : 'm'; // 대부분 실제 크기(m)로 오므로 m를 기본으로, 말도 안 큰 값만 cm·mm로 추측
  return { name, obj: holder, size, zUp, unit, raw: obj };
}
const UNIT_K = { m: 1, cm: .01, mm: .001, in: .0254, ft: .3048 };
// 모델 한 단위 → 실제 m. 원본 축척(1:N)으로 만든 모형이면 N배 (예: 1:200 mm 모형 → mm × 200)
function mdlK(m) { return (UNIT_K[m.unit] || 1) * (m.oscale || 1); }
function renderMdlList() {
  const ids = Object.keys(S.models);
  $('mdlList').innerHTML = ids.map(id => {
    const m = S.models[id], k = mdlK(m);
    return `<div class="mdl"><div class="mdl-t"><b>${m.name}</b><small>실제 ${(m.size.x * k).toFixed(1)} × ${(m.size.z * k).toFixed(1)} × 높이 ${(m.size.y * k).toFixed(1)}m${S.model ? ` → 모형 ${(m.size.x * k * 1000 / S.model.st.scale).toFixed(1)} × ${(m.size.z * k * 1000 / S.model.st.scale).toFixed(1)} × ${(m.size.y * k * 1000 / S.model.st.scale).toFixed(1)}mm` : ''}</small></div>
      <div class="mdl-o"><label>파일 단위<select data-unit="${id}" aria-label="모델 단위">${['m', 'cm', 'mm', 'in', 'ft'].map(u => `<option ${u === m.unit ? 'selected' : ''}>${u}</option>`).join('')}</select></label>
        <label title="이미 축척을 줄여 만든 모델이면 그 축척을 넣어요. 실제 크기로 만들었으면 1">원본 축척 <span class="osc">1 : <input type="number" data-osc="${id}" min="1" max="100000" step="1" value="${m.oscale || 1}"></span></label>
        <div class="osc-chips">${[1, 100, 200, 500, 1000].map(v => `<button data-oscv="${id}" data-v="${v}" class="${(m.oscale || 1) === v ? 'on' : ''}">${v === 1 ? '실제 크기' : '1:' + v}</button>`).join('')}</div></div>
      <div class="mdl-a">
      <button class="btn" data-axis="${id}" title="위쪽 축 바꾸기">${m.zUp ? 'Z 위' : 'Y 위'}</button>
      <button class="btn danger" data-delmdl="${id}" title="이 모델을 목록에서 지우고, 놓아 둔 것도 함께 지워요">지우기</button>
      <button class="btn pri" data-place="${id}">빈 곳에 놓기</button></div></div>`;
  }).join('');
  $('mdlList').querySelectorAll('[data-unit]').forEach(s => s.onchange = () => { S.models[s.dataset.unit].unit = s.value; renderMdlList(); liveRebuild(); });
  $('mdlList').querySelectorAll('[data-osc]').forEach(i => i.onchange = () => { S.models[i.dataset.osc].oscale = Math.max(1, Math.round(+i.value) || 1); renderMdlList(); if (S.model) liveRebuild(); });
  $('mdlList').querySelectorAll('[data-oscv]').forEach(b => b.onclick = () => { S.models[b.dataset.oscv].oscale = +b.dataset.v; renderMdlList(); if (S.model) liveRebuild(); });
  $('mdlList').querySelectorAll('[data-axis]').forEach(b => b.onclick = () => { const m = S.models[b.dataset.axis]; Object.assign(m, normModel(m.raw, !m.zUp, m.name)); renderMdlList(); liveRebuild(); });
  $('mdlList').querySelectorAll('[data-delmdl]').forEach(b => b.onclick = () => {
    const id = b.dataset.delmdl;
    if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = '정말 지울까요?'; setTimeout(() => { if (b.isConnected) { delete b.dataset.sure; b.textContent = '지우기'; } }, 2800); return; }
    const ed = S.edit; let n = 0;
    if (ed) { pushHist(); ed.add.forEach((a, i) => { if (a.id === id && !ed.del.has('a' + i)) { ed.del.add('a' + i); n++; } }); Object.keys(ed.repl || {}).forEach(k => { if (ed.repl[k].id === id) { delete ed.repl[k]; n++; } }); }
    delete S.models[id]; if (S.placing === id) { S.placing = null; renderPlaceHint(); }
    if (S.sel && ed && ed.del.has(S.sel)) S.sel = null;
    renderMdlList(); if (S.model && n) liveRebuild(); if (S.sel !== undefined) renderSel && renderSel();
    toast(n ? `모델을 지웠어요. 놓아 둔 ${n}개도 같이 지웠어요.` : '모델을 목록에서 지웠어요.', 'ok');
  });
  $('mdlList').querySelectorAll('[data-place]').forEach(b => b.onclick = () => {
    if (!S.model) { toast('먼저 모형을 만들어 주세요.', 'warn'); return; }
    S.placing = b.dataset.place; showTab('v3d'); renderPlaceHint();
  });
}
function renderPlaceHint() {
  const h = $('placeHint');
  if (!S.placing) { h.hidden = true; clearGhost(); return; }
  h.hidden = false; h.innerHTML = `<b>${S.models[S.placing].name}</b> ${S.model ? mdlScaleTxt(S.models[S.placing], 1) : ''} · <b>빈 땅</b>을 누르면 그 자리에, <b>매스</b>를 누르면 그 매스를 지우고 같은 위치·각도로 놓아요 <button class="btn" id="phCancel">취소 (Esc)</button>`;
  $('phCancel').onclick = () => { S.placing = null; renderPlaceHint(); };
}
function placeModelAt(pt) {
  const M = S.model, st = M.st, d = M.d, id = S.placing;
  const g = R.siteGroup || R.root.children[0];
  const lp = g.worldToLocal(pt.clone());
  const xm = lp.x * st.scale / 1000 - d.W / 2, ym = d.H / 2 - lp.z * st.scale / 1000;
  pushHist(); clearGhost();
  S.edit.add.push({ id, x: xm, y: ym, rot: 0, s: 1 }); buzz(10);
  S.sel = 'a' + (S.edit.add.length - 1); S.placing = null; renderPlaceHint();
  toast('모델을 놓았어요. 그 자리 등고가 평평하게 다시 계산돼요.', 'ok');
  liveRebuild();
}

/* ── STEP 2 카드: 등고 정리 · 매스 재료 · 고정 방법 ── */
{
  const simpHints = ['데이터 높이 그대로 등고를 따요. 작은 굴곡과 조각까지 다 나와요.', '자잘한 굴곡과 작은 섬 조각을 정리해서, 대지의 큰 흐름(능선·골짜기·경사)이 분명하게 읽히게 해요.', '큰 지형만 남겨요. 조각 수와 커팅 시간이 크게 줄어서 빠른 매스 스터디 모형에 좋아요.'];
  const setSimp = v => { S.simp = v; document.querySelectorAll('#simpSeg button').forEach(b => { const on = +b.dataset.v === v; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); }); $('simpHint').textContent = simpHints[v]; };
  document.querySelectorAll('#simpSeg button').forEach(b => b.onclick = () => { setSimp(+b.dataset.v); fabStore.set('smm_simp', b.dataset.v); if (S.tab === 'v3d') liveRebuild(); });
  setSimp(+fabStore.get('smm_simp', 1));

  const sel = $('massMat');
  FAB_MASS.forEach(m => sel.add(new Option(m.name, m.id)));
  sel.value = fabStore.get('smm_mass', 'foam5');
  const how = { stack: '판 적층', block: '열선 커팅', print: '3D 프린트', none: '각인만' };
  $('massMats').innerHTML = FAB_MASS.map(m => `<button data-id="${m.id}" role="radio"><i style="background:${m.color}"></i><b>${m.short}</b><small>${how[m.how]}</small></button>`).join('');
  const syncMass = () => {
    const m = massMat(sel.value);
    $('massMats').querySelectorAll('button').forEach(b => { const on = b.dataset.id === m.id; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); });
    $('massHint').textContent = m.hint;
  };
  $('massMats').querySelectorAll('button').forEach(b => b.onclick = () => { sel.value = b.dataset.id; fabStore.set('smm_mass', b.dataset.id); syncMass(); sel.dispatchEvent(new Event('change')); });
  syncMass();

  const fixHints = { socket: '대지 판에 발자국보다 공차만큼 큰 구멍을 뚫어요. 매스가 판 한 장 두께만큼 박혀서 풀 없이 고정되고, 빼서 다른 안과 바꿔 끼울 수 있어요.', engrave: '대지에는 자리 선만 새기고, 매스는 그 위에 붙여요. 공차는 쓰지 않아요.' };
  const setFix = v => { S.massFix = v; document.querySelectorAll('#fixSeg button').forEach(b => { const on = b.dataset.v === v; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); }); $('fixHint').textContent = fixHints[v]; $('tol').disabled = v !== 'socket'; };
  document.querySelectorAll('#fixSeg button').forEach(b => b.onclick = () => { setFix(b.dataset.v); fabStore.set('smm_fix', b.dataset.v); if (S.tab === 'v3d') liveRebuild(); });
  setFix(fabStore.get('smm_fix', 'socket'));
}

// 새 범위로 다시 받으면 건물 편집 초기화
{ const og = $('go').onclick; $('go').onclick = async (...a) => { S.edit = null; S.sel = null; S.multi = new Set(); S.placing = null; FX.hist = []; renderPlaceHint(); return og.apply(this, a); }; }
// 처음 탭 상태 다시 맞춤
if (typeof syncProxies === 'function') syncProxies();

/* =====================================================================
   매스 디테일 3단계 (CityGML LOD 개념을 모형 크기에 맞게 단순화)
   1 단순: 발자국을 높이만큼 올린 블록 (LOD1)
   2 표준: 지붕 형태(낮은 집 = 박공, 나머지 = 평지붕+난간) · 고층 저층부(포디움)+후퇴 타워 · 옥탑 (LOD2)
   3 정밀: 표준 + 층마다 슬래브 띠 · 모임지붕/처마 · 초고층 2단 후퇴 (LOD3 느낌)
   지붕 모양은 데이터에 거의 없어서 높이·면적·모양으로 추정하고, 건물마다 직접 바꿀 수 있어요.
   ===================================================================== */
S.lod = +fabStore.get('smm_lod', 2);
function openRing(r) { const p = r.slice(); if (p.length > 1 && p[0][0] === p.at(-1)[0] && p[0][1] === p.at(-1)[1]) p.pop(); return p; }
function hullOf(pts) { return d3.polygonHull(pts) || pts; }
// 최소 넓이 회전 사각형 (볼록 껍질 변 방향 중에서)
function obbOf(pts) {
  const h = hullOf(pts); let best = null;
  for (let i = 0; i < h.length; i++) {
    const a = h[i], b = h[(i + 1) % h.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1e-6) continue;
    const ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L;
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
    for (const p of h) { const u = p[0] * ux + p[1] * uy, v = -p[0] * uy + p[1] * ux; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
    const A = (u1 - u0) * (v1 - v0);
    if (!best || A < best.A) best = { A, ux, uy, u0, u1, v0, v1 };
  }
  if (!best) return null;
  // u = 긴 방향이 되게
  if (best.u1 - best.u0 < best.v1 - best.v0) best = { A: best.A, ux: -best.uy, uy: best.ux, u0: best.v0, u1: best.v1, v0: -best.u1, v1: -best.u0 };
  best.P = (u, v) => [u * best.ux - v * best.uy, u * best.uy + v * best.ux];
  best.long = best.u1 - best.u0; best.short = best.v1 - best.v0;
  return best;
}
function ringInside(inner, outer) { return inner.every(p => d3.polygonContains(outer, p)); }
function massForm(b, st, lod) {
  const s = 1000 / st.scale, hm = b.h * s, pts = openRing(b.pts), A = ringArea(pts), Areal = A / (s * s);
  const F = { tiers: [{ ring: pts, z0: 0, z1: hm }], roof: null, parapet: null, core: null, bands: false, hm };
  if (lod < 2 || pts.length < 3 || hm < .6) return F;
  const ob = obbOf(pts), rect = ob ? A / ob.A : 0, floors = Math.max(1, Math.round(b.h / 3.2));
  let roof = (S.edit && S.edit.roof && S.edit.roof[b.key]) || 'auto';
  if (roof === 'auto') roof = (b.h <= 13 && floors <= 4 && Areal < 600 && rect > .72) ? (lod >= 3 ? 'hip' : 'gable') : 'flat';
  b.roofAuto = roof;
  if ((roof === 'gable' || roof === 'hip') && ob) {
    const rh = Math.min(ob.short * .36, hm * .5), eave = hm - rh, ov = lod >= 3 ? Math.min(.6 * s, ob.short * .06) : 0;
    F.tiers = [{ ring: pts, z0: 0, z1: eave }];
    F.roof = { type: roof, ob, z0: eave, z1: hm, ov };
    return F;
  }
  // 평지붕: 고층이면 포디움 + 후퇴 타워
  let top = pts;
  if (b.h >= 24 && Areal > 250) {
    const ph = Math.min(7.5 * s, hm * .3), inset = clamp(Math.min(3 * s, (ob ? ob.short : Math.sqrt(A)) * .12), .5, 20);
    const tw = openRing(offsetRing(pts, -inset));
    if (ringArea(tw) > A * .3 && ringInside(tw, pts)) {
      F.tiers = [{ ring: pts, z0: 0, z1: ph }, { ring: tw, z0: ph, z1: hm }]; top = tw;
      if (lod >= 3 && b.h >= 60) {
        const t2 = openRing(offsetRing(pts, -inset * 2.2));
        if (ringArea(t2) > A * .2 && ringInside(t2, tw)) { F.tiers[1].z1 = hm * .72; F.tiers.push({ ring: t2, z0: hm * .72, z1: hm }); top = t2; }
      }
    }
  }
  const pt = Math.max(.35, .3 * s), ph2 = Math.max(.45, 1 * s), inner = openRing(offsetRing(top, -pt));
  if (ringArea(inner) > ringArea(top) * .25 && ringInside(inner, top)) F.parapet = { ring: top, hole: inner, z0: hm, z1: hm + ph2 };
  if (b.h >= 15) {
    const ta = ringArea(top), side = clamp(Math.sqrt(ta) * .26, 1, 30), c = d3.polygonCentroid(top);
    const box = [[c[0] - side / 2, c[1] - side / 2], [c[0] + side / 2, c[1] - side / 2], [c[0] + side / 2, c[1] + side / 2], [c[0] - side / 2, c[1] + side / 2]];
    if (ta > (8 * s) ** 2 && ringInside(box, top)) F.core = { ring: box, z0: hm, z1: hm + Math.max(.8, 3.5 * s) };
  }
  if (lod >= 3 && 3.2 * s >= .8) F.bands = { fh: 3.2 * s, th: Math.max(.25, .3 * s), inset: Math.max(.2, .3 * s) };
  return F;
}
function extrudeRing(ring, z0, z1, hole) {
  const sh = new THREE.Shape(ring.map(([x, y]) => new THREE.Vector2(x, -y)));
  if (hole) sh.holes.push(new THREE.Path(hole.map(([x, y]) => new THREE.Vector2(x, -y))));
  const geo = new THREE.ExtrudeGeometry(sh, { depth: Math.max(.01, z1 - z0), bevelEnabled: false });
  geo.rotateX(-Math.PI / 2); geo.translate(0, z0, 0);
  return geo;
}
// 박공/모임지붕 솔리드 (바깥쪽으로 면 방향 자동 정렬)
function roofGeo(R0) {
  const { ob, z0, z1, ov, type } = R0;
  const u0 = ob.u0 - ov, u1 = ob.u1 + ov, v0 = ob.v0 - ov, v1 = ob.v1 + ov, vm = (v0 + v1) / 2;
  const hip = type === 'hip' ? Math.min((v1 - v0) / 2, (u1 - u0) * .45) : 0;
  const P3 = (u, v, z) => { const [x, y] = ob.P(u, v); return [x, z, y]; };
  const a = P3(u0, v0, z0), b = P3(u1, v0, z0), c = P3(u1, v1, z0), d = P3(u0, v1, z0), r0 = P3(u0 + hip, vm, z1), r1 = P3(u1 - hip, vm, z1);
  const T = [[a, b, r1], [a, r1, r0], [c, d, r0], [c, r0, r1], [a, d, r0], [b, r1, c], [a, c, b], [a, d, c]];
  const cen = [0, 1, 2].map(i => (a[i] + b[i] + c[i] + d[i] + r0[i] + r1[i]) / 6), pos = [];
  for (let [p, q, r] of T) {
    const n = [(q[1] - p[1]) * (r[2] - p[2]) - (q[2] - p[2]) * (r[1] - p[1]), (q[2] - p[2]) * (r[0] - p[0]) - (q[0] - p[0]) * (r[2] - p[2]), (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])];
    const m = [(p[0] + q[0] + r[0]) / 3 - cen[0], (p[1] + q[1] + r[1]) / 3 - cen[1], (p[2] + q[2] + r[2]) / 3 - cen[2]];
    if (n[0] * m[0] + n[1] * m[1] + n[2] * m[2] < 0) [q, r] = [r, q];
    pos.push(...p, ...q, ...r);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
  return g;
}
function formMesh(F, mat, sink) {
  const grp = new THREE.Group(), add = geo => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; grp.add(m); };
  F.tiers.forEach((t, i) => {
    const z0 = i === 0 ? t.z0 - sink : t.z0;
    if (F.bands) {
      const core = openRing(offsetRing(t.ring, -F.bands.inset));
      const ok = ringArea(core) > ringArea(t.ring) * .3 && ringInside(core, t.ring);
      add(extrudeRing(ok ? core : t.ring, z0, t.z1));
      if (ok) { // 층마다 바깥으로 살짝 나온 슬래브 띠
        const n = Math.max(1, Math.round((t.z1 - t.z0) / F.bands.fh)), th = F.bands.th;
        if (i === 0) add(extrudeRing(t.ring, z0, t.z0 + th));
        for (let f = 1; f <= n; f++) { const z = t.z0 + (t.z1 - t.z0) * f / n; add(extrudeRing(t.ring, z - th, z)); }
      }
    } else add(extrudeRing(t.ring, z0, t.z1));
  });
  if (F.roof) add(roofGeo(F.roof));
  if (F.parapet) add(extrudeRing(F.parapet.ring, F.parapet.z0 - .01, F.parapet.z1, F.parapet.hole));
  if (F.core) add(extrudeRing(F.core.ring, F.core.z0 - .01, F.core.z1));
  return grp;
}
// 판으로 쌓는 매스: 층(단)마다 발자국이 바뀌는 대로 판을 나눔 (지붕 경사는 판으로 안 돼서 3D 프린트 안내)
function massStackPieces(M, MASS) {
  const { st } = M, out = [];
  for (const b of M.bld) {
    if (b.model || ringArea(b.pts) < 1) continue;
    const F = massForm(b, st, S.lod), parts = F.tiers.map((t, i) => ({ ring: t.ring, h: t.z1 - t.z0 + (i === 0 ? (b.sink || 0) : 0), tag: F.tiers.length > 1 ? `-${i + 1}` : '' }));
    if (F.roof) parts[0].h += (F.roof.z1 - F.roof.z0) * .5; // 경사 지붕은 평균 높이만큼 판으로
    if (F.core) parts.push({ ring: F.core.ring, h: F.core.z1 - F.core.z0, tag: '-R' });
    for (const pt of parts) {
      const ring = pt.ring, nL = Math.max(1, Math.round(pt.h / MASS.t));
      const xs = ring.map(p => p[0]), ys = ring.map(p => p[1]), mx = Math.min(...xs), my = Math.min(...ys);
      const pr = ring.map(([x, y]) => [x - mx, y - my]), name = `B${b.n}${pt.tag}`;
      let lab = null;
      for (let c = 0; c < nL && out.length < 3000; c++) {
        const pc = { kind: 'bld', layer: -1, label: name, name, polys: [[pr.concat([pr[0]])]], engrave: [], labels: [], texts: [], tw: Math.max(...xs) - mx, th: Math.max(...ys) - my, ox: mx, oy: my, count: nL, b, shapeKey: name };
        if (c === 0) { placeLabelPoly(pc, name, 1.8); lab = pc.labels; } else pc.labels = lab;
        out.push(pc);
      }
    }
  }
  return out;
}

/* 디테일 단계 버튼 */
{
  const hints = ['발자국을 높이만큼 올린 블록이에요. 넓은 범위 · 작은 축척에서 가장 깔끔해요.', '낮은 집은 박공지붕, 나머지는 평지붕+난간, 고층은 저층부와 뒤로 물러난 타워, 옥탑까지 넣어요.', '표준에 더해 층마다 슬래브 띠, 모임지붕과 처마, 초고층 2단 후퇴까지 넣어요. 3D 프린트(1:500~1:1000)에 잘 맞아요.'];
  const setLod = v => { S.lod = v; document.querySelectorAll('#lodSeg button').forEach(b => { const on = +b.dataset.v === v; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); }); $('lodHint').textContent = hints[v - 1]; };
  document.querySelectorAll('#lodSeg button').forEach(b => b.onclick = () => { setLod(+b.dataset.v); fabStore.set('smm_lod', b.dataset.v); if (S.tab === 'v3d') liveRebuild(); });
  setLod(S.lod);
}
/* 선택한 건물의 위경도 · 위성 썸네일 */
function bLatLon(b) {
  const M = S.model, st = M.st, d = M.d, c = d3.polygonCentroid(openRing(b.pts));
  const u = c[0] * st.scale / 1000 - d.W / 2, v = d.H / 2 - c[1] * st.scale / 1000, t = (d.rot || 0) * Math.PI / 180;
  const xm = u * Math.cos(t) - v * Math.sin(t), ym = u * Math.sin(t) + v * Math.cos(t);
  return [d.b.lat + ym / 110540, d.b.lon + xm / (111320 * Math.cos(d.b.lat * Math.PI / 180))];
}
function satThumb(lat, lon) {
  const z = 18, X = lon2tx(lon, z), Y = lat2ty(lat, z), tx = Math.floor(X), ty = Math.floor(Y);
  const W = 248, H = 132, px = (X - tx) * 256, py = (Y - ty) * 256;
  let img = '';
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++)
    img += `<img alt="" loading="lazy" src="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${ty + j}/${tx + i}" style="left:${W / 2 - px + i * 256}px;top:${H / 2 - py + j * 256}px">`;
  return `<div class="sat" style="width:${W}px;height:${H}px">${img}<i class="pin"></i><small>위성사진 Esri</small></div>`;
}

/* =====================================================================
   v1.3 빠르게 · 손맛
   - 판 배치(가장 무거움, 큰 대상지에서 10초 이상)는 3D 편집 중엔 건너뛰고
     제작 파일 탭을 열 때 또는 손을 멈추고 2.5초 뒤 뒤에서 계산 (FAB_GEN으로 오래된 계산 취소)
   - 지우기·옮기기·돌리기는 화면에서 먼저 바로 반응, 등고 다시 계산은 모아서 한 번
   ===================================================================== */
var FAB_GEN = 0;
let fabIdleT = null;
function fabSchedule(M) {
  clearTimeout(fabIdleT);
  // 제작 파일 탭을 보고 있으면: 기다리게 하지 말고 바로, 진행률을 보이며 계산
  if (S.tab === 'vSheets') { fabRunVisible(M); return; }
  const sb = $('sheets'); if (sb && M.laser && M.laser.pending) sb.innerHTML = '<div class="fabwait"><b>판 배치 준비 중</b><span>편집을 멈추면 뒤에서 계산해요. 이 탭을 열면 바로 계산해요.</span></div>';
  fabIdleT = setTimeout(function again() { if (S.model !== M) return; if (FX.drag || fabBusy) { fabIdleT = setTimeout(again, 1500); return; } fabEnsure(M, false).catch(() => { }); }, 2500);   // 바쁘면 버리지 않고 다시 시도
}
/* v3.2 판마다 크기 다르게: S.sheetBeds = ['600x400','600x400','400x300'] → 1·2번째 판은 600×400, 3번째부터(마지막 값이 끝까지)는 400×300.
   없으면 모든 판이 작업판(#bed) 크기. 크기가 같은 판끼리 묶어서 배치하고, 그 크기로 채운 만큼만 떼어 내고 남은 조각은 다음 크기 판에 다시 배치해요. */
const bedKey = (st, s) => (s.bw || st.bedW) + 'x' + (s.bh || st.bedH);
async function nestTerrain(items, st, L, prog) {
  const plan = S.sheetBeds && S.sheetBeds.length && S.sheetBedsG === st.bedW + 'x' + st.bedH ? S.sheetBeds : null, glob = st.bedW + 'x' + st.bedH;
  const bedAt = i => plan ? plan[Math.min(i, plan.length - 1)] : glob;
  const split = st.hollow && +fabStore.get('smm_split', 1) > 0;
  let rest = items, out = [];
  for (let guard = 0; rest.length && guard < 60; guard++) {
    const i = out.length, b = bedAt(i), [W, H] = b.split('x').map(Number);
    let c = Infinity;
    if (plan) { let j = i; while (j < plan.length && plan[j] === b) j++; c = j >= plan.length ? Infinity : j - i; }
    let sh = await nestBest(rest, W, H, L.margin, st.gap, prog, 0, true);
    // 이 판보다 큰 조각(혼자 한 장 차지)은 뒤쪽 더 큰 판으로 넘김 — 마지막 크기 판에서도 안 들어가면 그때 '큰 조각' 경고
    const bad = sh.filter(x => x.items.some(e => e.it.oversize)), good = sh.filter(x => !bad.includes(x));
    const keep = good.slice(0, c);
    if (c === Infinity || (!bad.length && sh.length <= c) || !keep.length) { sh = await squeezeLast(sh, W, H, L.margin, st.gap, split); sh.forEach(x => { x.bw = W; x.bh = H; }); out.push(...sh); rest = []; break; }
    dropGrid(keep); keep.forEach(x => { x.bw = W; x.bh = H; }); out.push(...keep);
    rest = [...good.slice(c), ...bad].flatMap(x => x.items.map(e => e.it)); rest.forEach(it => { it.oversize = false; });
  }
  return out;
}
async function fabEnsure(M, visible) {
  const L = M.laser; if (!L || !L.pending) return;
  if (L.running) return L.running;
  const st = M.st, MASS = L.MASS, gen = FAB_GEN;
  L.running = (async () => {
    // 보이는 진행률: 전체를 0~100%로. 단계별 구간(지형 배치 0~55 · 마지막 판 줄이기 ~62 · 매스 배치 ~90 · 마무리 ~100) + 걸린 시간
    const t0 = Date.now(); let shown = 0, lastMsg = '';
    const show = (pct, txt) => { shown = Math.max(shown, Math.min(99, pct)); if (txt) lastMsg = txt; setProgress(shown, `${lastMsg} · ${Math.round((Date.now() - t0) / 1000)}초`); };
    const prog = visible ? (p, t) => show(p * 100, t) : () => { };
    let tick = 0; if (visible) tick = setInterval(() => show(shown), 500);   // 계산 중에도 걸린 시간이 계속 올라가서 멈춘 게 아님을 알 수 있게
    try {
      if (visible) { show(1, '제작 파일 준비 시작 — 조각을 판에 배치해요'); await yieldUI(); }
      // 속을 비운 테두리 조각은 네 쪽(ㄱ자)으로 나눠야 서로 끼워져서 판이 크게 줄어요
      const nestItems = splitForNest(L.pieces, st);
      L.splitN = nestItems.length - L.pieces.length;
      let sheets = await nestTerrain(nestItems, st, L, p => prog(p * .55, '지형 조각을 판에 배치하는 중 (판을 적게 쓰는 배치 찾기)'));
      L.splitN = sheets.reduce((s, x) => s + x.items.length, 0) - L.pieces.length;
      sheets.forEach(s => { s.group = 'terrain'; s.mat = st.matName; s.t = st.t; });
      let msheets = [];
      if (L.reuse) { msheets = L.reuse.m; L.reuse = null; }
      else if (L.bldPieces.length) { msheets = await nestBest(L.bldPieces, st.bedW, st.bedH, L.margin, st.gap, p => prog(.64 + p * .26, '매스 조각을 판에 배치하는 중…'), 0, true); msheets = await squeezeLast(msheets, st.bedW, st.bedH, L.margin, st.gap, false); msheets.forEach(s => { s.group = 'mass'; s.mat = MASS.name; s.t = MASS.t; s.bw = st.bedW; s.bh = st.bedH; }); }
      prog(.92, '매스 조립 틀 만드는 중…');
      const tpl = L.reuseTpl !== undefined ? L.reuseTpl : ((MASS.how === 'block' || MASS.how === 'stack') ? await massTemplates(M, MASS) : null);
      L.reuseTpl = undefined;
      prog(.98, '화면에 그리는 중…'); await yieldUI();
      if (gen !== FAB_GEN || S.model !== M) throw new Error('cancel');
      Object.assign(L, { sheets: [...sheets, ...msheets], tSheets: sheets, mSheets: msheets, pending: false });
      M.templates = tpl;
      renderSheets(M);
      if (typeof syncProxies === 'function') syncProxies();
    } finally { L.running = null; tick && clearInterval(tick); }
  })();
  return L.running;
}
// 보이는 계산: 진행 창(%·걸린 시간) + 중간에 모형이 바뀌어 취소돼도 새 모형으로 자동 재시작 (멈춘 채로 남지 않게)
let fabVisTry = 0;
function fabRunVisible(M) {
  if (!M || !M.laser || !M.laser.pending) { const b = $('busy'); b && b.classList.remove('on'); return; }
  clearTimeout(fabIdleT);
  const b = $('busy'), sb = $('sheets');
  if (sb) sb.innerHTML = '<div class="fabwait"><b>제작 파일 만드는 중…</b><span>화면 가운데 진행률을 확인하세요. 모형을 바꾸면 자동으로 다시 계산해요.</span></div>';
  if (fabBusy) { setProgress(1, '모형을 다시 계산하는 중… 끝나면 바로 이어서 해요'); b && b.classList.add('on'); fabIdleT = setTimeout(() => { if (S.tab === 'vSheets') fabRunVisible(S.model); }, 800); return; }
  setProgress(1, '제작 파일 준비 시작…'); b && b.classList.add('on');
  fabEnsure(M, true).then(() => { fabVisTry = 0; }).catch(e => {
    if (e && e.message === 'cancel' && fabVisTry++ < 40) { setTimeout(() => { if (S.tab === 'vSheets') fabRunVisible(S.model); }, 400); return; }
    if (sb) sb.innerHTML = '<div class="fabwait"><b>제작 파일을 만들지 못했어요</b><span>' + (e && e.message ? e.message : '알 수 없는 오류') + ' — 아래 버튼으로 다시 시도하세요.</span><button class="btn pri" id="fabRetry">다시 계산</button></div>';
    const rb = $('fabRetry'); if (rb) rb.onclick = () => { fabVisTry = 0; fabRunVisible(S.model); };
  }).finally(() => { if (!(S.model && S.model.laser && S.model.laser.pending)) { b && b.classList.remove('on'); setProgress(100, '완성!'); setTimeout(() => { $('busy') && $('busy').classList.remove('on'); }, 50); } });
}
{ const og = showTab; showTab = function (v) { og(v); const M = S.model; if (v === 'vSheets' && M && M.laser && M.laser.pending) fabRunVisible(M); }; }

// 원래 건물을 내 모델로: 모델 실제 크기 그대로(축척 맞춤), 자리 가운데·건물 방향으로 놓기 → 끌어서 옮길 수 있음
function replaceReal(b, id) {
  if (!id) return;
  const M = S.model, d = M.d, sc = M.st.scale / 1000, r = obbOf(openRing(b.pts));
  const ang = r ? Math.atan2(-r.uy, r.ux) : 0;
  pushHist();
  S.edit.del.add(b.key); delete S.edit.repl[b.key];
  S.edit.add.push({ id, x: b.c[0] * sc - d.W / 2, y: d.H / 2 - b.c[1] * sc, rot: ang, s: 1, from: b.key });
  S.sel = 'a' + (S.edit.add.length - 1); buzz(10);
  toast('모델 원래 크기를 축척에 맞춰 놓았어요. 끌어서 옮기고 Q/E로 돌려요.', 'ok');
  liveRebuild();
}
// 원본 파일 대비 몇 분의 1인지: 파일 단위와 상관없이 (원본 축척 × 크기 배율) ÷ 모형 축척
// 모델을 위에서 본 실제 윤곽(실루엣): 사각형 큰 틀이 아니라 모델 모양대로 등고 파기·소켓·각인을 하기 위함
const FP_CACHE = new WeakMap();
function modelFootprint(md, rx, rz, hs) {
  // hs(모델 단위) 가 있으면: 가장 낮은 점에서 hs 높이까지의 단면 = 소켓(판에 박히는 바닥)이 실제로 차지하는 모양
  const key = (rx || 0).toFixed(3) + '|' + (rz || 0).toFixed(3) + (hs > 0 ? '|h' + hs.toFixed(4) : '');
  let c = FP_CACHE.get(md); if (!c) FP_CACHE.set(md, c = {}); if (key in c) return c[key];
  let ring = null;
  try {
    md.obj.updateMatrixWorld(true);
    const e = new THREE.Euler(rx || 0, 0, rz || 0, 'YXZ'), v = new THREE.Vector3(), P = [];
    let mnx = 1e9, mxx = -1e9, mnz = 1e9, mxz = -1e9, mny = 1e9;
    const V = [];   // [x, y, z] 꼭짓점 (삼각형 순서)
    md.obj.traverse(o => { if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return; const g = o.geometry, pa = g.attributes.position, ix = g.index, n = ix ? ix.count : pa.count; for (let i = 0; i < n; i++) { v.fromBufferAttribute(pa, ix ? ix.getX(i) : i).applyMatrix4(o.matrixWorld).applyEuler(e); V.push(v.x, v.y, v.z); if (v.y < mny) mny = v.y; } });
    if (hs > 0) {   // 바닥에서 hs 높이 아래 부분만 남기기 (삼각형을 그 높이에서 잘라냄)
      const yc = mny + hs, Q = [];
      for (let t = 0; t + 8 < V.length; t += 9) {
        const tri = [[V[t], V[t + 1], V[t + 2]], [V[t + 3], V[t + 4], V[t + 5]], [V[t + 6], V[t + 7], V[t + 8]]], poly = [];
        for (let i = 0; i < 3; i++) { const a = tri[i], b = tri[(i + 1) % 3], ia = a[1] <= yc, ib = b[1] <= yc;
          if (ia) poly.push(a);
          if (ia !== ib) { const f = (yc - a[1]) / (b[1] - a[1]); poly.push([a[0] + (b[0] - a[0]) * f, yc, a[2] + (b[2] - a[2]) * f]); } }
        for (let i = 1; i + 1 < poly.length; i++) Q.push(...poly[0], ...poly[i], ...poly[i + 1]);
      }
      V.length = 0; for (const q of Q) V.push(q);
    }
    for (let t = 0; t + 2 < V.length; t += 3) { const x = V[t], z = V[t + 2]; P.push(x, z); if (x < mnx) mnx = x; if (x > mxx) mxx = x; if (z < mnz) mnz = z; if (z > mxz) mxz = z; }
    if (!P.length) throw new Error('empty');
    const N = 260, s = Math.max(mxx - mnx, mxz - mnz) / N || 1, pad = 3, w = Math.ceil((mxx - mnx) / s) + pad * 2 + 1, hh = Math.ceil((mxz - mnz) / s) + pad * 2 + 1, grid = new Float32Array(w * hh);
    const cx = x => Math.floor((x - mnx) / s) + pad, cz = z => Math.floor((z - mnz) / s) + pad;
    for (let t = 0; t + 5 < P.length; t += 6) {   // 삼각형을 칸에 칠하기
      const ax = P[t], az = P[t + 1], bx = P[t + 2], bz = P[t + 3], qx = P[t + 4], qz = P[t + 5];
      const x0 = Math.min(cx(ax), cx(bx), cx(qx)), x1 = Math.max(cx(ax), cx(bx), cx(qx)), z0 = Math.min(cz(az), cz(bz), cz(qz)), z1 = Math.max(cz(az), cz(bz), cz(qz));
      const den = (bz - qz) * (ax - qx) + (qx - bx) * (az - qz);
      if (x1 - x0 < 2 && z1 - z0 < 2) { for (let zz = z0; zz <= z1; zz++) for (let xx = x0; xx <= x1; xx++) grid[zz * w + xx] = 1; continue; }
      if (Math.abs(den) < 1e-12) { for (let zz = z0; zz <= z1; zz++) for (let xx = x0; xx <= x1; xx++) grid[zz * w + xx] = 1; continue; }
      for (let zz = z0; zz <= z1; zz++) for (let xx = x0; xx <= x1; xx++) {
        const px = mnx + (xx - pad + .5) * s, pz = mnz + (zz - pad + .5) * s, l1 = ((bz - qz) * (px - qx) + (qx - bx) * (pz - qz)) / den, l2 = ((qz - az) * (px - qx) + (ax - qx) * (pz - qz)) / den, l3 = 1 - l1 - l2, eps = -1e-7;
        if (l1 >= eps && l2 >= eps && l3 >= eps) grid[zz * w + xx] = 1;
      }
    }
    // 틈 메우기: 한 칸 부풀렸다가(닫힘) 다시 깎아서 크기는 그대로 — 예전엔 부풀리기만 해서 윤곽이 1% 가까이 커졌어요
    const g1 = new Float32Array(grid); for (let zz = 1; zz < hh - 1; zz++) for (let xx = 1; xx < w - 1; xx++) if (grid[zz * w + xx]) { g1[zz * w + xx - 1] = g1[zz * w + xx + 1] = g1[(zz - 1) * w + xx] = g1[(zz + 1) * w + xx] = 1; }
    const g2 = new Float32Array(g1.length); for (let zz = 1; zz < hh - 1; zz++) for (let xx = 1; xx < w - 1; xx++) { const q = zz * w + xx; if (g1[q] && g1[q - 1] && g1[q + 1] && g1[q - w] && g1[q + w]) g2[q] = 1; }
    const polys = d3.contours().size([w, hh]).thresholds([.5])(g2)[0].coordinates;
    let best = null, ba = 0; for (const poly of polys) { const r = poly[0]; let a = 0; for (let i = 0; i < r.length; i++) { const [x1, y1] = r[i], [x2, y2] = r[(i + 1) % r.length]; a += x1 * y2 - x2 * y1; } a = Math.abs(a / 2); if (a > ba) { ba = a; best = r; } }
    if (best && best.length > 3) {
      let pts = best.slice(0, -1).map(([gx, gz]) => [mnx + (gx - pad) * s, mnz + (gz - pad) * s]);
      // 점 줄이기 (Ramer–Douglas–Peucker, 허용 오차 ≈ 칸 크기의 0.7배)
      const tol = s * .45, simp = (a, b0, b1, out) => { let md2 = 0, mi = -1; const [x1, y1] = a[b0], [x2, y2] = a[b1], dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1; for (let i = b0 + 1; i < b1; i++) { const d = Math.abs((a[i][0] - x1) * dy - (a[i][1] - y1) * dx) / L; if (d > md2) { md2 = d; mi = i; } } if (md2 > tol) { simp(a, b0, mi, out); simp(a, mi, b1, out); } else out.push(a[b1]); };
      let fi = 1, fd = 0; pts.forEach((q, i) => { const d = Math.hypot(q[0] - pts[0][0], q[1] - pts[0][1]); if (d > fd) { fd = d; fi = i; } });   // 닫힌 윤곽은 가장 먼 점에서 둘로 나눠 줄임
      const cl = pts.concat([pts[0]]), out = [pts[0]]; simp(cl, 0, fi, out); simp(cl, fi, pts.length, out); out.pop(); pts = out;
      if (pts.length >= 4) ring = pts;
    }
  } catch (err) { console.warn('footprint', err); }
  c[key] = ring; return ring;
}
// 기울인(X·Z) 모델의 위에서 본 크기와 높이 (모델 단위, 바닥 가운데 기준 → 가장 낮은 점이 땅에 닿게). Y 회전은 호출한 쪽에서 처리
function tiltExt(md, rx, rz) {
  if (!rx && !rz) return { w: md.size.x, d: md.size.z, h: md.size.y };
  const e = new THREE.Euler(rx || 0, 0, rz || 0, 'YXZ'), v = new THREE.Vector3(), mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
  for (const x of [-.5, .5]) for (const y of [0, 1]) for (const z of [-.5, .5]) { v.set(x * md.size.x, y * md.size.y, z * md.size.z).applyEuler(e); [v.x, v.y, v.z].forEach((q, i) => { mn[i] = Math.min(mn[i], q); mx[i] = Math.max(mx[i], q); }); }
  return { w: mx[0] - mn[0], d: mx[2] - mn[2], h: mx[1] - mn[1] };
}
function origN(md, s) { return S.model.st.scale / ((md.oscale || 1) * (s || 1)); }
function origTxt(md, s) { const n = origN(md, s); return '원본 파일의 1:' + (n >= 10 ? Math.round(n).toLocaleString() : n.toFixed(2)); }
function mdlScaleTxt(md, s) {
  const k = mdlK(md) * s, f = 1000 / S.model.st.scale;
  return `실제 ${(md.size.x * k).toFixed(1)}×${(md.size.z * k).toFixed(1)}×${(md.size.y * k).toFixed(1)}m → 모형 ${(md.size.x * k * f).toFixed(1)}×${(md.size.z * k * f).toFixed(1)}×${(md.size.y * k * f).toFixed(1)}mm`;
}
function placedHTML(b) {
  const a = S.edit.add[+b.key.slice(1)], md = S.models[a.id]; if (!md) return '';
  const pct = Math.round((a.s || 1) * 100), deg = Math.round(((a.rot || 0) * 180 / Math.PI % 360 + 360) % 360);
  return `<div class="sc-scale"><i>1:${S.model.st.scale} 축척 적용 · <span id="scOrig">${origTxt(md, a.s || 1)}</span></i><b id="scDim">${mdlScaleTxt(md, a.s || 1)}</b></div>
    <label>원본 대비 축척 <small>직접 입력</small></label>
    <div class="row"><span class="osc">원본 1 : <input type="number" id="scN" min="1" step="1" value="${Math.round(origN(md, a.s || 1))}"></span><small class="hint" style="margin:0">예) 200 → 원본의 200분의 1</small></div>
    <label>크기 배율 <small id="scSv">${pct}%</small></label>
    <div class="row"><input type="range" id="scS" min="25" max="400" step="5" value="${pct}" aria-label="크기 배율"><button class="btn" id="scS1" title="모델 원래 크기">실제 크기</button></div>
    <label>방향 <small>${deg}°</small></label>
    <div class="row"><button class="btn" id="scRl" title="Q">↺ 15°</button><button class="btn" id="scRr" title="E">↻ 15°</button><button class="btn" id="scR90" title="Shift+Q">90°</button></div>
    <div class="hint sc-keys">끌어서 옮기기 · G 옮기기 / R 돌리기 / S 크기(화살표 손잡이) · Shift 끌면 1m 칸 · 방향키 1m · Q/E 돌리기 · Ctrl+Z 되돌리기</div>
    ${a.from ? '<button class="btn" id="scBack" style="width:100%;justify-content:center;margin-top:6px">원래 매스로 되돌리기</button>' : ''}`;
}
function bindPlaced(b) {
  if (!b.placed) return;
  const a = S.edit.add[+b.key.slice(1)], m = meshOf(b.key), s0 = a.s || 1, base = m ? m.scale.clone() : null;
  const sv = $('scS'); if (!sv) return;
  sv.oninput = () => { const v = +sv.value / 100; $('scSv').textContent = sv.value + '%'; $('scDim').textContent = mdlScaleTxt(S.models[a.id], v); if ($('scOrig')) $('scOrig').textContent = origTxt(S.models[a.id], v); if ($('scN')) $('scN').value = Math.round(origN(S.models[a.id], v)); if (m && base) { m.scale.set(base.x * v / s0, base.y * v / s0, base.z * v / s0); m.userData.sy = m.scale.y; R.dirty = true; } };
  sv.onchange = () => { pushHist(); a.s = +sv.value / 100; liveRebuild(); };
  if ($('scN')) $('scN').onchange = () => { const n = +$('scN').value; if (!(n > 0)) return; const md = S.models[a.id]; const s = clamp(S.model.st.scale / ((md.oscale || 1) * n), .05, 20); pushHist(); a.s = s; liveRebuild(); };
  $('scS1').onclick = () => { sv.value = 100; sv.oninput(); sv.onchange(); };
  $('scRl').onclick = () => rotSel(15); $('scRr').onclick = () => rotSel(-15); $('scR90').onclick = () => rotSel(90);
  if ($('scBack')) $('scBack').onclick = () => { pushHist(); S.edit.del.add(b.key); S.edit.del.delete(a.from); S.sel = a.from; liveRebuild(); };
}

/* =====================================================================
   도로: 축척에 따라 확 구분되게
   모형 폭 ≥ 1.2mm → 양쪽 경계선 2줄 각인 (차도가 띠로 읽힘) · 3D에선 진한 띠
   0.5~1.2mm → 가운데 한 줄 · 0.5mm 미만(작은 길) → 생략해서 지저분하지 않게
   ===================================================================== */
const ROAD_W_OSM = { motorway: 22, trunk: 20, primary: 16, secondary: 13, tertiary: 10, residential: 7, unclassified: 6, living_street: 5, minor: 6, service: 4, pedestrian: 5, track: 3, footway: 2, path: 1.5, cycleway: 2, steps: 2 };
function roadWidthM(r) {
  if (r.width > 0) return r.width;
  if (r.lanes > 0) return r.lanes * 3.2;
  const t = String(r.type || '').replace(/_link$/, '');
  return ROAD_W_OSM[t] || (typeof ROAD_W !== 'undefined' && ROAD_W[t]) || 6;
}
const ROAD_EDGE_MM = 1.2, ROAD_MIN_MM = .5;
function offsetLine(pts, d) {
  const n = pts.length, out = [];
  for (let i = 0; i < n; i++) {
    const p = pts[i], a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    let n1 = null, n2 = null;
    if (i > 0) { const dx = p[0] - a[0], dy = p[1] - a[1], L = Math.hypot(dx, dy) || 1; n1 = [-dy / L, dx / L]; }
    if (i < n - 1) { const dx = b[0] - p[0], dy = b[1] - p[1], L = Math.hypot(dx, dy) || 1; n2 = [-dy / L, dx / L]; }
    const m = n1 && n2 ? [n1[0] + n2[0], n1[1] + n2[1]] : (n1 || n2), ml = Math.hypot(m[0], m[1]) || 1;
    const cos = n1 && n2 ? Math.max(.35, (m[0] * n1[0] + m[1] * n1[1]) / ml) : 1; // 날카로운 꺾임은 제한
    out.push([p[0] + m[0] / ml * d / cos, p[1] + m[1] / ml * d / cos]);
  }
  return out;
}
const ROAD_FILL_STEP = .35; // 채움 각인 간격(mm) — 보통 레이저 빔 폭 0.1~0.2mm라 이 간격이면 면이 고르게 파여요
S.roadFill = fabStore.get('smm_roadfill', '1') !== '0';
function roadEngraveLines(M) {
  const out = [];
  for (const r of M.roads) {
    if (r.w < ROAD_MIN_MM) continue;
    if (r.w >= ROAD_EDGE_MM) {
      out.push(offsetLine(r, r.w / 2), offsetLine(r, -r.w / 2));
      if (S.roadFill !== false) { const n = Math.min(24, Math.floor(r.w / ROAD_FILL_STEP)); for (let i = 1; i < n; i++) { const o = -r.w / 2 + r.w * i / n; out.push(i % 2 ? offsetLine(r, o) : offsetLine(r, o).reverse()); } }
    }
    else out.push(r);
  }
  return out;
}
function roadModeTxt(M) {
  const ws = M.roads.map(r => r.w), edge = ws.filter(w => w >= ROAD_EDGE_MM).length, one = ws.filter(w => w >= ROAD_MIN_MM && w < ROAD_EDGE_MM).length, skip = ws.length - edge - one;
  return { edge, one, skip };
}
// 도로 = 판에 살짝 파인 각인 홈 (올리지 않음). 경사에서 층이 바뀌면 그 자리의 층 윗면에 붙도록 잘게 나눠서
function addRoads3d(M, layers, t) {
  const { mw, mh } = M, floorBy = {}, edgeBy = {};
  const inMod = ([x, y]) => x >= 0 && y >= 0 && x <= mw && y <= mh;
  const push = (o, k, arr) => { (o[k] = o[k] || []).push(...arr); };
  for (const r of M.roads) {
    if (r.w < ROAD_MIN_MM) continue;
    const w = Math.max(.6, r.w), Lf = offsetLine(r, w / 2), Rf = offsetLine(r, -w / 2), edge = r.w >= ROAD_EDGE_MM;
    for (let i = 1; i < r.length; i++) {
      if (!inMod(r[i - 1]) || !inMod(r[i])) continue;
      const len = Math.hypot(r[i][0] - r[i - 1][0], r[i][1] - r[i - 1][1]), n = Math.max(1, Math.ceil(len / .8));
      const lerp = (p, q, f) => [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f];
      for (let s2 = 0; s2 < n; s2++) {
        const f0 = s2 / n, f1 = (s2 + 1) / n, m = lerp(r[i - 1], r[i], (f0 + f1) / 2);
        const k = M.layerOf(M.elevAtMM(m[0], m[1]));
        const a = lerp(Lf[i - 1], Lf[i], f0), b = lerp(Lf[i - 1], Lf[i], f1), c = lerp(Rf[i - 1], Rf[i], f1), d = lerp(Rf[i - 1], Rf[i], f0), y = t + .012;
        push(floorBy, k, [a[0], y, a[1], d[0], y, d[1], b[0], y, b[1], b[0], y, b[1], d[0], y, d[1], c[0], y, c[1]]);
        if (edge) push(edgeBy, k, [a[0], y + .01, a[1], b[0], y + .01, b[1], d[0], y + .01, d[1], c[0], y + .01, c[1]]);
      }
    }
  }
  // 레이저로 태운 색: 판 색을 어둡게
  const base = new THREE.Color(M.st.matColor || '#c79a6b'), burnt = base.clone().multiplyScalar(.62), deep = base.clone().multiplyScalar(.38);
  const fm = new THREE.MeshStandardMaterial({ color: burnt, roughness: 1, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const em = new THREE.LineBasicMaterial({ color: deep, transparent: true, opacity: .85 });
  for (const k in floorBy) {
    if (!layers[k]) continue;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(floorBy[k], 3)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, fm); m.userData.terrain = true; m.userData.road = true; m.receiveShadow = true; layers[k].add(m);
    if (edgeBy[k]) { const eg = new THREE.BufferGeometry(); eg.setAttribute('position', new THREE.Float32BufferAttribute(edgeBy[k], 3)); const l = new THREE.LineSegments(eg, em); l.userData.terrain = true; layers[k].add(l); }
  }
}

/* =====================================================================
   3D 미리보기 말풍선: 마우스를 올리면 이름 · 실제 치수 · 모형 치수
   건물 = 이름/용도 · 가로×세로×높이(m) → mm · 몇 층 정도
   땅 = 해발 · 몇 번 판 · 도로 위면 도로 이름과 폭
   ===================================================================== */
function tipEl() { let t = $('tip3d'); if (!t) { t = document.createElement('div'); t.id = 'tip3d'; t.setAttribute('role', 'tooltip'); $('three').parentElement.appendChild(t); } return t; }
function hideTip() { const t = $('tip3d'); if (t) t.classList.remove('on'); }
function fmtM(m) { return m >= 100 ? m.toFixed(0) : m.toFixed(1); }
function nearRoad(M, x, y) {
  let best = null, bd = Infinity;
  for (const r of M.roads) {
    if (r.w < ROAD_MIN_MM) continue;
    for (let i = 1; i < r.length; i++) {
      const [ax, ay] = r[i - 1], [bx, by] = r[i], dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1;
      const t = clamp(((x - ax) * dx + (y - ay) * dy) / L2, 0, 1), d = Math.hypot(x - ax - t * dx, y - ay - t * dy);
      if (d < bd) { bd = d; best = r; }
    }
  }
  return best && bd <= Math.max(.8, best.w) / 2 + .4 ? best : null;
}
const ROAD_KO = { motorway: '고속도로', trunk: '간선도로', primary: '주간선도로', secondary: '보조간선도로', tertiary: '집산도로', residential: '주거지 도로', minor: '골목길', service: '진입로', footway: '보행로', path: '산책로', pedestrian: '보행자 도로', cycleway: '자전거길', steps: '계단', track: '농로' };
function showTip(e, m, hit) {
  const M = S.model, t = tipEl(); if (!M) return;
  const sc = M.st.scale, mm = v => v * 1000 / sc;
  let html = '';
  if (m) {
    const b = m.userData.b, r = obbOf(openRing(b.pts));
    const w = r ? (r.u1 - r.u0) * sc / 1000 : 0, dpt = r ? (r.v1 - r.v0) * sc / 1000 : 0;
    const hh = b.model ? (b.hModel || b.h) : b.h, src = b.src || {};
    const nm = src.name || (b.placed ? (S.models[b.model.id] || {}).name : '') || '';
    const use = src.use || src.usability || '';
    html = `<b>${nm || 'B' + b.n}</b>${nm ? `<small>B${b.n}</small>` : ''}${use ? `<small>${use}</small>` : ''}
      <div class="tq"><span>가로</span><em>${fmtM(Math.max(w, dpt))}m</em><i>${mm(Math.max(w, dpt)).toFixed(1)}mm</i>
      <span>세로</span><em>${fmtM(Math.min(w, dpt))}m</em><i>${mm(Math.min(w, dpt)).toFixed(1)}mm</i>
      <span>높이</span><em>${fmtM(hh)}m</em><i>${mm(hh).toFixed(1)}mm</i></div>
      <div class="tf">약 ${Math.max(1, Math.round(hh / 3))}층 · 1:${sc}${b.placed ? ' · 끌어서 옮기기' : ''}${(() => { try { if (!b.placed) return ''; const a = S.edit.add[+b.key.slice(1)], md = a && S.models[a.id]; return md ? ' · <b>' + origTxt(md, a.s || 1) + '</b>' : ''; } catch (e) { return ''; } })()}</div>`;
  } else if (hit && R.siteGroup && R.siteGroup.parent === R.root) {
    const l = R.siteGroup.worldToLocal(hit.point.clone());
    if (l.x < 0 || l.z < 0 || l.x > M.mw || l.z > M.mh) { hideTip(); return; }
    const el = M.elevAtMM(l.x, l.z), k = M.layerOf(el), rd = nearRoad(M, l.x, l.z);
    html = rd ? `<b>${rd.name || ROAD_KO[String(rd.type).replace(/_link$/, '')] || '도로'}</b>${rd.name && ROAD_KO[rd.type] ? `<small>${ROAD_KO[rd.type]}</small>` : ''}
        <div class="tq"><span>폭</span><em>${fmtM(rd.wReal || rd.w * sc / 1000)}m</em><i>${rd.w.toFixed(1)}mm</i></div>
        <div class="tf">해발 ${el.toFixed(0)}m · ${k + 1}번 판 · ${rd.w >= ROAD_EDGE_MM ? '양쪽 경계선 각인' : '한 줄 각인'}</div>`
      : `<b>해발 ${el.toFixed(0)}m</b><small>${k + 1}번 판</small>
        <div class="tf">등고 간격 ${M.I.toFixed(1)}m = 판 ${M.st.t}mm · 모형 10mm = 실제 ${fmtM(10 * sc / 1000)}m</div>`;
  }
  if (!html) { hideTip(); return; }
  if (t.dataset.h !== html) { t.innerHTML = html; t.dataset.h = html; }
  const host = t.parentElement.getBoundingClientRect(), tw = t.offsetWidth || 200, th = t.offsetHeight || 80;
  let x = e.clientX - host.left + 16, y = e.clientY - host.top + 18;
  if (x + tw > host.width - 8) x = e.clientX - host.left - tw - 14;
  if (y + th > host.height - 8) y = e.clientY - host.top - th - 14;
  t.style.transform = `translate(${x}px,${y}px)`; t.classList.add('on');
}

/* =====================================================================
   지운 건물 자리: 조금 파인 자국
   레이저 = 테두리 + 촘촘한 빗금 각인 (빗금을 태우면 표면이 살짝 파여서 자리가 보여요)
   3D = 표면보다 0.4mm 낮은 어두운 바닥 + 안쪽 벽
   ===================================================================== */
function goneLines(ring) {
  const r = openRing(ring); if (r.length < 3) return [];
  const out = [r.concat([r[0]])], c = Math.SQRT1_2;
  const rot = ([x, y]) => [(x + y) * c, (y - x) * c], back = ([u, v]) => [(u - v) * c, (u + v) * c];
  const q = r.map(rot), vs = q.map(p => p[1]), v0 = Math.min(...vs), v1 = Math.max(...vs);
  const gap = Math.max(.6, (v1 - v0) / 120);
  for (let v = v0 + gap / 2; v < v1; v += gap) {
    const xs = [];
    for (let i = 0, j = q.length - 1; i < q.length; j = i++) { const [ax, ay] = q[i], [bx, by] = q[j]; if ((ay <= v) !== (by <= v)) xs.push(ax + (v - ay) * (bx - ax) / (by - ay)); }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) if (xs[k + 1] - xs[k] > .3) out.push([back([xs[k] + .15, v]), back([xs[k + 1] - .15, v])]);
  }
  return out;
}
function addGone3d(M, layers, t) {
  const depth = Math.min(.6, t * .25);
  const floor = new THREE.MeshStandardMaterial({ color: 0x7a5a3c, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  const wall = new THREE.MeshStandardMaterial({ color: 0x5e4029, roughness: 1, side: THREE.BackSide });
  const edge = new THREE.LineBasicMaterial({ color: 0xe2603a, transparent: true, opacity: .9 });
  for (const ring of M.gone) {
    const r = openRing(ring); if (r.length < 3) continue;
    const c = centroid(r), k = M.layerOf(M.elevAtMM(c[0], c[1])); if (!layers[k]) continue;
    const shape = new THREE.Shape(r.map(([x, y]) => new THREE.Vector2(x, -y)));
    const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false }); g.rotateX(-Math.PI / 2);
    const grp = new THREE.Group(); grp.userData.terrain = true; grp.userData.gone = true;
    const walls = new THREE.Mesh(g, wall); walls.position.y = t - depth + .01; grp.add(walls);
    const fg = new THREE.ShapeGeometry(shape); fg.rotateX(-Math.PI / 2);
    const fl = new THREE.Mesh(fg, floor); fl.position.y = t + .03; fl.material = floor.clone(); fl.material.transparent = true; fl.material.opacity = .55; grp.add(fl);
    const pts = r.concat([r[0]]).map(([x, y]) => new THREE.Vector3(x, t + .08, y));
    const ln = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), edge); grp.add(ln);
    layers[k].add(grp);
  }
}

/* =====================================================================
   판 아끼기: 속을 비운 테두리(채움 32% 미만, 큰 조각)는 가운데 십자로 잘라 ㄱ자 4쪽으로
   → 같은 크기 테두리끼리도 서로 맞물려 들어가서 판 수가 크게 줄어요
   각 쪽에는 같은 순서 번호가 새겨지고, 아래 판의 위치선에 맞춰 이어 붙이면 돼요
   ===================================================================== */
function clipSeg(a, b, x0, y0, x1, y1) { // Liang-Barsky
  let t0 = 0, t1 = 1; const dx = b[0] - a[0], dy = b[1] - a[1];
  for (const [p, q] of [[-dx, a[0] - x0], [dx, x1 - a[0]], [-dy, a[1] - y0], [dy, y1 - a[1]]]) {
    if (p === 0) { if (q < 0) return null; continue; }
    const r = q / p; if (p < 0) { if (r > t1) return null; if (r > t0) t0 = r; } else { if (r < t0) return null; if (r < t1) t1 = r; }
  }
  return [[a[0] + t0 * dx, a[1] + t0 * dy], [a[0] + t1 * dx, a[1] + t1 * dy]];
}
function clipLines(lines, x0, y0, x1, y1) {
  const out = [];
  for (const l of lines || []) {
    let cur = null;
    for (let i = 1; i < l.length; i++) {
      const s = clipSeg(l[i - 1], l[i], x0, y0, x1, y1);
      if (!s) { cur = null; continue; }
      if (cur && Math.hypot(cur.at(-1)[0] - s[0][0], cur.at(-1)[1] - s[0][1]) < 1e-6) cur.push(s[1]);
      else { cur = [s[0], s[1]]; out.push(cur); }
      if (s[1][0] !== l[i][0] || s[1][1] !== l[i][1]) cur = null;
    }
  }
  return out;
}
function splitForNest(pieces, st) {
  const lvl = +fabStore.get('smm_split', 1);
  if (!st.hollow || !lvl || !window.polygonClipping) return pieces;
  const SPLIT = lvl === 2 ? { max: 6, k: .25 } : { max: 4, k: .35 };
  const out = [], big = Math.min(st.bedW, st.bedH) * .3;
  for (const pc of pieces) {
    const fill = pieceArea(pc) / Math.max(1, pc.bw * pc.bh);
    if (fill > .32 || Math.max(pc.bw, pc.bh) < big) { out.push(pc); continue; }
    // 칸 수: 조각이 클수록 더 잘게 (한 칸이 작업판 짧은 변의 절반 정도)
    const n = Math.max(2, Math.min(SPLIT.max, Math.ceil(Math.max(pc.bw, pc.bh) / (Math.min(st.bedW, st.bedH) * SPLIT.k))));
    const xs = d3.range(n + 1).map(i => pc.bx + pc.bw * i / n), ys = d3.range(n + 1).map(i => pc.by + pc.bh * i / n);
    xs[0] -= 1; ys[0] -= 1; xs[n] += 1; ys[n] += 1;
    const cells = []; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) cells.push([xs[i], ys[j], xs[i + 1], ys[j + 1]]);
    const subs = [];
    try {
      for (const [x0, y0, x1, y1] of cells) {
        const res = polygonClipping.intersection(pc.polys, [[[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]]);
        for (const poly of res) {
          const sub = Object.assign({}, pc, { polys: [poly], engrave: clipLines(pc.engrave, x0, y0, x1, y1), labels: [], labelSpec: [], noLabel: false, parent: pc });
          if (pieceArea(sub) < 2) continue;
          let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
          for (const [x, y] of poly[0]) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); }
          Object.assign(sub, { bx: a, by: b, bw: c - a, bh: d - b });
          placeLabelPoly(sub, pc.name, 2.4);
          subs.push(sub);
        }
      }
    } catch (e) { out.push(pc); continue; }
    if (subs.length < 2) { out.push(pc); continue; }
    pc.split = subs.length; out.push(...subs);
  }
  return out;
}

// 제작 파일 화면: 판 아끼기 강도 (다시 배치만 하면 돼서 빠름)
{
  const og = renderSheets;
  renderSheets = function (M) {
    og(M);
    const L = M.laser, st = M.st, top = document.querySelector('#sheets .fabtop'); if (!top || !L) return;
    const lvl = +fabStore.get('smm_split', 1), pc = L.pieces.length;
    const box = document.createElement('div'); box.className = 'savebar';
    box.innerHTML = st.hollow
      ? `<b>판 아끼기</b><div class="seg-mini" role="radiogroup" aria-label="테두리 나누기">${[['0', '안 나눔'], ['1', '보통'], ['2', '최대']].map(([v, t]) => `<button data-split="${v}" class="${+v === lvl ? 'on' : ''}">${t}</button>`).join('')}</div>
        <span>${lvl ? `속을 비운 테두리를 잘게 나눠 서로 끼워 넣었어요 · 조각 ${pc}개 → ${pc + (L.splitN || 0)}개` : '테두리를 통째로 잘라요. 조각은 적지만 판을 많이 써요.'}</span>`
      : `<b>판 아끼기 꺼짐</b><span>속 비우기를 켜면 판이 보통 절반 이하로 줄어요.</span><button class="btn pri" id="saveOn">판 아끼기 켜기</button>`;
    top.parentNode.insertBefore(box, top);
    box.querySelectorAll('[data-split]').forEach(b => b.onclick = () => {
      // 계산 중에 눌러도 안전하게: 이전 계산이 취소돼도 자동으로 새로 시작하고, 실패하면 오류와 [다시 계산] 버튼을 보여줘요 (예전엔 오류를 숨기고 100%에서 멈췄어요)
      fabStore.set('smm_split', b.dataset.split); L.pending = true; FAB_GEN++; fabVisTry = 0;
      box.querySelectorAll('[data-split]').forEach(x => x.classList.toggle('on', x === b));
      fabRunVisible(M);
    });
    const on = $('saveOn'); if (on) on.onclick = () => { $('hollow').checked = true; $('hollow').dispatchEvent(new Event('change')); if (S.data) rebuild(); };
  };
}

/* =====================================================================
   지도에서 대상지 고르기 편하게
   - 판 크기에 맞추기: 고른 축척 × 판(여백 뺀) = 대상지 크기, 축척 바꾸면 따라 바뀜
   - 지도 위 점선 칸 = 판 한 장 (몇 장으로 나뉘는지 바로 보임)
   - 더블클릭한 곳으로 대상지 옮기기, 맞춤(F), 내 위치
   ===================================================================== */
(function mapFind() {
  if (typeof map === 'undefined' || !$('fitChips')) return;
  const SAFE = 12; // 판 여백(양쪽 5mm) + 여유
  let fit = null; try { fit = JSON.parse(fabStore.get('smm_fit', 'null')); } catch (e) { }
  let self = false;
  let sync = () => {
    $('fitChips').querySelectorAll('button').forEach(b => { const on = !!fit && b.dataset.fit === fit.bed; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); });
    $('fitOri').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.o === (fit ? fit.o : 'land')));
    $('fitN').querySelectorAll('button').forEach(b => b.classList.toggle('on', +b.dataset.n === (fit ? fit.n : 1)));
    document.querySelector('.fitbox').classList.toggle('active', !!fit);
  };
  // 맞추는 방법: 'scale' = 내가 고른 범위는 그대로, 축척을 바꿔 판에 맞춤(기본) · 'area' = 축척은 그대로, 범위를 판 크기로
  const NICE = [50, 100, 150, 200, 250, 300, 400, 500, 600, 750, 800, 1000, 1200, 1250, 1500, 2000, 2500, 3000, 4000, 5000, 6000, 7500, 10000, 12500, 15000, 20000, 25000];
  const sheetGeom = (W, H) => {
    let [bw, bh] = fit.bed.split('x').map(Number);
    const o = fit.o || (W >= H ? 'land' : 'port');
    if ((o === 'port') !== (bh > bw)) [bw, bh] = [bh, bw];
    const n = fit.n || 1, cols = n === 4 ? 2 : (n === 2 && bw >= bh ? 2 : 1), rows = n === 4 ? 2 : (n === 2 && bw < bh ? 2 : 1);
    return { uw: (bw - SAFE) * cols, uh: (bh - SAFE) * rows, n, o };
  };
  const apply = (quiet) => {
    if (!fit) return sync();
    const mode = fit.mode || 'scale';
    self = true;
    const bedSel = $('bed'); if ([...bedSel.options].some(o => o.value === fit.bed) && bedSel.value !== fit.bed) { bedSel.value = fit.bed; bedSel.dispatchEvent(new Event('input')); bedSel.dispatchEvent(new Event('change')); }
    if (mode === 'scale') {
      const W = +$('siteW').value, H = +$('siteH').value, g = sheetGeom(W, H);
      const need = Math.max(W * 1000 / g.uw, H * 1000 / g.uh), nice = NICE.find(v => v >= need) || Math.ceil(need / 1000) * 1000;
      if (+$('scale').value !== nice) {
        if ([...$('scale').options].some(o => +o.value === nice)) { $('scale').value = String(nice); $('scale').dispatchEvent(new Event('input')); if (typeof syncChips === 'function') syncChips(); }
        else { $('scaleCustom').value = nice; $('scaleCustom').dispatchEvent(new Event('change')); }
      }
      const mw = W * 1000 / nice, mh = H * 1000 / nice;
      $('fitNote').innerHTML = `<b>1:${nice}</b> · 모형 ${mw.toFixed(0)}×${mh.toFixed(0)}mm · 판 ${fit.bed.replace('x', '×')} ${g.n}장`;
    } else {
      const g = sheetGeom(+$('siteW').value, +$('siteH').value), sc = +$('scale').value / 1000;
      let W = Math.floor(g.uw * sc), H = Math.floor(g.uh * sc);
      const k = Math.min(1, 3000 / Math.max(W, H)); W = Math.max(10, Math.floor(W * k)); H = Math.max(10, Math.floor(H * k));
      $('siteW').value = W; $('siteH').value = H;
      $('siteW').dispatchEvent(new Event('input')); $('siteH').dispatchEvent(new Event('input'));
      $('fitNote').innerHTML = `<b>${W}×${H}m</b> · 판 ${fit.bed.replace('x', '×')} ${g.n}장${k < 1 ? ' (3km로 줄임)' : ''}`;
    }
    self = false;
    sync(); if (!quiet) { haptic && haptic(); fitView(); }
  };
  const save = () => fabStore.set('smm_fit', JSON.stringify(fit));
  const cur = () => fit || { bed: '600x400', o: null, n: 1, mode: 'scale' };
  $('fitChips').querySelectorAll('button').forEach(b => b.onclick = () => {
    if (fit && fit.bed === b.dataset.fit) { fit = null; save(); $('fitNote').textContent = '판을 고르면 지금 범위에 맞는 축척을 찾아요'; sync(); return; }
    fit = Object.assign(cur(), { bed: b.dataset.fit }); save(); apply();
  });
  $('fitOri').querySelectorAll('button').forEach(b => b.onclick = () => { fit = Object.assign(cur(), { o: b.dataset.o }); save(); apply(); });
  $('fitN').querySelectorAll('button').forEach(b => b.onclick = () => { fit = Object.assign(cur(), { n: +b.dataset.n }); save(); apply(); });
  $('fitMode').querySelectorAll('button').forEach(b => b.onclick = () => { fit = Object.assign(cur(), { mode: b.dataset.m }); save(); apply(); });
  { const os = sync; sync = () => { os(); $('fitMode').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.m === (fit ? fit.mode || 'scale' : 'scale'))); $('fitOri').querySelectorAll('button').forEach(b => b.classList.toggle('on', !!fit && fit.o === b.dataset.o)); }; }
  $('scale').addEventListener('input', () => { if (!self && fit && (fit.mode || 'scale') === 'area') apply(true); });
  // 다른 곳(재료·판 패널, 3D 판 고르기 등)에서 작업판을 바꾸면 '판 맞추기'도 그 판으로 따라감 (안 그러면 맞추기가 도로 덮어씀)
  $('bed').addEventListener('change', () => { if (self || (fit && fit.bed === $('bed').value)) return; fit = Object.assign(fit || cur(), { bed: $('bed').value }); save(); apply(true); });
  // 범위를 바꾸면(그리기·손잡이·직접 입력): 축척 맞추기면 축척을 다시 계산, 범위 맞추기면 맞추기를 끔
  let rt = null;
  ['siteW', 'siteH'].forEach(id => $(id).addEventListener('input', () => { if (self || !fit) return; if ((fit.mode || 'scale') === 'scale') { clearTimeout(rt); rt = setTimeout(() => apply(true), 120); } else { fit = null; save(); $('fitNote').textContent = '크기를 직접 바꿔서 판 맞추기를 껐어요'; sync(); } }));

  // 판 한 장 칸 (점선) — 레이저 모드에서만
  const grid = L.layerGroup().addTo(map);
  const drawGrid = () => {
    grid.clearLayers();
    if (S.mode !== 'laser' || typeof siteBBox !== 'function') return;
    const st = settings(), b = siteBBox();
    const mw = st.W * 1000 / st.scale, mh = st.H * 1000 / st.scale;
    // 판은 가로·세로 어느 쪽으로든 놓을 수 있으니 장수가 적은 방향으로
    let cw = st.bedW - 10, ch = st.bedH - 10;
    if (Math.ceil(mw / ch) * Math.ceil(mh / cw) < Math.ceil(mw / cw) * Math.ceil(mh / ch)) [cw, ch] = [ch, cw];
    const tx = Math.ceil(mw / cw), ty = Math.ceil(mh / ch);
    // 상자 좌표(u: 가로, v: 세로, m) → 위경도 (돌린 상자도 맞게)
    const t = (b.rot || 0) * Math.PI / 180, kx = 111320 * Math.cos(b.lat * Math.PI / 180);
    const F = (u, v) => [b.lat + (u * Math.sin(t) + v * Math.cos(t)) / 110540, b.lon + (u * Math.cos(t) - v * Math.sin(t)) / kx];
    const W2 = st.W / 2, H2 = st.H / 2, k = st.scale / 1000;
    const bottom = S.shape ? [b.s, b.lon] : [[-W2, -H2], [W2, -H2], [W2, H2], [-W2, H2]].map(([u, v]) => F(u, v)).sort((p, q) => p[0] - q[0])[0];
    const lab = txt => L.marker(bottom, { interactive: false, icon: L.divIcon({ className: 'tilelab', html: txt, iconSize: null }) }).addTo(grid);
    if (S.shape || tx * ty === 1) { lab(`판 ${tx * ty}장 · 모형 ${mw.toFixed(0)}×${mh.toFixed(0)}mm`); return; }
    const line = ll => L.polyline(ll, { color: '#1c2d36', weight: 1.3, opacity: .75, dashArray: '3 5', interactive: false }).addTo(grid);
    for (let i = 1; i < tx; i++) { const u = -W2 + i * cw * k; if (u < W2) line([F(u, -H2), F(u, H2)]); }
    for (let j = 1; j < ty; j++) { const v = H2 - j * ch * k; if (v > -H2) line([F(-W2, v), F(W2, v)]); }
    lab(`판 ${tx}×${ty} = ${tx * ty}장으로 나눠 붙여요 · 모형 ${mw.toFixed(0)}×${mh.toFixed(0)}mm`);
  };
  { const og = updateRect; updateRect = function () { og(); drawGrid(); }; }
  map.on('move', () => { if (S.shape) drawGrid(); });
  ['bed', 'scale', 'siteW', 'siteH'].forEach(id => $(id).addEventListener('input', drawGrid));
  document.querySelectorAll('#modeSeg button').forEach(b => b.addEventListener('click', drawGrid));

  // 대상지가 화면에 꽉 차는 줌
  window.siteZoom = () => {
    const b = siteBBox(), sz = map.getSize(), pad = L.point(Math.min(560, sz.x * .45), 200);
    return Math.min(18, map.getBoundsZoom(L.latLngBounds([b.s, b.w], [b.n, b.e]), false, pad));
  };
  const fitView = () => {
    if (S.shape) return map.flyToBounds(L.latLngBounds(S.shape.ll).pad(.25), { duration: .6 });
    const b = siteBBox(); map.flyTo([b.lat, b.lon], siteZoom(), { duration: .6 });
  };
  window.fitView = fitView;
  // 맞춤 = 지금 화면에 보이는 곳을 대상지로. 모형(판) 크기는 그대로, 축척만 바뀜 → 강서구 전체든 야구장 하나든 같은 크기 목업
  // 지도에서 판(목업)을 보여 줄 고정 틀: 패널·도구·검색창을 피한 빈 곳 가운데
  const vfArea = () => {
    const sz = map.getSize(), mr = map.getContainer().getBoundingClientRect(), gap = 20;
    const vis = el => el && el.offsetParent !== null && getComputedStyle(el).display !== 'none' ? el.getBoundingClientRect() : null;
    let L0 = gap; for (const el of [document.querySelector('aside'), $('drawbar')]) { const r = vis(el); if (r && r.width && r.left < mr.left + sz.x / 2) L0 = Math.max(L0, r.right - mr.left + gap); }
    const sb = vis($('searchbar')), T0 = Math.max(90, sb ? sb.bottom - mr.top + gap + 26 : 150), B0 = sz.y - 96, R0 = sz.x - gap - 30;
    return { L0, R0, T0, B0 };
  };
  window.vfArea = vfArea;
  const vfGeom = () => {
    const { L0, R0, T0, B0 } = vfArea();
    let vw = Math.max(80, R0 - L0) * .9, vh = Math.max(80, B0 - T0) * .9;
    // 판 비율 (판 맞추기 설정이 없으면 지금 작업판)
    const fit = fitGet();
    let [bw, bh] = fit.bed.split('x').map(Number); const n = fit.n || 1;
    const landView = vw >= vh, o = fit.o || (landView ? 'land' : 'port');
    if ((o === 'port') !== (bh > bw)) [bw, bh] = [bh, bw];
    const cols = n === 4 ? 2 : (n === 2 && bw >= bh ? 2 : 1), rows = n === 4 ? 2 : (n === 2 && bw < bh ? 2 : 1);
    const ar = ((bw - SAFE) * cols) / ((bh - SAFE) * rows);
    if (vw / vh > ar) vw = vh * ar; else vh = vw / ar;
    // 틀을 돌렸으면 돌린 모양이 빈 곳 안에 들어가게 줄임
    const rt = (S.vfRot || 0) * Math.PI / 180, ca = Math.abs(Math.cos(rt)), sa = Math.abs(Math.sin(rt)), AW = Math.max(80, R0 - L0) * .9, AH = Math.max(80, B0 - T0) * .9;
    const fr = Math.min(1, AW / (vw * ca + vh * sa), AH / (vw * sa + vh * ca)); vw *= fr; vh *= fr;
    const cx = (L0 + R0) / 2, cy = (T0 + B0) / 2;
    const c = map.containerPointToLatLng([cx, cy]);
    let W = map.distance(map.containerPointToLatLng([cx - vw / 2, cy]), map.containerPointToLatLng([cx + vw / 2, cy]));
    let H = map.distance(map.containerPointToLatLng([cx, cy - vh / 2]), map.containerPointToLatLng([cx, cy + vh / 2]));
    const k = Math.min(1, 3000 / Math.max(W, H)); W = Math.max(10, Math.round(W * k)); H = Math.max(10, Math.round(H * k));
    return { cx, cy, vw, vh, W, H, c, k, bw, bh, cols, rows, n };
  };
  window.vfGeom = vfGeom;
  const fitGet = () => { if (!fit) fit = cur(); fit.mode = 'scale'; return fit; };
  const fitToScreen = (quiet) => {
    const { cx, cy, vw, vh, W, H, c, k, bw, bh, cols, rows } = vfGeom();
    if (S.shape && typeof setShape === 'function') setShape(null);
    S.box.c = [c.lat, c.lng]; S.box.rot = S.vfRot || 0;
    self = true; $('siteW').value = W; $('siteH').value = H; $('siteW').dispatchEvent(new Event('input')); $('siteH').dispatchEvent(new Event('input')); self = false;
    save(); apply(true); updateRect();
    window.__vfLast = { cx, cy, vw, vh, W, H, capped: k < 1, bw, bh, cols, rows };
    if (quiet) return;
    toast(`보이는 곳 ${W}×${H}m → ${$('fitNote').textContent}${k < 1 ? ' (최대 3km로 줄였어요)' : ''}`, 'ok');
  };
  window.fitToScreen = fitToScreen;
  $('fitView').onclick = () => { fitToScreen(); haptic && haptic(); };
  $('fitView').title = '지금 보이는 곳을 대상지로 (모형 크기는 그대로, 축척만 바뀌어요) · 대상지로 돌아가기는 F';
  document.addEventListener('keydown', e => { if ((e.key === 'g' || e.key === 'G') && !e.ctrlKey && !e.metaKey && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName) && S.tab === 'vMap') fitToScreen(); });
  document.addEventListener('keydown', e => { if ((e.key === 'f' || e.key === 'F') && !e.ctrlKey && !e.metaKey && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName) && S.tab === 'vMap') fitView(); });
  $('myLoc').onclick = () => {
    if (!navigator.geolocation) return toast('이 브라우저는 위치를 알려주지 않아요.', 'warn');
    $('myLoc').classList.add('busy');
    navigator.geolocation.getCurrentPosition(p => { $('myLoc').classList.remove('busy'); if (S.shape) setShape(null); if (S.box) S.box.c = null; map.flyTo([p.coords.latitude, p.coords.longitude], siteZoom(), { duration: .9 }); },
      () => { $('myLoc').classList.remove('busy'); toast('위치를 못 가져왔어요. 브라우저 위치 권한을 확인해 주세요.', 'warn'); }, { timeout: 8000, maximumAge: 60000 });
  };
  // 더블클릭 = 그곳으로 대상지 옮기기 (그린 모양도 같이 이동)
  map.doubleClickZoom.disable(); map.doubleClickZoom.enable = () => map.doubleClickZoom;
  map.on('dblclick', e => {
    if (map.getContainer().style.cursor === 'crosshair') return; // 그리는 중
    if (S.shape) {
      const [la0, ln0] = S.shape.c, dla = e.latlng.lat - la0, dln = e.latlng.lng - ln0;
      setShape({ kind: S.shape.kind, ll: S.shape.ll.map(([a, b]) => [a + dla, b + dln]) });
    } else if (S.box && S.box.c) { S.box.c = [e.latlng.lat, e.latlng.lng]; updateRect(); }
    else map.panTo(e.latlng, { animate: true, duration: .45 });
    const pulse = L.circleMarker(e.latlng, { radius: 6, color: '#1c2d36', weight: 2, fillOpacity: 0, className: 'dbl-pulse', interactive: false }).addTo(map);
    setTimeout(() => map.removeLayer(pulse), 650);
    haptic && haptic();
  });
  if (fit) apply(true); else sync();
  updateRect();
})();

/* ── 지도 위 대상지 상자 손잡이: 모서리 = 늘리기, 변 가운데 = 한쪽만, 위 동그라미 = 돌리기, 가운데 = 옮기기 ──
   상자를 만지면 그 자리에 고정되고(지도를 움직여도 안 따라옴), [가운데] 버튼을 누르면 다시 화면 가운데를 따라와요.
   사각형으로 그린 범위도 이 상자로 바뀌어서 바로 늘리고 돌릴 수 있어요. */
(function boxHandles() {
  if (typeof map === 'undefined') return;
  S.box = S.box || { c: null, rot: 0 };
  const grp = L.layerGroup().addTo(map);
  const ico = (cls, html, sz) => L.divIcon({ className: 'bh ' + cls, html: html || '', iconSize: [sz, sz], iconAnchor: [sz / 2, sz / 2] });
  const mk = (cls, html, sz, title) => { const m = L.marker([0, 0], { draggable: true, keyboard: false, title: title || '', icon: ico(cls, html, sz), zIndexOffset: 900 }); m.addTo(grp); return m; };
  const kx = lat => 111320 * Math.cos(lat * Math.PI / 180);
  const cen = () => { const b = siteBBox(); return [b.lat, b.lon]; };
  const toLL = (c, u, v) => { const t = (S.box.rot || 0) * Math.PI / 180, x = u * Math.cos(t) - v * Math.sin(t), y = u * Math.sin(t) + v * Math.cos(t); return [c[0] + y / 110540, c[1] + x / kx(c[0])]; };
  const fromLL = (c, ll) => { const x = (ll.lng - c[1]) * kx(c[0]), y = (ll.lat - c[0]) * 110540, t = (S.box.rot || 0) * Math.PI / 180; return [x * Math.cos(t) + y * Math.sin(t), -x * Math.sin(t) + y * Math.cos(t), x, y]; };
  const CS = [[-1, -1], [-1, 1], [1, 1], [1, -1]], ES = [[0, -1], [0, 1], [-1, 0], [1, 0]];
  const corners = CS.map(() => mk('bh-c', '', 18, '끌어서 크기 바꾸기 · 반대쪽 모서리 고정 (Shift = 비율 유지 · Alt = 가운데 기준)'));
  const edges = ES.map(([a]) => mk('bh-e ' + (a ? 'v' : 'h'), '', 12, '끌어서 한쪽만 늘리기 · 반대쪽 변 고정 (Alt = 가운데 기준)'));
  const rotH = mk('bh-r', '<svg viewBox="0 0 24 24"><path d="M19 12a7 7 0 1 1-2.05-4.95M19 4v4h-4"/></svg>', 32, '끌어서 돌리기 (0°·90°에 달라붙어요 · Shift = 15°씩 · 두 번 누르면 0°)');
  const moveH = mk('bh-m', '<svg viewBox="0 0 24 24"><path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3"/></svg>', 30, '끌어서 옮기기');
  const stem = L.polyline([], { color: '#1c2d36', weight: 1.5, opacity: .7, interactive: false }).addTo(grp);
  let dragging = null;
  const visible = () => !S.shape && S.tab === 'vMap' && map.getContainer().style.cursor !== 'crosshair';
  const place = () => {
    const show = visible();
    grp.eachLayer(l => { const el = l.getElement && l.getElement(); if (el) el.style.display = show ? '' : 'none'; });
    if (!show) return;
    const st = settings(), c = cen(), W2 = st.W / 2, H2 = st.H / 2;
    CS.forEach(([a, b], i) => corners[i] !== dragging && corners[i].setLatLng(toLL(c, a * W2, b * H2)));
    ES.forEach(([a, b], i) => edges[i] !== dragging && edges[i].setLatLng(toLL(c, a * W2, b * H2)));
    const mpp = 156543.03 * Math.cos(c[0] * Math.PI / 180) / 2 ** map.getZoom(), off = H2 + 34 * mpp;
    if (rotH !== dragging) rotH.setLatLng(toLL(c, 0, off));
    if (moveH !== dragging) moveH.setLatLng(c);
    stem.setLatLngs([toLL(c, 0, H2), toLL(c, 0, off)]);
    const chip = $('siteChip'); if (chip) { let r = chip.querySelector('.rot'); const v = Math.round(S.box.rot || 0); if (v) { if (!r) { r = document.createElement('em'); r.className = 'rot'; chip.appendChild(r); } r.textContent = '회전 ' + v + '°'; } else if (r) r.remove(); }
  };
  const pin = () => { if (!S.box.c) S.box.c = cen(); };
  const setWH = (W, H) => {
    W = Math.round(clamp(W, 10, 3000)); H = Math.round(clamp(H, 10, 3000));
    if (W !== +$('siteW').value) { $('siteW').value = W; $('siteW').dispatchEvent(new Event('input')); }
    if (H !== +$('siteH').value) { $('siteH').value = H; $('siteH').dispatchEvent(new Event('input')); }
  };
  // 크기 조절: 잡은 모서리/변만 움직이고 반대쪽은 그 자리에 고정 (Figma·포토샵처럼). Alt = 가운데 기준, Shift = 비율 유지
  let g0 = null;
  const begin = m => () => { dragging = m; pin(); g0 = { c: S.box.c.slice(), W: settings().W, H: settings().H }; map.getContainer().classList.add('bh-drag'); };
  const end = () => { dragging = null; g0 = null; map.getContainer().classList.remove('bh-drag'); updateRect(); haptic && haptic(); };
  const resizeBy = (m, ca, cb, ev) => {   // ca,cb = 잡은 쪽 부호(-1/0/1), 0이면 그 축은 그대로
    if (!g0) return; const [u, v] = fromLL(g0.c, m.getLatLng()), alt = ev && ev.altKey, lock = ev && ev.shiftKey;
    let W = g0.W, H = g0.H, cx = 0, cy = 0;
    if (ca) { const ax = alt ? 0 : -ca * g0.W / 2; W = alt ? 2 * Math.abs(u) : Math.abs(u - ax); }
    if (cb) { const ay = alt ? 0 : -cb * g0.H / 2; H = alt ? 2 * Math.abs(v) : Math.abs(v - ay); }
    if (lock && ca && cb) { const s = Math.max(W / g0.W, H / g0.H); W = g0.W * s; H = g0.H * s; }
    W = Math.round(clamp(W, 10, 3000)); H = Math.round(clamp(H, 10, 3000));
    if (!alt) { if (ca) cx = -ca * g0.W / 2 + ca * W / 2; if (cb) cy = -cb * g0.H / 2 + cb * H / 2; }
    S.box.c = toLL(g0.c, cx, cy);   // 새 가운데 (반대쪽이 안 움직이게)
    setWH(W, H); updateRect();
  };
  corners.forEach((m, i) => { const el = m.getElement(); if (el) el.style.cursor = CS[i][0] * CS[i][1] > 0 ? 'nesw-resize' : 'nwse-resize'; });
  corners.forEach((m, i) => { m.on('dragstart', begin(m)).on('dragend', end).on('drag', e => resizeBy(m, CS[i][0], CS[i][1], e.originalEvent)); });
  edges.forEach((m, i) => { m.on('dragstart', begin(m)).on('dragend', end).on('drag', e => resizeBy(m, ES[i][0], ES[i][1], e.originalEvent)); });
  rotH.on('dragstart', () => rotH.bindTooltip('', { permanent: true, direction: 'right', offset: [14, 0], className: 'rot-tip' }).openTooltip()).on('dragend', () => rotH.unbindTooltip());
  rotH.on('dblclick', () => { pin(); S.box.rot = 0; updateRect(); toast('각도를 0°로 돌려놨어요.'); });
  rotH.on('dragstart', begin(rotH)).on('dragend', end).on('drag', e => {
    const [, , x, y] = fromLL(S.box.c, rotH.getLatLng());
    let a = Math.atan2(y, x) * 180 / Math.PI - 90; a = ((a + 540) % 360) - 180;
    const shift = e.originalEvent && e.originalEvent.shiftKey;
    if (shift) a = Math.round(a / 15) * 15; else { const n = Math.round(a / 90) * 90; if (Math.abs(a - n) < 6) a = n; }
    S.box.rot = ((a + 540) % 360) - 180; updateRect();
    const tp = rotH.getTooltip(); if (tp) tp.setContent(Math.round(S.box.rot) + '°' + (S.box.rot % 90 === 0 ? ' ✓' : ''));
  });
  moveH.on('dragstart', begin(moveH)).on('dragend', end).on('drag', () => { const ll = moveH.getLatLng(); S.box.c = [ll.lat, ll.lng]; updateRect(); });
  { const og = updateRect; updateRect = function () { og(); place(); }; }
  map.on('zoomend moveend', place);
  // 사각형으로 그리면 → 손잡이 상자로 / 가운데 버튼 → 다시 화면 가운데 따라오기
  { const og = setShape; setShape = function (sh) { og(sh); if (sh && sh.kind === 'rect' && S.shape === sh) { S.box.c = sh.c.slice(); S.box.rot = 0; S.shape = null; updateRect(); } place(); }; }
  const cb = document.querySelector('#drawbar [data-draw=center]'); if (cb) cb.addEventListener('click', () => { if (S.box.c) { S.box.c = null; map.panTo(map.getCenter()); updateRect(); toast('대상지 상자가 다시 화면 가운데를 따라와요.'); } });
  const clr = document.querySelector('#drawbar [data-draw=clear]'); if (clr) clr.addEventListener('click', () => { S.box.c = null; S.box.rot = 0; updateRect(); });
  { const og = showTab; showTab = function (v) { og(v); setTimeout(place, 0); }; }
  document.addEventListener('keydown', e => { if (S.tab !== 'vMap' || /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName) || S.shape) return;
    if (e.key === 'q' || e.key === 'e' || e.key === 'Q' || e.key === 'E') { pin(); S.box.rot = (((S.box.rot || 0) + (e.key.toLowerCase() === 'q' ? 1 : -1) * (e.shiftKey ? 15 : 1)) + 540) % 360 - 180; updateRect(); } });
  setInterval(() => { if ((map.getContainer().style.cursor === 'crosshair') === !!grp._hiddenDraw) return; grp._hiddenDraw = map.getContainer().style.cursor === 'crosshair'; place(); }, 300);
  updateRect();
})();

/* =====================================================================
   v1.6 목업 다듬기
   좁은 대상지는 지형 데이터(SRTM 약 30m 간격)가 거칠어 등고가 울퉁불퉁한 덩어리로 나와요.
   건축 대지 모형은 보통 ① 지형을 읽히는 큰 경사로 정리하고 ② 나무를 추상적인 구로 심고
   ③ 매스는 한 가지 색으로 통일해서 "대지 위의 건물"이 잘 보이게 만들어요. 그걸 자동으로 해 줘요.
   - 지형 부드럽게: 대상지 크기에 맞춘 다항식 경사면 + 넓은 흐림을 원래 지형과 섞음
   - 나무 심기: Esri 위성사진에서 초록(ExG 지수) 부분을 찾아 모형 나무 배치 (건물·도로는 피함)
   - 위성사진 입히기: 판 윗면에 위성사진을 입혀 실제와 비교
   - 원하는 느낌(글) · 참고 이미지 → 설정으로 해석 (키워드 해석, 또는 내 API 키로 Claude)
   ===================================================================== */
const LOOK_DEF = { smooth: 0, trees: 0, density: 1, treeColor: '#a9b89a', treeStyle: 'ball', sat: 0, massColor: null, bg: null, road: 'burnt' };
S.look = Object.assign({}, LOOK_DEF, (() => { try { return JSON.parse(fabStore.get('smm_look', '{}')); } catch (e) { return {}; } })());
const saveLook = () => fabStore.set('smm_look', JSON.stringify(S.look));

// ① 지형 부드럽게 (rebuild 안에서 불림)
function refineTerrain(E, nx, ny, cell, d, st) {
  const lv = S.look.smooth | 0; if (!lv) return null;
  const site = Math.max(d.W, d.H);
  // 대상지가 좁을수록 데이터가 거칠게 보이니 더 많이 정리
  const deg = site < 300 ? 2 : site < 900 ? 3 : 4;
  const w = clamp((1400 - site) / 1000, .25, .9) * (lv === 2 ? 1 : .75);
  // 표본 격자에서 최소제곱 다항식 맞추기 (좌표 -1~1)
  const terms = []; for (let a = 0; a <= deg; a++) for (let b = 0; a + b <= deg; b++) terms.push([a, b]);
  const T = terms.length, A = new Float64Array(T * T), B = new Float64Array(T), sx = Math.max(1, Math.floor(nx / 48)), sy = Math.max(1, Math.floor(ny / 48));
  const basis = (u, v, out) => { for (let t = 0; t < T; t++) out[t] = u ** terms[t][0] * v ** terms[t][1]; };
  const f = new Float64Array(T);
  for (let j = 0; j < ny; j += sy) for (let i = 0; i < nx; i += sx) {
    basis(i / (nx - 1) * 2 - 1, j / (ny - 1) * 2 - 1, f); const z = E[j * nx + i];
    for (let p = 0; p < T; p++) { B[p] += f[p] * z; for (let q = 0; q < T; q++) A[p * T + q] += f[p] * f[q]; }
  }
  for (let p = 0; p < T; p++) A[p * T + p] += 1e-9;
  const c = solveLin(A, B, T); if (!c) return null;
  // 넓은 흐림(약 대상지의 8%)도 함께 → 경사면만으로는 사라질 골짜기·능선의 흔적을 살짝 남김
  const blur = Float64Array.from(E), r = Math.max(1, Math.round(site * .08 * 1000 / st.scale / cell));
  boxBlur(blur, nx, ny, r); boxBlur(blur, nx, ny, r); boxBlur(blur, nx, ny, r);
  let mn = Infinity, mx = -Infinity;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    basis(i / (nx - 1) * 2 - 1, j / (ny - 1) * 2 - 1, f); let z = 0; for (let t = 0; t < T; t++) z += c[t] * f[t];
    const q = j * nx + i, v = (1 - w) * E[q] + w * (.65 * z + .35 * blur[q]);
    E[q] = v; if (v < mn) mn = v; if (v > mx) mx = v;
  }
  return [mn, mx];
}
function solveLin(A, B, n) { // 가우스 소거
  const M = []; for (let i = 0; i < n; i++) { M.push([...A.slice(i * n, i * n + n), B[i]]); }
  for (let c = 0; c < n; c++) {
    let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    if (Math.abs(M[p][c]) < 1e-12) return null; [M[c], M[p]] = [M[p], M[c]];
    for (let r = 0; r < n; r++) if (r !== c) { const k = M[r][c] / M[c][c]; for (let k2 = c; k2 <= n; k2++) M[r][k2] -= k * M[c][k2]; }
  }
  return M.map((row, i) => row[n] / row[i]);
}

// ② 위성사진: 모형 좌표(mm) 그대로 펼친 캔버스 (돌린 상자도 맞게)
async function satImage(M) {
  const d = M.d, st = M.st;
  const key = [d.b.lat, d.b.lon, d.W, d.H, d.rot || 0].join('|');
  if (d._sat && d._sat.key === key) return d._sat;
  const PX = 1024, pw = Math.round(M.mw >= M.mh ? PX : PX * M.mw / M.mh), ph = Math.round(M.mw >= M.mh ? PX * M.mh / M.mw : PX);
  const t = (d.rot || 0) * Math.PI / 180, co = Math.cos(t), si = Math.sin(t), kx = 111320 * Math.cos(d.b.lat * Math.PI / 180);
  const llAt = (x, y) => { const u = x * st.scale / 1000 - d.W / 2, v = d.H / 2 - y * st.scale / 1000, X = u * co - v * si, Y = u * si + v * co; return [d.b.lat + Y / 110540, d.b.lon + X / kx]; };
  const corners = [[0, 0], [M.mw, 0], [M.mw, M.mh], [0, M.mh]].map(([x, y]) => llAt(x, y));
  const s = Math.min(...corners.map(c => c[0])), n = Math.max(...corners.map(c => c[0])), w = Math.min(...corners.map(c => c[1])), e = Math.max(...corners.map(c => c[1]));
  const mpp = Math.max(d.W, d.H) / PX;
  let z = clamp(Math.round(Math.log2(156543.03 * Math.cos(d.b.lat * Math.PI / 180) / mpp)), 12, 19), x0, x1, y0, y1;
  for (; ; z--) { x0 = Math.floor(lon2tx(w, z)); x1 = Math.floor(lon2tx(e, z)); y0 = Math.floor(lat2ty(n, z)); y1 = Math.floor(lat2ty(s, z)); if ((x1 - x0 + 1) * (y1 - y0 + 1) <= 36 || z <= 12) break; }
  const mos = document.createElement('canvas'); mos.width = (x1 - x0 + 1) * 256; mos.height = (y1 - y0 + 1) * 256;
  const mc = mos.getContext('2d');
  const jobs = [];
  for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) jobs.push(new Promise(res => { const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => { mc.drawImage(im, (x - x0) * 256, (y - y0) * 256); res(); }; im.onerror = () => res(); im.src = `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`; }));
  await Promise.all(jobs);
  const src = mc.getImageData(0, 0, mos.width, mos.height).data, cv = document.createElement('canvas'); cv.width = pw; cv.height = ph;
  const ctx = cv.getContext('2d'), out = ctx.createImageData(pw, ph), veg = new Uint8Array(pw * ph);
  for (let py = 0; py < ph; py++) for (let px = 0; px < pw; px++) {
    const [la, lo] = llAt((px + .5) / pw * M.mw, (py + .5) / ph * M.mh);
    const sx = clamp(Math.floor((lon2tx(lo, z) - x0) * 256), 0, mos.width - 1), sy = clamp(Math.floor((lat2ty(la, z) - y0) * 256), 0, mos.height - 1);
    const i = (sy * mos.width + sx) * 4, o = (py * pw + px) * 4, r = src[i], g = src[i + 1], b = src[i + 2];
    out.data[o] = r; out.data[o + 1] = g; out.data[o + 2] = b; out.data[o + 3] = 255;
    // 초록 지수 ExG = 2G-R-B (어두운 그림자·회색 지붕 제외)
    const exg = 2 * g - r - b; veg[py * pw + px] = exg > 18 && g > 45 && g > r ? 1 : 0;
  }
  ctx.putImageData(out, 0, 0);
  d._sat = { key, canvas: cv, veg, pw, ph };
  return d._sat;
}

// 나무 자리: 초록 덩어리 안에서, 서로 일정 간격(푸아송 원판 샘플링)으로. 잡티·외톨이 나무·건물·도로·가장자리는 빼서 정돈된 숲처럼
function treeSpots(M, sat) {
  const st = M.st, k = 1000 / st.scale, crown = clamp(7 * k, 1.4, 40), sp = crown * 1.12 / Math.sqrt(S.look.density || 1);
  const rnd = mulberry(7), pw = sat.pw, ph = sat.ph;
  // 1) 초록 마스크 정리: 다수결로 잡티·구멍 메우기 (두 번)
  if (!sat.vegC) {
    let cur = sat.veg;
    for (let it = 0; it < 2; it++) { const nx = new Uint8Array(pw * ph); for (let y = 0; y < ph; y++) for (let x = 0; x < pw; x++) { let c = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const qx = x + dx, qy = y + dy; if (qx >= 0 && qy >= 0 && qx < pw && qy < ph) c += cur[qy * pw + qx]; } nx[y * pw + x] = c >= 5 ? 1 : 0; } cur = nx; }
    sat.vegC = cur;
  }
  // 한 점 주변 반경 r(mm) 안의 초록 비율
  const dens = (x, y, r) => { const px = x / M.mw * pw, py = y / M.mh * ph, rp = Math.max(1, r / M.mw * pw); let s = 0, n = 0; const st2 = Math.max(1, Math.round(rp / 3)); for (let dy = -rp; dy <= rp; dy += st2) for (let dx = -rp; dx <= rp; dx += st2) { const qx = Math.floor(px + dx), qy = Math.floor(py + dy); if (qx < 0 || qy < 0 || qx >= pw || qy >= ph) { n++; continue; } s += sat.vegC[qy * pw + qx]; n++; } return n ? s / n : 0; };
  const bl = M.bld.map(bb => { const xs = bb.pts.map(p => p[0]), ys = bb.pts.map(p => p[1]); return [Math.min(...xs) - crown * .7, Math.min(...ys) - crown * .7, Math.max(...xs) + crown * .7, Math.max(...ys) + crown * .7, offsetRing(bb.pts, crown * .55)]; });
  const ok = (x, y) => {
    if (x < crown * .6 || y < crown * .6 || x > M.mw - crown * .6 || y > M.mh - crown * .6) return false;
    if (!M.insideMM(x, y)) return false;
    if (dens(x, y, crown * .9) < .72) return false;
    for (const [x0, y0, x1, y1, ring] of bl) if (x > x0 && x < x1 && y > y0 && y < y1 && d3.polygonContains(ring, [x, y])) return false;
    if (nearRoad(M, x, y) || nearRoad(M, x + crown * .35, y) || nearRoad(M, x - crown * .35, y) || nearRoad(M, x, y + crown * .35) || nearRoad(M, x, y - crown * .35)) return false;
    return true;
  };
  // 2) 푸아송 원판 샘플링 (Bridson)
  const cs = sp / Math.SQRT2, gw = Math.ceil(M.mw / cs) + 1, gh = Math.ceil(M.mh / cs) + 1, grid = new Int32Array(gw * gh).fill(-1), pts = [], act = [];
  const fits = (x, y) => { const gx = Math.floor(x / cs), gy = Math.floor(y / cs); for (let yy = Math.max(0, gy - 2); yy <= Math.min(gh - 1, gy + 2); yy++) for (let xx = Math.max(0, gx - 2); xx <= Math.min(gw - 1, gx + 2); xx++) { const i = grid[yy * gw + xx]; if (i >= 0 && Math.hypot(pts[i][0] - x, pts[i][1] - y) < sp) return false; } return true; };
  const add = (x, y) => { pts.push([x, y]); act.push(pts.length - 1); grid[Math.floor(y / cs) * gw + Math.floor(x / cs)] = pts.length - 1; };
  // 씨앗: 초록 칸 여러 곳에서 시작해 (떨어진 숲 덩어리도 채워지게)
  const seeds = Math.min(60, Math.max(8, Math.round(M.mw * M.mh / (sp * sp * 40))));
  for (let i = 0; i < seeds * 25 && pts.length < seeds; i++) { const x = rnd() * M.mw, y = rnd() * M.mh; if (fits(x, y) && ok(x, y)) add(x, y); }
  while (act.length && pts.length < 7000) {
    const ai = Math.floor(rnd() * act.length), p = pts[act[ai]]; let found = false;
    for (let t = 0; t < 18; t++) { const ang = rnd() * 6.2832, rr = sp * (1 + rnd()), x = p[0] + Math.cos(ang) * rr, y = p[1] + Math.sin(ang) * rr; if (x < 0 || y < 0 || x >= M.mw || y >= M.mh) continue; if (fits(x, y) && ok(x, y)) { add(x, y); found = true; break; } }
    if (!found) { act[ai] = act[act.length - 1]; act.pop(); }
  }
  // 3) 외톨이 정리: 가까이(2.4배 간격)에 이웃이 하나도 없으면 뺌
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const [x, y] = pts[i]; let nb = 0; for (let q = 0; q < pts.length && nb < 1; q++) if (q !== i && Math.hypot(pts[q][0] - x, pts[q][1] - y) < sp * 2.4) nb++;
    if (!nb) continue;
    const s = crown * (.88 + rnd() * .26);   // 크기 차이는 작게 (들쭉날쭉 방지)
    out.push({ x, y, r: s / 2, k: M.layerOf(M.elevAtMM(x, y)) });
  }
  return out;
}
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// 3D에 적용: 나무 · 위성사진 · 매스 색 · 배경
async function applyLook3d(M) {
  if (!R || !R.layers || !M || S.model !== M) return;
  const L = S.look, layers = R.layers, t = M.st.t;
  // 지난번 것 지우기
  for (const lg of layers) [...lg.children].forEach(c => { if (c.userData.lookTree) lg.remove(c); });
  const needSat = L.trees || L.sat;
  let sat = null;
  if (needSat) { try { sat = await satImage(M); } catch (e) { toast('위성사진을 못 받았어요. 인터넷 연결을 확인해 주세요.', 'warn'); } }
  if (S.model !== M) return;
  // 위성사진 입히기: 조각 윗면(그룹 0)만
  let tex = null; if (L.sat && sat) { tex = new THREE.CanvasTexture(sat.canvas); tex.anisotropy = 4; if (THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding; }
  const top = tex ? new THREE.MeshStandardMaterial({ map: tex, roughness: .95 }) : null;
  for (const lg of layers) for (const m of lg.children) {
    if (!m.isMesh || !m.userData.terrain || m.userData.road || !(m.geometry && m.geometry.groups && m.geometry.groups.length)) continue;
    if (!m.userData.mat0) m.userData.mat0 = m.material;
    if (top) {
      const g = m.geometry, p = g.attributes.position, uv = new Float32Array(p.count * 2);
      for (let i = 0; i < p.count; i++) { uv[i * 2] = (p.getX(i) + m.position.x) / M.mw; uv[i * 2 + 1] = 1 - (p.getZ(i) + m.position.z) / M.mh; }
      g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      m.material = [top, m.userData.mat0];
    } else m.material = m.userData.mat0;
  }
  // 나무
  if (L.trees && sat) {
    const spots = treeSpots(M, sat), byK = {};
    spots.forEach(s => (byK[s.k] = byK[s.k] || []).push(s));
    const col = new THREE.Color(L.treeColor || '#a9b89a');
    const geo = L.treeStyle === 'cone' ? new THREE.ConeGeometry(1, 2.2, 7) : new THREE.IcosahedronGeometry(1, 1);
    const mat = new THREE.MeshStandardMaterial({ color: col, roughness: .9, flatShading: true });
    const trunkG = new THREE.CylinderGeometry(.09, .09, 1, 5), trunkM = new THREE.MeshStandardMaterial({ color: col.clone().multiplyScalar(.55), roughness: 1 });
    const dummy = new THREE.Object3D(), tc = new THREE.Color();
    for (const k in byK) {
      if (!layers[k]) continue; const arr = byK[k];
      const im = new THREE.InstancedMesh(geo, mat, arr.length), tm = new THREE.InstancedMesh(trunkG, trunkM, arr.length);
      arr.forEach((s, i) => {
        const stem = s.r * .7;
        dummy.position.set(s.x, t + stem + s.r * (L.treeStyle === 'cone' ? 1.1 : .95), s.y); dummy.scale.set(s.r, s.r * .9, s.r); dummy.rotation.set(0, s.x * 13 % 6.28, 0); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); im.setColorAt(i, tc.copy(col).multiplyScalar(.93 + ((s.x * 7.13 + s.y * 3.7) % 1) * .14));
        dummy.position.set(s.x, t + stem / 2 + .2, s.y); dummy.scale.set(s.r, stem + .4, s.r); dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); tm.setMatrixAt(i, dummy.matrix);
      });
      im.castShadow = true; im.userData.lookTree = true; tm.userData.lookTree = true;
      layers[k].add(im); layers[k].add(tm);
    }
    M.treeN = spots.length;
  } else M.treeN = 0;
  // 매스 색
  if (L.massColor) for (const lg of layers) for (const m of lg.children) if (m.userData.b && m.material && !m.userData.b.model) { if (!m.userData.massMat0) m.userData.massMat0 = m.material; m.material = m.userData.massMat0.clone(); m.material.color.set(L.massColor); }
  else if (!L.massColor) for (const lg of layers) for (const m of lg.children) if (m.userData.massMat0) m.material = m.userData.massMat0;
  // 배경
  if (R.scene) { if (L.bg) { R.scene.background = new THREE.Color(L.bg); } else if (R.scene.userData.bg0 !== undefined) R.scene.background = R.scene.userData.bg0; }
  R.dirty = true;
  lookSummary();
}
{ const og = render3dLaser; render3dLaser = function (M) { og(M); if (R && R.scene && R.scene.userData.bg0 === undefined) R.scene.userData.bg0 = R.scene.background; applyLook3d(M); }; }

// 키워드 해석 (한국어) → 설정 바꾸기
const COLORS_KO = [[/흰|하얀|화이트|white/i, '#f3f1ec'], [/검정|검은|블랙|black/i, '#2b2b2b'], [/회색|그레이|콘크리트|gray|grey/i, '#b9b8b3'], [/나무색|우드|원목|wood/i, '#c9a46f'], [/베이지/i, '#e3d6bd'], [/파랑|파란|블루/i, '#7fa3c4'], [/빨강|빨간|레드|테라코타/i, '#c2552c'], [/초록|녹색|그린/i, '#8fae86'], [/투명|아크릴/i, '#dfe9ee']];
function colorIn(s) { for (const [re, c] of COLORS_KO) if (re.test(s)) return c; return null; }
function parseLook(txt) {
  const p = {}, notes = [], T = txt.replace(/\s+/g, ' ');
  const seg = re => { const m = T.match(re); return m ? m[0] : ''; };
  const more = s => /많|빽빽|울창|가득|풍성|더/.test(s), less = s => /적|조금|없|빼|덜|지워/.test(s);
  // 나무
  const tr = seg(/[^,.]*(나무|숲|녹지|조경|가로수)[^,.]*/);
  if (tr) {
    if (/없|빼|지워|끄/.test(tr)) { p.trees = 0; notes.push('나무 빼기'); }
    else { p.trees = 1; p.density = more(tr) ? 1.6 : less(tr) ? .6 : 1; notes.push('나무 ' + (p.density > 1 ? '많이' : p.density < 1 ? '조금' : '심기')); const c = colorIn(tr.replace(/나무색/, '')); if (c) { p.treeColor = c; notes.push('나무 색'); } if (/뾰족|침엽|원뿔|소나무/.test(tr)) { p.treeStyle = 'cone'; notes.push('뾰족한 나무'); } if (/동그|구|공|활엽/.test(tr)) p.treeStyle = 'ball'; }
  }
  // 지형
  const te = seg(/[^,.]*(지형|등고|땅|대지|경사)[^,.]*/);
  if (te) {
    if (/부드|자연|매끈|깔끔|정리|단순/.test(te)) { p.smooth = /더|아주|많이|확/.test(te) ? 2 : 1; notes.push('지형 부드럽게' + (p.smooth === 2 ? ' (강하게)' : '')); }
    if (/원본|그대로|사실/.test(te)) { p.smooth = 0; notes.push('지형 원본'); }
    if (/과장|강조|높게|드라마|입체/.test(te)) { p.exag = 2; notes.push('높이 2배 과장'); }
    if (/평평|낮게|납작/.test(te)) { p.exag = 1; }
  }
  // 매스
  const ma = seg(/[^,.]*(매스|건물|빌딩|볼륨)[^,.]*/);
  if (ma) { const c = colorIn(ma); if (c) { p.massColor = c; notes.push('매스 색'); } if (/디테일|자세|섬세/.test(ma)) { p.lod = 3; notes.push('매스 디테일 높게'); } if (/단순|박스|덩어리/.test(ma)) { p.lod = 1; notes.push('매스 단순하게'); } }
  // 위성사진
  if (/위성|사진|실제처럼|현실/.test(T)) { p.sat = /빼|끄|없/.test(seg(/[^,.]*(위성|사진)[^,.]*/)) ? 0 : 1; notes.push(p.sat ? '위성사진 입히기' : '위성사진 끄기'); }
  // 도로
  const ro = seg(/[^,.]*(도로|길)[^,.]*/);
  if (ro) { if (/진하|강조|뚜렷|선명/.test(ro)) { p.road = 'deep'; notes.push('도로 진하게'); } else if (/연하|약하|흐리/.test(ro)) { p.road = 'light'; notes.push('도로 연하게'); } }
  // 배경
  const bg = seg(/[^,.]*(배경|바탕)[^,.]*/);
  if (bg) { if (/어둡|검|다크|밤/.test(bg)) { p.bg = '#1e2326'; notes.push('어두운 배경'); } else if (/밝|흰|하얀/.test(bg)) { p.bg = '#f4f3ef'; notes.push('밝은 배경'); } else { const c = colorIn(bg); if (c) { p.bg = c; notes.push('배경 색'); } } }
  // 분위기 단어
  if (/미니멀|깔끔한 목업|화이트 모형|올화이트/.test(T)) { p.massColor = p.massColor || '#f3f1ec'; p.treeColor = p.treeColor || '#f1efe9'; p.trees = p.trees ?? 1; notes.push('올화이트 분위기'); }
  if (/따뜻|우드톤|원목 모형/.test(T)) { p.massColor = p.massColor || '#e9dcc4'; p.treeColor = p.treeColor || '#b9a27d'; notes.push('우드톤 분위기'); }
  return { patch: p, notes };
}
// 참고 이미지 → 주요 색 4개 (k-평균) → 밝은 무채색 = 매스, 초록 = 나무, 갈색 = 대지 분위기, 평균 밝기 = 배경
function paletteOf(img) {
  const cv = document.createElement('canvas'), W = 64, H = Math.max(8, Math.round(64 * img.height / img.width)); cv.width = W; cv.height = H;
  const c = cv.getContext('2d'); c.drawImage(img, 0, 0, W, H); const d = c.getImageData(0, 0, W, H).data, px = [];
  for (let i = 0; i < d.length; i += 4) px.push([d[i], d[i + 1], d[i + 2]]);
  let cs = [px[0], px[px.length >> 2], px[px.length >> 1], px[px.length - 1]].map(p => p.slice());
  for (let it = 0; it < 8; it++) { const acc = cs.map(() => [0, 0, 0, 0]); for (const p of px) { let bi = 0, bd = Infinity; cs.forEach((q, i) => { const dd = (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2; if (dd < bd) { bd = dd; bi = i; } }); const a = acc[bi]; a[0] += p[0]; a[1] += p[1]; a[2] += p[2]; a[3]++; } cs = acc.map((a, i) => a[3] ? [a[0] / a[3], a[1] / a[3], a[2] / a[3], a[3]] : cs[i]); }
  return cs.map(([r, g, b, n]) => ({ r, g, b, n: n || 0, hex: '#' + [r, g, b].map(v => Math.round(v).toString(16).padStart(2, '0')).join('') }));
}
function lookFromImage(img) {
  const pal = paletteOf(img), p = {}, notes = [];
  const sat = q => Math.max(q.r, q.g, q.b) - Math.min(q.r, q.g, q.b), lum = q => .3 * q.r + .59 * q.g + .11 * q.b;
  const neutral = pal.filter(q => sat(q) < 28 && lum(q) > 170).sort((a, b) => b.n - a.n)[0];
  if (neutral) { p.massColor = neutral.hex; notes.push('매스 색을 이미지의 밝은 색으로'); }
  const green = pal.filter(q => q.g > q.r + 8 && q.g > q.b).sort((a, b) => b.n - a.n)[0];
  if (green) { p.trees = 1; p.treeColor = green.hex; notes.push('나무 색을 이미지의 초록으로'); }
  else if (neutral) { p.treeColor = neutral.hex; notes.push('나무도 같은 톤으로'); }
  const avg = pal.reduce((s, q) => s + lum(q) * q.n, 0) / pal.reduce((s, q) => s + q.n, 0);
  if (avg < 90) { p.bg = '#1e2326'; notes.push('어두운 배경'); }
  return { patch: p, notes, pal };
}
// Claude로 해석 (사용자 키, 브라우저에서 바로 호출)
async function lookFromClaude(txt, imgB64, imgType) {
  const key = ($('lookKey').value || '').trim(); if (!key) return null;
  const { default: Anthropic } = await import('https://esm.sh/@anthropic-ai/sdk');
  const client = new Anthropic({ apiKey: key, dangerouslyAllowBrowser: true });
  const schema = { type: 'object', additionalProperties: false, required: ['notes'], properties: {
    smooth: { type: 'integer', enum: [0, 1, 2] }, trees: { type: 'integer', enum: [0, 1] }, density: { type: 'number' }, treeColor: { type: 'string' }, treeStyle: { type: 'string', enum: ['ball', 'cone'] },
    sat: { type: 'integer', enum: [0, 1] }, massColor: { type: 'string' }, bg: { type: 'string' }, road: { type: 'string', enum: ['burnt', 'deep', 'light'] }, exag: { type: 'number' }, lod: { type: 'integer', enum: [1, 2, 3] },
    notes: { type: 'array', items: { type: 'string' } } } };
  const st = S.model ? S.model.st : settings();
  const sys = `You tune a 3D preview of an architectural site model (laser-cut contour layers + building masses). Translate the user's wish (Korean) and optional reference image into settings that make the model read well as a presentation mockup: site legible, buildings clear, restrained palette. Current: scale 1:${st.scale}, site ${S.model ? S.model.d.W + 'x' + S.model.d.H + 'm' : '?'}, look ${JSON.stringify(S.look)}. Fields: smooth 0 raw/1 smooth/2 strong; trees 0/1, density 0.4-2; colors as #rrggbb; road burnt|deep|light; exag 1-3; lod 1-3. Only include fields that should change. notes: short Korean phrases describing each change.`;
  const content = []; if (imgB64) content.push({ type: 'image', source: { type: 'base64', media_type: imgType, data: imgB64 } });
  content.push({ type: 'text', text: txt || '참고 이미지 느낌으로 맞춰 줘' });
  const r = await client.beta.messages.create({ model: 'claude-opus-5-5', max_tokens: 4000, system: sys, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default', output_config: { effort: 'low', format: { type: 'json_schema', schema } }, messages: [{ role: 'user', content }] });
  if (r.stop_reason === 'refusal') throw new Error('Claude가 이 요청은 처리하지 않았어요');
  const tb = r.content.find(b => b.type === 'text'); if (!tb) throw new Error('응답이 비었어요');
  const o = JSON.parse(tb.text), notes = o.notes || []; delete o.notes;
  return { patch: o, notes };
}
// 설정 적용: 3D만 바뀌는 것(나무·색·위성)은 바로, 지형·높이·디테일은 다시 계산
function applyLookPatch(patch) {
  const before = JSON.stringify(S.look);
  let rebuildNeeded = false;
  for (const k of ['smooth', 'trees', 'density', 'treeColor', 'treeStyle', 'sat', 'massColor', 'bg', 'road']) if (patch[k] !== undefined) { if (k === 'smooth' && patch[k] !== S.look.smooth) rebuildNeeded = true; S.look[k] = patch[k]; }
  if (patch.exag && $('exag') && +$('exag').value !== patch.exag) { $('exag').value = patch.exag; rebuildNeeded = true; }
  if (patch.lod && typeof S.lod !== 'undefined' && S.lod !== patch.lod) { const b = document.querySelector(`#lodSeg button[data-v="${patch.lod}"]`); if (b) b.click(); }
  saveLook(); syncLookUI();
  if (!S.model) return;
  if (rebuildNeeded) liveRebuild(true, 50); else if (JSON.stringify(S.look) !== before) applyLook3d(S.model);
}
function syncLookUI() {
  const tg = $('lookTg'); if (!tg) return;
  tg.querySelectorAll('button').forEach(b => { const on = !!S.look[b.dataset.k]; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  const site = S.model ? Math.max(S.model.d.W, S.model.d.H) : +$('siteW').value;
  $('lookGoSub').textContent = site < 500 ? '좁은 대상지 · 지형을 크게 정리해요' : '지형 · 나무 · 위성사진';
}
function lookSummary() {
  const el = $('lookChips'); if (!el) return; const L = S.look, M = S.model, ch = [];
  if (L.smooth) ch.push('지형 ' + (L.smooth === 2 ? '많이 ' : '') + '부드럽게');
  if (L.trees) ch.push(`나무 ${M && M.treeN ? M.treeN + '그루' : '심기'}`);
  if (L.sat) ch.push('위성사진');
  if (L.massColor) ch.push(`<i style="background:${L.massColor}"></i>매스`);
  if (L.trees && L.treeColor !== LOOK_DEF.treeColor) ch.push(`<i style="background:${L.treeColor}"></i>나무 색`);
  if (L.bg) ch.push(`<i style="background:${L.bg}"></i>배경`);
  el.innerHTML = ch.map(c => `<span>${c}</span>`).join('') + (ch.length ? '<button id="lookReset" title="처음 모습으로">되돌리기</button>' : '');
  const rs = $('lookReset'); if (rs) rs.onclick = () => { const sm = S.look.smooth; S.look = Object.assign({}, LOOK_DEF); saveLook(); syncLookUI(); if (sm) liveRebuild(true, 50); else applyLook3d(S.model); };
}
(function lookUI() {
  if (!$('lookCard')) return;
  try { $('lookKey').value = fabStore.get('smm_ckey', ''); } catch (e) { }
  const aiState = () => { $('lookAiState').textContent = $('lookKey').value.trim() ? '켜짐 · Claude가 해석해요' : '꺼짐 · 키워드로 해석 중'; };
  $('lookKey').oninput = () => { fabStore.set('smm_ckey', $('lookKey').value.trim()); aiState(); }; aiState();
  $('lookTg').querySelectorAll('button').forEach(b => b.onclick = () => { const k = b.dataset.k; applyLookPatch({ [k]: S.look[k] ? 0 : 1 }); buzz && buzz(); });
  $('lookGo').onclick = () => {
    if (!S.model) return toast('먼저 1단계에서 모형을 만들어 주세요.', 'warn');
    const site = Math.max(S.model.d.W, S.model.d.H);
    applyLookPatch({ smooth: site < 500 ? 2 : 1, trees: 1, sat: 0, massColor: S.look.massColor || '#f3f1ec' });
    $('lookGo').classList.add('done'); setTimeout(() => $('lookGo').classList.remove('done'), 900);
    toast(site < 500 ? '좁은 대상지라 지형을 크게 정리하고 나무를 심었어요.' : '지형을 정리하고 나무를 심었어요.', 'ok');
  };
  let ref = null;
  $('lookImgBtn').onclick = () => $('lookImg').click();
  $('lookImg').onchange = () => {
    const f = $('lookImg').files[0]; if (!f) return;
    const rd = new FileReader(); rd.onload = () => { const im = new Image(); im.onload = () => { ref = { img: im, b64: String(rd.result).split(',')[1], type: f.type || 'image/jpeg' }; const th = $('lookThumb'); th.hidden = false; th.style.backgroundImage = `url(${rd.result})`; th.title = f.name; th.onclick = () => { ref = null; th.hidden = true; }; }; im.src = rd.result; }; rd.readAsDataURL(f);
  };
  $('lookApply').onclick = async () => {
    const txt = $('lookTxt').value.trim(); if (!txt && !ref) return toast('원하는 느낌을 적거나 참고 이미지를 올려 주세요.', 'warn');
    const btn = $('lookApply'); btn.disabled = true; btn.textContent = '해석 중…';
    let res = null, via = '키워드';
    try { if ($('lookKey').value.trim()) { res = await lookFromClaude(txt, ref && ref.b64, ref && ref.type); via = 'Claude'; } }
    catch (e) { toast('Claude 연결 실패: ' + e.message + ' → 키워드로 해석했어요.', 'warn'); }
    if (!res) { const a = txt ? parseLook(txt) : { patch: {}, notes: [] }, b = ref ? lookFromImage(ref.img) : { patch: {}, notes: [] }; res = { patch: Object.assign({}, b.patch, a.patch), notes: [...a.notes, ...b.notes] }; }
    btn.disabled = false; btn.textContent = '적용';
    const dn = $('lookDone'); dn.hidden = false;
    if (!res.notes.length && !Object.keys(res.patch).length) { dn.innerHTML = '알아듣지 못했어요. 예: <b>나무 많이</b>, <b>흰 매스</b>, <b>지형 부드럽게</b>, <b>위성사진</b>, <b>배경 어둡게</b>'; return; }
    dn.innerHTML = `<b>${via}로 해석</b> · ${res.notes.join(' · ')}`;
    applyLookPatch(res.patch);
  };
  $('lookTxt').addEventListener('keydown', e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) $('lookApply').click(); });
  syncLookUI(); lookSummary();
})();
// 도로 색 (진하게/연하게) — 3D 각인 홈 색
{ const og = addRoads3d; addRoads3d = function (M, layers, t) { og(M, layers, t); const f = S.look.road === 'deep' ? .45 : S.look.road === 'light' ? .82 : null; if (!f) return; const base = new THREE.Color(M.st.matColor || '#c79a6b'); for (const k in layers) for (const m of layers[k].children) if (m.userData.road && m.material) { m.material = m.material.clone(); m.material.color.copy(base).multiplyScalar(f); } }; }

// 놓은 모델: 위아래 높이 · 각도 · 가리는 등고 자동 파기
{
  const og = placedHTML;
  placedHTML = function (b) {
    const a = S.edit.add[+b.key.slice(1)]; if (!a) return og(b);
    const dz = a.dz || 0, deg = Math.round(((a.rot || 0) * 180 / Math.PI % 360 + 360) % 360);
    return og(b) + `<div class="sc-more">
      <label>높이 <small id="scZv">${dz === 0 ? '땅 위' : dz > 0 ? '+' + dz.toFixed(1) + 'm 띄움' : dz.toFixed(1) + 'm 묻음'}</small></label>
      <div class="row"><button class="btn" id="scZd" title="F">▼ 1m</button><input type="range" id="scZ" min="-30" max="30" step="0.5" value="${dz}" aria-label="높이"><button class="btn" id="scZu" title="R">▲ 1m</button></div>
      <label>각도 <small id="scAv">${deg}°</small></label>
      <input type="range" id="scA" min="0" max="359" step="1" value="${deg}" aria-label="각도">
      <div class="rot3"><label>X <input type="number" id="scRX" step="5" value="${Math.round((a.rx || 0) * 180 / Math.PI)}" aria-label="X축 기울기(도)"></label><label>Y <input type="number" id="scRY" step="5" value="${deg}" aria-label="Y축 방향(도)"></label><label>Z <input type="number" id="scRZ" step="5" value="${Math.round((a.rz || 0) * 180 / Math.PI)}" aria-label="Z축 기울기(도)"></label></div>
      <div class="row rot3b"><button class="btn" data-rax="x" title="X축으로 90° 눕히기">X 90°</button><button class="btn" data-rax="y" title="Y축(위쪽)으로 90° 돌리기">Y 90°</button><button class="btn" data-rax="z" title="Z축으로 90° 눕히기">Z 90°</button><button class="btn" data-rax="0" title="기울기 초기화">초기화</button></div>
      <div class="hint">X·Z는 모델을 눕히거나 세워요. 라이노·스케치업에서 방향이 90° 틀어져 들어왔을 때 쓰세요.</div>
      <label class="sw" style="margin-top:8px"><input type="checkbox" id="scDig" ${a.dig !== false ? 'checked' : ''}><span>가리는 등고 자동으로 파기<small>모델 바닥보다 높은 땅을 둘레까지 깎아서 모델이 묻히지 않게</small></span></label>
      <button class="btn pri" id="scApply" style="width:100%;justify-content:center;margin-top:8px">적용하고 땅 다시 맞추기</button></div>`;
  };
  const ob = bindPlaced;
  bindPlaced = function (b) {
    ob(b); if (!b.placed) return;
    const a = S.edit.add[+b.key.slice(1)], m = meshOf(b.key), k = 1000 / S.model.st.scale; if (!a || !$('scZ')) return;
    const y0 = m ? m.position.y : 0, dz0 = a.dz || 0;
    const zTxt = v => v === 0 ? '땅 위' : v > 0 ? '+' + v.toFixed(1) + 'm 띄움' : v.toFixed(1) + 'm 묻음';
    $('scZ').oninput = () => { const v = +$('scZ').value; $('scZv').textContent = zTxt(v); if (m) { m.position.y = y0 + (v - dz0) * k * S.model.st.exag; R.dirty = true; } };
    $('scZ').onchange = () => { pushHist(); a.dz = +$('scZ').value; liveRebuild(); };
    const step = d => { $('scZ').value = clamp((+$('scZ').value) + d, -30, 30); $('scZ').oninput(); $('scZ').onchange(); };
    $('scZu').onclick = () => step(1); $('scZd').onclick = () => step(-1);
    const r0 = m ? m.rotation.y : 0, a0 = a.rot || 0;
    $('scA').oninput = () => { const v = +$('scA').value; $('scAv').textContent = v + '°'; if (m) { m.rotation.y = r0 + (v * Math.PI / 180 - a0); R.dirty = true; } };
    $('scA').onchange = () => { pushHist(); a.rot = +$('scA').value * Math.PI / 180; liveRebuild(); };
    $('scDig').onchange = () => { pushHist(); a.dig = $('scDig').checked; liveRebuild(); };
    $('scApply').onclick = () => { liveRebuild(true, 0); toast('모델 높이에 맞춰 땅을 다시 깎았어요.', 'ok'); };
  };
  document.addEventListener('keydown', e => {
    if (S.tab !== 'v3d' || /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) return;
    const b = selB && selB(); if (!b || !b.placed) return;
    if (e.key === 'r' || e.key === 'R' || e.key === 'f' || e.key === 'F') { const a = S.edit.add[+b.key.slice(1)]; pushHist(); a.dz = clamp((a.dz || 0) + ((e.key.toLowerCase() === 'r') ? 1 : -1) * (e.shiftKey ? 5 : 1), -30, 30); liveRebuild(); if ($('scZ')) { $('scZ').value = a.dz; $('scZv').textContent = a.dz === 0 ? '땅 위' : (a.dz > 0 ? '+' : '') + a.dz.toFixed(1) + 'm'; } }
  });
}

/* 기존 건물 옮기기 · 크기 · 방향 (S.edit.mv[key] = {dx, dy(m), s, rot(rad), dz(m)})
   옮긴 자리는 다시 계산할 때 땅을 평평하게 하고, 모델 바닥보다 높은 등고는 둘레까지 파내서 겹치지 않게 */
function mvOf(key) { const e = S.edit; e.mv = e.mv || {}; return e.mv[key] || (e.mv[key] = { dx: 0, dy: 0, s: 1, rot: 0, dz: 0 }); }
{
  const og = placedHTML;
  const movedHTML = b => { const mv = (S.edit.mv || {})[b.key] || { s: 1, rot: 0, dz: 0, dx: 0, dy: 0 };
    return `<div class="sc-more sc-move"><label>옮기기 <small>선택한 채로 끌거나 방향키 1m (Shift 5m)</small></label>
      <div class="pad4"><button class="btn" data-mv="0,1" aria-label="위로">▲</button><button class="btn" data-mv="-1,0" aria-label="왼쪽">◀</button><button class="btn" data-mv="0,-1" aria-label="아래로">▼</button><button class="btn" data-mv="1,0" aria-label="오른쪽">▶</button></div>
      <label>크기 <small id="mvSv">${Math.round(mv.s * 100)}%</small></label><input type="range" id="mvS" min="40" max="250" step="5" value="${Math.round(mv.s * 100)}" aria-label="발자국 크기">
      <label>방향 <small id="mvRv">${Math.round(mv.rot * 180 / Math.PI)}°</small></label><input type="range" id="mvR" min="-180" max="180" step="1" value="${Math.round(mv.rot * 180 / Math.PI)}" aria-label="방향">
      <label>높이 <small id="mvZv">${mv.dz ? (mv.dz > 0 ? '+' : '') + mv.dz.toFixed(1) + 'm' : '땅 위'}</small></label><input type="range" id="mvZ" min="-30" max="30" step="0.5" value="${mv.dz || 0}" aria-label="높이">
      ${(mv.dx || mv.dy || mv.s !== 1 || mv.rot || mv.dz) ? '<button class="btn" id="mvBack" style="width:100%;justify-content:center;margin-top:8px">원래 자리로</button>' : ''}
      <div class="hint">놓은 자리의 등고는 자동으로 평평하게 파여서 매스가 판에 묻히거나 뜨지 않아요.</div></div>`; };
  window.movedHTML = movedHTML;
  const orr = renderSel;
  renderSel = function () {
    orr.apply(this, arguments);
    const b = selB(); if (!b || b.placed || !b.key || b.key[0] !== 'o') return;
    const box = $('selCard'); if (!box || box.hidden || box.querySelector('.sc-move')) return;
    box.insertAdjacentHTML('beforeend', movedHTML(b));
    const mv = () => mvOf(b.key), m = meshOf(b.key);
    box.querySelectorAll('[data-mv]').forEach(x => x.onclick = () => { const [ax, ay] = x.dataset.mv.split(',').map(Number); moveOsm(b, ax, ay); });
    const live = (id, fmt, set) => { const el = $(id); el.oninput = () => { $(id + 'v').textContent = fmt(+el.value); }; el.onchange = () => { pushHist(); set(+el.value); liveRebuild(); }; };
    live('mvS', v => v + '%', v => { mv().s = v / 100; });
    live('mvR', v => v + '°', v => { mv().rot = v * Math.PI / 180; });
    live('mvZ', v => v ? (v > 0 ? '+' : '') + v.toFixed(1) + 'm' : '땅 위', v => { mv().dz = v; });
    const bk = $('mvBack'); if (bk) bk.onclick = () => { pushHist(); delete S.edit.mv[b.key]; liveRebuild(); };
  };
}
function moveOsm(b, ax, ay, big) {
  const st = big ? 5 : 1, M = S.model, m = meshOf(b.key), k = 1000 / M.st.scale;
  pushHist(); const mv = mvOf(b.key); mv.dx += ax * st; mv.dy += ay * st;
  if (m) { const p0 = m.position.clone(), t0 = performance.now(); fxAdd(now => { const t = Math.min(1, (now - t0) / 160); m.position.x = p0.x + ax * st * k * ease(t); m.position.z = p0.z - ay * st * k * ease(t); if (t >= 1) return false; }); }
  liveRebuild();
}
document.addEventListener('keydown', e => {
  if (S.tab !== 'v3d' || /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) return;
  const b = selB(); if (!b || b.placed || !b.key || b.key[0] !== 'o') return;
  const map = { ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key]; if (!map) return;
  e.preventDefault(); e.stopImmediatePropagation(); moveOsm(b, map[0], map[1], e.shiftKey);
}, true);
{ const rf = $('roadFill'); if (rf) { rf.checked = S.roadFill; rf.onchange = () => { S.roadFill = rf.checked; fabStore.set('smm_roadfill', rf.checked ? '1' : '0'); if (S.data) liveRebuild(true, 50); }; } }
// 3D: 도로 면을 파면 홈이 더 진하게 보이게
{ const og = addRoads3d; addRoads3d = function (M, layers, t) { og(M, layers, t); if (!S.roadFill || (S.look.road && S.look.road !== 'burnt')) return; const base = new THREE.Color(M.st.matColor || '#c79a6b'); for (const k in layers) for (const m of layers[k].children) if (m.userData.road && m.material) { m.material = m.material.clone(); m.material.color.copy(base).multiplyScalar(.5); } }; }

/* =====================================================================
   v1.7 제작 파일: 재료·판 크기를 누르면 그에 맞는 파일 · 초보자 가이드 · 사는 곳
   레이저 값은 흔히 쓰는 CO2 레이저(40~60W) 시작값이에요. 기계·렌즈·판마다 달라서 꼭 시험 컷으로 맞춰요.
   ===================================================================== */
const MAT_GUIDE = [
  { name: 'MDF 3mm', q: 'MDF 3T', cut: '15~20mm/s · 60~70%', eng: '250~300mm/s · 15~20%', pass: '1번', tip: '가장 무난해요. 자른 면이 갈색으로 타는데, 쌓으면 등고선이 또렷하게 보여서 오히려 좋아요.', glue: '목공풀(얇게)', smell: '연기가 많아요. 환기 필수' },
  { name: 'MDF 2.5mm', q: 'MDF 2.5T', cut: '18~22mm/s · 55~65%', eng: '250~300mm/s · 15%', pass: '1번', tip: '층이 촘촘해져서 경사가 부드럽게 보여요. 휘기 쉬우니 판을 핀으로 눌러 주세요.', glue: '목공풀', smell: '환기 필수' },
  { name: 'MDF 5mm', q: 'MDF 5T', cut: '8~12mm/s · 75~85%', eng: '250mm/s · 18~22%', pass: '1~2번', tip: '층 수가 줄어 빨리 만들 수 있어요. 한 번에 안 잘리면 같은 자리를 두 번 자르세요.', glue: '목공풀', smell: '연기가 많아요' },
  { name: '하드보드지 2mm', q: '하드보드지 2mm', cut: '25~35mm/s · 40~50%', eng: '300mm/s · 10~12%', pass: '1번', tip: '싸고 가벼워요. 불이 붙기 쉬우니 출력을 낮게 시작하고 자리를 비우지 마세요.', glue: '목공풀 · 양면테이프', smell: '종이 타는 냄새' },
  { name: '우드락 5mm', q: '우드락 5mm', cut: '레이저보다 칼·열선 추천', eng: '—', pass: '—', tip: '레이저로 자르면 녹아서 가장자리가 지저분해요. 재단 도안(SVG)을 1:1로 인쇄해 칼로 자르는 걸 추천해요.', glue: '우드락 본드 · 핀', smell: '레이저 사용 비추천' },
  { name: '아크릴 3mm', q: '아크릴판 3T 투명', cut: '6~10mm/s · 80~90%', eng: '300mm/s · 15~20%', pass: '1번', tip: '투명 아크릴은 보호필름을 붙인 채 자르면 그을음이 안 남아요. 각인은 필름을 떼고.', glue: '아크릴 본드(소량)', smell: '냄새가 강해요. 환기 필수' },
  { name: '골판지 3mm', q: '골판지 3mm 판', cut: '30~40mm/s · 35~45%', eng: '300mm/s · 10%', pass: '1번', tip: '연습용으로 좋아요. 결 방향을 판마다 엇갈리게 쌓으면 덜 휘어요.', glue: '목공풀 · 글루건', smell: '불 조심' },
];
const BUY = q => [
  ['네이버쇼핑', `https://search.shopping.naver.com/search/all?query=${encodeURIComponent(q)}`],
  ['쿠팡', `https://www.coupang.com/np/search?q=${encodeURIComponent(q)}`],
  ['11번가', `https://search.11st.co.kr/Search.tmall?kwd=${encodeURIComponent(q)}`],
];
function guideHTML(M) {
  const st = M.st, mi = $('mat').selectedIndex, g = MAT_GUIDE[mi] || MAT_GUIDE[0], L = M.laser, n = L.tSheets.length, bed = $('bed').value;
  const bedTxt = bed.replace('x', '×'), q = `${g.q} ${bedTxt}`;
  return `<section class="guide" id="guide">
    <div class="g-head"><div><h4>무엇으로 자를까요</h4><p>누르면 판 배치·파일·가이드가 바로 바뀌어요</p></div></div>
    <div class="g-pick">
      <div class="g-row"><span>재료</span><div class="g-chips" id="gMat">${MAT_GUIDE.map((m, i) => `<button data-i="${i}" class="${i === mi ? 'on' : ''}"><i style="background:${$('mat').options[i].dataset.c}"></i>${m.name}</button>`).join('')}</div></div>
      <div class="g-row"><span>판 크기</span><div class="g-chips" id="gBed">${[...$('bed').options].map(o => `<button data-v="${o.value}" class="${o.value === bed ? 'on' : ''}">${o.textContent.replace(' mm', '')}</button>`).join('')}</div></div>
    </div>
    <div class="g-body">
      <div class="g-card g-need">
        <h5>준비물</h5>
        <div class="g-big"><b>${g.name}</b> ${bedTxt}mm <em>× ${n}장</em></div>
        <div class="g-small">여유분 1장 더 사면 시험 컷·실수에 대비할 수 있어요${L.mSheets.length ? ` · 매스 판 ${L.mSheets.length}장 따로` : ''}</div>
        <div class="g-buy">${BUY(q).map(([t, u]) => `<a href="${u}" target="_blank" rel="noopener">${t}에서 찾기 ↗</a>`).join('')}</div>
        <div class="g-buy g-svc"><a href="https://search.naver.com/search.naver?query=${encodeURIComponent('레이저 커팅 대행 ' + g.q)}" target="_blank" rel="noopener">레이저 커팅 대행 찾기 ↗</a><a href="https://search.naver.com/search.naver?query=${encodeURIComponent('메이커스페이스 레이저커터')}" target="_blank" rel="noopener">가까운 메이커스페이스 ↗</a></div>
      </div>
      <div class="g-card">
        <h5>레이저 시작값 <small>CO2 40~60W 기준 · 기계마다 달라요</small></h5>
        <dl class="g-dl"><dt>자르기 <i class="sw-cut"></i></dt><dd>${g.cut}</dd><dt>각인 <i class="sw-eng"></i></dt><dd>${g.eng}</dd><dt>자르는 횟수</dt><dd>${g.pass}</dd><dt>붙이기</dt><dd>${g.glue}</dd></dl>
        <div class="g-small">${g.tip}</div>
      </div>
      <div class="g-card g-steps">
        <h5>처음이라면 이 순서로</h5>
        <ol>
          <li><b>파일 받기</b> 위의 <em>판별 SVG</em>(레이저 프로그램용) 또는 <em>대지 판 DXF</em>(캐드용)</li>
          <li><b>색 맞추기</b> 빨강 = 자르기, 파랑 = 각인. 프로그램에서 색별로 위 시작값을 넣어요</li>
          <li><b>시험 컷</b> 판 구석에 작은 네모를 잘라 한 번에 빠지는지 확인 (${g.smell})</li>
          <li><b>판 번호 순서대로</b> 대지 1부터. 각인 → 안쪽 → 바깥 순서는 파일에 이미 들어 있어요</li>
          <li><b>숫자대로 쌓기</b> 아래 판의 파란 위치선에 다음 번호를 맞춰 ${g.glue.split(' ')[0]}로 붙여요</li>
        </ol>
      </div>
    </div>
  </section>`;
}
{
  const og = renderSheets;
  renderSheets = function (M) {
    og(M);
    const top = document.querySelector('#sheets .fabtop'); if (!top || !M.laser) return;
    top.insertAdjacentHTML('afterend', guideHTML(M));
    const busy = () => { const b = $('busy'); b && b.classList.add('on'); };
    $('gMat').querySelectorAll('button').forEach(b => b.onclick = () => { if ($('mat').selectedIndex === +b.dataset.i) return; $('mat').selectedIndex = +b.dataset.i; busy(); $('mat').dispatchEvent(new Event('input')); $('mat').dispatchEvent(new Event('change')); if (S.data) liveRebuild(true, 0); });
    $('gBed').querySelectorAll('button').forEach(b => b.onclick = () => { if ($('bed').value === b.dataset.v) return; $('bed').value = b.dataset.v; $('bed').dispatchEvent(new Event('input')); $('bed').dispatchEvent(new Event('change')); if (S.data) liveRebuild(true, 0); });
  };
}

/* 판 층 수 정하기 (S.layerCap): 0 = 자동(실제 높이) */
S.layerCap = +fabStore.get('smm_cap', 0) || 0;
function capSync() {
  const c = $('capChips'); if (!c) return;
  c.querySelectorAll('button').forEach(b => { const on = +b.dataset.n === S.layerCap || (!S.layerCap && b.dataset.n === '0'); b.classList.toggle('on', on); b.setAttribute('aria-checked', on); });
  if (S.layerCap && ![6, 8, 12, 16].includes(S.layerCap)) $('capIn').value = S.layerCap; else $('capIn').value = '';
  const M = S.model, ci = S.capInfo;
  $('capNote').textContent = !S.layerCap ? '자동 = 실제 높이 그대로' : ci ? `높이를 ${ci.k.toFixed(2)}배로 눌러 ${M ? M.N + 1 : S.layerCap}층에 담았어요` : M ? `원래 ${M.N + 1}층이라 그대로예요` : `${S.layerCap}층 안에서`;
  if (M && M.laser) { const L = M.laser; $('capHint').innerHTML = `지금 <b>${M.N + 1}층</b> · 층 간격 실제 ${M.I.toFixed(1)}m${L.tSheets.length ? ` · 대지 판 ${L.tSheets.length}장` : ''}. 층을 줄이면 판·커팅 시간이 줄어요.`; }
}
(function capUI() {
  const c = $('capChips'); if (!c) return;
  const set = n => { S.layerCap = n; fabStore.set('smm_cap', n); capSync(); if (S.data) liveRebuild(true, 0); buzz && buzz(); };
  c.querySelectorAll('button').forEach(b => b.onclick = () => set(+b.dataset.n));
  $('capIn').onchange = () => { const n = Math.round(+$('capIn').value); if (n >= 3) set(Math.min(80, n)); };
  capSync();
})();
{ const og = render3dLaser; render3dLaser = function (M) { og(M); capSync(); }; }
{ const og = renderSheets; renderSheets = function (M) { og(M); capSync(); }; }

/* =====================================================================
   v1.8 화면 배치: 왼쪽 = 지금 단계의 핵심 흐름, 오른쪽 = 재료·옵션·정보, 아래 = 3D 도구, 위 = 단계·검색
   ① 대상지: 왼쪽 범위·축척 / 오른쪽 만들 방법·재료와 판·데이터 출처
   ② 3D: 왼쪽 다듬기·대지 / 오른쪽 종류·매스·세부 옵션·정보 (건물을 고르면 오른쪽이 건물 카드로 바뀜)
   ③ 제작 파일: 왼쪽 받을 파일 / 가운데 넓게 판 배치
   ===================================================================== */
(function layout2() {
  const left = document.querySelector('aside:not(.side-r)'); if (!left || document.querySelector('aside.side-r')) return;
  const right = document.createElement('aside'); right.className = 'side-r'; right.dataset.tab = left.dataset.tab;
  right.innerHTML = '<div class="scroll"></div>'; left.parentNode.insertBefore(right, left.nextSibling);
  const sc = right.querySelector('.scroll');
  const secOf = id => { const el = $(id); return el && el.closest('.sec'); };
  // 재료·판 고르기 (오른쪽, 1·2단계 공통)
  const pick = document.createElement('section'); pick.className = 'sec infocard matpick'; pick.dataset.pane = 'vMap v3d'; pick.id = 'matPick';
  pick.innerHTML = `<div class="ih"><svg class="i"><use href="#i-layers"/></svg>재료 · 판<span class="tag" id="mpSum"></span></div>
    <div class="mp-row"><span>재료</span><div class="mp-chips" id="mpType"></div></div>
    <div class="mp-row"><span>두께</span><div class="mp-chips" id="mpT"></div></div>
    <div class="mp-row"><span>판 크기</span><div class="mp-chips" id="mpBed"></div></div>
    <div class="mp-custom" id="mpCustom" hidden><div class="unit"><input id="mpW" type="number" min="100" max="2000" placeholder="가로"><span>mm</span></div><b>×</b><div class="unit"><input id="mpH" type="number" min="100" max="2000" placeholder="세로"><span>mm</span></div><button class="btn pri" id="mpOk">적용</button></div>
    <div class="hint" id="mpHint"></div>`;
  const order = [
    [secOf('modeSeg'), 'vMap'], [pick, null], [secOf('srcChips'), 'vMap'],
    [secOf('modeSeg2'), 'v3d'], [$('massCard'), 'v3d'], [secOf('laserOpts'), 'v3d'], [secOf('info'), 'v3d'],
  ];
  for (const [el] of order) if (el) sc.appendChild(el);
  // 데이터 출처는 접어 두기 (자주 안 바꿈)
  const src = secOf('srcChips'); if (src && src.tagName === 'DETAILS') src.open = false;
  // 왼쪽 축척 카드에서 재료 줄(판 재료 · 수직 과장)은 오른쪽 재료 카드로
  const matRow = $('mat') && $('mat').closest('.row'); if (matRow) { pick.appendChild(matRow); matRow.classList.add('mp-legacy'); }
  // 단계가 바뀌면 오른쪽도 같이
  const sync = () => { right.dataset.tab = left.dataset.tab; document.body.dataset.tab = left.dataset.tab; };
  new MutationObserver(sync).observe(left, { attributes: true, attributeFilter: ['data-tab'] }); sync();
  matPickUI();
})();
function matPickUI() {
  const TYPES = [['MDF', '#c79a6b'], ['하드보드지', '#d8cfc0'], ['우드락', '#f1f1ee'], ['아크릴', '#cfe3ea'], ['골판지', '#c9a77a']];
  const TS = [2, 2.5, 3, 5];
  const cur = () => { const o = $('mat').options[$('mat').selectedIndex]; const ty = TYPES.find(([n]) => o.textContent.startsWith(n)) || TYPES[0]; return { type: ty[0], c: ty[1], t: +o.value }; };
  const setMat = (type, t) => {
    const sel = $('mat'), c = TYPES.find(([n]) => n === type)[1];
    let i = [...sel.options].findIndex(o => o.textContent.startsWith(type) && +o.value === t);
    if (i < 0) { const o = document.createElement('option'); o.value = t; o.dataset.c = c; o.textContent = `${type} ${t}mm`; sel.appendChild(o); i = sel.options.length - 1; }
    if (sel.selectedIndex === i) return;
    sel.selectedIndex = i; sel.dispatchEvent(new Event('input')); sel.dispatchEvent(new Event('change')); if (S.data) liveRebuild(true, 0);
  };
  const setBed = v => { const sel = $('bed'); if (![...sel.options].some(o => o.value === v)) { const o = document.createElement('option'); o.value = v; o.textContent = v.replace('x', ' × ') + ' mm'; sel.appendChild(o); } if (sel.value === v) return; sel.value = v; sel.dispatchEvent(new Event('input')); sel.dispatchEvent(new Event('change')); if (S.data) liveRebuild(true, 0); };
  const draw = () => {
    const c = cur(), bed = $('bed').value;
    $('mpType').innerHTML = TYPES.map(([n, col]) => `<button data-ty="${n}" class="${n === c.type ? 'on' : ''}"><i style="background:${col}"></i>${n}</button>`).join('');
    const ts = [...new Set([...TS, c.t])].sort((a, b) => a - b);
    $('mpT').innerHTML = ts.map(t => `<button data-t="${t}" class="${t === c.t ? 'on' : ''}">${t}T</button>`).join('') + `<span class="mp-in"><input id="mpTi" type="number" min="0.5" max="20" step="0.5" placeholder="직접" aria-label="두께 직접 입력"></span>`;
    $('mpBed').innerHTML = [...$('bed').options].map(o => `<button data-b="${o.value}" class="${o.value === bed ? 'on' : ''}">${o.value.replace('x', '×')}</button>`).join('') + `<button data-b="custom" class="mp-plus" title="판 크기 직접 입력">+ 직접</button>`;
    $('mpSum').textContent = `${c.type} ${bed.replace('x', '×')} ${c.t}T`;
    const st = settings(), I = st.t * st.scale / 1000 / st.exag;
    $('mpHint').innerHTML = `판 한 장(${c.t}mm) = 실제 높이 <b>${I.toFixed(1)}m</b> · 판이 얇을수록 경사가 부드럽고 층은 많아져요`;
    $('mpType').querySelectorAll('button').forEach(b => b.onclick = () => { const t = cur().t; setMat(b.dataset.ty, t); draw(); });
    $('mpT').querySelectorAll('button').forEach(b => b.onclick = () => { setMat(cur().type, +b.dataset.t); draw(); });
    $('mpTi').onchange = () => { const t = Math.round(+$('mpTi').value * 2) / 2; if (t >= .5) { setMat(cur().type, t); draw(); } };
    $('mpBed').querySelectorAll('button').forEach(b => b.onclick = () => { if (b.dataset.b === 'custom') { $('mpCustom').hidden = !$('mpCustom').hidden; $('mpW').focus(); return; } setBed(b.dataset.b); draw(); });
  };
  $('mpOk').onclick = () => { const w = Math.round(+$('mpW').value), h = Math.round(+$('mpH').value); if (!(w >= 100 && h >= 100)) return toast('가로·세로를 100mm 이상으로 넣어 주세요.', 'warn'); setBed(`${Math.max(w, h)}x${Math.min(w, h)}`); $('mpCustom').hidden = true; draw(); toast(`판 크기 ${Math.max(w, h)}×${Math.min(w, h)}mm로 맞췄어요.`, 'ok'); };
  ['mat', 'bed', 'scale', 'exag'].forEach(id => $(id).addEventListener('input', () => setTimeout(draw, 0)));
  draw();
}
// 축척 칩에 마우스를 올리면: 이 축척이면 모형이 얼마나 되는지 미리 보여줌
(function scaleTips() {
  const box = $('scaleChips'); if (!box) return;
  const tip = document.createElement('div'); tip.className = 'scaletip'; tip.setAttribute('role', 'tooltip'); document.body.appendChild(tip);
  const show = b => {
    const n = +b.dataset.v; if (!n) return;
    const st = settings(), mw = st.W * 1000 / n, mh = st.H * 1000 / n, I = st.t * n / 1000 / st.exag;
    const tx = Math.ceil(mw / (st.bedW - 10)), ty = Math.ceil(mh / (st.bedH - 10)), person = 1.7 * 1000 / n, floor = 3 * 1000 / n;
    const good = Math.max(mw, mh) > 1600 ? '너무 커요' : Math.max(mw, mh) < 120 ? '아주 작아요' : tx * ty === 1 ? '판 한 장에 쏙' : `판 ${tx}×${ty}로 나눠요`;
    tip.innerHTML = `<b>1:${n}</b><span class="st-v">${good}</span>
      <div class="st-g"><i>모형</i><em>${mw.toFixed(0)}×${mh.toFixed(0)}mm</em><i>판 한 층</i><em>실제 ${I.toFixed(1)}m</em><i>건물 한 층(3m)</i><em>${floor.toFixed(floor < 1 ? 2 : 1)}mm</em><i>사람(1.7m)</i><em>${person.toFixed(person < 1 ? 2 : 1)}mm</em></div>`;
    const r = b.getBoundingClientRect(); tip.style.left = Math.min(innerWidth - 230, r.left) + 'px'; tip.style.top = (r.bottom + 8) + 'px'; tip.classList.add('on');
  };
  box.addEventListener('mouseover', e => { const b = e.target.closest('button'); if (b) show(b); });
  box.addEventListener('mouseleave', () => tip.classList.remove('on'));
  box.addEventListener('focusin', e => { const b = e.target.closest('button'); if (b) show(b); });
  box.addEventListener('focusout', () => tip.classList.remove('on'));
})();
// 3D 도구 버튼 아이콘
(function toolIcons() {
  const ic = { iso: '<path d="M12 3 4 7.5v9L12 21l8-4.5v-9z"/><path d="M4 7.5 12 12l8-4.5M12 12v9"/>', top: '<rect x="5" y="5" width="14" height="14" rx="2"/><path d="M12 9v6M9 12h6"/>', front: '<rect x="5" y="8" width="14" height="11" rx="1.5"/><path d="M8 8V5h8v3"/>' };
  document.querySelectorAll('#tool3d [data-cam]').forEach(b => { const p = ic[b.dataset.cam]; if (p) b.innerHTML = `<svg class="i" viewBox="0 0 24 24">${p}</svg><span>${b.textContent}</span>`; });
  const sh = $('shot'); if (sh) sh.innerHTML = '<svg class="i" viewBox="0 0 24 24"><path d="M4 8h3l2-2.5h6L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg><span>저장</span>';
})();
// 배경지도 고르기는 오른쪽 아래(확대 버튼 위)로 → 위쪽 검색창과 안 겹치게
try { if (typeof layerCtl !== 'undefined') layerCtl.setPosition('bottomright'); } catch (e) { }

/* =====================================================================
   v1.9 패널 버튼을 아이콘 중심으로: 아이콘 + 짧은 이름, 긴 설명은 마우스 올리면(title) 보여요
   ===================================================================== */
const ICON = {
  raw: '<path d="M3 16l3-5 2 3 3-7 2 5 2-2 3 4 3-3"/>',
  smooth: '<path d="M3 16c3-6 5-6 7-3s4 3 6-1 3-3 5-1"/>',
  simple: '<path d="M3 17c5-9 13-9 18 0"/>',
  box: '<path d="M12 3 4 7.5v9L12 21l8-4.5v-9z"/><path d="M4 7.5 12 12l8-4.5M12 12v9"/>',
  house: '<path d="M4 11 12 4l8 7"/><path d="M6 10v10h12V10"/>',
  floors: '<rect x="6" y="3" width="12" height="18" rx="1"/><path d="M6 8h12M6 12.5h12M6 17h12"/>',
  socket: '<path d="M3 15h6v-4h6v4h6v5H3z"/><path d="M10 3h4v9h-4z"/>',
  engrave: '<path d="M3 18h18" stroke-dasharray="2 2"/><rect x="7" y="6" width="10" height="10" rx="1"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
  gov: '<path d="M3 9 12 4l9 5M5 9v9M9 9v9M15 9v9M19 9v9M3 20h18"/>',
  all: '<path d="M2 18c4-6 8-6 12-2l8 2"/><rect x="9" y="5" width="5" height="9"/>',
  site: '<path d="M2 18c4-7 9-7 13-3s5 3 7 3"/><path d="M2 21h20"/>',
  mass: '<rect x="5" y="9" width="6" height="12"/><rect x="13" y="4" width="6" height="17"/>',
  land: '<rect x="3" y="6" width="18" height="12" rx="1.5"/>',
  port: '<rect x="6" y="3" width="12" height="18" rx="1.5"/>',
  n1: '<rect x="5" y="5" width="14" height="14" rx="1.5"/>',
  n2: '<rect x="3" y="6" width="8" height="12" rx="1"/><rect x="13" y="6" width="8" height="12" rx="1"/>',
  n4: '<rect x="4" y="4" width="7" height="7" rx="1"/><rect x="13" y="4" width="7" height="7" rx="1"/><rect x="4" y="13" width="7" height="7" rx="1"/><rect x="13" y="13" width="7" height="7" rx="1"/>',
  lockA: '<rect x="4" y="4" width="16" height="16" rx="1.5" stroke-dasharray="3 2"/><path d="M9 12h6M12 9v6"/>',
  lockS: '<path d="M4 16h16M4 16v-3M9 16v-2M14 16v-2M20 16v-3"/>',
  tree: '<circle cx="12" cy="9" r="5.5"/><path d="M12 14.5V21"/>',
  sat: '<path d="M5 13l6 6M8 10l6 6"/><rect x="9" y="5" width="6" height="6" transform="rotate(45 12 8)"/><path d="M17 3a4 4 0 0 1 4 4M17 6a1 1 0 0 1 1 1"/>',
  lift: '<path d="M12 3v10M8 7l4-4 4 4"/><rect x="6" y="16" width="12" height="5" rx="1"/>',
  stack: '<path d="M12 3 3 8l9 5 9-5z"/><path d="M3 12l9 5 9-5M3 16l9 5 9-5"/>',
  auto: '<path d="M12 3 3 8l9 5 9-5z"/><path d="M3 13l9 5 9-5"/><path d="M19 17l2 2 3-4" transform="translate(-3 0)"/>',
  laser: '<path d="M12 2v7"/><path d="M9 9h6l-3 4z"/><path d="M3 17c4-3 7-3 9 0s5 3 9 0M3 21h18"/>',
  printer: '<path d="M7 3h10v4H7zM4 7h16v8H4z"/><path d="M8 13h8v8H8z"/>',
};
const icSvg = k => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>`;
function iconize() {
  const put = (sel, map, opt = {}) => document.querySelectorAll(sel).forEach(b => {
    const k = map[b.dataset.v ?? b.dataset.m ?? b.dataset.s ?? b.dataset.view ?? b.dataset.o ?? b.dataset.n ?? b.dataset.k]; if (!k || b.querySelector('svg.ic')) return;
    const sm = b.querySelector('small'); if (sm && opt.tip !== false) { b.title = b.title || sm.textContent; b.classList.add('icz'); }
    if (opt.label) { const t = b.querySelector('b') || b; if (t === b) { [...b.childNodes].forEach(n => { if (n.nodeType === 3 && n.textContent.trim()) n.textContent = opt.label[b.dataset.m || b.dataset.v] || n.textContent; }); } }
    b.insertAdjacentHTML('afterbegin', icSvg(k)); b.classList.add('icb');
  });
  put('#simpSeg button', { 0: 'raw', 1: 'smooth', 2: 'simple' });
  put('#lodSeg button', { 1: 'box', 2: 'house', 3: 'floors' });
  put('#fixSeg button', { socket: 'socket', engrave: 'engrave' });
  put('#srcChips button', { osm: 'globe', vworld: 'gov' });
  put('#viewSeg button', { all: 'all', site: 'site', mass: 'mass' });
  put('#fitOri button', { land: 'land', port: 'port' });
  put('#fitN button', { 1: 'n1', 2: 'n2', 4: 'n4' });
  put('#fitMode button', { scale: 'lockA', area: 'lockS' }, { label: { scale: '범위 고정', area: '축척 고정' } });
  put('#lookTg button', { smooth: 'smooth', trees: 'tree', sat: 'sat' });
  put('#capChips button', { 0: 'auto' });
  put('#modeSeg2 button', { laser: 'laser', print: 'printer' });
  // 3D 도구의 글자 라벨 → 아이콘
  [['grpLift', 'lift', '매스 띄우기'], ['grpStack', 'stack', '조립 단계']].forEach(([id, k, t]) => {
    const g = $(id); if (!g || g.querySelector('svg.ic')) return;
    [...g.childNodes].forEach(n => { if (n.nodeType === 3 && n.textContent.trim()) n.remove(); });
    g.insertAdjacentHTML('afterbegin', `<span class="icl" title="${t}">${icSvg(k)}</span>`); g.title = t;
  });
  // 받기 버튼: 파일 종류 배지
  document.querySelectorAll('.xbtn').forEach(b => {
    if (b.querySelector('.ftype')) return;
    const m = ((b.querySelector('b') || b).textContent.match(/(GeoJSON|DXF|SVG|STL|CSV)/i) || [])[1]; if (!m) return;
    b.insertAdjacentHTML('afterbegin', `<span class="ftype ft-${m.toLowerCase()}">${m.toUpperCase() === 'GEOJSON' ? 'GEO' : m.toUpperCase()}</span>`);
  });
}
iconize();
{ const og = render3dLaser; render3dLaser = function (M) { og(M); iconize(); }; }
document.querySelectorAll('#fitN button').forEach(b => { b.title = b.title || `판 ${b.dataset.n}장에 나눠 담기`; b.setAttribute('aria-label', b.title); });

/* =====================================================================
   v2.0 화면 구조: 왼쪽 세로 아이콘 레일(기능별 대표 아이콘) → 누르면 옆 패널에 그 기능만 보여요
   · 같은 아이콘을 다시 누르면 패널을 접어 지도/3D를 넓게
   · 패널 머리를 끌면 옮겨지고, 오른쪽 아래 모서리로 크기 조절 · 마우스를 떼면 반투명
   ===================================================================== */
const RAIL = {
  vMap: [
    { k: 'site', t: '범위', ic: '<path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>' },
    { k: 'mat', t: '재료·판', ic: '<path d="M12 3 3 8l9 5 9-5z"/><path d="M3 12l9 5 9-5M3 16l9 5 9-5"/>' },
    { k: 'scale', t: '축척', ic: '<path d="M3 17 17 3l4 4L7 21z"/><path d="M7 13l2 2M10 10l2 2M13 7l2 2"/>' },
    { k: 'src', t: '데이터', ic: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>' },
  ],
  v3d: [
    { k: 'look', t: '다듬기', ic: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/>' },
    { k: 'land', t: '대지·층', ic: '<path d="M2 19c3-5 6-8 10-8s7 3 10 8z"/><path d="M6 14c2-2 4-3 6-3M7 11c1.5-1.5 3-2 5-2"/>' },
    { k: 'mass', t: '건물', ic: '<rect x="4" y="9" width="7" height="12"/><rect x="13" y="3" width="7" height="18"/><path d="M7 13h1M7 16h1M16 7h1M16 10h1M16 13h1"/>' },
    { k: 'opt', t: '옵션', ic: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>' },
    { k: 'info', t: '정보', ic: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>' },
  ],
  vSheets: [
    { k: 'files', t: '받기', ic: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>' },
    { k: 'cost', t: '재료비', ic: '<circle cx="12" cy="12" r="9"/><path d="M8 8l2 8 2-6 2 6 2-8M7 12h10"/>' },
    { k: 'data', t: 'Rhino', ic: '<path d="M4 7l8-4 8 4v10l-8 4-8-4z"/><path d="M4 7l8 4 8-4M12 11v10"/>' },
  ],
};
S.railSel = Object.assign({ vMap: 'site', v3d: 'look', vSheets: 'files' }, JSON.parse(fabStore.get('smm_rail', '{}') || '{}'));
(function layout3() {
  const left = document.querySelector('aside:not(.side-r)'), right = document.querySelector('aside.side-r');
  const sc = left.querySelector('.scroll');
  if (right) { [...right.querySelector('.scroll').children].forEach(c => sc.appendChild(c)); right.remove(); }
  const secOf = id => { const e = $(id); return e && e.closest('.sec'); };
  const tag = (el, g) => { if (el) el.dataset.grp = ((el.dataset.grp || '') + ' ' + g).trim(); };
  tag(secOf('siteW'), 'site'); tag($('matPick'), 'mat opt'); tag(secOf('modeSeg'), 'mat'); tag(secOf('scaleChips'), 'scale land');
  tag(secOf('srcChips'), 'src'); tag($('lookCard'), 'look'); tag($('siteCard'), 'land'); tag($('massCard'), 'mass');
  tag(secOf('modeSeg2'), 'opt'); tag(secOf('laserOpts'), 'opt'); tag(secOf('info'), 'info'); tag($('costSide'), 'cost');
  sc.querySelectorAll('.sec.xsec').forEach(x => tag(x, /Rhino|사이트 데이터/.test(x.textContent.slice(0, 80)) ? 'data' : 'files'));
  sc.querySelectorAll(':scope>.hint[data-pane]').forEach(x => tag(x, 'src'));
  // 접힌 details는 레일로 고르니 항상 펼침
  sc.querySelectorAll('details.sec').forEach(d => { d.open = true; d.querySelector('summary').addEventListener('click', e => e.preventDefault()); });
  // 레일
  const rail = document.createElement('nav'); rail.className = 'rail'; rail.setAttribute('aria-label', '기능');
  document.body.appendChild(rail);
  // 패널 머리에 끌기 손잡이 · 접기 버튼, 모서리에 크기 조절
  const head = left.querySelector('.pane-head');
  head.insertAdjacentHTML('afterbegin', `<div class="ptools"><button class="pgrip" title="끌어서 옮기기 · 두 번 누르면 제자리" aria-label="패널 옮기기"><svg class="ic" viewBox="0 0 24 24"><circle cx="9" cy="6" r="1"/><circle cx="15" cy="6" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="9" cy="18" r="1"/><circle cx="15" cy="18" r="1"/></svg></button><button class="pclose" title="패널 접기" aria-label="패널 접기"><svg class="ic" viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg></button></div><div class="gtitle" id="gTitle"></div>`);
  left.insertAdjacentHTML('beforeend', '<div class="presize" title="끌어서 크기 조절" aria-hidden="true"></div>');
  const root = document.documentElement;
  const apply = () => {
    const tab = S.tab || 'vMap', items = RAIL[tab], sel = S.railSel[tab];
    rail.innerHTML = `<div class="rstep num">${{ vMap: 1, v3d: 2, vSheets: 3 }[tab]}</div>` + items.map(it => `<button data-k="${it.k}" class="${it.k === sel ? 'on' : ''}" aria-pressed="${it.k === sel}" title="${it.t}"><svg class="ic" viewBox="0 0 24 24">${it.ic}</svg><span>${it.t}</span></button>`).join('');
    rail.querySelectorAll('button').forEach(b => b.onclick = () => { S.railSel[tab] = S.railSel[tab] === b.dataset.k ? null : b.dataset.k; fabStore.set('smm_rail', JSON.stringify(S.railSel)); apply(); });
    left.dataset.grp = sel || ''; document.body.classList.toggle('pclosed', !sel);
    const it = items.find(i => i.k === sel); $('gTitle').innerHTML = it ? `<svg class="ic" viewBox="0 0 24 24">${it.ic}</svg>${it.t}` : '';
    sc.scrollTop = 0;
    setTimeout(() => { try { map.invalidateSize(); } catch (e) { } if (S.tab === 'v3d' && typeof resize3d === 'function') resize3d(); }, 260);
  };
  window.railApply = apply;
  head.querySelector('.pclose').onclick = () => { S.railSel[S.tab || 'vMap'] = null; apply(); };
  { const og = showTab; showTab = function (v) { og(v); apply(); }; }
  // 옮기기 · 크기 조절 (위치는 저장)
  const pos = JSON.parse(fabStore.get('smm_panel', 'null') || 'null');
  const setPos = p => { if (!p) { left.classList.remove('floating'); left.style.left = left.style.top = left.style.width = left.style.height = ''; root.style.removeProperty('--side'); return; }
    left.classList.add('floating'); left.style.left = p.x + 'px'; left.style.top = p.y + 'px'; if (p.w) left.style.width = p.w + 'px'; if (p.h) left.style.height = p.h + 'px'; };
  setPos(pos);
  const drag = (e, mode) => {
    e.preventDefault(); const r = left.getBoundingClientRect(), x0 = e.clientX, y0 = e.clientY;
    const mv = ev => { const dx = ev.clientX - x0, dy = ev.clientY - y0;
      const p = mode === 'move' ? { x: Math.max(4, Math.min(innerWidth - 120, r.left + dx)), y: Math.max(60, Math.min(innerHeight - 80, r.top + dy)), w: r.width, h: r.height }
        : { x: r.left, y: r.top, w: Math.max(260, Math.min(640, r.width + dx)), h: Math.max(240, Math.min(innerHeight - r.top - 8, r.height + dy)) };
      setPos(p); left._p = p; };
    const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); if (left._p) fabStore.set('smm_panel', JSON.stringify(left._p)); document.body.classList.remove('pdrag'); };
    addEventListener('pointermove', mv); addEventListener('pointerup', up); document.body.classList.add('pdrag');
  };
  head.querySelector('.pgrip').addEventListener('pointerdown', e => drag(e, 'move'));
  head.querySelector('.pgrip').addEventListener('dblclick', () => { fabStore.set('smm_panel', 'null'); left._p = null; setPos(null); toast('패널을 제자리로 돌려놨어요.', 'ok'); });
  left.querySelector('.presize').addEventListener('pointerdown', e => drag(e, 'size'));
  // 숫자 키 1~5 = 레일 아이콘
  document.addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey || e.altKey || /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) return; const n = +e.key; const items = RAIL[S.tab || 'vMap']; if (n >= 1 && n <= items.length) { rail.querySelectorAll('button')[n - 1].click(); } });
  apply();
})();

/* 브이월드 인증키: 붙여 넣는 즉시 브이월드 지도로 바꾸고 데이터 출처도 브이월드로, 키가 틀리면 바로 알려줌 */
(function vwInstant() {
  const inp = $('vwKey'); if (!inp) return; let t = null;
  const go = () => {
    const k = inp.value.trim(); if (!/^[A-Za-z0-9-]{20,}$/.test(k)) { if (k) $('vwState').textContent = '키 모양이 아니에요 (영문·숫자 20자 이상)'; return; }
    refreshVWorldBase(); const base = vwBases[0]; if (!base) return;
    $('vwState').textContent = '확인 중…'; $('vwState').className = 'vwstate';
    let ok = false, bad = 0;
    base.once('tileload', () => { ok = true; $('vwState').textContent = '연결됐어요 · 브이월드 지도로 바꿨어요'; $('vwState').className = 'vwstate ok'; window.SFX && SFX.play('ok'); });
    base.on('tileerror', () => { if (!ok && ++bad === 3) { $('vwState').textContent = `지도를 못 받았어요. 키 또는 서비스 URL(${location.origin})을 확인해 주세요.`; $('vwState').className = 'vwstate err'; window.SFX && SFX.play('err'); } });
    [baseOSM, baseSat, ...vwBases].forEach(l => map.hasLayer(l) && map.removeLayer(l)); base.addTo(map);
    const chip = document.querySelector('#srcChips [data-s="vworld"]'); if (chip && !chip.classList.contains('on')) chip.click();
    mapSegSync && mapSegSync();
  };
  inp.insertAdjacentHTML('afterend', '<div class="vwstate" id="vwState" aria-live="polite"></div>');
  inp.addEventListener('input', () => { clearTimeout(t); t = setTimeout(go, 450); });
  inp.addEventListener('paste', () => setTimeout(go, 30));
  if (inp.value.trim()) setTimeout(() => { refreshVWorldBase(); mapSegSync && mapSegSync(); }, 0);
})();

/* 지도 조작 다듬기: 부드러운 확대(반 단계), 배경지도는 오른쪽 아래 작은 알약 버튼으로 */
var mapSegSync = null;
(function mapControls() {
  Object.assign(map.options, { zoomSnap: .5, zoomDelta: .5, wheelPxPerZoomLevel: 110, wheelDebounceTime: 30 });
  try { layerCtl.getContainer().style.display = 'none'; } catch (e) { }
  const box = document.createElement('div'); box.className = 'mapseg'; box.setAttribute('role', 'radiogroup'); box.setAttribute('aria-label', '배경지도');
  document.getElementById('vMap').appendChild(box);
  mapSegSync = () => {
    const L2 = [[baseOSM, '지도'], [baseSat, '위성'], ...vwBases.map((l, i) => [l, i ? '브이월드 위성' : '브이월드'])];
    box.innerHTML = L2.map(([l, t], i) => `<button data-i="${i}" class="${map.hasLayer(l) ? 'on' : ''}" role="radio" aria-checked="${map.hasLayer(l)}">${t}</button>`).join('');
    box.querySelectorAll('button').forEach(b => b.onclick = () => { L2.forEach(([l]) => map.hasLayer(l) && map.removeLayer(l)); L2[+b.dataset.i][0].addTo(map); mapSegSync(); });
  };
  { const og = refreshVWorldBase; refreshVWorldBase = function () { og(); mapSegSync(); }; }
  mapSegSync();
})();

/* 3D 마우스 배치: 가운데 = 돌리기, 오른쪽 = 옮기기, Ctrl+왼쪽 = 옮기기(OrbitControls는 LEFT=ROTATE일 때 Ctrl이면 옮기기로 바꿔 줌) */
(function mouseMap() {
  const set = () => { if (!R || !R.controls) return setTimeout(set, 300); R.controls.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.ROTATE, RIGHT: THREE.MOUSE.PAN }; R.controls.screenSpacePanning = true; };
  set();
  document.addEventListener('mousedown', e => { if (e.button === 1 && e.target.tagName === 'CANVAS') e.preventDefault(); }, true); // 휠 클릭 자동 스크롤 막기
})();

/* =====================================================================
   v2.1 도로 3D: '판대기 올린 것' 대신 0.5~1mm 얕게 판 홈처럼
   · 조각의 네 모서리가 모두 같은 층 위일 때만 그림(층 경계에 걸쳐 떠 있는 조각 없음, 경계는 더 잘게 나눠 붙임)
   · 모형 테두리에서 끊기지 않게 선분을 잘라 붙이고, 꺾이는 곳은 둥근 이음으로 메움
   · 바닥(탄 색) + 양쪽 벽 그림자(한쪽 진하게 한쪽 옅게) → 파인 깊이감
   ===================================================================== */
addRoads3d = function (M, layers, t) {
  const { mw, mh } = M, floor = {}, wallD = {}, wallL = {}, sides = {};
  const put = (o, k, a) => { (o[k] = o[k] || []).push(...a); };
  const L = (x, y) => M.layerOf(M.elevAtMM(Math.min(mw - .01, Math.max(0, x)), Math.min(mh - .01, Math.max(0, y))));
  const y0 = t + .012;
  const quad = (o, k, a, b, c, d, y) => put(o, k, [a[0], y, a[1], d[0], y, d[1], b[0], y, b[1], b[0], y, b[1], d[0], y, d[1], c[0], y, c[1]]);
  // 선분을 모형 사각형으로 자르기 (Liang–Barsky)
  const clip = (p, q) => { let t0 = 0, t1 = 1; const dx = q[0] - p[0], dy = q[1] - p[1];
    for (const [pp, qq] of [[-dx, p[0]], [dx, mw - p[0]], [-dy, p[1]], [dy, mh - p[1]]]) { if (pp === 0) { if (qq < 0) return null; continue; } const r = qq / pp; if (pp < 0) { if (r > t1) return null; if (r > t0) t0 = r; } else { if (r < t0) return null; if (r < t1) t1 = r; } }
    return [[p[0] + dx * t0, p[1] + dy * t0], [p[0] + dx * t1, p[1] + dy * t1]]; };
  for (const r of M.roads) {
    if (r.w < ROAD_MIN_MM) continue;
    const w = Math.max(.6, r.w), hw = w / 2, wall = Math.min(.45, w * .18);
    for (let i = 1; i < r.length; i++) {
      const c = clip(r[i - 1], r[i]); if (!c) continue;
      const [p, q] = c, len = Math.hypot(q[0] - p[0], q[1] - p[1]); if (len < .05) continue;
      const ux = (q[0] - p[0]) / len, uy = (q[1] - p[1]) / len, nx = -uy, ny = ux;
      // 해가 있는 쪽(위·왼쪽)을 향한 벽은 밝게, 반대쪽은 진하게
      const lit = (nx * -.6 + ny * -.8) > 0 ? 1 : -1;
      const piece = (f0, f1, depth) => {
        const P = f => [p[0] + ux * len * f, p[1] + uy * len * f];
        const a0 = P(f0), a1 = P(f1);
        const off = (pt, s) => [pt[0] + nx * s, pt[1] + ny * s];
        const A = off(a0, hw), B = off(a1, hw), C = off(a1, -hw), D = off(a0, -hw);
        const ks = [L(...A), L(...B), L(...C), L(...D)];
        if (ks.every(k => k === ks[0])) {
          const k = ks[0];
          quad(floor, k, A, B, C, D, y0); (sides[k] = sides[k] || []).push([A, B, -nx, -ny, hw], [D, C, nx, ny, hw]);
          const Ai = off(a0, hw - wall), Bi = off(a1, hw - wall), Ci = off(a1, -hw + wall), Di = off(a0, -hw + wall);
          quad(lit > 0 ? wallL : wallD, k, A, B, Bi, Ai, y0 + .004);
          quad(lit > 0 ? wallD : wallL, k, Di, Ci, C, D, y0 + .004);
        } else if (depth < 5) { const m = (f0 + f1) / 2; piece(f0, m, depth + 1); piece(m, f1, depth + 1); }
        else { const k = L(...P((f0 + f1) / 2)); quad(floor, k, A, B, C, D, y0); (sides[k] = sides[k] || []).push([A, B, -nx, -ny, hw], [D, C, nx, ny, hw]); }
      };
      const n = Math.max(1, Math.ceil(len / 1.2));
      for (let s = 0; s < n; s++) piece(s / n, (s + 1) / n, 0);
    }
    // 꺾이는 곳 둥근 이음
    for (let i = 1; i < r.length - 1; i++) {
      const [x, y] = r[i]; if (x < 0 || y < 0 || x > mw || y > mh) continue;
      const k = L(x, y), seg = 10, pts = [];
      for (let j = 0; j < seg; j++) { const a = j / seg * Math.PI * 2, b = (j + 1) / seg * Math.PI * 2, A = [x + Math.cos(a) * hw, y + Math.sin(a) * hw], B = [x + Math.cos(b) * hw, y + Math.sin(b) * hw]; if (L(...A) !== k || L(...B) !== k) continue; pts.push(x, y0 + .002, y, B[0], y0 + .002, B[1], A[0], y0 + .002, A[1]); }
      if (pts.length) put(floor, k, pts);
    }
  }
  const base = new THREE.Color(M.st.matColor || '#c79a6b');
  const f = S.look && S.look.road === 'deep' ? .45 : S.look && S.look.road === 'light' ? .82 : S.roadFill ? .5 : .62;
  const mk = (col) => new THREE.MeshStandardMaterial({ color: col, roughness: 1, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const fm = mk(base.clone().multiplyScalar(f)), dm = mk(base.clone().multiplyScalar(f * .55)), lm = mk(base.clone().multiplyScalar(Math.min(1, f * 1.25)));
  const add = (o, mat) => { for (const k in o) { if (!layers[k]) continue; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(o[k], 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.userData.terrain = true; m.userData.road = true; m.userData.kind = mat === fm ? 'floor' : 'wall'; if (mat === fm) m.userData.sides = sides[k] || []; m.receiveShadow = true; layers[k].add(m); } };
  add(floor, fm); add(wallD, dm); add(wallL, lm);
};

/* =====================================================================
   v2.2 제작 파일: 재료별로 따로 보기 · 예산 맞추기 / 판 크기 고르면 추천 세팅 / 3D에서 모형 크기 바꾸기
   ===================================================================== */
const setScaleTo = n => {
  n = Math.max(10, Math.round(n));
  if ([...$('scale').options].some(o => +o.value === n)) { $('scale').value = String(n); $('scale').dispatchEvent(new Event('input')); if (typeof syncChips === 'function') syncChips(); }
  else { $('scaleCustom').value = n; $('scaleCustom').dispatchEvent(new Event('change')); }
};
const setThick = t => { const sel = $('mat'), cur = sel.options[sel.selectedIndex].textContent.split(' ')[0]; let i = [...sel.options].findIndex(o => o.textContent.startsWith(cur) && +o.value === t); if (i < 0) i = [...sel.options].findIndex(o => +o.value === t); if (i < 0 || i === sel.selectedIndex) return false; sel.selectedIndex = i; sel.dispatchEvent(new Event('input')); sel.dispatchEvent(new Event('change')); return true; };
const setCap = n => { S.layerCap = n; fabStore.set('smm_cap', n); typeof capSync === 'function' && capSync(); };
{
  const og = renderSheets;
  renderSheets = function (M) {
    og(M);
    const box = $('sheets'); if (!box || !M.laser) return;
    // ① 재료별 보기: 대지(등고) / 매스(건물)
    const subs = [...box.querySelectorAll('h4.sub')];
    const kindOf = h => /^대지 판/.test(h.textContent) ? 'land' : /^매스/.test(h.textContent) ? 'mass' : null;
    subs.forEach(h => { const k = kindOf(h); if (!k) return; h.dataset.kind = k; const g = h.nextElementSibling; if (g && g.classList.contains('sheetgrid')) g.dataset.kind = k; });
    const st = M.st, L = M.laser, MS = L.MASS, hasMass = !!(L.mSheets.length || M.templates);
    const view = S.sheetView || 'all';
    const seg = document.createElement('div'); seg.className = 'kindseg'; seg.setAttribute('role', 'radiogroup'); seg.setAttribute('aria-label', '보기');
    seg.innerHTML = [['all', '전체', ''], ['land', '대지 · 등고', `${st.matName} · ${L.tSheets.length}장`], ['mass', '건물 매스', hasMass ? `${MS.name} · ${L.mSheets.length || (M.templates ? M.templates.sheets.length : 0)}장` : '없음']]
      .map(([k, t, s]) => `<button data-k="${k}" class="${k === view ? 'on' : ''}" ${k === 'mass' && !hasMass ? 'disabled' : ''}><b>${t}</b>${s ? `<small>${s}</small>` : ''}</button>`).join('');
    const tb = box.querySelector('.toolbar'); tb.insertAdjacentElement('afterend', seg);
    const applyView = v => { S.sheetView = v; seg.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.k === v)); box.querySelectorAll('[data-kind]').forEach(e => e.style.display = v === 'all' || e.dataset.kind === v ? '' : 'none'); };
    seg.querySelectorAll('button').forEach(b => b.onclick = () => applyView(b.dataset.k)); applyView(view);
    // ② 예산 맞추기
    const C = fabCost(M), tLine = C.lines.find(l => l.what.startsWith('대지')), other = C.total - (tLine ? tLine.qty * tLine.unit : 0);
    const budget = +fabStore.get('smm_budget', 0) || 0;
    const cc = box.querySelector('.costcard'); if (!cc) return;
    cc.insertAdjacentHTML('beforeend', `<div class="budget"><label>예산<span class="unit"><input id="budgetIn" type="number" min="0" step="1000" value="${budget || ''}" placeholder="예: 15000"><span>원</span></span></label><div class="bmsg" id="bMsg"></div></div>`);
    const show = () => {
      const b = +$('budgetIn').value || 0, msg = $('bMsg'); fabStore.set('smm_budget', b);
      if (!b) { msg.innerHTML = '예산을 넣으면 그 안에서 만들 수 있게 판 층 수·두께를 맞춰 드려요.'; return; }
      if (C.total <= b) { msg.innerHTML = `<span class="ok">예산 안이에요</span> · ${wonFmt(b - C.total)} 남아요`; return; }
      if (!tLine) { msg.innerHTML = `<span class="no">${wonFmt(C.total - b)} 넘어요</span> · 매스 재료를 바꿔 보세요`; return; }
      const allow = Math.floor((b - other) / tLine.unit);
      if (allow < 1) { msg.innerHTML = `<span class="no">매스만으로 예산을 넘어요</span> · 매스 재료를 아이소핑크·없음으로 바꿔 보세요`; return; }
      const cap = Math.max(3, Math.floor((M.N + 1) * allow / tLine.qty));
      msg.innerHTML = `<span class="no">${wonFmt(C.total - b)} 넘어요</span> · 대지 판을 ${tLine.qty}장 → <b>${allow}장</b>으로 줄이면 돼요 <button class="btn pri sm" id="bFit">예산에 맞추기 (${cap}층)</button>`;
      $('bFit').onclick = () => { S.budgetFit = { b, tries: 0 }; setCap(cap); liveRebuild(true, 0); toast(`판 층 수를 ${cap}층으로 맞추는 중…`); };
    };
    $('budgetIn').addEventListener('change', show); show();
    // 맞춘 뒤에도 넘으면 한 단계씩 더 줄임(최대 4번)
    if (S.budgetFit && !L.pending) {
      const f = S.budgetFit;
      if (C.total <= f.b) { toast(`예산 ${wonFmt(f.b)} 안으로 맞췄어요 · ${M.N + 1}층 · 대지 판 ${L.tSheets.length}장`, 'ok'); S.budgetFit = null; window.SFX && SFX.play('ok'); }
      else if (++f.tries <= 4 && M.N + 1 > 3) { setCap(Math.max(3, M.N)); liveRebuild(true, 0); }
      else { toast('층을 더 줄이기 어려워요. 두께 5T나 작은 판을 써 보세요.', 'warn'); S.budgetFit = null; }
    }
  };
}
// 판 크기를 고르면 추천 세팅 (층 간격이 2~6m가 되도록 두께, 층이 너무 많으면 층 수 제한)
(function fitRecommend() {
  const note = $('fitNote'); if (!note) return;
  const box = document.createElement('div'); box.className = 'rec'; box.id = 'fitRec'; document.querySelector('.fitbox').appendChild(box);
  const calc = () => {
    if (!document.querySelector('.fitbox.active')) { box.innerHTML = ''; return; }
    const st = settings(), sc = st.scale, I = st.t * sc / 1000;
    const ts = [2, 2.5, 3, 5].map(t => ({ t, I: t * sc / 1000 })).sort((a, b) => Math.abs(Math.log(a.I / 4)) - Math.abs(Math.log(b.I / 4)));
    const best = ts[0]; let ex = 1; if (best.I > 8) ex = best.I > 16 ? 3 : 2;
    const relief = S.model ? (S.model.N + 1) * S.model.I : null, layers = relief ? Math.ceil(relief * ex / best.I) : null;
    const cap = layers && layers > 16 ? 12 : 0;
    const items = [`두께 <b>${best.t}T</b> <small>한 층 ${best.I.toFixed(1)}m</small>`];
    if (ex > 1) items.push(`수직 과장 <b>${ex}배</b> <small>축척이 작아 평평해 보여서</small>`);
    if (cap) items.push(`판 층 수 <b>${cap}층</b> <small>지금 그대로면 ${layers}층</small>`);
    const same = best.t === st.t && ex === (+$('exag').value || 1) && (!cap || S.layerCap === cap);
    box.innerHTML = `<div class="rec-h"><svg class="ic" viewBox="0 0 24 24"><path d="M12 3l2.5 5.5L20 9l-4 4 1 6-5-3-5 3 1-6-4-4 5.5-.5z"/></svg>추천 세팅 <small>1:${sc}</small></div><div class="rec-l">${items.map(x => `<span>${x}</span>`).join('')}</div>${same ? '<div class="rec-ok">지금 추천대로예요</div>' : '<button class="btn pri sm" id="recGo">추천대로 맞추기</button>'}`;
    const go = $('recGo'); if (go) go.onclick = () => { setThick(best.t); if (ex !== (+$('exag').value || 1)) { $('exag').value = ex; $('exag').dispatchEvent(new Event('input')); } if (cap) setCap(cap); if (S.data) liveRebuild(true, 0); calc(); toast('추천 세팅으로 맞췄어요.', 'ok'); window.SFX && SFX.play('ok'); };
  };
  ['scale', 'mat', 'exag', 'bed', 'siteW', 'siteH'].forEach(id => $(id) && $(id).addEventListener('input', () => setTimeout(calc, 150)));
  document.querySelectorAll('#fitChips button,#fitN button,#fitOri button,#fitMode button').forEach(b => b.addEventListener('click', () => setTimeout(calc, 150)));
  { const og = render3dLaser; render3dLaser = function (M) { og(M); calc(); }; }
  calc();
})();
// 3D 미리보기에서 모형 크기 바꾸기: 가로 mm를 정하면 축척이 따라 바뀜 (대상지 범위는 그대로)
(function modelSize() {
  const card = document.createElement('section'); card.className = 'sec infocard msize'; card.dataset.pane = 'v3d'; card.dataset.grp = 'land info'; card.id = 'mSizeCard';
  card.innerHTML = `<div class="ih"><svg class="i"><use href="#i-ruler"/></svg>모형 크기<span class="tag" id="msTag"></span></div>
    <div class="ms-row"><div class="unit"><input id="msW" type="number" min="50" max="3000" step="10" aria-label="모형 가로"><span>mm</span></div><b>×</b><div class="unit"><input id="msH" type="number" min="50" max="3000" step="10" aria-label="모형 세로"><span>mm</span></div></div>
    <div class="ms-q"><button data-f=".8">작게</button><button data-f="1.25">크게</button><button data-bed="1">판 1장에 맞게</button></div>
    <div class="hint" id="msHint">범위는 그대로 두고 축척만 바꿔요.</div>`;
  const sc = document.querySelector('aside .scroll'), anchor = $('siteCard'); anchor ? sc.insertBefore(card, anchor) : sc.appendChild(card);
  const sync = () => { const st = settings(); $('msW').value = Math.round(st.W * 1000 / st.scale); $('msH').value = Math.round(st.H * 1000 / st.scale); $('msTag').textContent = '1:' + st.scale; };
  const toW = (mw, which) => { const st = settings(); const n = (which === 'h' ? st.H : st.W) * 1000 / mw; setScaleTo(n); sync(); if (S.data) liveRebuild(true, 0); };
  $('msW').onchange = () => toW(+$('msW').value, 'w'); $('msH').onchange = () => toW(+$('msH').value, 'h');
  card.querySelectorAll('[data-f]').forEach(b => b.onclick = () => toW(+$('msW').value * +b.dataset.f, 'w'));
  card.querySelector('[data-bed]').onclick = () => { const st = settings(); const k = Math.max(st.W * 1000 / (Math.max(st.bedW, st.bedH) - 10), st.H * 1000 / (Math.min(st.bedW, st.bedH) - 10)); setScaleTo(Math.ceil(k)); sync(); if (S.data) liveRebuild(true, 0); };
  $('scale').addEventListener('input', () => setTimeout(sync, 0)); ['siteW', 'siteH'].forEach(id => $(id).addEventListener('input', sync));
  sync();
})();

/* =====================================================================
   v2.3 블렌더식 변형 기즈모: 건물을 고르면 빨강(X)·초록(Y)·파랑(높이) 화살표가 붙어요
   G 옮기기 · R 돌리기 · S 크기 (블렌더와 같은 키) · X/Y/Z 한 축만 · Shift 끌기 = 칸 맞춤 · Esc 풀기
   놓으면 등고 파기·평탄화까지 다시 계산
   ===================================================================== */
(function gizmo() {
  if (!THREE.TransformControls) return;
  let tc = null, cur = null, start = null, mode = 'translate';
  const ensure = () => {
    if (tc || !R || !R.camera) return tc;
    tc = new THREE.TransformControls(R.camera, R.renderer.domElement);
    tc.setSize(.85); tc.setSpace('world');
    R.scene.add(tc);
    tc.addEventListener('change', () => { R.dirty = true; });
    tc.addEventListener('dragging-changed', e => {
      R.controls.enabled = !e.value;
      if (e.value) { start = snap(cur); window.SFX && SFX.play('tick'); }
      else commit();
    });
    tc.addEventListener('objectChange', () => { if (!cur) return; showVal(); });
    window.__tc = tc;
    return tc;
  };
  const snap = m => ({ p: m.position.clone(), r: m.rotation.y, s: m.scale.clone() });
  let mesh = null;
  const makePivot = m => { const par = m.parent, bx = new THREE.Box3().setFromObject(m), c = bx.getCenter(new THREE.Vector3()); c.y = bx.min.y; const pv = new THREE.Object3D(); pv.position.copy(par.worldToLocal(c.clone())); par.add(pv); pv.updateMatrixWorld(); pv.attach(m); pv.userData.key = m.userData.key; return pv; };
  const dropPivot = () => { if (cur && mesh && cur.parent) { cur.parent.attach(mesh); cur.parent.remove(cur); } cur = null; mesh = null; };
  const lbl = document.createElement('div'); lbl.className = 'gzlabel'; lbl.hidden = true;
  const keyhint = document.createElement('div'); keyhint.className = 'gzkeys'; keyhint.hidden = true;
  keyhint.innerHTML = `<button data-m="translate" title="옮기기 (G)"><svg class="ic" viewBox="0 0 24 24"><path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3"/></svg><kbd>G</kbd></button><button data-m="rotate" title="돌리기 (R)"><svg class="ic" viewBox="0 0 24 24"><path d="M20 12a8 8 0 1 1-2.3-5.6M20 4v4h-4"/></svg><kbd>R</kbd></button><button data-m="scale" title="크기 (S)"><svg class="ic" viewBox="0 0 24 24"><rect x="4" y="10" width="10" height="10" rx="1"/><path d="M14 4h6v6M20 4l-7 7"/></svg><kbd>S</kbd></button>`;
  const host = () => $('three') && $('three').parentElement;
  const mountUI = () => { const h = host(); if (h && !lbl.parentElement) { h.appendChild(lbl); h.appendChild(keyhint); keyhint.querySelectorAll('button').forEach(b => b.onclick = () => setMode(b.dataset.m)); } };
  const k = () => 1000 / S.model.st.scale;
  const showVal = () => {
    if (!cur || !start) { lbl.hidden = true; return; }
    const sc = S.model.st.scale / 1000, ex = S.model.st.exag || 1;
    const dx = (cur.position.x - start.p.x) * sc, dn = -(cur.position.z - start.p.z) * sc, dz = (cur.position.y - start.p.y) * sc / ex;
    lbl.textContent = mode === 'translate' ? `동 ${dx >= 0 ? '+' : ''}${dx.toFixed(1)}m · 북 ${dn >= 0 ? '+' : ''}${dn.toFixed(1)}m${Math.abs(dz) > .05 ? ` · 높이 ${dz >= 0 ? '+' : ''}${dz.toFixed(1)}m` : ''}`
      : mode === 'rotate' ? `${Math.round((cur.rotation.y - start.r) * 180 / Math.PI)}°` : `${Math.round(cur.scale.x / start.s.x * 100)}%`;
    lbl.hidden = false;
  };
  const setMode = m => { mode = m; if (tc) { tc.setMode(m); tc.showX = tc.showZ = true; tc.showY = m !== 'rotate'; if (m === 'rotate') { tc.showX = tc.showZ = false; tc.showY = true; } } keyhint.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.m === m)); window.SFX && SFX.play('tab'); };
  const attach = () => {
    mountUI(); if (!ensure()) return;
    const b = S.tab === 'v3d' && selB(), m = b && !(S.multi && S.multi.size) ? meshOf(b.key) : null;
    if (cur && mesh === m) { tc.attach(cur); keyhint.hidden = false; return; }
    tc.detach(); dropPivot();
    if (!m) { keyhint.hidden = true; lbl.hidden = true; return; }
    mesh = m; cur = makePivot(m); tc.attach(cur); setMode(mode); keyhint.hidden = false;
    if (b.placed) { const a = S.edit.add[+b.key.slice(1)]; cur.userData.rotSign = Math.abs(m.rotation.y + (a.rot || 0)) < Math.abs(m.rotation.y - (a.rot || 0)) - 1e-6 ? -1 : 1; }
    R.dirty = true;
  };
  const commit = () => {
    if (!cur || !start) return;
    const b = S.model.bld.find(x => x.key === cur.userData.key); if (!b) return;
    const sc = S.model.st.scale / 1000, ex = S.model.st.exag || 1;
    const dx = (cur.position.x - start.p.x) * sc, dy = -(cur.position.z - start.p.z) * sc, dz = (cur.position.y - start.p.y) * sc / ex;
    const dr = cur.rotation.y - start.r, ds = cur.scale.x / start.s.x;
    if (Math.hypot(dx, dy) < .02 && Math.abs(dz) < .02 && Math.abs(dr) < .002 && Math.abs(ds - 1) < .005) { lbl.hidden = true; return; }
    pushHist();
    if (b.placed) { const a = S.edit.add[+b.key.slice(1)], M = S.model; a.x = clamp(a.x + dx, -M.d.W / 2, M.d.W / 2); a.y = clamp(a.y + dy, -M.d.H / 2, M.d.H / 2); a.dz = clamp((a.dz || 0) + dz, -30, 60); a.rot = (a.rot || 0) + dr * (cur.userData.rotSign || 1); a.s = clamp((a.s || 1) * ds, .1, 10); }
    else { const mv = mvOf(b.key); mv.dx += dx; mv.dy += dy; mv.dz = clamp((mv.dz || 0) + dz, -30, 60); mv.rot = (mv.rot || 0) + dr; mv.s = clamp((mv.s || 1) * ds, .3, 4); }
    start = null; setTimeout(() => lbl.hidden = true, 600); window.SFX && SFX.play('pop'); buzz && buzz(10);
    liveRebuild();
  };
  // 고르기·다시 그리기 뒤에 붙이기
  { const og = renderSel; renderSel = function () { og.apply(this, arguments); setTimeout(attach, 0); }; }
  { const og = render3dLaser; render3dLaser = function (M) { og(M); setTimeout(attach, 0); }; }
  { const og = showTab; showTab = function (v) { og(v); setTimeout(attach, 0); }; }
  // 기즈모 손잡이 위에서는 네모 선택·건물 집기 대신 기즈모가 받도록 (먼저 듣는 캡처 단계)

  // 키: G/R/S · X/Y/Z 축 하나만 · Esc 풀기 (다른 R/F 키보다 먼저)
  document.addEventListener('keydown', e => {
    if (S.tab !== 'v3d' || !cur || e.ctrlKey || e.metaKey || e.altKey || /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) return;
    const kk = e.key.toLowerCase();
    const mm = { g: 'translate', r: 'rotate', s: 'scale' }[kk];
    if (mm) { e.preventDefault(); e.stopImmediatePropagation(); setMode(mm); return; }
    if (kk === 'x' || kk === 'y' || kk === 'z') { e.preventDefault(); e.stopImmediatePropagation(); const ax = { x: 'X', y: 'Z', z: 'Y' }[kk]; const only = tc.showX + tc.showY + tc.showZ === 1 && tc['show' + ax]; tc.showX = tc.showY = tc.showZ = only; tc['show' + ax] = true; if (only && mode === 'rotate') { tc.showX = tc.showZ = false; tc.showY = true; } R.dirty = true; return; }
    if (e.key === 'Escape') { tc.detach(); dropPivot(); keyhint.hidden = true; }
  }, true);
  document.addEventListener('keydown', e => { if (tc) tc.setTranslationSnap(e.shiftKey ? k() : null), tc.setRotationSnap(e.shiftKey ? Math.PI / 12 : null); }, true);
  document.addEventListener('keyup', e => { if (tc && e.key === 'Shift') { tc.setTranslationSnap(null); tc.setRotationSnap(null); } }, true);
})();

/* =====================================================================
   v2.4 최적화: 화면 지지직(깊이 싸움) 없애기 · 돌릴 때 렉 줄이기
   ① 카메라 near/far를 보는 거리에 맞춰 매 프레임 조절 → 깊이 정밀도 수십 배
   ② 도로 같은 얇은 면은 깊이를 안 쓰고 순서대로 덧그림 → 겹친 면끼리 깜빡임 없음
   ③ 그림자는 물체가 바뀔 때만 다시 계산 (카메라만 돌릴 땐 재사용)
   ④ 돌리는 동안은 해상도를 살짝 낮추고, 멈추면 바로 선명하게
   ===================================================================== */
(function perf() {
  const tryInit = () => {
    if (!R || !R.renderer || R.__perf) return !!(R && R.__perf);
    R.__perf = true;
    const { renderer, camera, controls } = R;
    // ③ 그림자: 카메라 움직임에서 온 다시 그리기는 그림자 재계산 안 함
    renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true;
    let inCam = false, d = true;
    Object.defineProperty(R, 'dirty', { configurable: true, get: () => d, set: v => { d = v; if (v && !inCam) renderer.shadowMap.needsUpdate = true; } });
    const ou = controls.update.bind(controls);
    controls.update = function () { inCam = true; try { return ou(); } finally { inCam = false; } };
    // ① near/far 맞춤 + ④ 돌리는 중 해상도
    const full = Math.min(2, devicePixelRatio), low = Math.min(1.25, full);
    let moving = false, idleT = 0;
    const setPR = pr => { if (Math.abs(renderer.getPixelRatio() - pr) > .01) { renderer.setPixelRatio(pr); resize3d(); renderer.shadowMap.needsUpdate = false; d = true; } };
    controls.addEventListener('start', () => { moving = true; clearTimeout(idleT); setPR(low); });
    controls.addEventListener('end', () => { clearTimeout(idleT); idleT = setTimeout(() => { moving = false; setPR(full); }, 260); });
    const fit = () => {
      const dist = camera.position.distanceTo(controls.target);
      const n = Math.max(.2, dist / 60), f = dist * 6 + 2000;
      if (Math.abs(camera.near - n) / n > .05 || Math.abs(camera.far - f) / f > .05) { camera.near = n; camera.far = f; camera.updateProjectionMatrix(); }
    };
    controls.addEventListener('change', fit); fit();
    return true;
  };
  // 3D가 처음 만들어질 때 붙이기
  { const og = render3dLaser; render3dLaser = function (M) { og(M); tryInit(); if (R) { R.renderer.shadowMap.needsUpdate = true; R.dirty = true; } }; }
  tryInit();
  // ② 도로 면: 깊이 쓰기 끄고 덧그리기 순서 지정 (바닥 → 벽)
  { const og = addRoads3d; addRoads3d = function (M, layers, t) {
      og(M, layers, t);
      for (const k in layers) for (const m of layers[k].children) if (m.userData.road && m.material) {
        m.material.depthWrite = false; m.material.polygonOffsetFactor = -4; m.material.polygonOffsetUnits = -8;
        const c = m.material.color; m.renderOrder = c ? 2 + Math.round(c.r * 10) / 100 : 2;
      }
    }; }
})();
// 등고선 계단(톱니) 없애기: 격자에서 뽑은 선을 두 번 부드럽게(Chaikin) 다듬은 뒤 단순화.
// 곧은 선은 그대로 곧고, 모서리는 1칸의 1/4 정도만 둥글어져요. 레이저 파일·3D 둘 다 적용.
{
  const chaikin = ring => { const n = ring.length - 1; if (n < 4) return ring; const out = [];
    for (let i = 0; i < n; i++) { const a = ring[i], b = ring[(i + 1) % n]; out.push([a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25], [a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75]); }
    out.push(out[0].slice()); return out; };
  const og = convPolys;
  convPolys = function (mp, cell, minA, tol = .08) {
    if (!mp || S.noSmoothEdge) return og(mp, cell, minA, tol);
    return og({ coordinates: mp.coordinates.map(poly => poly.map(r => chaikin(chaikin(r)))) }, cell, minA, Math.max(tol, cell * .06));
  };
}

/* =====================================================================
   v2.5 판 고정 뷰파인더: 지도 가운데 고정된 틀 = 내 판(목업). 스크롤로 확대·축소하거나 지도를 끌면
   틀 안에 보이는 곳이 그대로 대상지가 되고 축척만 바뀌어요. 도시 전체든 건물 하나든 같은 판 크기.
   ===================================================================== */
(function viewfinder() {
  if (typeof map === 'undefined' || !window.vfGeom) return;
  const KEY = 'smm_vf';
  S.vf = fabStore.get(KEY, '1') !== '0'; S.vfRot = +fabStore.get('smm_vfrot', 0) || 0;
  const host = map.getContainer();
  const vf = document.createElement('div'); vf.className = 'vf'; vf.setAttribute('aria-hidden', 'true');
  vf.innerHTML = `<i class="c tl"></i><i class="c tr"></i><i class="c bl"></i><i class="c br"></i><div class="vf-grid"></div>
    <div class="vf-top"><b id="vfScale">1:—</b><span id="vfBoard">판 —</span></div>
    <div class="vf-bot"><span id="vfReal">—</span></div><div class="vf-rot" title="끌어서 판 방향 돌리기 (Shift = 15° 단위) · 두 번 누르면 0°"><svg viewBox="0 0 24 24"><path d="M20 12a8 8 0 1 1-2.3-5.6M20 4v4h-4"/></svg><span id="vfRotV">0°</span></div><div class="vf-w" id="vfW"></div><div class="vf-h" id="vfH"></div>`;
  host.appendChild(vf);
  // 켜고 끄기 (지도 오른쪽 위, 지도/위성 옆)
  const tg = document.createElement('button'); tg.className = 'vftoggle'; tg.type = 'button';
  tg.innerHTML = `<svg class="ic" viewBox="0 0 24 24"><path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3"/><rect x="8" y="9" width="8" height="6" rx="1"/></svg><span>판 고정</span><em></em>`;
  tg.title = '켜면: 스크롤로 확대·축소하면 틀 안이 대상지가 되고 판 크기는 그대로, 축척만 바뀌어요';
  (host.parentElement || document.body).appendChild(tg);
  const nice = n => n >= 10000 ? (n / 1000).toFixed(n >= 100000 ? 0 : 1) + 'k' : n.toLocaleString();
  const fmtM = m => m >= 1000 ? (m / 1000).toFixed(m >= 10000 ? 0 : 2).replace(/\.?0+$/, '') + 'km' : Math.round(m) + 'm';
  // 판 크기로 쓸 모형 크기(mm)
  const boardMM = g => [(g.bw - 12) * g.cols, (g.bh - 12) * g.rows];
  const draw = () => {
    const on = S.vf && (S.tab || 'vMap') === 'vMap' && !S.shape;
    vf.hidden = !on; document.body.classList.toggle('vfOn', on);
    tg.classList.toggle('on', S.vf); tg.setAttribute('aria-pressed', S.vf); tg.hidden = (S.tab || 'vMap') !== 'vMap';
    tg.querySelector('em').textContent = S.vf ? '켬' : '끔';
    if (!on) return;
    const g = vfGeom(), [mw, mh] = boardMM(g), sc = Math.max(10, Math.ceil(g.W * 1000 / mw / 10) * 10);
    Object.assign(vf.style, { left: g.cx - g.vw / 2 + 'px', top: g.cy - g.vh / 2 + 'px', width: g.vw + 'px', height: g.vh + 'px', transform: `rotate(${-(S.vfRot || 0)}deg)` }); vf.style.setProperty('--r', (S.vfRot || 0) + 'deg');
    $('vfRotV').textContent = Math.round(S.vfRot || 0) + '°';
    $('vfScale').textContent = '1:' + nice(sc);
    $('vfBoard').textContent = `판 ${g.bw}×${g.bh}${g.n > 1 ? ` ×${g.n}장` : ''} · 모형 ${Math.round(mw)}×${Math.round(mh)}mm`;
    $('vfReal').innerHTML = g.k < 1 ? '<span class="warn">너무 넓어요 · 실제 범위는 3km까지</span>' : `실제 ${fmtM(g.W)} × ${fmtM(g.H)} · 모서리를 끌거나 스크롤로 넓히고 좁혀요`;
    $('vfW').textContent = fmtM(g.W); $('vfH').textContent = fmtM(g.H);
    vf.classList.toggle('cap', g.k < 1);
    // 틀 안 건물 크기 감: 축척에 따라 무엇이 보일지
    vf.dataset.lod = sc > 5000 ? '도시' : sc > 1500 ? '동네' : sc > 400 ? '블록' : '건물';
  };
  let t = 0, raf = 0;
  const commit = () => { if (!(S.vf && (S.tab || 'vMap') === 'vMap' && !S.shape)) return; S.vfQuiet = true; try { commit0(); } finally { S.vfQuiet = false; } };
  const commit0 = () => { fitToScreen(true);
    // 판 크기 그대로 = 축척을 딱 맞게 (10 단위로 올림)
    const g = vfGeom(), [mw] = boardMM(g), sc = Math.max(10, Math.ceil(g.W * 1000 / mw / 10) * 10); if (settings().scale !== sc) { S.vfQuiet = true; try { setScaleTo(sc); } finally { S.vfQuiet = false; } }
    const [, mh] = boardMM(g), fn = $('fitNote'); if (fn) fn.innerHTML = `<b>1:${sc.toLocaleString()}</b> · 모형 ${Math.round(g.W * 1000 / sc)}×${Math.round(g.H * 1000 / sc)}mm · 판 ${g.bw}×${g.bh} ${g.n || 1}장`; draw(); };
  const live = () => { if (raf) return; raf = requestAnimationFrame(() => { raf = 0; draw(); }); };
  map.on('move zoom', () => { if (S.vf && (S.tab || 'vMap') === 'vMap') { live(); clearTimeout(t); t = setTimeout(commit, 220); } });
  map.on('moveend zoomend', () => { clearTimeout(t); t = setTimeout(commit, 60); });
  addEventListener('resize', () => { clearTimeout(t); t = setTimeout(commit, 200); });
  tg.onclick = () => { S.vf = !S.vf; fabStore.set(KEY, S.vf ? '1' : '0'); draw(); if (S.vf) { commit(); toast('판 고정: 스크롤로 확대·축소하면 판 크기는 그대로, 축척만 바뀌어요', 'ok'); } };
  // 직접 범위를 그리거나 크기를 손으로 바꾸면 판 고정을 잠시 끔
  ['siteW', 'siteH'].forEach(id => $(id).addEventListener('input', e => { if (e.isTrusted && S.vf) { S.vf = false; fabStore.set(KEY, '0'); draw(); toast('크기를 직접 정해서 판 고정을 껐어요. 오른쪽 위에서 다시 켤 수 있어요.'); } }));
  document.querySelectorAll('#drawbar [data-draw]').forEach(b => b.addEventListener('click', () => { if (b.dataset.draw !== 'center' && S.vf) { S.vf = false; fabStore.set(KEY, '0'); } setTimeout(draw, 50); }));
  // 판 크기 칩·방향·장수를 바꾸면 틀도 바로
  // 판을 바꿀 때는 대상지 범위를 그대로 두고 축척만 바꿈 (판 고정 틀은 판 비율이라 그대로 두면 범위가 바뀜 → 이때만 판 고정을 끔)
  const commitKeep = () => {
    if (S.vf && (S.tab || 'vMap') === 'vMap' && !S.shape) {
      const g = vfGeom(), st = settings();
      if (Math.abs(g.W - st.W) > 2 || Math.abs(g.H - st.H) > 2) { S.vf = false; fabStore.set(KEY, '0'); draw(); toast('범위를 그대로 두고 축척만 맞췄어요. 판 고정은 꺼졌어요 · 지도 오른쪽 위에서 다시 켤 수 있어요.', 'ok'); return; }
    }
    commit();
  };
  document.querySelectorAll('#fitChips button,#fitN button,#fitOri button,#fitMode button').forEach(b => b.addEventListener('click', () => setTimeout(commitKeep, 80)));
  $('bed').addEventListener('change', () => setTimeout(commitKeep, 80));
  $('mat').addEventListener('change', () => setTimeout(commit, 80));
  { const og = showTab; showTab = function (v) { og(v); setTimeout(() => { draw(); if (v === 'vMap') commit(); }, 30); }; }
  // 패널을 접거나 옮기면 빈 곳이 바뀌니 다시 맞춤
  new ResizeObserver(() => { clearTimeout(t); t = setTimeout(commit, 150); }).observe(document.querySelector('aside'));
  setTimeout(() => { draw(); commit(); }, 400);
  window.vfDraw = draw;
  // 판 고정 중에 축척 칩을 누르면: 그 축척이 되도록 지도를 확대·축소 (판 크기는 그대로)
  const zoomToScale = () => { if (!S.vf || S.vfQuiet || S.shape || (S.tab || 'vMap') !== 'vMap') return; const want = settings().scale, g = vfGeom(), [mw] = boardMM(g), cur = g.W * 1000 / mw; if (!cur || Math.abs(Math.log2(cur / want)) < .02) return; const z = map.getZoom() + Math.log2(cur / want), snap = map.options.zoomSnap; map.options.zoomSnap = 0; map.flyTo(map.containerPointToLatLng([g.cx, g.cy]), z, { duration: .5 }); map.once('zoomend', () => { map.options.zoomSnap = snap; }); };
  $('scale').addEventListener('input', () => setTimeout(zoomToScale, 0)); $('scaleCustom') && $('scaleCustom').addEventListener('change', () => setTimeout(zoomToScale, 0));
  // 판 방향 돌리기: 위쪽 손잡이를 끌기
  const knob = vf.querySelector('.vf-rot');
  knob.addEventListener('pointerdown', e => {
    e.preventDefault(); e.stopPropagation(); knob.setPointerCapture(e.pointerId); map.dragging.disable();
    const r = vf.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const a0 = Math.atan2(e.clientY - cy, e.clientX - cx), r0 = S.vfRot || 0;
    const mv = ev => { let a = r0 - (Math.atan2(ev.clientY - cy, ev.clientX - cx) - a0) * 180 / Math.PI; a = ((a + 540) % 360) - 180; if (ev.shiftKey) a = Math.round(a / 15) * 15; else { const n = Math.round(a / 90) * 90; if (Math.abs(a - n) < 6) a = n; } S.vfRot = Math.round(a); draw(); };
    const up = () => { knob.removeEventListener('pointermove', mv); knob.removeEventListener('pointerup', up); map.dragging.enable(); fabStore.set('smm_vfrot', S.vfRot); commit(); };
    knob.addEventListener('pointermove', mv); knob.addEventListener('pointerup', up);
  });
  knob.addEventListener('dblclick', e => { e.stopPropagation(); S.vfRot = 0; fabStore.set('smm_vfrot', 0); commit(); });
  // 모서리 끌기: 바깥으로 = 범위 넓히기(축소), 안쪽으로 = 좁히기(확대). 틀은 가운데에 고정이고 지도가 따라 움직여요.
  vf.querySelectorAll('.c').forEach(cn => {
    cn.addEventListener('pointerdown', e => {
      e.preventDefault(); e.stopPropagation(); cn.setPointerCapture(e.pointerId); map.dragging.disable(); vf.classList.add('sizing');
      const r = vf.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, d0 = Math.hypot(e.clientX - cx, e.clientY - cy) || 1, z0 = map.getZoom(), zs = map.options.zoomSnap; let want = z0, raf2 = 0;
      map.options.zoomSnap = 0;
      const mv = ev => { const d = Math.hypot(ev.clientX - cx, ev.clientY - cy); want = Math.max(map.getMinZoom(), Math.min(map.getMaxZoom(), z0 - Math.log2(Math.max(.15, d / d0))));
        if (!raf2) raf2 = requestAnimationFrame(() => { raf2 = 0; map.setZoom(want, { animate: false }); }); };
      const up = () => { cn.removeEventListener('pointermove', mv); cn.removeEventListener('pointerup', up); cn.removeEventListener('pointercancel', up); vf.classList.remove('sizing'); map.options.zoomSnap = zs; map.dragging.enable(); map.setZoom(want, { animate: false }); commit(); };
      cn.addEventListener('pointermove', mv); cn.addEventListener('pointerup', up); cn.addEventListener('pointercancel', up);
    });
  });
  // Q / E 로 판 방향을 1° (Shift 15°)씩
  document.addEventListener('keydown', e => { if (!S.vf || (S.tab || 'vMap') !== 'vMap' || S.shape || /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) return;
    const k = e.key.toLowerCase(); if (k !== 'q' && k !== 'e') return; S.vfRot = ((((S.vfRot || 0) + (k === 'q' ? 1 : -1) * (e.shiftKey ? 15 : 1)) + 540) % 360) - 180; fabStore.set('smm_vfrot', S.vfRot); draw(); clearTimeout(t); t = setTimeout(commit, 120); });
})();

/* v2.5 도로 = 진짜 파인 홈 (0.5~0.8mm). 판 윗면에 도로 모양으로 '창'을 내고(스텐실) 그 안에만
   홈 바닥과 안쪽 벽을 그려요. 그래서 위에 얹힌 면이 아니라 판을 깎은 것처럼 보여요. */
addRoads3d = (function () {
  const prev = addRoads3d;
  return function (M, layers, t) {
    // 기존 함수로 조각(바닥 사각형) 위치를 계산하고, 그 결과를 홈으로 다시 만듦
    prev(M, layers, t);
    const depth = Math.min(.8, Math.max(.4, t * .27));
    const base = new THREE.Color(M.st.matColor || '#c79a6b');
    const f = S.look && S.look.road === 'deep' ? .5 : S.look && S.look.road === 'light' ? .9 : S.roadFill ? .74 : .82;
    let li = 0;
    for (const k in layers) {
      const grp = layers[k]; li++;
      const decals = grp.children.filter(m => m.userData.road);
      if (!decals.length) continue;
      // 바닥 데칼(가장 밝은 재질) = 도로 발자국
      const floorM = decals.find(m => m.userData.kind === 'floor'); if (!floorM) continue;
      const P = floorM.geometry.attributes.position.array;
      decals.forEach(m => { grp.remove(m); m.geometry.dispose(); });
      const ref = (li % 250) + 1;
      const top = new Float32Array(P.length), bot = new Float32Array(P.length);
      for (let i = 0; i < P.length; i += 3) { top[i] = P[i]; top[i + 1] = t; top[i + 2] = P[i + 2]; bot[i] = P[i]; bot[i + 1] = t - depth; bot[i + 2] = P[i + 2]; }
      // 벽: 도로 양옆 선만 (층 경계·다른 도로와 겹친 곳은 빼기)
      const wl = [], wd = [], ln = [], sun = [-.6, -.45], sides = floorM.userData.sides || [], lw = Math.min(.6, Math.max(.4, (M.roads[0] && M.roads[0].w || 6) * .06));
      const segs = []; for (const r of M.roads) for (let i = 1; i < r.length; i++) segs.push([r[i - 1], r[i], Math.max(.6, r.w) / 2]);
      const HC = 15, hash = new Map(); segs.forEach((sg, n) => { const [a, b] = sg; for (let i = Math.floor(Math.min(a[0], b[0]) / HC) - 1; i <= Math.floor(Math.max(a[0], b[0]) / HC) + 1; i++) for (let j = Math.floor(Math.min(a[1], b[1]) / HC) - 1; j <= Math.floor(Math.max(a[1], b[1]) / HC) + 1; j++) { const kk = i + ',' + j; (hash.get(kk) || hash.set(kk, []).get(kk)).push(n); } });
      const inRoad = (x, y) => { for (const n of hash.get(Math.floor(x / HC) + ',' + Math.floor(y / HC)) || []) { const [a, b, h] = segs[n], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1, tt = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / L2)); if (Math.hypot(x - a[0] - tt * dx, y - a[1] - tt * dy) < h - .02) return true; } return false; };
      for (const [A, B, nx, nz, hw] of sides) {
        const [ax, az] = A, [bx, bz] = B, dx = bx - ax, dz = bz - az; if (Math.hypot(dx, dz) < 1e-4) continue;
        const mx = (ax + bx) / 2 - nx * .08, mz = (az + bz) / 2 - nz * .08; if (inRoad(mx, mz)) continue; // 바깥쪽 바로 옆이 또 도로면 벽 없음
        const y1 = t + .001, y0 = t - depth, h = y1 - y0, fx = dz * h, fz = -dx * h;
        let v = [ax, y1, az, bx, y1, bz, bx, y0, bz, ax, y1, az, bx, y0, bz, ax, y0, az];
        if (fx * nx + fz * nz < 0) v = [ax, y1, az, bx, y0, bz, bx, y1, bz, ax, y1, az, ax, y0, az, bx, y0, bz];
        ((nx * sun[0] + nz * sun[1]) < 0 ? wl : wd).push(...v);
        // 도로 가장자리 선 (레이저 각인처럼 진한 선, 판 윗면에)
        const lwi = Math.min(1.4, Math.max(lw, (hw || 3) * .12)), yl = t, ox = -nx * lwi, oz = -nz * lwi;
        ln.push(ax, yl, az, bx, yl, bz, bx + ox, yl, bz + oz, ax, yl, az, bx + ox, yl, bz + oz, ax + ox, yl, az + oz);
      }
      const stencil = (m, write) => Object.assign(m, write
        ? { stencilWrite: true, stencilRef: ref, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp, stencilFail: THREE.KeepStencilOp, stencilZFail: THREE.KeepStencilOp }
        : { stencilWrite: true, stencilRef: ref, stencilFunc: THREE.EqualStencilFunc, stencilZPass: THREE.KeepStencilOp, stencilFail: THREE.KeepStencilOp, stencilZFail: THREE.KeepStencilOp, depthFunc: THREE.AlwaysDepth, depthWrite: false });
      const mesh = (arr, mat, order) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3)); g.computeVertexNormals(); mat.transparent = true; mat.opacity = 1; const m = new THREE.Mesh(g, mat); m.renderOrder = 10 + li * .01 + (order - 10) * .002; m.userData.terrain = true; m.userData.road = true; m.userData.groove = true; grp.add(m); return m; };
      // 창(스텐실)은 '이 층 윗면이 실제로 보이는 곳'에만: (1) 윗면보다 살짝 뒤에서 깊이>= 통과하면 표시,
      // (2) 살짝 앞에서도 무언가에 가려지면(건물·윗층) 지움. 그래서 층 가장자리 밖 허공이나 건물 위로 안 삐져나가요.
      const sm = o => Object.assign(new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, colorWrite: false, depthWrite: false, polygonOffset: true }), o);
      const KS = { stencilWrite: true, stencilFunc: THREE.AlwaysStencilFunc, stencilFail: THREE.KeepStencilOp, stencilZFail: THREE.KeepStencilOp };
      const onTop = (arr, r, order) => {
        mesh(arr, sm(Object.assign({ polygonOffsetFactor: 2, polygonOffsetUnits: 6, depthFunc: THREE.GreaterEqualDepth, stencilRef: r, stencilZPass: THREE.ReplaceStencilOp }, KS)), order);
        mesh(arr, sm(Object.assign({ polygonOffsetFactor: -2, polygonOffsetUnits: -6, depthFunc: THREE.GreaterDepth, stencilRef: 0, stencilZPass: THREE.ZeroStencilOp }, KS)), order + .1);
      };
      onTop(top, ref, 10);
      mesh(bot, stencil(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, color: base.clone().multiplyScalar(f) }), false), 11);
      if (wd.length) mesh(wd, stencil(new THREE.MeshBasicMaterial({ color: base.clone().multiplyScalar(.5) }), false), 12);
      if (wl.length) mesh(wl, stencil(new THREE.MeshBasicMaterial({ color: base.clone().multiplyScalar(.86) }), false), 12);
      if (ln.length) { onTop(ln, 255, 13); mesh(ln, Object.assign(new THREE.MeshBasicMaterial({ color: base.clone().multiplyScalar(S.look && S.look.road === 'light' ? .45 : .26), side: THREE.DoubleSide, depthWrite: false, depthFunc: THREE.AlwaysDepth }), { stencilWrite: true, stencilRef: 255, stencilFunc: THREE.EqualStencilFunc, stencilZPass: THREE.ZeroStencilOp, stencilFail: THREE.KeepStencilOp, stencilZFail: THREE.KeepStencilOp }), 13.2); }
    }
  };
})();

/* v2.5 내 모델 바로 불러오기: 건물을 안 눌러도 3D 아래 도구줄의 [모델 불러오기] 또는 파일을 3D 화면에 끌어다 놓기.
   올리면 바로 '놓기' 상태가 되어 원하는 곳을 클릭하면 실제 축척으로 놓여요. */
(function quickModel() {
  const inp = $('mdlFile'); if (!inp) return;
  const ogChange = inp.onchange;
  const after = (before) => {
    const ids = Object.keys(S.models).filter(k => !before.includes(k)); if (!ids.length) return;
    const id = ids[ids.length - 1];
    if (S.sel && selB()) return; // 건물을 골라 둔 상태면 '바꾸기'를 쓰게 둠
    if (!S.model) { toast('모델을 올렸어요. 먼저 [모형 만들기]를 하면 3D에서 원하는 곳에 놓을 수 있어요.', 'ok'); return; }
    S.placing = id; showTab('v3d'); renderPlaceHint();
    window.SFX && SFX.play('pop');
  };
  inp.onchange = async function () { const before = Object.keys(S.models); await ogChange.call(this); after(before); };
  // 3D 도구줄 버튼
  const seg = $('viewSeg');
  if (seg) {
    const b = document.createElement('button'); b.className = 'btn qmodel'; b.type = 'button'; b.title = '내 모델(GLB·OBJ·STL·DAE·3DM) 불러와서 원하는 곳에 놓기 · 3D 화면에 파일을 끌어다 놓아도 돼요';
    b.innerHTML = '<svg class="i"><use href="#i-up"/></svg><span>모델 불러오기</span>';
    b.onclick = () => inp.click();
    seg.insertAdjacentElement('afterend', b);
  }
  // 끌어다 놓기
  const el = $('three'); if (!el) return;
  const host = el.parentElement;
  const hint = document.createElement('div'); hint.className = 'dropzone'; hint.innerHTML = '<div><svg class="i"><use href="#i-up"/></svg><b>여기에 놓으면 모델을 불러와요</b><small>GLB · OBJ · STL · DAE(스케치업) · 3DM(라이노)</small></div>'; hint.hidden = true; host.appendChild(hint);
  let dc = 0;
  const isFile = e => [...(e.dataTransfer && e.dataTransfer.types || [])].includes('Files');
  host.addEventListener('dragenter', e => { if (!isFile(e)) return; e.preventDefault(); dc++; hint.hidden = false; });
  host.addEventListener('dragover', e => { if (isFile(e)) e.preventDefault(); });
  host.addEventListener('dragleave', () => { if (--dc <= 0) { dc = 0; hint.hidden = true; } });
  host.addEventListener('drop', e => {
    if (!isFile(e)) return; e.preventDefault(); dc = 0; hint.hidden = true;
    const f = e.dataTransfer.files[0]; if (!f) return;
    const fx = (f.name.split('.').pop() || '').toLowerCase(); if (!/^(glb|gltf|obj|stl|dae|3dm)$/.test(fx)) return toast(nativeHelp(fx), 'warn');
    const dt = new DataTransfer(); dt.items.add(f); inp.files = dt.files; S.sel = null; S.multi = new Set(); inp.onchange();
  });
})();

/* v2.5 3D 도구줄이 화면보다 길면 글자를 숨기고 아이콘·짧게 (잘리지 않게) */
(function fitToolbar() {
  const bar = $('tool3d'); if (!bar) return;
  bar.querySelectorAll('.grp').forEach(g => [...g.childNodes].forEach(n => { if (n.nodeType === 3 && n.textContent.trim()) { const s = document.createElement('span'); s.className = 'glab'; s.textContent = n.textContent.trim(); n.replaceWith(s); } }));
  const IC = { iso: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M12 12l8-4.5M12 12v9M12 12L4 7.5"/>', top: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M12 8v8M8 12h8"/>', front: '<rect x="5" y="7" width="14" height="12" rx="1.5"/><path d="M5 11h14"/>' };
  bar.querySelectorAll('[data-cam]').forEach(b => { const ic = IC[b.dataset.cam]; if (ic && !b.querySelector('svg')) { b.title = b.textContent + ' 보기'; b.innerHTML = `<svg class="ic" viewBox="0 0 24 24">${ic}</svg><span class="glab">${b.textContent}</span>`; } });
  const fit = () => {
    if (bar.style.display === 'none' || !bar.offsetParent) return;
    bar.classList.remove('compact', 'tiny');
    const room = () => innerWidth - bar.getBoundingClientRect().left - 24;
    if (bar.scrollWidth > room()) bar.classList.add('compact');
    if (bar.scrollWidth > room()) bar.classList.add('tiny');
  };
  new ResizeObserver(fit).observe(document.body);
  new MutationObserver(fit).observe(bar, { attributes: true, attributeFilter: ['style'] });
  { const og = showTab; showTab = function (v) { og(v); setTimeout(fit, 40); }; }
  setTimeout(fit, 300);
})();

/* =====================================================================
   v2.6 AI 다듬기 업그레이드
   ① 목업 스타일: 실제 건축 목업에서 많이 쓰는 마감 조합을 한 번에
   ② 빈 땅 채우기: 위성사진에서 '지어진 땅'인데 지도 데이터에 건물이 없는 곳을 찾아,
      주변 건물의 크기·높이·도로 방향에 맞춘 매스로 채움 (녹지·물·도로는 피함)
   ③ 원하는 매스: "20층 아파트 3동", "5층 상가 30x20" 처럼 적거나 칩을 누르면 3D에서 클릭해 놓기
   ===================================================================== */
const MOCK_STYLES = [
  { id: 'white', name: '화이트 스터디', sw: ['#f3f1ec', '#e2ddd3', '#d9d4c9'], p: { massColor: '#f6f4ef', treeColor: '#e6e2da', bg: '#eceae5', road: 'light', trees: 1, sat: 0 } },
  { id: 'wood', name: '우드 + 흰 매스', sw: ['#c79a6b', '#f6f4ef', '#9fb08a'], p: { massColor: '#f6f4ef', treeColor: '#a7b68f', bg: null, road: null, trees: 1, sat: 0 } },
  { id: 'dark', name: '다크 발표용', sw: ['#1e2326', '#f3f1ec', '#c9c3b6'], p: { massColor: '#f3f1ec', treeColor: '#cfc9bc', bg: '#1e2326', road: 'deep', trees: 1, sat: 0 } },
  { id: 'warm', name: '코르크 우드', sw: ['#e9dcc4', '#b9a27d', '#efe7da'], p: { massColor: '#ead9bd', treeColor: '#b49b72', bg: '#efe7da', road: null, trees: 1, sat: 0 } },
  { id: 'real', name: '위성 맞대기', sw: ['#6f7a5c', '#bfb8a8', '#f3f1ec'], p: { massColor: '#f3f1ec', trees: 0, sat: 1 } },
];
const MASS_IMG = { '아파트': 'apt', '오피스 타워': 'tower', '상가': 'shop', '빌라': 'villa', '단독주택': 'house', '학교': 'school', '공장': 'factory', '파빌리온': 'pavilion' };
const MASS_TYPES = [
  { k: /아파트|apt|공동주택/i, name: '아파트', w: 52, d: 15, fl: 15, fh: 2.9 },
  { k: /타워|오피스|빌딩|업무|사옥/i, name: '오피스 타워', w: 32, d: 32, fl: 20, fh: 4 },
  { k: /호텔/, name: '호텔', w: 45, d: 20, fl: 14, fh: 3.4 },
  { k: /상가|근생|상업|가게|점포/, name: '상가', w: 22, d: 18, fl: 4, fh: 3.8 },
  { k: /빌라|다세대|다가구|원룸/, name: '빌라', w: 15, d: 12, fl: 4, fh: 3 },
  { k: /단독|주택|집/, name: '단독주택', w: 11, d: 9, fl: 2, fh: 3.2 },
  { k: /학교|교사동/, name: '학교', w: 70, d: 18, fl: 4, fh: 3.8 },
  { k: /공장|창고|물류/, name: '공장', w: 55, d: 32, fl: 1, fh: 10 },
  { k: /체육관|경기장|아레나|돔/, name: '체육관', w: 80, d: 60, fl: 1, fh: 18 },
  { k: /카페|파빌리온|정자|매점/, name: '파빌리온', w: 12, d: 8, fl: 1, fh: 4.5 },
  { k: /병원/, name: '병원', w: 60, d: 25, fl: 10, fh: 3.8 },
];
function parseMass(txt) {
  const T = (txt || '').replace(/\s+/g, ' ').trim(); if (!T) return null;
  const ty = MASS_TYPES.find(t => t.k.test(T)) || { name: '건물', w: 20, d: 15, fl: 5, fh: 3.3 };
  const spec = { name: ty.name, w: ty.w, d: ty.d, h: ty.fl * ty.fh, n: 1 };
  let m;
  if ((m = T.match(/(\d+)\s*(동|개|채)/))) spec.n = Math.min(30, Math.max(1, +m[1]));
  if ((m = T.match(/(\d+)\s*층/))) { spec.h = +m[1] * ty.fh; spec.fl = +m[1]; }
  if ((m = T.match(/(?:높이\s*)?(\d+(?:\.\d+)?)\s*m(?![m²])/i)) && !/\d+\s*[x×*]\s*\d+/.test(m[0])) spec.h = +m[1];
  if ((m = T.match(/(\d+(?:\.\d+)?)\s*(?:m\s*)?[x×*]\s*(\d+(?:\.\d+)?)/))) { spec.w = +m[1]; spec.d = +m[2]; }
  if (/크게|큰|대형/.test(T)) { spec.w *= 1.4; spec.d *= 1.4; } if (/작게|작은|소형/.test(T)) { spec.w *= .7; spec.d *= .7; }
  if (/(\d+)\s*층/.test(T) === false && /높게|고층/.test(T)) spec.h *= 1.6;
  spec.h = Math.max(3, Math.min(400, spec.h)); spec.label = `${spec.name} ${spec.n > 1 ? spec.n + '동 · ' : ''}${Math.round(spec.w)}×${Math.round(spec.d)}m · 높이 ${Math.round(spec.h)}m${spec.fl ? ` (${spec.fl}층)` : ''}`;
  return spec;
}
// 여러 동이면 짧은 쪽으로 나란히 (아파트처럼 동 간격 = 높이의 절반 이상)
function massLayout(sp) {
  const gap = Math.max(8, sp.d * .8, sp.h * .5), out = [], tot = sp.n * sp.d + (sp.n - 1) * gap;
  for (let i = 0; i < sp.n; i++) out.push({ cx: 0, cy: -tot / 2 + sp.d / 2 + i * (sp.d + gap), w: sp.w, d: sp.d });
  return out;
}
(function refine2() {
  const card0 = $('lookCard'); if (!card0) return;
  const card = document.createElement('section'); card.className = 'sec infocard refine2'; card.dataset.pane = 'v3d'; card.dataset.grp = 'look';
  card.innerHTML = `
    <div class="ih"><svg class="i"><use href="#i-spark"/></svg>목업 스타일<span class="tag">한 번에 마감</span></div>
    <div class="mstyles" id="mStyles">${MOCK_STYLES.map(s => `<button data-s="${s.id}" title="${s.name}"><i>${s.sw.map(c => `<b style="background:${c}"></b>`).join('')}</i><span>${s.name}</span></button>`).join('')}</div>
    <div class="r2sep"></div>
    <div class="ih"><svg class="i"><use href="#i-cube"/></svg>주변 매스<span class="tag" id="ctxTag">위성 참고</span></div>
    <button class="btn pri r2go" id="ctxFill"><svg class="i"><use href="#i-spark"/></svg><span>빈 땅 채우기</span><small>위성에서 지어진 땅을 찾아 주변 크기·높이로</small></button>
    <div class="r2row"><button class="btn" id="ctxClear" disabled>채운 매스 지우기</button><span class="hint" id="ctxNote"></span></div>
    <div class="r2sep"></div>
    <div class="ih"><svg class="i"><use href="#i-plus"/></svg>원하는 매스 넣기</div>
    <div class="r2in"><input id="massTxt" placeholder="예: 20층 아파트 3동 · 5층 상가 30x20 · 높이 120m 타워" autocomplete="off"><button class="btn pri" id="massGo">놓기</button></div>
    <div class="hint" id="massPrev">적고 [놓기]를 누른 뒤 3D 화면에서 놓을 곳을 클릭하세요.</div>
    <div class="mex" id="massChips">${['아파트 15층', '오피스 타워 20층', '상가 4층', '빌라 4층', '단독주택', '학교', '공장', '파빌리온'].map(t => { const sp = parseMass(t); return `<button data-t="${t}" title="${sp.label}"><img src="assets/mass/m-${MASS_IMG[sp.name]}.webp" alt="${sp.name} 매스 예시" width="480" height="360" loading="lazy"><b>${sp.name}</b><small>${Math.round(sp.w)}×${Math.round(sp.d)}m · ${Math.round(sp.h)}m</small></button>`; }).join('')}</div>`;
  card0.insertAdjacentElement('afterend', card);
  // ① 스타일
  card.querySelectorAll('[data-s]').forEach(b => b.onclick = () => {
    const s = MOCK_STYLES.find(x => x.id === b.dataset.s); applyLookPatch(Object.assign({}, s.p));
    card.querySelectorAll('[data-s]').forEach(x => x.classList.toggle('on', x === b)); fabStore.set('smm_mstyle', s.id);
    toast(`'${s.name}' 스타일로 맞췄어요.`, 'ok');
  });
  const ms = fabStore.get('smm_mstyle', ''); if (ms) { const b = card.querySelector(`[data-s="${ms}"]`); b && b.classList.add('on'); }
  // ② 빈 땅 채우기
  const ext = () => (S.edit = S.edit || { del: new Set(), h: {}, repl: {}, add: [] }, S.edit.ext = S.edit.ext || []);
  const syncCtx = () => { const n = ext().filter((x, i) => x.kind === 'ctx' && !x.off && !S.edit.del.has('x' + i)).length; $('ctxClear').disabled = !n; $('ctxNote').textContent = n ? `채운 매스 ${n}개` : ''; };
  $('ctxFill').onclick = async () => {
    const M = S.model; if (!M) return toast('먼저 모형을 만들어 주세요.', 'warn');
    const btn = $('ctxFill'); btn.classList.add('busy'); btn.querySelector('small').textContent = '위성사진 읽는 중…';
    try {
      ext().forEach(x => { if (x.kind === 'ctx') x.off = true; }); // 다시 채우면 이전 것은 바꿔치기
      const n = await fillContext(M); if (n) S.ctxFlash = true;
      btn.querySelector('small').textContent = '위성에서 지어진 땅을 찾아 주변 크기·높이로';
      if (!n) toast('채울 빈 땅을 못 찾았어요. 이미 건물 데이터가 충분하거나, 위성사진이 녹지·물로 보여요.'); else { toast(`빈 땅 ${n}곳에 주변과 어울리는 매스를 채웠어요. 마음에 안 드는 건 눌러서 Del로 지워요.`, 'ok'); window.SFX && SFX.play('ok'); }
      syncCtx();
    } catch (e) { console.error(e); toast('위성사진을 못 읽었어요: ' + e.message, 'warn'); btn.querySelector('small').textContent = '다시 눌러 보세요'; }
    btn.classList.remove('busy');
  };
  // 채운 매스는 눌렀을 때 바로 줄어들며 사라지고(계산은 뒤에서), 완료되면 알려줘요 — 안 그러면 다시 계산하는 몇 초 동안 안 지워진 것처럼 보여요
  const hideCtx = () => massMeshes().forEach(m => { if (m.userData.bld && m.userData.bld.ext === 'ctx' && m.visible) { const t0 = performance.now(), sy = m.scale.y; fxAdd(now => { const t = Math.min(1, (now - t0) / 220); m.scale.y = sy * (1 - ease(t)); if (t >= 1) { m.visible = false; return false; } }); } });
  $('ctxClear').onclick = () => { const n = ext().filter((x, i) => x.kind === 'ctx' && !x.off && !S.edit.del.has('x' + i)).length; pushHist(); ext().forEach(x => { if (x.kind === 'ctx') x.off = true; }); hideCtx(); syncCtx(); S.sel = null; S.multi = new Set(); renderSel && renderSel(); toast('채운 매스 ' + n + '개를 지웠어요. Ctrl+Z로 되돌려요.', 'ok'); liveRebuild(true, 300); };
  // ③ 원하는 매스
  const prev = () => { const sp = parseMass($('massTxt').value); card.querySelectorAll('.mex button').forEach(b => b.classList.toggle('on', !!sp && b.querySelector('b').textContent === sp.name)); $('massPrev').innerHTML = sp ? `<b>${sp.label}</b> · [놓기] 후 3D에서 클릭` : '적고 [놓기]를 누른 뒤 3D 화면에서 놓을 곳을 클릭하세요.'; return sp; };
  $('massTxt').addEventListener('input', prev);
  const go = sp => {
    if (!sp) return toast('어떤 매스인지 적어 주세요. 예: 20층 아파트 3동', 'warn');
    if (!S.model) return toast('먼저 모형을 만들어 주세요.', 'warn');
    const g = new THREE.Group(), mat = new THREE.MeshStandardMaterial({ color: '#f3f1ec' });
    massLayout(sp).forEach(r => { const m = new THREE.Mesh(new THREE.BoxGeometry(r.w, sp.h, r.d), mat); m.position.set(r.cx, sp.h / 2, -r.cy); g.add(m); });
    const id = 'syn' + Date.now().toString(36), md = normModel(g, false, sp.name); md.unit = 'm'; md.synthetic = sp;
    S.models[id] = md; S.placing = id; showTab('v3d'); renderPlaceHint(); window.SFX && SFX.play('pop');
  };
  $('massGo').onclick = () => go(prev());
  $('massTxt').addEventListener('keydown', e => { if (e.key === 'Enter') go(prev()); });
  card.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { $('massTxt').value = b.dataset.t; go(prev()); });
  // 놓을 때: 내 모델 대신 일반 매스(판으로 자르는 건물)로 추가
  { const og = placeModelAt; placeModelAt = function (pt) {
      const md = S.models[S.placing]; if (!md || !md.synthetic) return og(pt);
      const M = S.model, st = M.st, d = M.d, sp = md.synthetic, g = R.siteGroup || R.root.children[0], lp = g.worldToLocal(pt.clone());
      const xm = lp.x * st.scale / 1000 - d.W / 2, ym = d.H / 2 - lp.z * st.scale / 1000;
      pushHist(); typeof clearGhost === 'function' && clearGhost();
      const E = ext(), first = E.length;
      massLayout(sp).forEach(r => { const x0 = xm + r.cx, y0 = ym + r.cy, hw = r.w / 2, hd = r.d / 2; E.push({ pts: [[x0 - hw, y0 - hd], [x0 + hw, y0 - hd], [x0 + hw, y0 + hd], [x0 - hw, y0 + hd], [x0 - hw, y0 - hd]], h: sp.h, name: sp.name, kind: 'user' }); });
      delete S.models[S.placing]; S.placing = null; renderPlaceHint(); renderMdlList();
      S.sel = 'x' + first; buzz && buzz(10); window.SFX && SFX.play('ok');
      toast(`${sp.label} 을 놓았어요. 화살표로 옮기고 G·R·S로 다듬어요.`, 'ok');
      liveRebuild();
    }; }
  // 목록에는 임시 매스 모델을 안 보이게
  { const og = renderMdlList; renderMdlList = function () { const hid = {}; for (const k in S.models) if (S.models[k].synthetic) { hid[k] = S.models[k]; delete S.models[k]; } try { og(); } finally { Object.assign(S.models, hid); } }; }
  { const og = renderPlaceHint; renderPlaceHint = function () { if (!S.placing) for (const k in S.models) if (S.models[k].synthetic) delete S.models[k]; og(); }; }
  // 채운 직후 새 매스만 보라색으로 반짝여서 "어디가 채워졌는지" 바로 보이게
  const flashCtx = () => { const ms = massMeshes().filter(m => m.userData.bld && m.userData.bld.ext === 'ctx' && m.material && !Array.isArray(m.material)); if (!ms.length) return;
    ms.forEach(m => { const orig = m.material, mt = orig.clone(); mt.emissive = new THREE.Color(0xc9b8f5); m.material = mt; const t0 = performance.now(); fxAdd(now => { const t = Math.min(1, (now - t0) / 2200); mt.emissiveIntensity = .9 * (1 - t) * (.6 + .4 * Math.sin(t * 18)); mt.needsUpdate = false; if (t >= 1) { m.material = orig; mt.dispose(); return false; } }); }); R.dirty = true; };
  { const og = render3dLaser; render3dLaser = function (M) { og(M); syncCtx(); if (S.ctxFlash) { S.ctxFlash = false; setTimeout(flashCtx, 120); } }; }
})();
// 빈 땅 채우기 본체 (모형 mm 좌표에서 계산 → m 좌표로 저장)
async function fillContext(M) {
  const st = M.st, d = M.d, k = 1000 / st.scale, sat = await satImage(M);
  const cv = sat.canvas, px = cv.getContext('2d').getImageData(0, 0, sat.pw, sat.ph).data;
  const pw = sat.pw, ph = sat.ph, sx = pw / M.mw, sy = ph / M.mh;
  // 지어진 땅: 녹지·물이 아니고 너무 어둡지(그림자) 않은 곳
  const built = new Uint8Array(pw * ph);
  for (let i = 0; i < pw * ph; i++) { const r = px[i * 4], g = px[i * 4 + 1], b = px[i * 4 + 2], L = (r + g + b) / 3; const water = b > r + 12 && b > g - 4 && L < 140; built[i] = !sat.veg[i] && !water && L > 55 ? 1 : 0; }
  const frac = (x0, y0, x1, y1, A) => { let n = 0, t = 0; const i0 = Math.max(0, Math.floor(x0 * sx)), i1 = Math.min(pw - 1, Math.ceil(x1 * sx)), j0 = Math.max(0, Math.floor(y0 * sy)), j1 = Math.min(ph - 1, Math.ceil(y1 * sy)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { t++; n += A[j * pw + i]; } return t ? n / t : 0; };
  // 주변 건물 통계 (OSM만)
  const B = M.bld.filter(b => !b.ext && !b.placed);
  const areaM = b => ringArea(b.pts) / (k * k);
  const med = a => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); return s[s.length >> 1]; };
  const side = Math.min(40, Math.max(7, Math.sqrt(med(B.map(areaM)) || 150)));
  // 도로 선분 (mm) + 격자 해시
  const segs = []; for (const r of M.roads) for (let i = 1; i < r.length; i++) segs.push([r[i - 1], r[i], (r.w || 1) / 2]);
  const HC = 20, hash = new Map(), hk = (i, j) => i + ',' + j;
  segs.forEach((s, n) => { const [a, b] = s; for (let i = Math.floor(Math.min(a[0], b[0]) / HC) - 1; i <= Math.floor(Math.max(a[0], b[0]) / HC) + 1; i++) for (let j = Math.floor(Math.min(a[1], b[1]) / HC) - 1; j <= Math.floor(Math.max(a[1], b[1]) / HC) + 1; j++) { const key = hk(i, j); (hash.get(key) || hash.set(key, []).get(key)).push(n); } });
  const segD = (p, s) => { const [a, b] = s, dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2)); return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); };
  const nearRoad = p => { let best = null, bd = Infinity; for (const n of hash.get(hk(Math.floor(p[0] / HC), Math.floor(p[1] / HC))) || []) { const dd = segD(p, segs[n]) - segs[n][2]; if (dd < bd) { bd = dd; best = segs[n]; } } return { d: bd, s: best }; };
  const inB = p => B.some(b => Math.abs(b.c[0] - p[0]) < 60 * k && Math.abs(b.c[1] - p[1]) < 60 * k && d3.polygonContains(b.pts, p));
  const nearB = (p, r) => B.filter(b => Math.hypot(b.c[0] - p[0], b.c[1] - p[1]) < r);
  const sp = side * 1.45 * k, out = [], taken = [];
  const E = (S.edit.ext = S.edit.ext || []);
  for (let y = sp / 2; y < M.mh; y += sp) for (let x = sp / 2; x < M.mw; x += sp) {
    if (out.length >= 400) break;
    const p = [x + (Math.random() - .5) * sp * .3, y + (Math.random() - .5) * sp * .3];
    const half = side * k / 2;
    if (!M.insideMM(p[0], p[1]) || p[0] < half || p[1] < half || p[0] > M.mw - half || p[1] > M.mh - half) continue;
    if (frac(p[0] - half, p[1] - half, p[0] + half, p[1] + half, built) < .62) continue;
    if (frac(p[0] - half, p[1] - half, p[0] + half, p[1] + half, sat.veg) > .3) continue;
    const nr = nearRoad(p); if (nr.d < half * .9 + 1.5 * k) continue;
    if (inB(p) || taken.some(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < sp * .9)) continue;
    // 도로 방향에 맞춰 돌린 사각형
    const ang = nr.s ? Math.atan2(nr.s[1][1] - nr.s[0][1], nr.s[1][0] - nr.s[0][0]) : 0, co = Math.cos(ang), si = Math.sin(ang);
    const w = side * (0.85 + Math.random() * .35) * k / 2, dd = side * (0.7 + Math.random() * .3) * k / 2;
    const ring = [[-w, -dd], [w, -dd], [w, dd], [-w, dd]].map(([u, v]) => [p[0] + u * co - v * si, p[1] + u * si + v * co]);
    if (ring.some(q => !M.insideMM(q[0], q[1]) || inB(q) || nearRoad(q).d < .8 * k)) continue;
    if (B.some(b => Math.hypot(b.c[0] - p[0], b.c[1] - p[1]) < side * k * 1.6 && b.pts.some(q => d3.polygonContains(ring, q)))) continue;
    const nb = nearB(p, 80 * k).map(b => b.h).filter(h => h > 0);
    const h0 = med(nb) || med(B.map(b => b.h)) || 9, fl = Math.max(1, Math.round(h0 * (0.8 + Math.random() * .35) / 3.2));
    taken.push(p);
    const toM = ([qx, qy]) => [qx * st.scale / 1000 - d.W / 2, d.H / 2 - qy * st.scale / 1000];
    out.push({ pts: [...ring, ring[0]].map(toM), h: fl * 3.2, name: '주변 매스', kind: 'ctx' });
  }
  if (!out.length) return 0;
  pushHist(); E.push(...out); liveRebuild();
  return out.length;
}
// 판 배치가 끝나면 정보 카드의 '필요한 판'도 새로
{ const og = fabEnsure; fabEnsure = async function (M, v) { const r = await og.apply(this, arguments); try { if (S.model === M && !M.laser.pending) renderInfo(M); } catch (e) { } return r; }; }

/* v2.8 3D 미리보기에서 판 크기 정하기: 고른 판 한 장에 대상지 전체가 들어가도록 축척을 다시 맞춤
   (예: 600×900으로 만들었는데 300×400 판 한 장으로 뽑고 싶을 때). 판 방향은 대상지 모양에 맞춰 자동. */
function fitBoard(bw, bh, quiet) {
  const st = settings(), W = st.W, H = st.H, M = 12;
  const opt = [[bw, bh], [bh, bw]].map(([a, b]) => ({ a, b, sc: Math.ceil(Math.max(W * 1000 / (a - M), H * 1000 / (b - M)) / 10) * 10 })).sort((x, y) => x.sc - y.sc)[0];
  const val = opt.a + 'x' + opt.b, sel = $('bed');
  if (![...sel.options].some(o => o.value === val)) { const o = document.createElement('option'); o.value = val; o.textContent = `${opt.a} × ${opt.b} mm`; sel.appendChild(o); }
  sel.value = val; sel.dispatchEvent(new Event('input')); sel.dispatchEvent(new Event('change'));
  setScaleTo(opt.sc);
  if (S.data) liveRebuild(true, 0);
  if (!quiet) toast(`판 ${opt.a}×${opt.b} 한 장에 맞췄어요 · 1:${opt.sc.toLocaleString()} · 모형 ${Math.round(W * 1000 / opt.sc)}×${Math.round(H * 1000 / opt.sc)}mm`, 'ok');
  window.SFX && SFX.play('ok');
  return opt;
}
(function boardPicker() {
  const BOARDS = [[400, 300, '300×400'], [420, 297, 'A3'], [600, 400, '600×400'], [600, 900, '600×900'], [900, 600, '900×600'], [1200, 900, '1200×900']];
  const chips = () => BOARDS.map(([w, h, n]) => `<button data-bw="${w}" data-bh="${h}">${n}</button>`).join('') + `<span class="bp-cus"><input type="number" class="bpW" placeholder="가로" min="50" max="3000"><b>×</b><input type="number" class="bpH" placeholder="세로" min="50" max="3000"><button class="bpGo">맞추기</button></span>`;
  const wire = root => {
    root.querySelectorAll('[data-bw]').forEach(b => b.onclick = () => { fitBoard(+b.dataset.bw, +b.dataset.bh); sync(); });
    const go = root.querySelector('.bpGo'); if (go) go.onclick = () => { const w = +root.querySelector('.bpW').value, h = +root.querySelector('.bpH').value; if (w < 50 || h < 50) return toast('판 가로·세로를 mm로 넣어 주세요.', 'warn'); fitBoard(w, h); sync(); };
  };
  const sync = () => setTimeout(() => { const [a, b] = $('bed').value.split('x').map(Number); document.querySelectorAll('.bpicker [data-bw]').forEach(x => x.classList.toggle('on', (+x.dataset.bw === a && +x.dataset.bh === b) || (+x.dataset.bw === b && +x.dataset.bh === a))); const t = $('bpNow'); if (t) t.textContent = `지금 ${a}×${b} · 1:${settings().scale.toLocaleString()}`; }, 60);
  // ① 모형 크기 카드 안
  const card = $('mSizeCard');
  if (card) { const d = document.createElement('div'); d.className = 'bpicker'; d.innerHTML = `<label>판 한 장에 맞추기</label><div class="bp-chips">${chips()}</div>`; card.querySelector('.hint').insertAdjacentElement('beforebegin', d); wire(d); }
  // ② 3D 아래 도구줄 버튼 → 위로 뜨는 판 고르기
  const bar = $('tool3d');
  if (bar) {
    const b = document.createElement('button'); b.className = 'btn bpbtn'; b.type = 'button'; b.title = '판 크기를 골라 전체를 그 판 한 장에 맞추기';
    b.innerHTML = '<svg class="ic" viewBox="0 0 24 24"><rect x="3.5" y="6" width="17" height="12" rx="1.5"/><path d="M7 9.5h4M7 12h7"/></svg><span class="glab">판 크기</span>';
    const q = bar.querySelector('.qmodel'); (q || $('viewSeg')).insertAdjacentElement('afterend', b);
    const pop = document.createElement('div'); pop.className = 'bppop bpicker'; pop.hidden = true;
    pop.innerHTML = `<div class="bp-h"><b>판 한 장에 맞추기</b><small id="bpNow"></small></div><div class="bp-chips">${chips()}</div><div class="hint">대상지 범위는 그대로, 고른 판 한 장에 전체가 들어가도록 축척만 바뀌어요.</div>`;
    bar.parentElement.appendChild(pop); wire(pop);
    b.onclick = e => { e.stopPropagation(); pop.hidden = !pop.hidden; if (!pop.hidden) { const r = b.getBoundingClientRect(), pr = bar.parentElement.getBoundingClientRect(); pop.style.left = Math.max(12, r.left - pr.left - 120) + 'px'; sync(); } };
    document.addEventListener('pointerdown', e => { if (!pop.hidden && !pop.contains(e.target) && e.target !== b && !b.contains(e.target)) pop.hidden = true; });
  }
  sync();
})();

/* v2.9 3D 미리보기에서 재료 바꾸기: 도구줄 '재료' 버튼 → 대지 재료(판 두께)와 매스 재료를 바로 고르면 미리보기가 다시 만들어져요 */
(function matPicker() {
  const bar = $('tool3d'); if (!bar) return;
  const b = document.createElement('button'); b.className = 'btn bpbtn matbtn'; b.type = 'button'; b.title = '대지·매스 재료 바꾸기';
  b.innerHTML = '<svg class="ic" viewBox="0 0 24 24"><path d="M4 8l8-4 8 4-8 4z"/><path d="M4 12l8 4 8-4M4 16l8 4 8-4"/></svg><span class="glab">재료</span>';
  const pb = bar.querySelector('.bpbtn'); (pb || $('viewSeg')).insertAdjacentElement('afterend', b);
  const pop = document.createElement('div'); pop.className = 'bppop bpicker matpop'; pop.hidden = true; bar.parentElement.appendChild(pop);
  const render = () => {
    const sel = $('mat'), ms = $('massMat');
    const land = [...sel.options].map((o, i) => `<button data-li="${i}" class="${i === sel.selectedIndex ? 'on' : ''}"><i style="background:${o.dataset.c}"></i>${o.textContent}</button>`).join('');
    const mass = FAB_MASS.map(m => `<button data-mid="${m.id}" class="${m.id === ms.value ? 'on' : ''}"><i style="background:${m.color}"></i>${m.short}</button>`).join('');
    pop.innerHTML = `<div class="bp-h"><b>재료 바꾸기</b><small>고르면 바로 다시 만들어요</small></div>
      <label>대지(등고 판)</label><div class="bp-chips mp">${land}</div>
      <label>건물 매스</label><div class="bp-chips mp">${mass}</div>
      <div class="hint">판 두께가 바뀌면 층 수도 바뀌어요. 재료비는 제작 파일 탭에서 다시 계산돼요.</div>`;
    pop.querySelectorAll('[data-li]').forEach(x => x.onclick = () => { sel.selectedIndex = +x.dataset.li; sel.dispatchEvent(new Event('input')); sel.dispatchEvent(new Event('change')); window.SFX && SFX.play('ok'); toast(`대지 재료: ${sel.options[sel.selectedIndex].textContent}`, 'ok'); render(); });
    pop.querySelectorAll('[data-mid]').forEach(x => x.onclick = () => { const btn = document.querySelector(`#massMats [data-id="${x.dataset.mid}"]`); if (btn) btn.click(); else { ms.value = x.dataset.mid; ms.dispatchEvent(new Event('change')); } window.SFX && SFX.play('ok'); toast(`매스 재료: ${massMat(x.dataset.mid).short}`, 'ok'); render(); });
  };
  b.onclick = e => { e.stopPropagation(); document.querySelectorAll('.bppop').forEach(p => { if (p !== pop) p.hidden = true; }); pop.hidden = !pop.hidden; if (!pop.hidden) { render(); const r = b.getBoundingClientRect(), pr = bar.parentElement.getBoundingClientRect(); pop.style.left = Math.max(12, r.left - pr.left - 140) + 'px'; } };
  document.addEventListener('pointerdown', e => { if (!pop.hidden && !pop.contains(e.target) && !b.contains(e.target)) pop.hidden = true; });
})();

/* =====================================================================
   v3.0 도로 다시 만들기: 각진 사각형 조각 → 하나로 이어진 매끈한 도로
   1) 중심선의 잔떨림을 지우고(단순화) 꺾이는 곳을 곡선으로 둥글게
   2) 폭만큼 부풀려(이음은 매끈하게, 끝은 둥글게) 모든 도로를 하나의 면으로 합침 → 교차로가 자연스럽게 이어짐
   3) 각 층에서 '그 층 윗면이 실제로 보이는 곳'에만 홈으로 파서 그림(스텐실) → 층 경계·허공·건물 위로 안 삐져나감
   ===================================================================== */
addRoads3d = (function () {
  const cache = new WeakMap();
  const dp = (pts, tol) => { // Douglas–Peucker
    if (pts.length < 3) return pts; const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
    const st = [[0, pts.length - 1]];
    while (st.length) { const [i, j] = st.pop(), a = pts[i], b = pts[j], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1e-9; let md = 0, mi = -1;
      for (let k = i + 1; k < j; k++) { const d = Math.abs((pts[k][0] - a[0]) * dy - (pts[k][1] - a[1]) * dx) / L; if (d > md) { md = d; mi = k; } }
      if (md > tol) { keep[mi] = 1; st.push([i, mi], [mi, j]); } }
    return pts.filter((_, i) => keep[i]);
  };
  const round = (pts, R) => { // 꺾인 곳마다 이차 곡선으로 둥글게 (옆 구간의 45%까지만 → 이웃 곡선끼리 안 겹침)
    if (pts.length < 3) return pts; const out = [pts[0]];
    for (let i = 1; i < pts.length - 1; i++) {
      const a = pts[i - 1], b = pts[i], c = pts[i + 1], l1 = Math.hypot(b[0] - a[0], b[1] - a[1]), l2 = Math.hypot(c[0] - b[0], c[1] - b[1]);
      const d = Math.min(l1 * .45, l2 * .45, R); if (d < .05 || l1 < 1e-6 || l2 < 1e-6) { out.push(b); continue; }
      const p = [b[0] + (a[0] - b[0]) / l1 * d, b[1] + (a[1] - b[1]) / l1 * d], q = [b[0] + (c[0] - b[0]) / l2 * d, b[1] + (c[1] - b[1]) / l2 * d];
      const cosA = ((a[0] - b[0]) * (c[0] - b[0]) + (a[1] - b[1]) * (c[1] - b[1])) / (l1 * l2), n = cosA < -.995 ? 1 : 8;
      for (let s = 0; s <= n; s++) { const u = n === 1 ? .5 : s / n, v = 1 - u; out.push([v * v * p[0] + 2 * v * u * b[0] + u * u * q[0], v * v * p[1] + 2 * v * u * b[1] + u * u * q[1]]); }
    }
    out.push(pts[pts.length - 1]); return out;
  };
  const circle = (c, r, n = 20) => { const ring = []; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; ring.push([c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r]); } ring.push(ring[0].slice()); return [ring]; };
  let TRI = [];
  const ribbon = (P, hw) => { // 폭 hw로 부풀린 띠를 12점씩 끊어서(겹치게) 여러 다각형으로
    const n = P.length, N = [];
    for (let i = 0; i < n; i++) {
      const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)]; let dx = b[0] - a[0], dy = b[1] - a[1]; const L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L;
      let s = hw;
      if (i > 0 && i < n - 1) { const u = [P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]], lu = Math.hypot(...u) || 1; const cs = lu < 1e-6 ? 1 : (u[0] / lu) * dx + (u[1] / lu) * dy; s = hw / Math.max(.7, cs); }
      N.push([-dy * s, dx * s]);
    }
    const polys = [];
    for (let i0 = 0; i0 < n - 1; i0 += 11) {
      const i1 = Math.min(n - 1, i0 + 12), L = [], Rr = [];
      for (let i = i0; i <= i1; i++) { L.push([P[i][0] + N[i][0], P[i][1] + N[i][1]]); Rr.push([P[i][0] - N[i][0], P[i][1] - N[i][1]]); }
      for (let q = 0; q < L.length - 1; q++) { const a = L[q], b2 = L[q + 1], c = Rr[q + 1], d = Rr[q]; TRI.push(a[0], 0, a[1], b2[0], 0, b2[1], c[0], 0, c[1], a[0], 0, a[1], c[0], 0, c[1], d[0], 0, d[1]); }
      const ring = L.concat(Rr.slice().reverse()); ring.push(ring[0].slice()); polys.push([ring]);
    }
    return polys;
  };
  const build = M => {
    if (cache.has(M)) return cache.get(M);
    const { mw, mh } = M, polys = [], cl = []; TRI = [];
    for (const r of M.roads) {
      if (!(r.w >= ROAD_MIN_MM) || r.length < 2) continue;
      const w = Math.max(.6, r.w), hw = w / 2;
      let P = dp(r.map(p => [p[0], p[1]]), Math.max(.05, w * .08));
      P = round(P, Math.max(3, w * 3)); P = round(P, Math.max(1, w * .6));
      { const md = Math.max(.08, w * .04), Q = [P[0]]; for (let i = 1; i < P.length; i++) { const l = Q[Q.length - 1]; if (Math.hypot(P[i][0] - l[0], P[i][1] - l[1]) >= md || i === P.length - 1) Q.push(P[i]); } if (Q.length >= 2 && Math.hypot(Q[Q.length - 1][0] - Q[Q.length - 2][0], Q[Q.length - 1][1] - Q[Q.length - 2][1]) < md && Q.length > 2) Q.splice(Q.length - 2, 1); P = Q; } // 겹친 점 지우기(가시처럼 튀는 것 방지)
      cl.push({ P, hw });
      for (const q of ribbon(P, hw)) polys.push(q);
      for (const c of [P[0], P[P.length - 1]]) { const ring = circle(c, hw)[0]; polys.push([ring]); for (let q = 0; q < ring.length - 1; q++) TRI.push(c[0], 0, c[1], ring[q][0], 0, ring[q][1], ring[q + 1][0], 0, ring[q + 1][1]); }
    }
    let U = [];
    if (polys.length && window.polygonClipping) {
      try { U = polygonClipping.union(...polys); }
      catch (e) { U = []; for (const q of polys) { try { U = polygonClipping.union(U, q); } catch (e2) { } } }
      try { U = polygonClipping.intersection(U, [[[0, 0], [mw, 0], [mw, mh], [0, mh], [0, 0]]]); } catch (e) { }
    }
    const res = { U, cl, tri: TRI }; cache.set(M, res); return res;
  };
  return function (M, layers, t) {
    if (!M.roads || !M.roads.length) return;
    const { U, cl, tri } = build(M); if (!U.length) return;
    const { mw, mh } = M;
    const Lk = (x, y) => M.layerOf(M.elevAtMM(Math.min(mw - .01, Math.max(0, x)), Math.min(mh - .01, Math.max(0, y))));
    // 도로가 지나가는 층만 (중심선·양옆을 1mm 간격으로 훑기)
    const ks = new Set();
    for (const { P, hw } of cl) for (let i = 1; i < P.length; i++) {
      const a = P[i - 1], b = P[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(L)), nx = -(b[1] - a[1]) / (L || 1) * hw, ny = (b[0] - a[0]) / (L || 1) * hw;
      for (let s = 0; s <= n; s++) { const x = a[0] + (b[0] - a[0]) * s / n, y = a[1] + (b[1] - a[1]) * s / n; ks.add(Lk(x, y)); ks.add(Lk(x + nx, y + ny)); ks.add(Lk(x - nx, y - ny)); }
    }
    // 등고 판 모양은 높이 격자를 부드럽게 다듬은 것이라 1~2층 어긋날 수 있음 → 이웃 층도 포함
    for (const k of [...ks]) for (let d = -2; d <= 2; d++) ks.add(+k + d);
    // 바닥 삼각형 + 경계선(벽·각인 선)
    const edges = [], onBorder = (a, b) => (Math.abs(a[0]) < .01 && Math.abs(b[0]) < .01) || (Math.abs(a[0] - mw) < .01 && Math.abs(b[0] - mw) < .01) || (Math.abs(a[1]) < .01 && Math.abs(b[1]) < .01) || (Math.abs(a[1] - mh) < .01 && Math.abs(b[1] - mh) < .01);
    for (const poly of U) {
      const area0 = r => { let s = 0; for (let i = 0; i < r.length - 1; i++) s += r[i][0] * r[i + 1][1] - r[i + 1][0] * r[i][1]; return Math.abs(s / 2); };
      const rings = poly.filter((r, ri) => ri === 0 || area0(r) > 6).map(r => r.slice(0, -1));
      const area = r => { let s = 0; for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
            rings.forEach((r, ri) => { const ccw = area(r) > 0, wantCcw = ri === 0; // 바깥=반시계, 구멍=시계로 맞춤
        const rr = ccw === wantCcw ? r : r.slice().reverse();
        for (let i = 0; i < rr.length; i++) { const a = rr[i], b = rr[(i + 1) % rr.length]; if (!onBorder(a, b)) edges.push([a, b]); } });
    }
    const depth = Math.min(.8, Math.max(.4, t * .27));
    const base = new THREE.Color(M.st.matColor || '#c79a6b');
    const look = S.look && S.look.road;
    const f = look === 'deep' ? .5 : look === 'light' ? .9 : S.roadFill ? .74 : .82;
    const ws = cl.map(c => c.hw * 2).sort((a, b) => a - b), wMed = ws[ws.length >> 1] || 6, lw = Math.min(1.4, Math.max(.35, wMed * .07));
    const sun = [-.6, -.45];
    // 벽·선은 층과 무관하게 한 번만 계산(높이는 아래에서 t 기준)
    const per = {}, bucket = k => per[k] || (per[k] = { wl: [], wd: [], ln: [] });
    const y1 = t, y0 = t - depth;
    for (const [a, b] of edges) {
      const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz); if (L < 1e-5) continue;
      const ox = dz / L, oz = -dx / L;
      const { wl, wd, ln } = bucket(Lk((a[0] + b[0]) / 2 - ox * .3, (a[1] + b[1]) / 2 - oz * .3)); // 이 벽이 실제로 있는 층에만 // 바깥쪽(도로 밖) 방향: 반시계 고리의 오른쪽
      // 벽: 바깥 가장자리에서 아래로. 안쪽에서 보이도록 면 방향 맞춤
      const v = [a[0], y1, a[1], b[0], y0, b[1], b[0], y1, b[1], a[0], y1, a[1], a[0], y0, a[1], b[0], y0, b[1]];
      ((ox * sun[0] + oz * sun[1]) > 0 ? wd : wl).push(...v);
      const ex = ox * lw, ez = oz * lw;
      ln.push(a[0], y1, a[1], b[0], y1, b[1], b[0] + ex, y1, b[1] + ez, a[0], y1, a[1], b[0] + ex, y1, b[1] + ez, a[0] + ex, y1, a[1] + ez);
    }
    const top = new Float32Array(tri.length), bot = new Float32Array(tri.length);
    for (let i = 0; i < tri.length; i += 3) { top[i] = tri[i]; top[i + 1] = t; top[i + 2] = tri[i + 2]; bot[i] = tri[i]; bot[i + 1] = t - depth; bot[i + 2] = tri[i + 2]; }
    const geo = arr => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3)); g.computeVertexNormals(); return g; };
    const G = { top: geo(top), bot: geo(bot) };
    const E = {}; for (const k in per) { const p = per[k]; E[k] = { wl: p.wl.length && geo(p.wl), wd: p.wd.length && geo(p.wd), ln: p.ln.length && geo(p.ln) }; }
    const KS = { stencilWrite: true, stencilFail: THREE.KeepStencilOp, stencilZFail: THREE.KeepStencilOp };
    const maskA = r => new THREE.MeshBasicMaterial(Object.assign({ side: THREE.DoubleSide, colorWrite: false, depthWrite: false, polygonOffset: true, polygonOffsetFactor: 3, polygonOffsetUnits: 40, depthFunc: THREE.GreaterEqualDepth, stencilRef: r, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp }, KS));
    const maskB = () => new THREE.MeshBasicMaterial(Object.assign({ side: THREE.DoubleSide, colorWrite: false, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -40, depthFunc: THREE.GreaterDepth, stencilRef: 0, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ZeroStencilOp }, KS));
    const fill = (M0, r, zero) => Object.assign(M0, KS, { stencilRef: r, stencilFunc: THREE.EqualStencilFunc, stencilZPass: zero ? THREE.ZeroStencilOp : THREE.KeepStencilOp, depthFunc: THREE.AlwaysDepth, depthWrite: false, side: THREE.DoubleSide });
    const floorMat = new THREE.MeshLambertMaterial({ color: base.clone().multiplyScalar(f) });
    let li = 0;
    for (const k of Object.keys(layers)) {
      li++;
      const grp = layers[k]; if (!S.roadAllLayers && !ks.has(+k) && !ks.has(k)) continue;
      const ref = (li % 250) + 1;
      const add = (g, mat, step) => { if (!g) return; mat.transparent = true; const m = new THREE.Mesh(g, mat); m.renderOrder = 10 + li * .01 + step * .001; m.userData.terrain = true; m.userData.road = true; m.userData.groove = true; m.frustumCulled = false; grp.add(m); };
      add(G.top, maskA(ref), 0); add(G.top, maskB(), 1);
      add(G.bot, fill(floorMat.clone(), ref), 2);
      const e = E[k] || {};
      add(e.wd, fill(new THREE.MeshBasicMaterial({ color: base.clone().multiplyScalar(.5) }), ref), 3);
      add(e.wl, fill(new THREE.MeshBasicMaterial({ color: base.clone().multiplyScalar(.86) }), ref), 3.5);
      if (e.ln) { add(e.ln, maskA(255), 4); add(e.ln, maskB(), 5); add(e.ln, fill(new THREE.MeshBasicMaterial({ color: base.clone().multiplyScalar(look === 'light' ? .45 : .28) }), 255, true), 6); }
    }
  };
})();

/* =====================================================================
   v3.4 판에 스케일 각인 ("SCALE 1:1000"): 각 판의 빈 곳 — 오른쪽 아래 → 왼쪽 아래 → 가까운 빈 곳 — 에 자동으로 새김.
   화면에서 끌어 옮기고, 모서리 점을 끌거나 휠로 키우고, ✕/더블클릭으로 빼고, 빠진 판엔 [+ SCALE]로 다시 넣어요.
   SVG(파란 각인색 5_scale_stamp)·DXF(ENGRAVE)로도 같이 나가요.
   ===================================================================== */
S.stampOn = fabStore.get('smm_stamp', '1') !== '0';
S.stampCut = fabStore.get('smm_stampcut', '0') === '1';
/* 오른쪽 '레이저 커팅' 칸의 스케일 글자 설정: 안 넣기 / 각인 / 컷 — 판 카드 위 체크박스와 같은 값을 같이 써요 */
const STAMP_HINT = { off: '판에 아무 글자도 넣지 않아요.', engrave: '판의 빈 곳에 파란 각인(얕게 새김)으로 넣어요. 화면에서 끌어 옮기고 키울 수 있어요.', cut: '빨간 컷 선으로 뽑아요. 0·4·6·8·9·A처럼 닫힌 글자는 한 군데 열려 있어서 안쪽 조각이 떨어지지 않아요. (DXF는 CUT 레이어)' };
function stampMode() { return !S.stampOn ? 'off' : S.stampCut ? 'cut' : 'engrave'; }
function syncStampUI() {
  const m = stampMode();
  document.querySelectorAll('#stampSeg button').forEach(b => { const on = b.dataset.v === m; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); });
  const h = $('stampHint'); if (h) h.textContent = STAMP_HINT[m];
  const a = $('stampOn'), c = $('stampCut'); if (a) a.checked = S.stampOn; if (c) c.checked = S.stampCut;
}
function setStampMode(m) {
  S.stampOn = m !== 'off'; if (m !== 'off') S.stampCut = m === 'cut';
  fabStore.set('smm_stamp', S.stampOn ? '1' : '0'); fabStore.set('smm_stampcut', S.stampCut ? '1' : '0');
  syncStampUI(); S.stampRefresh && S.stampRefresh();
  toast(m === 'off' ? '스케일 글자를 뺐어요.' : m === 'cut' ? '스케일 글자를 컷(빨강)으로 뽑아요.' : '스케일 글자를 각인(파랑)으로 새겨요.', 'ok');
}
document.querySelectorAll('#stampSeg button').forEach(b => { b.onclick = () => setStampMode(b.dataset.v); });
/* 판 순서 번호 · 건물 번호: 각인 / 컷 */
S.labelCut = fabStore.get('smm_labelcut', '0') === '1';
const LABEL_HINT = { engrave: '번호를 파란 각인(얕게 새김)으로 넣어요.', cut: '번호를 빨간 컷 선으로 뽑아요. 0·4·6·8·9처럼 닫힌 글자는 한 군데 열려 있어서 안쪽 조각이 떨어지지 않아요. (DXF는 CUT 레이어)' };
function syncLabelUI() {
  const m = S.labelCut ? 'cut' : 'engrave';
  document.querySelectorAll('#labelSeg button').forEach(b => { const on = b.dataset.v === m; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); });
  const h = $('labelHint'); if (h) h.textContent = LABEL_HINT[m];
}
document.querySelectorAll('#labelSeg button').forEach(b => { b.onclick = () => {
  S.labelCut = b.dataset.v === 'cut'; fabStore.set('smm_labelcut', S.labelCut ? '1' : '0'); syncLabelUI();
  const M = S.model; if (M && M.laser) { relabel(M); if (!M.laser.pending) renderSheets(M); }
  toast(S.labelCut ? '번호를 컷(빨강)으로 뽑아요.' : '번호를 각인(파랑)으로 새겨요.', 'ok');
}; });
setTimeout(syncLabelUI, 0);
/* 각인 내보내기 방식(DXF): 선 / 스캔용 닫힌 도형 */
S.engMode = fabStore.get('smm_engmode', 'line'); S.engSolid = S.engMode !== 'line'; S.engW = +fabStore.get('smm_engw', '0.3') || .3;
const ENG_HINT = { line: '각인을 한 줄 선으로 내보내요. 레이저 프로그램에서 파란 레이어를 절단 모드로 낮은 파워로 쓸 수 있을 때.', outline: '파란 레이어가 스캔 모드로 고정된 곳(학교 세팅)용. 도로 같은 면은 가장자리 띠만 새겨요 (제일 빠름). 겹친 줄무늬는 하나로 합치고 삐죽한 끝은 정리해요. DXF에만 적용돼요.', fill: '스캔 모드용. 도로 같은 면을 통째로 파요 (오래 걸려요). 겹친 줄무늬는 하나로 합치고 삐죽한 끝은 정리해요. DXF에만 적용돼요.' };
function syncEngUI() {
  const m = S.engMode;
  document.querySelectorAll('#engSeg button').forEach(b => { const on = b.dataset.v === m; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); });
  const h = $('engHint'); if (h) h.textContent = ENG_HINT[m];
  const w = $('engW'); if (w) { w.value = S.engW; w.disabled = S.engMode === 'line'; }
}
document.querySelectorAll('#engSeg button').forEach(b => { b.onclick = () => { S.engMode = b.dataset.v; S.engSolid = S.engMode !== 'line'; fabStore.set('smm_engmode', S.engMode); syncEngUI(); toast(S.engMode === 'line' ? '각인을 선으로 내보내요.' : S.engMode === 'outline' ? '각인을 스캔용 테두리로 내보내요.' : '각인을 스캔용 면으로 내보내요.', 'ok'); }; });
{ const w = $('engW'); if (w) w.onchange = () => { S.engW = Math.min(1, Math.max(.1, +w.value || .3)); fabStore.set('smm_engw', S.engW); syncEngUI(); }; }
setTimeout(syncEngUI, 0);
/* 레이저커팅기 세팅: 영남대 = 파란 레이어 스캔 고정 → 각인을 스캔용으로, 시간도 그 기준으로 */
S.laserPreset = fabStore.get('smm_laserpreset', 'none'); if (!LASER_PRESETS[S.laserPreset]) S.laserPreset = 'none';
S.laserBlank = fabStore.get('smm_laserblank', '1') !== '0';
function syncLaserUI() {
  const sel = $('laserPreset'), P = LASER_PRESETS[S.laserPreset];
  if (sel) sel.value = S.laserPreset;
  const h = $('laserHint'); if (h) h.innerHTML = P.hint || '각인은 선으로 내보내요. 레이저 프로그램에서 파란 레이어를 직접 설정해 쓰세요.';
  const b = $('laserBlank'); if (b) { b.checked = S.laserBlank; b.closest('label').style.display = P.scanSpeed ? '' : 'none'; }
}
if ($('laserPreset')) $('laserPreset').onchange = e => {
  S.laserPreset = e.target.value; fabStore.set('smm_laserpreset', S.laserPreset);
  if (LASER_PRESETS[S.laserPreset].scanSpeed && S.engMode === 'line') { S.engMode = 'outline'; S.engSolid = true; fabStore.set('smm_engmode', 'outline'); syncEngUI(); }
  syncLaserUI(); S.model && fillSheetTimes(S.model);
  toast(S.laserPreset === 'yu' ? '영남대 레이저커팅기 세팅이에요. 각인을 스캔용 테두리로 내보내요.' : '직접 설정으로 바꿨어요.', 'ok');
};
if ($('laserBlank')) $('laserBlank').onchange = e => { S.laserBlank = e.target.checked; fabStore.set('smm_laserblank', S.laserBlank ? '1' : '0'); S.model && fillSheetTimes(S.model); };
if ($('speed')) $('speed').addEventListener('change', () => S.model && fillSheetTimes(S.model));
document.querySelectorAll('#engSeg button').forEach(b => b.addEventListener('click', () => setTimeout(() => S.model && fillSheetTimes(S.model), 0)));
setTimeout(syncLaserUI, 0);
setTimeout(syncStampUI, 0);   // 켜면 스케일 글자를 각인(파랑) 대신 컷(빨강, CUT 레이어)으로 내보냄
const stampTxt = () => 'SCALE 1:' + settings().scale;
const stampBox = (sh, txt) => { const st = sh.stamp, w = strokeWidth(txt, st.h); return { w, x0: st.x - 1.5, y0: st.y - st.h - 1.5, bw: w + 3, bh: st.h + 3 }; };
function stampOcc(sheet, W, H, c) {
  const gw = Math.ceil(W / c), gh = Math.ceil(H / c), key = sheet.items.length + ':' + W + 'x' + H + ':' + (sheet.trim ? sheet.trim.cut : '');
  if (sheet._occ && sheet._occ.key === key) return sheet._occ;
  const occ = new Uint8Array(gw * gh);
  for (const e of sheet.items) { const T = xfItem(e); const m = rasterPolys(e.it.polys.map(p => [p[0].map(T)]), c, gw, gh, true); for (let i = 0; i < m.length; i++) if (m[i]) occ[i] = 1; } // 바깥선만: 구멍 안은 떨어져 나가니까 쓰지 않음
  if (sheet.trim) { const t = sheet.trim, x = t.axis === 'x' ? t.cut : 0, y = t.axis === 'y' ? t.cut : 0; for (let j = Math.floor(y / c); j < Math.min(gh, Math.ceil((y + t.h) / c)); j++) for (let i = Math.floor(x / c); i < Math.min(gw, Math.ceil((x + t.w) / c)); i++) occ[j * gw + i] = 1; }
  const sat = new Int32Array((gw + 1) * (gh + 1));
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) sat[(j + 1) * (gw + 1) + i + 1] = occ[j * gw + i] + sat[j * (gw + 1) + i + 1] + sat[(j + 1) * (gw + 1) + i] - sat[j * (gw + 1) + i];
  return (sheet._occ = { key, gw, gh, c, sat });
}
function stampFind(sheet, W, H, txt) {
  const o = stampOcc(sheet, W, H, 2.5), { gw, gh, c, sat } = o, free = (i0, j0, i1, j1) => sat[j1 * (gw + 1) + i1] - sat[j0 * (gw + 1) + i1] - sat[j1 * (gw + 1) + i0] + sat[j0 * (gw + 1) + i0] === 0;
  let fallback = null;
  for (const h of [7, 6, 5, 4.2, 3.4, 2.8]) {
    const w = strokeWidth(txt, h), pad = 2, bw = w + 2 * pad, bh = h + 2 * pad, wi = Math.ceil(bw / c), hi = Math.ceil(bh / c); let best = null;
    for (let j = 1; j + hi <= gh - 1; j++) for (let i = 1; i + wi <= gw - 1; i++) {
      if (!free(i, j, i + wi, j + hi)) continue;
      const x = i * c, y = j * c, dBR = Math.hypot(W - (x + bw), H - (y + bh)) - 3, dBL = Math.hypot(x, H - (y + bh)), cost = Math.min(dBR, dBL);
      if (!best || cost < best.cost) best = { cost, x: x + pad, y: y + pad + h, h };
    }
    if (best) { if (best.cost <= 45) return best; if (!fallback) fallback = best; }
  }
  return fallback;
}
function ensureStamp(sheet, W, H) {
  const txt = stampTxt(); if (sheet.stamp && !sheet.stamp.auto) return sheet.stamp;
  if (sheet.stamp && sheet.stamp.txt === txt && sheet.stamp.W === W) return sheet.stamp;
  const f = stampFind(sheet, W, H, txt), off = sheet.stamp ? sheet.stamp.off : false;
  sheet.stamp = f ? { x: f.x, y: f.y, h: f.h, auto: true, txt, W, off } : { x: 4, y: H - 4, h: 3, auto: true, txt, W, off: off, none: true };
  return sheet.stamp;
}
const stampPathsOf = (sh, W, H) => { const st = sh.stamp, txt = stampTxt(), w = strokeWidth(txt, st.h);
  const x = Math.max(2, Math.min(W - 2 - w, st.x)), y = Math.max(st.h + 2, Math.min(H - 2, st.y)); return strokeText(txt, x, y, st.h, S.stampCut); };
const pathStr = ls => ls.map(l => 'M' + l.map(p => p[0].toFixed(2) + ' ' + p[1].toFixed(2)).join('L')).join('');
function stampInner(sh, W, H, forScreen) {
  const st = sh.stamp, txt = stampTxt(), d = pathStr(stampPathsOf(sh, W, H));
  if (!forScreen) return `<path d="${d}"/>`;
  const b = stampBox(sh, txt), r = Math.max(1.8, st.h * .38);
  return `<rect class="sthit" x="${b.x0}" y="${b.y0}" width="${b.bw}" height="${b.bh}" rx="2" fill="rgba(122,162,255,.12)" stroke="#7aa2ff" stroke-width="1" stroke-dasharray="3 2" vector-effect="non-scaling-stroke"/>` +
    `<path d="${d}" fill="none" stroke="${S.stampCut ? '#ff0000' : '#0000ff'}" stroke-width="1.1" stroke-linecap="round" vector-effect="non-scaling-stroke" pointer-events="none"/>` +
    `<circle class="stres" cx="${b.x0 + b.bw}" cy="${b.y0 + b.bh}" r="${r}" fill="#fff" stroke="#0000ff" stroke-width="1.2" vector-effect="non-scaling-stroke"><title>끌어서 크기 바꾸기 (휠도 돼요)</title></circle>` +
    `<g class="stdel"><circle cx="${b.x0 + b.bw}" cy="${b.y0}" r="${r}" fill="#fff" stroke="#c0392b" stroke-width="1.2" vector-effect="non-scaling-stroke"><title>이 판에서 빼기</title></circle><path d="M${b.x0 + b.bw - r * .45} ${b.y0 - r * .45}l${r * .9} ${r * .9}M${b.x0 + b.bw + r * .45} ${b.y0 - r * .45}l${-r * .9} ${r * .9}" stroke="#c0392b" stroke-width="1.2" vector-effect="non-scaling-stroke"/></g>`;
}
function stampGhost(W, H) { const fs = Math.max(5, W / 28); return `<g class="stghost"><text x="${W - 4}" y="${H - 4}" text-anchor="end" font-size="${fs}" font-weight="700" fill="#2f5bd8" opacity=".55" font-family="Inter,sans-serif" style="cursor:pointer">+ SCALE</text></g>`; }
{ const og = sheetSVG; sheetSVG = function (sheet, W, H, forScreen, kerf) {
    let svg = og.apply(this, arguments); if (!S.stampOn || sheet.group === 'tpl') return svg;
    const sh = ensureStamp(sheet, W, H), i = S.model.laser.sheets.indexOf(sheet);
    if (sh.none) return svg;
    if (sh.off) return forScreen && i >= 0 ? svg.replace(/<\/svg>$/, `<g class="stamp off" data-st="${i}">${stampGhost(W, H)}</g></svg>`) : svg;
    const g = forScreen ? `<g class="stamp" data-st="${i}">${stampInner(sheet, W, H, true)}</g>` : `<g id="${S.stampCut ? '5_scale_cut' : '5_scale_stamp'}" fill="none" stroke="${S.stampCut ? '#ff0000' : '#0000ff'}" stroke-width="0.1" stroke-linecap="round">${stampInner(sheet, W, H, false)}</g>`;
    return svg.replace(/<\/svg>$/, g + '</svg>');
  }; }
{ const og = dxfSheet; dxfSheet = function (out, sheet, ox, oy, W, H, kerf, outline) {
    og.apply(this, arguments); if (!S.stampOn) return; const sh = ensureStamp(sheet, W, H); if (sh.none || sh.off) return;
    const sl = stampPathsOf(sheet, W, H), sw = S.engSolid && !S.stampCut ? thickenToRings(sl, Math.min(Math.max(.1, +S.engW || .3), .25), null) : null;
    if (sw) for (const r of sw) dxfPoly(out, 'ENGRAVE', r, true, ox, oy, H);
    else for (const l of sl) dxfPoly(out, S.stampCut ? 'CUT' : 'ENGRAVE', l, false, ox, oy, H);
  }; }
function bindStamps() {
  const box = document.getElementById('laserOut') || document.body;
  S.stampRefresh = () => { document.querySelectorAll('.sheet svg').forEach(s => { s.querySelectorAll('g.stamp').forEach(g => g.remove()); }); S.stampOn && wire(); };
  const lg = document.querySelector('.legend');
  if (lg && !lg.querySelector('#stampOn')) { const lb = document.createElement('label'); lb.className = 'stampTg'; lb.innerHTML = `<input type="checkbox" id="stampOn"><span>판에 스케일 각인 <b>SCALE 1:${settings().scale}</b></span>`; lg.appendChild(lb); const cb = lb.querySelector('input'); cb.checked = S.stampOn;
    cb.onchange = () => { S.stampOn = cb.checked; fabStore.set('smm_stamp', S.stampOn ? '1' : '0'); document.querySelectorAll('.sheet svg').forEach(s => { s.querySelectorAll('g.stamp').forEach(g => g.remove()); }); S.stampOn && wire(); syncStampUI(); toast(S.stampOn ? '판마다 빈 곳에 스케일을 새겨요. 끌어서 옮기고 모서리 점으로 키워요.' : '스케일 각인을 뺐어요.', 'ok'); }; }
  if (lg && !lg.querySelector('#stampCut')) { const lb = document.createElement('label'); lb.className = 'stampTg'; lb.title = '스케일 글자를 새기지 않고 빨간 컷 선으로 뽑아요 (DXF는 CUT 레이어)'; lb.innerHTML = '<input type="checkbox" id="stampCut"><span>스케일을 <b>컷</b>으로</span>'; lg.appendChild(lb); const cb = lb.querySelector('input'); cb.checked = S.stampCut;
    cb.onchange = () => { S.stampCut = cb.checked; fabStore.set('smm_stampcut', S.stampCut ? '1' : '0'); document.querySelectorAll('.sheet svg').forEach(s => { s.querySelectorAll('g.stamp').forEach(g => g.remove()); }); S.stampOn && wire(); syncStampUI(); toast(S.stampCut ? '스케일 글자를 컷(빨강)으로 뽑아요. 글자 선을 따라 잘려요.' : '스케일 글자를 각인(파랑)으로 되돌렸어요.', 'ok'); }; }
  function wire() {
    document.querySelectorAll('.sheet svg').forEach(svg => {
      if (svg.querySelector('g.stamp')) return; const card = svg.closest('.sheet'); if (!card) return;
      const idx = [...document.querySelectorAll('.sheet')].filter(c => c.querySelector('svg') && !c.closest('.tpl')).indexOf(card); const sh = S.model.laser.sheets[idx]; if (!sh) return;
      const W = sh.bw || settings().bedW, H = sh.bh || settings().bedH, ens = ensureStamp(sh, W, H); if (ens.none) return;
      svg.insertAdjacentHTML('beforeend', ens.off ? `<g class="stamp off" data-st="${idx}">${stampGhost(W, H)}</g>` : `<g class="stamp" data-st="${idx}">${stampInner(sh, W, H, true)}</g>`); hook(svg, svg.querySelector('g.stamp'), sh, W, H);
    });
  }
  function hook(svg, g, sh, W, H) {
    const pt = e => { const p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; return p.matrixTransform(svg.getScreenCTM().inverse()); };
    const redraw = () => { g.innerHTML = stampInner(sh, W, H, true); };
    if (g.classList.contains('off')) { g.onclick = () => { sh.stamp.off = false; sh.stamp.auto = true; sh.stamp.txt = ''; ensureStamp(sh, W, H); const n = g.cloneNode(false); n.className.baseVal = 'stamp'; g.replaceWith(n); n.innerHTML = stampInner(sh, W, H, true); hook(svg, n, sh, W, H); }; return; }
    const off = () => { sh.stamp.off = true; g.className.baseVal = 'stamp off'; g.innerHTML = stampGhost(W, H); hook(svg, g, sh, W, H); };
    g.addEventListener('pointerdown', e => {
      const t = e.target; if (t.closest && t.closest('.stdel')) { e.preventDefault(); e.stopPropagation(); return off(); }
      if (!(t.classList.contains('sthit') || t.classList.contains('stres'))) return; e.preventDefault(); e.stopPropagation(); g.setPointerCapture && g.setPointerCapture(e.pointerId);
      const st = sh.stamp, p0 = pt(e), x0 = st.x, y0 = st.y, h0 = st.h, w0 = strokeWidth(stampTxt(), h0), resize = t.classList.contains('stres'); st.auto = false;
      const mv = ev => { const p = pt(ev);
        if (resize) { const nw = Math.max(8, p.x - st.x), k = nw / Math.max(1, w0); st.h = Math.max(2, Math.min(40, h0 * k)); }
        else { st.x = Math.max(2, Math.min(W - 2 - strokeWidth(stampTxt(), st.h), x0 + p.x - p0.x)); st.y = Math.max(st.h + 2, Math.min(H - 2, y0 + p.y - p0.y)); }
        redraw(); };
      const up = () => { g.removeEventListener('pointermove', mv); g.removeEventListener('pointerup', up); g.removeEventListener('pointercancel', up); };
      g.addEventListener('pointermove', mv); g.addEventListener('pointerup', up); g.addEventListener('pointercancel', up);
    });
    g.addEventListener('wheel', e => { if (!e.target.classList.contains('sthit')) return; e.preventDefault(); const st = sh.stamp; st.auto = false; st.h = Math.max(2, Math.min(40, st.h * (e.deltaY < 0 ? 1.1 : .91))); redraw(); }, { passive: false });
    g.addEventListener('dblclick', e => { if (e.target.classList.contains('sthit')) off(); });
  }
  document.querySelectorAll('.sheet svg g.stamp').forEach(g => { const svg = g.ownerSVGElement, idx = +g.dataset.st, sh = S.model.laser.sheets[idx]; if (sh) hook(svg, g, sh, sh.bw || settings().bedW, sh.bh || settings().bedH); });
}
{ const og = bindSiteExport; bindSiteExport = function (M) { const r = og.apply(this, arguments); try { bindStamps(); } catch (e) { console.error('stamp', e); } return r; }; }


/* ── 놓은 모델 X·Y·Z 회전 입력 ── */
{
  const ob3 = bindPlaced;
  bindPlaced = function (b) {
    ob3(b);
    if (!b.placed) return;
    const a = S.edit.add[+b.key.slice(1)]; if (!a || !$('scRX')) return;
    const D = Math.PI / 180, apply = () => { liveRebuild(); };
    const setAll = (rx, ry, rz) => { pushHist(); a.rx = rx; a.rot = ry; a.rz = rz; apply(); };
    $('scRX').onchange = () => setAll(+$('scRX').value * D, a.rot || 0, a.rz || 0);
    $('scRY').onchange = () => setAll(a.rx || 0, +$('scRY').value * D, a.rz || 0);
    $('scRZ').onchange = () => setAll(a.rx || 0, a.rot || 0, +$('scRZ').value * D);
    document.querySelectorAll('[data-rax]').forEach(btn => btn.onclick = () => {
      const t = btn.dataset.rax, q = Math.PI / 2;
      if (t === 'x') setAll((a.rx || 0) + q, a.rot || 0, a.rz || 0);
      else if (t === 'y') setAll(a.rx || 0, (a.rot || 0) + q, a.rz || 0);
      else if (t === 'z') setAll(a.rx || 0, a.rot || 0, (a.rz || 0) + q);
      else setAll(0, a.rot || 0, 0);
    });
  };
}

/* ── 판 카드: 스케일 각인 삭제/복원 버튼 + 크게 보기 ── */
(function sheetExtras() {
  const cards = () => [...document.querySelectorAll('#sheets .sheet')].filter(c => c.querySelector('svg') && !c.closest('.tpl'));
  const stampG = card => card.querySelector('svg g.stamp');
  const label = (btn, card) => { const g = stampG(card); btn.textContent = !g ? '' : g.classList.contains('off') ? '스케일 각인 넣기' : '스케일 각인 삭제'; btn.hidden = !g; };
  let ov = null, cur = 0;
  let moved = null;   // 크게 볼 땐 진짜 판 그림을 옮겨 와서(복사 아님) 스케일 각인을 그대로 끌고·키우고·지울 수 있게 함
  function giveBack() { if (moved) { const { svg, ph, style } = moved; svg.style.cssText = style || ''; svg.style.cursor = 'zoom-in'; if (ph.parentNode) ph.parentNode.replaceChild(svg, ph); moved = null; } }
  function closeBig() { if (ov) { giveBack(); document.querySelectorAll('#sheets .sx-stamp').forEach((b, i) => { const c = cards()[i]; c && label(b, c); }); ov.remove(); ov = null; document.removeEventListener('keydown', onKey, true); } }
  function onKey(e) { if (!ov) return; if (e.key === 'Escape') { e.stopPropagation(); closeBig(); } else if (e.key === 'ArrowRight') { e.stopPropagation(); openBig(cur + 1); } else if (e.key === 'ArrowLeft') { e.stopPropagation(); openBig(cur - 1); } }
  function openBig(i) {
    closeBig();
    const cs = cards(); if (!cs.length) return; cur = (i + cs.length) % cs.length;
    const card = cs[cur], svg = card.querySelector('svg'); if (!svg) return;
    closeBig();
    ov = document.createElement('div'); ov.className = 'sheetbig';
    const title = card.querySelector('.head b') ? card.querySelector('.head b').textContent : '판 ' + (cur + 1), use = card.querySelector('.head .use') ? card.querySelector('.head .use').textContent : '';
    ov.innerHTML = `<div class="sb-bar"><b>${title}</b><span>${use ? '사용률 ' + use + ' · ' : ''}${cur + 1} / ${cs.length}</span><div class="sb-btns"><button data-a="prev" title="이전 판 (←)">‹</button><button data-a="next" title="다음 판 (→)">›</button><button data-a="stamp" class="sb-st"></button><button data-a="fit">맞춤</button><button data-a="one">100%</button><button data-a="x" aria-label="닫기">✕</button></div></div><div class="sb-view"></div><div class="sb-hint">휠로 확대·축소 · 끌어서 이동 · 파란 스케일 글씨는 끌어서 옮기고, 모서리로 크기 조절, ✕로 지우기 · ← → 다른 판 · Esc 닫기</div>`;
    const view = ov.querySelector('.sb-view'), cl = svg, ph = document.createComment('sheet'); moved = { svg, ph, style: svg.getAttribute('style') };
    svg.parentNode.replaceChild(ph, svg); view.appendChild(cl);
    const vb = (svg.getAttribute('viewBox') || '0 0 600 400').split(/[\s,]+/).map(Number), ar = vb[2] / vb[3];
    let k = 1, x = 0, y = 0;
    const fit = () => { const r = view.getBoundingClientRect(), w = Math.min(r.width - 24, (r.height - 24) * ar); k = 1; x = (r.width - w) / 2; y = (r.height - w / ar) / 2; cl.style.width = w + 'px'; cl.style.height = w / ar + 'px'; apply(); };
    const apply = () => { cl.style.transform = `translate(${x}px,${y}px) scale(${k})`; };
    cl.style.cssText = ';position:absolute;left:0;top:0;transform-origin:0 0;background:#fff;box-shadow:0 8px 40px rgba(0,0,0,.45);border-radius:4px;max-width:none';
    document.body.appendChild(ov); fit();
    const sbb = ov.querySelector('.sb-st'), stLab = () => { const g = svg.querySelector('g.stamp'); sbb.hidden = !g; sbb.textContent = g && g.classList.contains('off') ? '스케일 각인 넣기' : '스케일 각인 삭제'; };
    const stTog = () => { const g = svg.querySelector('g.stamp'); if (!g) return; window.__sxBusy = true; setTimeout(() => { window.__sxBusy = false; }, 150); if (g.classList.contains('off')) g.dispatchEvent(new MouseEvent('click', { bubbles: true })); else { const h = g.querySelector('.sthit'); h && h.dispatchEvent(new MouseEvent('dblclick', { bubbles: true })); } setTimeout(stLab, 0); };
    stLab(); ov.addEventListener('pointerup', () => setTimeout(stLab, 30));
    view.addEventListener('wheel', e => { if (e.target.classList && e.target.classList.contains('sthit')) return; e.preventDefault(); const r = view.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top, f = e.deltaY < 0 ? 1.15 : 1 / 1.15, nk = Math.max(.3, Math.min(30, k * f)), q = nk / k; x = mx - (mx - x) * q; y = my - (my - y) * q; k = nk; apply(); }, { passive: false });
    let drag = null; view.addEventListener('pointerdown', e => { if (e.target.closest && e.target.closest('g.stamp')) return; drag = [e.clientX, e.clientY, x, y]; view.setPointerCapture(e.pointerId); view.style.cursor = 'grabbing'; });
    view.addEventListener('pointermove', e => { if (!drag) return; x = drag[2] + e.clientX - drag[0]; y = drag[3] + e.clientY - drag[1]; apply(); });
    const end = () => { drag = null; view.style.cursor = 'grab'; }; view.addEventListener('pointerup', end); view.addEventListener('pointercancel', end);
    view.addEventListener('dblclick', fit);
    ov.addEventListener('click', e => { const a = e.target.dataset && e.target.dataset.a; if (a === 'x') closeBig(); else if (a === 'prev') openBig(cur - 1); else if (a === 'next') openBig(cur + 1); else if (a === 'stamp') { stTog(); } else if (a === 'fit') fit(); else if (a === 'one') { const r = view.getBoundingClientRect(); k = 1; const w = parseFloat(cl.style.width); x = (r.width - w) / 2; y = (r.height - parseFloat(cl.style.height)) / 2; apply(); } });
    document.addEventListener('keydown', onKey, true);
  }
  function wire() {
    cards().forEach((card, i) => {
      const sp = card.querySelector('.head span'); if (!sp || sp.querySelector('.sx-big')) return;
      const big = document.createElement('button'); big.className = 'sx-big'; big.textContent = '크게 보기'; big.onclick = () => openBig(i);
      const st = document.createElement('button'); st.className = 'sx-stamp'; st.onclick = () => {
        const g = stampG(card); if (!g) return; window.__sxBusy = true; setTimeout(() => { window.__sxBusy = false; }, 150);
        if (g.classList.contains('off')) g.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        else { const h = g.querySelector('.sthit'); h && h.dispatchEvent(new MouseEvent('dblclick', { bubbles: true })); }
        setTimeout(() => label(st, card), 0);
      };
      sp.prepend(big, ' ', st); label(st, card);
      const svg = card.querySelector('svg'); if (svg) { svg.style.cursor = 'zoom-in'; svg.addEventListener('dblclick', e => { if (!e.target.isConnected || (e.target.closest && e.target.closest('g.stamp')) || window.__sxBusy) return; openBig(i); }); }
    });
  }
  const og = bindSiteExport; bindSiteExport = function (M) { const r = og.apply(this, arguments); try { setTimeout(wire, 0); } catch (e) { console.error('sheetExtras', e); } return r; };
  const cb = document.addEventListener; document.addEventListener('change', e => { if (e.target && e.target.id === 'stampOn') setTimeout(() => cards().forEach(c => { const b = c.querySelector('.sx-stamp'); if (b) label(b, c); }), 50); });
})();

/* v3.2 현재 스케일 칸을 직접 적어서 바꾸기 (하단 계산 카드의 1 : ○○○) */
(function scaleEdit() {
  const box = $('calc'); if (!box) return;
  const commit = inp => {
    const n = Math.round(+String(inp.value).replace(/[^0-9.]/g, ''));
    const cur = settings().scale;
    if (!(n >= 5)) { toast('축척은 5 이상의 숫자로 적어 주세요. 예: 1500', 'warn'); inp.value = cur.toLocaleString(); return; }
    const v = Math.min(n, 50000);
    if (v !== n) toast('축척은 최대 1:50,000까지예요.', 'warn');
    if (v === cur) { inp.value = cur.toLocaleString(); return; }
    setScaleTo(v);
    if (S.data) liveRebuild(true, 0);
    inp.blur(); updateCalc();
  };
  box.addEventListener('keydown', e => { if (e.target.id !== 'sclIn') return; if (e.key === 'Enter') { e.preventDefault(); commit(e.target); } else if (e.key === 'Escape') { e.target.value = settings().scale.toLocaleString(); e.target.blur(); } e.stopPropagation(); });
  box.addEventListener('focusin', e => { if (e.target.id === 'sclIn') e.target.value = String(settings().scale), e.target.select(); });
  box.addEventListener('focusout', e => { if (e.target.id === 'sclIn') commit(e.target); });
})();

/* v3.2 제작 파일에서 판마다 크기 바꾸기: 대지 판 머리의 크기 태그를 누르면 창이 열려요
   범위 = 이 판만 / 이 판부터 끝까지 / 앞의 판 전부. 바꾸면 조각을 새 판 크기에 맞춰 다시 배치해요(매스 판은 그대로). */
// 새로고침해도 유지: 같은 작업판일 때만 씀 (작업판이 바뀌었으면 무시)
function setSheetBeds(v) { S.sheetBeds = v && v.length ? v : null; S.sheetBedsG = $('bed').value; fabStore.set('smm_sheetbeds', S.sheetBeds ? JSON.stringify({ g: S.sheetBedsG, p: S.sheetBeds }) : ''); }
try { const j = JSON.parse(fabStore.get('smm_sheetbeds', '') || 'null'); if (j && j.g === $('bed').value && Array.isArray(j.p) && j.p.length) { S.sheetBeds = j.p; S.sheetBedsG = j.g; } } catch (e) { }
S.sheetBeds = S.sheetBeds || null;
$('bed') && $('bed').addEventListener('change', () => { if (S.sheetBeds && S.sheetBedsG !== $('bed').value) setSheetBeds(null); });   // 작업판을 새로 고르면 판마다 다르게 쓰던 설정은 처음으로
let bedPickScope = 'one';
/* v3.4 선택한 판만 새 크기로 다시 배치 — 다른 판은 그대로 둠.
   그 판 조각이 새 크기 한 장에 다 들어가면 그대로 적용, 안 들어가면 같은 비율로 판을 조금씩 키워서 다 들어가는 가장 작은 크기로 적용해요. */
async function retargetSheets(M, idxs, v) {
  const L = M.laser, st = M.st; if (!L || L.pending || L.running) return;
  const [w0, h0] = v.split('x').map(Number), grown = [];
  const fitOne = async (its, W, H, tries) => { its.forEach(it => { it.oversize = false; }); const r = await nestBest(its, W, H, L.margin, st.gap, null, tries, true); return r.length === 1 && !r[0].items.some(e => e.it.oversize) ? r[0] : null; };
  const out = L.tSheets.slice(); let failed = 0;
  for (const gi of idxs) {
    const old = L.tSheets[gi]; if (!old) continue;
    const its = old.items.map(e => e.it);
    let W = w0, H = h0, ns = await fitOne(its, W, H, 2);
    for (let k = 1.05; !ns && k <= 4; k += 0.05) { W = Math.min(3000, Math.round(w0 * k / 10) * 10); H = Math.min(3000, Math.round(h0 * k / 10) * 10); ns = await fitOne(its, W, H, 1); await new Promise(r => setTimeout(r)); }
    if (!ns) { failed++; its.forEach(it => { it.oversize = false; }); continue; }
    dropGrid([ns]); Object.assign(ns, { group: 'terrain', mat: st.matName, t: st.t, bw: W, bh: H });
    if (W !== w0 || H !== h0) grown.push(`${gi + 1}번 ${W}×${H}`);
    out[gi] = ns;
  }
  Object.assign(L, { tSheets: out, sheets: [...out, ...L.mSheets] });
  const glob = st.bedW + 'x' + st.bedH, plan = out.map(x => bedKey(st, x));
  setSheetBeds(plan.every(x => x === glob) ? null : plan);
  renderSheets(M); if (typeof syncProxies === 'function') syncProxies();
  if (failed) toast('조각이 너무 커서 ' + failed + '장은 크기를 못 바꿨어요.', 'warn');
  else if (grown.length) toast('조각이 안 들어가서 판을 키웠어요 → ' + grown.join(', '), 'ok');
  else toast('새 판 크기에 맞게 다시 배치했어요.', 'ok');
}
function repackTerrain(M, beds) {
  const L = M.laser; if (!L || L.pending) return;
  setSheetBeds(beds);
  L.reuse = { m: L.mSheets }; L.reuseTpl = M.templates;
  L.pending = true;
  fabRunVisible(M);
}
function bindBedPick(M) {
  const L = M.laser, st = M.st, glob = st.bedW + 'x' + st.bedH;
  const pop = document.getElementById('bedPop') || Object.assign(document.createElement('div'), { id: 'bedPop', className: 'bedpop' });
  if (!pop.parentNode) document.body.appendChild(pop);
  pop.hidden = true;
  const close = () => { pop.hidden = true; };
  if (!bindBedPick.once) { bindBedPick.once = 1; document.addEventListener('pointerdown', e => { if (!pop.hidden && !pop.contains(e.target) && !e.target.closest('[data-bedpick]')) pop.hidden = true; }); document.addEventListener('keydown', e => { if (e.key === 'Escape') pop.hidden = true; }); }
  const SIZES = [...new Set([...document.querySelectorAll('#bed option')].map(o => o.value).concat(['400x300', '600x400', '900x600', '1200x900']))];
  document.querySelectorAll('#sheets button[data-bedpick]').forEach(btn => btn.onclick = () => {
    const gi = +btn.dataset.bedpick, cur = bedKey(st, L.tSheets[gi]), n = L.tSheets.length;
    pop.innerHTML = `<div class="bp-h"><b>대지 ${gi + 1}번 판 크기</b><button class="bp-x" aria-label="닫기">×</button></div>
      <div class="bp-scope" role="radiogroup" aria-label="바꿀 범위">
        <button data-sc="one">이 판만</button><button data-sc="from">${gi + 1}번부터 끝까지</button>${gi > 0 ? `<button data-sc="upto">1~${gi + 1}번 모두</button>` : ''}</div>
      <div class="bp-chips">${[...new Set([...SIZES, cur])].map(v => `<button data-v="${v}" class="${v === cur ? 'on' : ''}">${v.replace('x', '×')}</button>`).join('')}</div>
      <div class="bp-cus"><input type="number" class="bpw" min="50" max="3000" placeholder="가로" aria-label="판 가로(mm)"><b>×</b><input type="number" class="bph" min="50" max="3000" placeholder="세로" aria-label="판 세로(mm)"><button class="bp-go">직접 적용</button></div>
      <div class="bp-f"><span>고른 판의 조각만 새 크기에 다시 배치 · 안 들어가면 판을 키워요 · 다른 판·매스는 그대로</span>${S.sheetBeds ? `<button class="bp-reset">모두 ${glob.replace('x', '×')}로</button>` : ''}</div>`;
    const sync = () => pop.querySelectorAll('.bp-scope button').forEach(b => b.classList.toggle('on', b.dataset.sc === bedPickScope));
    if (bedPickScope === 'upto' && gi === 0) bedPickScope = 'one'; sync();
    pop.querySelectorAll('.bp-scope button').forEach(b => b.onclick = () => { bedPickScope = b.dataset.sc; sync(); });
    const apply = v => {
      const [w, h] = v.split('x').map(Number); if (!(w >= 50 && h >= 50)) return toast('판 가로·세로를 50mm 이상으로 적어 주세요.', 'warn');
      const eff = L.tSheets.map(s => bedKey(st, s));
      if (bedPickScope === 'one') eff[gi] = v; else if (bedPickScope === 'from') for (let i = gi; i < n; i++) eff[i] = v; else for (let i = 0; i <= gi; i++) eff[i] = v;
      if (bedPickScope === 'one' && gi === n - 1) eff.push(glob);   // 마지막 판 하나만 바꿀 때: 뒤에 더 생기는 판은 작업판 크기
      const same = eff.every(x => x === glob);
      close(); toast(`대지 판 크기를 ${v.replace('x', '×')}로 바꿔 다시 배치하는 중…`, 'ok');
      const idxs = bedPickScope === 'one' ? [gi] : bedPickScope === 'from' ? Array.from({ length: n - gi }, (_, i) => gi + i) : Array.from({ length: gi + 1 }, (_, i) => i);
      retargetSheets(M, idxs, v);
    };
    pop.querySelectorAll('.bp-chips button').forEach(b => b.onclick = () => apply(b.dataset.v));
    pop.querySelector('.bp-go').onclick = () => { const w = Math.round(+pop.querySelector('.bpw').value), h = Math.round(+pop.querySelector('.bph').value); apply(`${w}x${h}`); };
    pop.querySelector('.bp-x').onclick = close;
    const rs = pop.querySelector('.bp-reset'); if (rs) rs.onclick = () => { close(); toast(`모든 판을 ${glob.replace('x', '×')}로 되돌려요.`, 'ok'); repackTerrain(M, null); };
    pop.hidden = false;
    const r = btn.getBoundingClientRect(), pw = pop.offsetWidth, ph = pop.offsetHeight;
    pop.style.left = Math.max(8, Math.min(innerWidth - pw - 8, r.left)) + 'px';
    pop.style.top = (r.bottom + 6 + ph > innerHeight ? Math.max(8, r.top - ph - 6) : r.bottom + 6) + 'px';
  });
}


/* =====================================================================
   v3.5 조립 가이드: 커팅이 끝난 뒤 → 조각 정리 → 쌓기 → 매스 끼우기 → 마무리를 순서대로 안내.
   이 모형의 실제 숫자(층·판·매스·재료·공차)를 넣어서, 새 탭에 열어 인쇄하거나 'PDF로 저장'해요.
   ===================================================================== */
function assemblyGuideHTML(M) {
  const L = M.laser, st = M.st, N = M.N, tS = L.tSheets, mS = L.mSheets, MS = L.MASS || { how: 'none', name: '' };
  const esc = x => String(x).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  const where = new Map();
  L.sheets.forEach((sh, i) => { if (sh.group === 'mass') return; sh.items.forEach(x => { const pr = x.it.parent || x.it; if (!where.has(pr)) where.set(pr, new Set()); where.get(pr).add(i + 1); }); });
  const sock = st.massFix === 'socket', hasMass = MS.how !== 'none' && M.bld.length > 0, tiles = [...new Set(L.pieces.map(q => q.tile).filter(Boolean))];
  const rows = [];
  for (let k = 0; k <= N; k++) {
    const ps = L.pieces.filter(q => q.layer === k); if (!ps.length) continue;
    const sheets = [...new Set(ps.flatMap(q => [...(where.get(q) || [])]))].sort((a, b) => a - b), bs = M.bld.filter(b => b.k === k);
    rows.push({ no: k + 1, n: ps.length, split: ps.some(q => q.split), sheets, bs, tiles: [...new Set(ps.map(q => q.tile).filter(Boolean))] });
  }
  const total = rows.reduce((a, r) => a + r.n, 0), H = ((N + 1) * st.t).toFixed(0), day = new Date().toLocaleDateString('ko-KR');
  const steps = [
    ['준비물', `<ul><li>잘라 낸 <b>대지 판 ${tS.length}장</b>${hasMass ? `, 매스 ${MS.name}` : ''}</li><li>목공풀(얇게 펴 바르는 용), 이쑤시개나 작은 붓</li><li>핀셋, 마스킹테이프, 사포(400~600방), 커터칼</li><li>납작한 책이나 판 + 무거운 것(누름용), 지우개(그을음 닦기)</li>${sock ? '<li>소켓에 끼우기 빡빡할 때를 대비한 사포 막대</li>' : ''}</ul>`],
    ['1 · 시험 컷 먼저', `<p>본 판을 자르기 전에 <b>남는 자투리로 시험 컷</b> 해서 출력 세기·속도를 맞춰요. 판이 휘면 초점이 어긋나니 모서리를 마스킹테이프나 핀으로 고정해요. 파일 안의 순서는 <b>각인 → 번호 → 안쪽 구멍 → 바깥선</b>이라 조각이 중간에 빠지지 않아요.</p>`],
    ['2 · 조각 정리 (제일 중요)', `<p>작은 조각은 큰 조각의 빈틈 안에 들어가 있어요. 판에서 떼면서 <b>새겨진 번호별로 바로 모아 두세요</b> — 봉투나 종이컵에 층 번호를 써 두면 잃어버리지 않아요. 그을음은 지우개나 마른 천으로 닦아요. 총 <b>${total}개</b> 조각이에요.${rows.some(r => r.split) ? ' 일부는 <b>네 쪽(ㄱ자)으로 나눠</b> 잘랐어요. 같은 번호끼리 맞추면 한 층이 돼요.' : ''}</p>${L.pieces.some(q => q.noLabel) ? '<p class="note">너무 작아서 번호를 못 새긴 조각이 있어요. 아래 쌓는 순서표의 판 번호를 보고 맞춰 주세요.</p>' : ''}`],
    ['3 · 쌓기', `<ol><li><b>1번(바닥판)</b>을 평평한 곳에 놓아요${tiles.length > 1 ? ` (모형이 ${tiles.join('·')} 구역으로 나뉘어 있어요 — 같은 층의 구역 조각을 이웃끼리 붙여 한 층으로 만들어요)` : ''}.</li><li>다음 번호 조각에 풀을 <b>얇고 고르게</b> 바르고, 아래 판에 새겨진 <b>위치선(각인)</b>에 맞춰 올려요. 풀이 삐져나오면 바로 닦아요.</li><li>5층마다 납작한 판으로 10분쯤 눌러 두면 휘지 않아요.</li><li>쌓다가 <b>가장자리 선이 맞는지</b> 자주 봐요. 한 층이 어긋나면 위로 갈수록 커져요.</li><li>마지막 층(${N + 1}번)까지 쌓으면 높이가 약 <b>${H}mm</b>예요.</li></ol>`],
    hasMass ? ['4 · 매스(건물) 올리기', sock ? `<p>건물 자리에는 구멍(<b>소켓, 공차 ${st.tol}mm</b>)이 뚫려 있고, 둘레에 번호가 새겨져 있어요. 매스에 적힌 번호와 같은 구멍에 <b>풀 없이 끼워요</b>. 판 한 장 두께(${st.t}mm)만큼 박혀서 고정돼요.</p><ul><li>빡빡하면 매스 바닥 옆면을 사포로 살짝 갈아요. 헐거우면 얇은 종이를 끼워요.</li><li>나중에 빼서 다른 안과 비교하려면 풀을 쓰지 마세요.</li></ul>` : `<p>건물 자리에는 테두리와 번호가 각인돼 있어요. 매스에 적힌 번호와 같은 자리에 <b>맞춰서 붙여요</b>(목공풀 또는 양면테이프).</p>`] : null,
    ['마무리', `<ul><li>옆면 계단이 거슬리면 <b>사포를 판에 수직으로</b> 가볍게 문질러요(층이 뭉개지지 않게).</li><li>도로 각인은 연필이나 마커로 따라 그으면 선명해져요.</li><li>마르면(1시간 이상) 들어 올리기 전에 가장자리를 한 번 더 확인해요.</li></ul>`],
    ['안 맞을 때', `<ul><li><b>층이 어긋남</b> → 가장자리부터 다시 맞추고, 풀이 마르기 전에 위치선을 확인해요.</li><li><b>조각이 모자람</b> → 순서표의 판 번호로 해당 판을 다시 확인(작은 조각은 큰 조각 구멍 안에 남아 있기도 해요).</li><li><b>판이 휨</b> → 누름 시간을 늘리고, 풀을 덜 발라요.</li>${sock ? '<li><b>소켓이 안 맞음</b> → 앱의 "끼움 공차"를 0.05~0.1mm씩 조절해 다시 자르거나 사포로 맞춰요.</li>' : ''}</ul>`],
  ].filter(Boolean);
  const stepHTML = steps.map(([t, b]) => `<section class="g-step"><h2>${t}</h2>${b}</section>`).join('');
  const table = `<table><tr><th>☐</th><th>순서</th><th>조각</th><th>판 번호</th><th>올라가는 매스</th></tr>${rows.map(r => `<tr><td>☐</td><td><b>${r.no}</b></td><td>${r.n}개${r.split ? ' <small>(네 쪽)</small>' : ''}${r.tiles.length ? ` <small>${r.tiles.join(' ')}</small>` : ''}</td><td>${r.sheets.join(', ')}</td><td>${r.bs.length ? r.bs.map(b => 'B' + b.n).join(' ') : '—'}</td></tr>`).join('')}</table>`;
  const thumbs = tS.map((sh, i) => `<figure><figcaption>대지 ${i + 1}</figcaption>${sheetSVG(sh, sh.bw || st.bedW, sh.bh || st.bedH, true)}</figure>`).join('') + mS.map((sh, i) => `<figure><figcaption>매스 ${i + 1}</figcaption>${sheetSVG(sh, sh.bw || st.bedW, sh.bh || st.bedH, true)}</figure>`).join('');
  return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>조립 가이드 · 1:${st.scale}</title><style>
  @page{size:A4;margin:14mm}*{box-sizing:border-box}body{font:14px/1.65 "Pretendard","Malgun Gothic",system-ui,sans-serif;color:#1c1b19;margin:0;padding:24px;max-width:820px;margin-inline:auto}
  h1{font-size:28px;margin:0 0 4px;letter-spacing:-.03em}h2{font-size:18px;margin:0 0 8px;letter-spacing:-.02em}.sub{color:#6b6a66;margin:0 0 18px}
  .stats{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:14px 0 22px}.stats div{border:1px solid #d9d6cf;border-radius:10px;padding:8px 10px}.stats b{display:block;font-size:20px}.stats span{font-size:11.5px;color:#6b6a66}
  .g-step{border:1px solid #d9d6cf;border-radius:12px;padding:14px 18px;margin:0 0 12px;break-inside:avoid}.g-step ul,.g-step ol{margin:6px 0 0;padding-left:20px}.g-step li{margin:3px 0}.note{background:#fff6e5;border-radius:8px;padding:6px 10px}
  table{border-collapse:collapse;width:100%;font-size:13px}th,td{border:1px solid #d9d6cf;padding:5px 8px;text-align:left}th{background:#f3f1ec}tr{break-inside:avoid}
  .thumbs{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}.thumbs figure{margin:0;border:1px solid #d9d6cf;border-radius:8px;padding:6px;break-inside:avoid}.thumbs figcaption{font-weight:700;font-size:12px}.thumbs svg{width:100%;height:auto;display:block}.thumbs .stamp{display:none}
  .pr{position:sticky;top:0;background:#1c1b19;color:#fff;border:0;border-radius:999px;padding:10px 18px;font:700 14px inherit;cursor:pointer;margin-bottom:14px}@media print{.pr{display:none}body{padding:0}}
  </style></head><body><button class="pr" onclick="print()">🖨 인쇄 / PDF로 저장</button>
  <h1>대지 모형 조립 가이드</h1><p class="sub">1:${st.scale} · ${esc(st.matName)} ${st.t}mm · ${day}</p>
  <div class="stats"><div><b>${M.mw.toFixed(0)}×${M.mh.toFixed(0)}</b><span>모형 크기 mm</span></div><div><b>${N + 1}층</b><span>높이 약 ${H}mm</span></div><div><b>${tS.length}장</b><span>대지 판${mS.length ? ' + 매스 ' + mS.length + '장' : ''}</span></div><div><b>${hasMass ? M.bld.length + '동' : '—'}</b><span>${hasMass ? esc(MS.name) : '매스 없음'}</span></div></div>
  ${stepHTML}
  <section class="g-step"><h2>쌓는 순서표 <small style="font-weight:400;color:#6b6a66">쌓을 때마다 ☐에 표시하세요</small></h2>${table}</section>
  <section style="break-before:page"><h2>판 미리보기</h2><div class="thumbs">${thumbs}</div></section></body></html>`;
}
function openAssemblyGuide(M) {
  try {
    const html = assemblyGuideHTML(M), url = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' })), w = window.open(url, '_blank');
    if (!w) { download('assembly_guide_1-' + M.st.scale + '.html', html, 'text/html'); toast('팝업이 막혀서 파일로 내려받았어요. 열어서 인쇄하세요.', 'warn'); }
  } catch (e) { console.error('guide', e); toast('조립 가이드를 만들지 못했어요: ' + e.message, 'warn'); }
}
