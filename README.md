# 사이트 모형 메이커

지도에서 대상지를 고르면 **실물 모형 제작 파일**을 만들어 주는 웹 앱이에요. (Claude AI 수업 프로젝트 · 프로토타입)

**소개 페이지 → https://paik1434-cpu.github.io/site-model-maker/**  
**앱 바로 열기 → https://paik1434-cpu.github.io/site-model-maker/app.html**

## 할 수 있는 것
- **레이저 적층 모형**: MDF·보드를 등고선대로 자르는 SVG / DXF 파일
  - 축척·판 두께로 등고선 간격 자동 계산, 작업판 크기에 맞춰 조각 나누기
  - 윗층 위치선·건물·도로·층 번호 각인, 속 비우기, 커프(레이저 선 폭) 보정
  - 필요한 판 수, 커팅 길이·시간, 조립 순서표(CSV)
- **3D 프린트 모형**: 지형 + 건물 STL (따로 받기 가능)
- **3D 미리보기**: 조립 단계 보기, 분해 보기, 이미지 저장
- **사이트 데이터 뽑기**: Rhino·SketchUp·AutoCAD용 3D DXF(실제 크기 m, 등고선·지형·건물 매스·도로·필지), GeoJSON

## 데이터
| 항목 | 출처 |
|---|---|
| 지형 | AWS Terrain Tiles (SRTM 기반, 약 30m) |
| 건물·도로 (기본) | OpenStreetMap (키 필요 없음) |
| 건물 높이·도로 폭·지적도 (선택) | 브이월드(국토교통부) 2D 데이터 API — 인증키 필요 |

### 브이월드 인증키 쓰는 법
1. [vworld.kr](https://www.vworld.kr) 가입 → 오픈API → 인증키 발급 (2D 데이터 API 체크)
2. 서비스 URL에 앱을 여는 주소를 등록 (예: `https://paik1434-cpu.github.io` 또는 `http://localhost:8765`)
3. 앱 왼쪽 "데이터 출처"에서 브이월드를 고르고 키를 붙여넣기 — 키는 각자 브라우저에만 저장돼요

## 내 컴퓨터에서 실행
`index.html` 하나로 된 앱이라 아무 정적 웹서버로 열면 돼요. (예: VS Code Live Server)
