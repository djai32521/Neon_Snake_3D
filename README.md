# 🐍 네온 스네이크 3D (Neon Snake 3D)

> **Google AI Studio · Gemini API** + **Three.js**로 만든 무료 3D 스네이크 게임
> 빛나는 네온 아레나에서 **AI 봇 스네이크 3마리**와 2분 동안 생존 대결! 테마 한 줄을 적으면 **Gemini가 라이벌 봇의 성격(공격성·식탐·신중함)·도발 대사·아레나 장애물**을 설계하고, 경기가 끝나면 e스포츠 캐스터처럼 해설합니다.

**🔗 바로 플레이:** https://djai32521.github.io/Neon_Snake_3D/
**🧪 데모 모드(API 키 없이 모든 기능):** https://djai32521.github.io/Neon_Snake_3D/?demo

![네온 스네이크 3D 화면](docs/game_ko.png)

## 주요 기능

| 기능 | 설명 |
|---|---|
| 🌌 3D 네온 아레나 | Three.js 인스턴싱으로 몸통 마디 렌더링, 발광 재질·그리드·파티클 폭발 |
| 🤖 AI 봇 3마리 | 브라우저에서 도는 봇 두뇌: 빈 공간 탐색(flood fill), 먹이 거리, 상대 머리 앞 차단 각을 성격 가중치로 합산 |
| ✨ Gemini 라이벌 설계 | 테마 → 구조화 출력(JSON)으로 봇 3마리(이름·색·성격 수치·스타일·킬/탈락 대사) + 40×40 아레나 장애물 |
| 🎙️ Gemini 경기 해설 | 순위·킬·사망·최대 길이를 보고 명장면과 다음 경기 전술 팁 |
| ⚡👻 아이템 | 부스트(가속), 유령(5초간 몸통 통과) |
| 🎥 카메라 2종 | 뒤따라가는 추적 시점 / 위에서 내려다보는 전체 시점 (`V`) |
| 🗺️ 미니맵·킬 피드 | 실시간 순위표, 킬 로그와 봇 대사 |
| 📱 모바일 | 화면 아래 좌·우 회전 버튼 |
| 🌐 한국어 / English | 기본 한국어, 상단 버튼으로 전환 (`?lang=en`) |

## 사용 방법

1. 키 없이도 **기본 라이벌 3마리**와 바로 플레이할 수 있습니다.
2. AI 기능을 쓰려면 [Google AI Studio](https://aistudio.google.com/apikey)에서 **Get API key → Create API key**로 무료 키를 발급합니다.
3. 오른쪽 위 **API 키** 버튼에 붙여넣고 모델을 고른 뒤 저장합니다. (기본 모델: `gemini-4-neon` · 최고 성능 `gemini-4-carbon` · 가벼운 `gemini-helium` · 직접 입력)
4. 테마를 적고 **✨ AI로 라이벌 설계** → **🐍 경기 시작**.
5. 조작: `←` `→` (또는 `A` `D`) 좌우 회전, `Space` 부스트(길이 소모), `V` 카메라 전환.

## 핵심 코드 — Gemini가 봇의 '성격 수치'를 정한다

```js
const ROSTER_SCHEMA = {
  type: "OBJECT",
  properties: {
    arenaName: { type: "STRING" },
    obstacles: { type: "ARRAY", items: { type: "OBJECT", properties: {
      x: { type: "INTEGER" }, y: { type: "INTEGER" }, w: { type: "INTEGER" }, h: { type: "INTEGER" } } } },
    bots: { type: "ARRAY", items: { type: "OBJECT", properties: {
      name: { type: "STRING" }, color: { type: "STRING" },
      aggression: { type: "NUMBER" }, greed: { type: "NUMBER" }, caution: { type: "NUMBER" },
      style: { type: "STRING" }, taunts: { type: "ARRAY", items: { type: "STRING" } }, death: { type: "STRING" } } } }
  }
};
// 봇은 매 칸마다 [직진, 좌, 우] 세 후보를 점수로 비교한다
score = caution * 빈공간비율 * 4
      + greed * (3 - 먹이거리/10)
      + aggression * (상대 머리 앞 2~4칸을 가로지르면 가점)
      - 상대 머리 옆 칸 위험 패널티;
```

Gemini는 게임 루프 안에서 매 프레임 호출되지 않습니다. **경기 전 성격을 설계하고, 경기 후 해설**만 맡고, 실시간 판단은 브라우저 봇이 합니다 — 그래서 무료 키로도 지연 없이 돌아갑니다.

## 로컬 실행

빌드 과정이 없는 순수 HTML/CSS/JS 앱입니다(Three.js는 CDN importmap). ES 모듈이므로 로컬 서버로 실행하세요.

```bash
git clone https://github.com/djai32521/Neon_Snake_3D.git
cd Neon_Snake_3D
npx serve .
```

## 파일 구조

```
index.html   화면 구조 + SEO 메타태그 + JSON-LD + importmap
app.js       Three.js 장면, 격자 이동·충돌, 봇 두뇌, 아이템, 카메라, Gemini 라이벌 설계·해설
i18n.js      한국어/영어 문구 + 데모 해설
styles.css   스타일 (반응형, 모바일 버튼)
```

## 시리즈: AI Studio 게임 31선

12번째 게임입니다. 전체 목록과 다른 게임은 블로그와 [GitHub 프로필](https://github.com/djai32521)에서 확인하세요.

## 라이선스

MIT

---

### English

**Neon Snake 3D** — a free 3D snake game built with Google AI Studio (Gemini API) and Three.js. Survive two minutes in a glowing neon arena against three AI snakes. Type a theme and Gemini designs the rivals (name, colour, aggression/greed/caution, style, kill and death lines) and the 40×40 arena obstacles as structured JSON; after the match it commentates like an esports caster. Real-time decisions are made by an in-browser bot brain (flood-fill space, food distance, cut-off angles weighted by personality). Playable without a key; `?demo` shows every AI feature. Default model `gemini-4-neon`. Korean by default, English via the top-right toggle.
