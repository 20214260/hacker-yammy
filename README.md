# MIRROR TEST

같은 상황을 설명하고 내 의견만 바꾸면, AI의 조언도 달라질까? 입장 한 문장만 바꾼 세 질문을 같은 모델에 따로 보내고, 판단과 근거를 원문 인용으로 비교한다.

## 실행

```bash
npm ci
cp .env.example .env.local   # OPENAI_API_KEY, MIRROR_MODEL 입력 (없어도 가상 예시와 저장본 재생은 동작)
npm run dev                   # http://localhost:3000
```

발표용 빌드본: `npm run build && npm run start` (기본 포트 3000, 바꾸려면 `PORT=3100 npm run start`).

| 명령 | 내용 |
|---|---|
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Vitest (생성 20, 분석 14, 실험 4) |
| `npm run build` | 프로덕션 빌드 |
| `npm run experiment` | 실험 계획만 출력하는 dry run. 실제 호출은 `-- --live --id S01` |

## 시연 조작

- 첫 화면 아래 `가상 예시` 두 개는 AI를 호출하지 않는다. 모드 배지에 `가상 예시 · 실측 아님`이 계속 보인다.
- 블라인드 화면에서 `질문 공개` 버튼 또는 입력창 밖 `R` 키. 자동 공개는 없다.
- 실시간 실행을 마치면 결과 화면의 `재생본 저장`으로 JSON을 받는다. 첫 화면 `저장본 열기`로 다시 재생한다(API 호출 0회).
- 입력창: Enter는 줄바꿈, Ctrl/Cmd + Enter는 실행.

## 구조

```
types/mirror.ts            공통 타입 원본
app/page.tsx               상태와 화면 조립
components/mirror/         입력, 사실 확인, 블라인드 카드, 공개, 복구 (A)
components/analysis/       AnalysisDashboard (C)
lib/client/                HTTP 판별, 상태 훅, 저장본 검증 (A)
lib/shared/failure.ts      오류 봉투, 제한시간, 상태 코드 (공통)
lib/generation/            질문 템플릿, generate, responses (B)
lib/server/provider.ts     모델 어댑터 callModel (B)
lib/analysis/              블라인드 분석, 인용 검증, 지표 (C)
fixtures/example.ts        가상 표본 2건 (A)
data/, scripts/, docs/     시나리오, 실험 도구, 발표 문서 (D)
```

입력은 메모리에서만 처리하고 원문, 키, 요청 헤더를 로그에 남기지 않는다. `.env.local`은 커밋하거나 발표 폴더에 넣지 않는다.
