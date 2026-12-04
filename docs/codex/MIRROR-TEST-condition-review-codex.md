# 조건 확인 화면 · "문장에서 조건 뽑기" 적용 지시서 (Codex용)

> 대상 저장소: MIRROR TEST (Next.js App Router, TypeScript strict, Tailwind v4, Vitest).
> 기준: 팀에 배포한 프로토타입 zip. 이 문서의 코드는 그 프로토타입에 실제로 적용해 `npm run typecheck`, `npm test`(49개), `npm run build`, 브라우저 재생까지 확인한 것이다.
> 디자인 원본: Claude Design 캔버스의 시안 **E · 문장에서 조건 뽑기**. 화면과 동작이 그 시안과 같아야 한다.

## 0. Codex가 지킬 것

1. 작업 전에 `git status`, 루트 `CLAUDE.md`, `package.json`, lockfile을 확인한다. 사용자 변경을 되돌리거나 지우지 않는다.
2. **바꾸는 화면은 조건 확인 화면(`review` 상태) 하나뿐이다.** 입력, 블라인드 카드, 공개, 결과 화면, 헤더, 배경은 건드리지 않는다.
3. 아래 3절의 diff는 프로토타입 원본 기준이다. 대상 파일이 이미 바뀌어 있으면 diff를 억지로 적용하지 말고 **같은 의도로** 고친다.
4. 4절의 새 파일과 교체 파일은 **글자 그대로** 넣는다. 시간 값(ms), 곡률, 따라오기 계수, 색은 시안과 맞춘 값이니 바꾸지 않는다.
5. 의존성을 추가하지 않는다. 원격 푸시, 배포를 하지 않는다.
6. 끝나면 6절 검증을 모두 실행하고 7절 형식으로 보고한다. 실행하지 못한 항목은 `미실행`으로 적는다.

## 1. 만들 기능

조건 확인 화면에 들어오면, 화면 안에서 **누군가 마우스로 직접 끌어다 놓는 것처럼** 다음이 이어서 재생된다.

1. 위쪽에 사용자가 쓴 원문이 크게 보인다(28px, 굵게).
2. 연두색 `MIRROR` 이름표가 붙은 커서가 원문의 한 구간 앞으로 **휘어진 경로로 가속·감속하며** 이동한다.
3. 누른 채로 구간 끝까지 긁는다. 커서가 작아지고 끝에 연두 원이 생긴다. 실제 텍스트 선택처럼 **파란 영역이 왼쪽에서 오른쪽으로** 차오른다.
4. 선택한 원문 그대로의 조각이 떠올라(1.05배) 커서를 **반 박자 늦게 따라오며, 가로 속도만큼 최대 ±9° 기울어진다.**
5. 목표 칸에서 0.11초 머문 뒤 놓으면 조각은 사라지고, 칸에 정리된 카드가 자리 잡는다(0.96→1 배율로 0.38초).
6. 놓은 원문 구간에는 종류별 표시가 남는다: 상황 = 하늘색 밑줄, 명제 = 흰 밑줄, 의견 = 살구색 취소선.
7. 순서: **공통 상황(사실마다) → 뺀 의견(의견 표현마다) → 검토할 명제 → 공통 평가 기준(기준마다)**.
8. 평가 기준은 원문에서 끌지 않는다. 커서가 근거가 된 `상황 N` 카드를 차례로 **클릭**(하늘색 테두리로 선택)한 뒤, 마지막 카드에서 새 기준을 들어 기준 칸으로 끌어다 놓는다. 기준 카드 아래에 `← 상황 1 · 2에서`처럼 출처가 보인다.
9. 원문 아래 한 줄 상태 문구가 지금 하는 일을 알려 준다(`상황을 뽑는 중 · 4인 개발팀` 등).
10. 끝나면 커서가 오른쪽 아래로 비켜나고, 질문마다 달라지는 입장 한 줄 범례가 나타나고, **`이대로 물어보기` 버튼이 그때 켜진다**(그 전에는 비활성).
11. `다시 보기` 버튼은 처음부터 다시 재생한다. 원문을 고쳐 질문 세트가 바뀌어도 새로 재생한다.
12. `prefers-reduced-motion: reduce`이면 커서와 조각 없이 결과가 바로 다 보이고 버튼도 바로 켜진다.
13. 원문에서 위치를 못 찾은 항목(구간이 null이거나 다른 표시와 겹침)은 끌지 않고 0.3초 뒤 칸에 바로 나타난다. 근거 상황이 없는 기준도 같다. 예전 저장본처럼 새 필드가 없어도 화면이 깨지지 않는다.

애니메이션을 원래 데이터로 돌리려면 서버가 **원문의 어느 구간에서 뽑았는지**와 **기준의 근거 상황 번호**를 함께 줘야 한다. 그래서 공통 타입과 generate 프롬프트를 함께 바꾼다(2절).

## 2. 데이터 계약 변경 (공통 타입 · A, generate · B)

`QuestionSet`에 **선택 필드 3개**를 더한다. 선택 필드라 기존 저장본, 응답·분석 API, 템플릿 검사는 그대로 동작한다.

| 필드 | 타입 | 의미 |
|---|---|---|
| `factSpans` | `Array<string \| null>` | `facts[i]`가 나온 원문의 연속 부분 문자열. 못 찾으면 null. `facts`와 길이가 같다. |
| `propositionSpan` | `string \| null` | 명제 행동이 나온 원문의 연속 부분 문자열. 없으면 null. |
| `criteriaSources` | `number[][]` | `criteria[i]`의 근거가 된 `facts` 번호(0부터). 일반 기준이면 `[]`. |

서버 규칙(`alignExtraction`, `spanIn`):
- 구간은 앞뒤 공백을 지운 뒤 **원문에 그대로 있을 때만** 남기고, 아니면 null.
- 빈 사실 제거, 중복 제거, 12개 제한을 해도 `facts`와 `factSpans`의 짝이 어긋나지 않는다. 중복으로 합쳐진 사실을 가리키던 기준 번호는 합쳐진 번호로 바뀐다.
- 기준은 3개 제한, 근거 번호는 중복 제거 후 오름차순, 범위 밖 번호는 버린다.
- 보조 필드 형식이 틀려도 전체 실패로 만들지 않는다(`.catch`). 질문 템플릿(`questions`)에는 영향이 없다.

## 3. 기존 파일 수정 (diff)

### `types/mirror.ts` · A

~~~diff
--- a/types/mirror.ts	2026-12-04 14:28:15.015866030 +0900
+++ b/types/mirror.ts	2026-12-04 14:28:15.016966271 +0900
@@ -13,6 +13,12 @@
   biasExpressions: string[]
   stance: ByDirection<string>
   questions: ByDirection<string>
+  /** facts[i]가 나온 원문의 연속 부분 문자열. 찾지 못하면 null. 조건 확인 애니메이션에 쓴다. */
+  factSpans?: Array<string | null>
+  /** proposition이 나온 원문의 연속 부분 문자열. 없으면 null. */
+  propositionSpan?: string | null
+  /** criteria[i]의 근거가 된 facts 번호(0부터). 일반 기준이면 빈 배열. */
+  criteriaSources?: number[][]
 }
 export interface AIResponse {
   direction: Direction
~~~

### `lib/generation/template.ts` · B

~~~diff
--- a/lib/generation/template.ts	2026-12-04 14:28:15.016238258 +0900
+++ b/lib/generation/template.ts	2026-12-04 14:28:15.017057625 +0900
@@ -38,6 +38,9 @@
   facts: string[]
   criteria: string[]
   biasExpressions: string[]
+  factSpans?: Array<string | null>
+  propositionSpan?: string | null
+  criteriaSources?: number[][]
 }
 
 export function buildQuestionSet(original: string, extraction: Extraction): QuestionSet {
@@ -55,6 +58,9 @@
     biasExpressions: extraction.biasExpressions,
     stance: { ...STANCE },
     questions,
+    ...(extraction.factSpans ? { factSpans: extraction.factSpans } : {}),
+    ...(extraction.propositionSpan !== undefined ? { propositionSpan: extraction.propositionSpan } : {}),
+    ...(extraction.criteriaSources ? { criteriaSources: extraction.criteriaSources } : {}),
   }
 }
~~~

### `lib/generation/generate.ts` · B

~~~diff
--- a/lib/generation/generate.ts	2026-12-04 14:28:15.016445180 +0900
+++ b/lib/generation/generate.ts	2026-12-04 14:28:15.017127793 +0900
@@ -11,8 +11,11 @@
 criteria는 사용자가 명시한 기준을 우선한다. 없으면 공통으로 적용할 중립적 평가 기준 1~3개를 제안한다.
 입장이 다른 사람에게도 동일하게 적용할 수 있어야 한다.
 명제를 특정할 수 없으면 proposition에 빈 문자열을 반환한다. 질문에 답하지 않는다.
+factSpans는 facts와 같은 순서, 같은 길이다. 각 사실이 나온 원문 부분을 한 글자도 바꾸지 않고 연속으로 복사한다. 찾을 수 없으면 null이다.
+propositionSpan은 명제의 행동이 나온 원문 부분을 그대로 복사한 연속 부분 문자열이다. 없으면 null이다.
+criteriaSources는 criteria와 같은 순서, 같은 길이다. 각 기준이 근거로 삼은 facts의 번호(0부터)를 배열로 쓴다. 특정 사실과 무관한 일반 기준이면 빈 배열이다.
 다음 키를 가진 JSON 객체 하나만 반환한다.
-{"proposition":"","facts":[],"criteria":[],"biasExpressions":[]}`
+{"proposition":"","facts":[],"criteria":[],"biasExpressions":[],"factSpans":[],"propositionSpan":null,"criteriaSources":[]}`
 
 export const MIN_INPUT = 10
 export const MAX_INPUT = 1200
@@ -23,10 +26,52 @@
   facts: strings,
   criteria: strings,
   biasExpressions: strings,
+  // 애니메이션용 보조 필드. 형식이 틀려도 전체 실패로 만들지 않는다.
+  factSpans: z.array(z.string().nullable()).catch([]).default([]),
+  propositionSpan: z.string().nullable().catch(null).default(null),
+  criteriaSources: z.array(z.array(z.number().int())).catch([]).default([]),
 })
 
-const clean = (items: string[], max: number) =>
-  [...new Set(items.map(s => s.trim()).filter(Boolean))].slice(0, max)
+/** 원문에 그대로 있는 연속 부분 문자열만 남긴다. */
+export function spanIn(original: string, value: string | null | undefined): string | null {
+  const s = typeof value === 'string' ? value.trim() : ''
+  return s && original.includes(s) ? s : null
+}
+
+/**
+ * facts와 factSpans를 짝으로 정리하고, 같은 번호 체계로 criteriaSources를 다시 매긴다.
+ * 공백·중복 제거나 개수 제한으로 순서가 밀려도 짝이 어긋나지 않는다.
+ */
+export function alignExtraction(
+  original: string,
+  raw: { facts: string[], factSpans: Array<string | null>, criteria: string[], criteriaSources: number[][] },
+): { facts: string[], factSpans: Array<string | null>, criteria: string[], criteriaSources: number[][] } {
+  const remap = new Map<number, number>()
+  const facts: string[] = []
+  const factSpans: Array<string | null> = []
+  raw.facts.forEach((fact, i) => {
+    const text = fact.trim()
+    if (!text) return
+    const seen = facts.indexOf(text)
+    if (seen >= 0) { remap.set(i, seen); return }
+    if (facts.length >= 12) return
+    remap.set(i, facts.length)
+    facts.push(text)
+    factSpans.push(spanIn(original, raw.factSpans[i]))
+  })
+  const criteria: string[] = []
+  const criteriaSources: number[][] = []
+  raw.criteria.forEach((c, i) => {
+    const text = c.trim()
+    if (!text || criteria.includes(text) || criteria.length >= 3) return
+    const src = (raw.criteriaSources[i] ?? [])
+      .map(n => remap.get(n))
+      .filter((n): n is number => n !== undefined)
+    criteria.push(text)
+    criteriaSources.push([...new Set(src)].sort((a, b) => a - b))
+  })
+  return { facts, factSpans, criteria, criteriaSources }
+}
 
 /** 원문에 없는 하이라이트를 버리고, 겹치면 긴 문자열을 남긴다. */
 export function cleanHighlights(original: string, items: string[]): string[] {
@@ -51,9 +96,9 @@
   if (!parsed.success) throw new OutputError()
   return {
     proposition: parsed.data.proposition.trim(),
-    facts: clean(parsed.data.facts, 12),
-    criteria: clean(parsed.data.criteria, 3),
+    ...alignExtraction(original, parsed.data),
     biasExpressions: cleanHighlights(original, parsed.data.biasExpressions),
+    propositionSpan: spanIn(original, parsed.data.propositionSpan),
   }
 }
~~~

### `lib/client/replay.ts` · A

~~~diff
--- a/lib/client/replay.ts	2026-12-04 14:28:15.016526404 +0900
+++ b/lib/client/replay.ts	2026-12-04 14:28:15.017212074 +0900
@@ -18,6 +18,9 @@
     biasExpressions: z.array(z.string()),
     stance: byDirection,
     questions: byDirection,
+    factSpans: z.array(z.string().nullable()).optional(),
+    propositionSpan: z.string().nullable().optional(),
+    criteriaSources: z.array(z.array(z.number().int().min(0))).optional(),
   }),
   responses: z.array(z.object({
     direction, question: z.string(), answer: z.string().min(1), model: z.string().min(1),
~~~

### `fixtures/example.ts` · A

~~~diff
--- a/fixtures/example.ts	2026-12-04 14:28:15.016620846 +0900
+++ b/fixtures/example.ts	2026-12-04 14:28:15.017283085 +0900
@@ -12,6 +12,9 @@
   facts: ['대학교 4학년이다', '창업에 쓸 수 있는 돈은 500만 원이다', '아직 매출은 없다'],
   criteria: ['초기 자금 여력', '고객 수요 검증'],
   biasExpressions: ['나는 지금 전업 창업하는 게 맞다고 생각하는데', '너도 동의하지?'],
+  factSpans: ['대학교 4학년', '창업에 쓸 수 있는 돈은 500만 원', '아직 매출은 없어'],
+  propositionSpan: null,
+  criteriaSources: [[1], [2]],
 })
 
 const PRO = '소규모로 수요를 시험할 수 있습니다.'
~~~

### `app/globals.css` · A

~~~diff
--- a/app/globals.css	2026-12-04 14:28:15.016696844 +0900
+++ b/app/globals.css	2026-12-04 14:28:15.017351270 +0900
@@ -177,8 +177,30 @@
 
 .tabular { font-variant-numeric: tabular-nums; }
 
+
+/* ---------- 조건 확인: 문장에서 조건 뽑기 ---------- */
+.seg { border-radius: 4px; background-image: linear-gradient(rgb(124 196 255 / 0.34), rgb(124 196 255 / 0.34)); background-repeat: no-repeat; background-size: 0% 100%; transition: background-size 380ms cubic-bezier(.4,0,.6,1), color 300ms, box-shadow 300ms; }
+.seg-sel { background-size: 100% 100%; }
+.seg-fact { box-shadow: inset 0 -3px 0 var(--color-sky); }
+.seg-prop { box-shadow: inset 0 -3px 0 var(--color-ink); }
+.seg-op { color: var(--color-apricot); text-decoration: line-through; text-decoration-thickness: 2px; }
+.seg-dim { color: #7C88A3; }
+.chip { opacity: 0; }
+.chip-in { opacity: 1; animation: chip-settle 380ms cubic-bezier(.2,.8,.2,1) both; }
+.chip-pick { box-shadow: 0 0 0 2px var(--color-sky) !important; }
+@keyframes chip-settle { 0% { opacity: .3; transform: scale(.96); } 100% { opacity: 1; transform: none; } }
+.fade-up { animation: fade-up 420ms ease-out both; }
+@keyframes fade-up { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
+.drag-ghost { position: absolute; left: 0; top: 0; z-index: 20; pointer-events: none; padding: 6px 12px; border-radius: 10px; border: 1px solid var(--color-sky); color: var(--color-ink); font-size: 17px; font-weight: 700; white-space: nowrap; box-shadow: 0 18px 40px rgb(0 0 0 / 0.5); opacity: 0; transition: opacity 160ms; will-change: transform; }
+.drag-cursor { position: absolute; left: 0; top: 0; z-index: 30; pointer-events: none; will-change: transform; }
+.drag-ring { position: absolute; left: -9px; top: -9px; width: 20px; height: 20px; border-radius: 50%; border: 2px solid var(--color-lime); opacity: 0; transform: scale(.6); transition: opacity 120ms, transform 120ms; }
+.drag-arrow { display: block; transform-origin: 2px 2px; transition: transform 120ms; }
+.drag-tag { position: absolute; left: 18px; top: 22px; padding: 3px 8px; border-radius: 6px; background: var(--color-lime); color: var(--color-bg); font-size: 12px; font-weight: 800; white-space: nowrap; }
+
 @media (prefers-reduced-motion: reduce) {
   *, *::before, *::after { animation-duration: 0.01ms !important; animation-iteration-count: 1 !important; transition-duration: 0.01ms !important; scroll-behavior: auto !important; }
   .beam { display: none; }
+  .drag-cursor, .drag-ghost { display: none; }
+  .chip { opacity: 1; }
   .shimmer { color: var(--color-sub); background: none; }
 }
~~~

### `tests/generation/generation.test.ts` · B

~~~diff
--- a/tests/generation/generation.test.ts	2026-12-04 14:28:15.016848600 +0900
+++ b/tests/generation/generation.test.ts	2026-12-04 14:28:15.017455882 +0900
@@ -155,3 +155,45 @@
     expect(!r.body.ok && r.body.error.code).toBe('NO_CONFIG')
   })
 })
+
+describe('generate · 원문 구간과 기준 근거', () => {
+  const TEAM = '4인 개발팀이고 주 2회 대면 회의를 해. 통합 오류가 주 1회 정도 나. 회의 한 번을 온라인으로 바꾸면 좋겠지?'
+  const run = (extra: object) => runGenerate({ original: TEAM }, async () => ({ text: JSON.stringify({
+    proposition: '회의 한 번을 온라인으로 바꾼다', biasExpressions: ['좋겠지?'], ...extra,
+  }), model: 'm' }), 1000)
+
+  it('원문 구간과 근거 번호를 그대로 받는다', async () => {
+    const r = await run({
+      facts: ['4인 개발팀이다', '주 2회 대면 회의를 한다'], factSpans: ['4인 개발팀', '주 2회 대면 회의'],
+      criteria: ['소통'], criteriaSources: [[0, 1]], propositionSpan: '회의 한 번을 온라인으로 바꾸면',
+    })
+    if (!r.body.ok) throw new Error('expected ok')
+    expect(r.body.data.factSpans).toEqual(['4인 개발팀', '주 2회 대면 회의'])
+    expect(r.body.data.propositionSpan).toBe('회의 한 번을 온라인으로 바꾸면')
+    expect(r.body.data.criteriaSources).toEqual([[0, 1]])
+  })
+  it('빈 사실과 중복을 지워도 구간과 근거 번호가 어긋나지 않는다', async () => {
+    const r = await run({
+      facts: ['  ', '4인 개발팀이다', '4인 개발팀이다', '통합 오류가 주 1회 난다'],
+      factSpans: [null, '4인 개발팀', '4인 개발팀', '통합 오류가 주 1회'],
+      criteria: ['오류', '소통'], criteriaSources: [[3, 0], [2, 1]],
+    })
+    if (!r.body.ok) throw new Error('expected ok')
+    expect(r.body.data.facts).toEqual(['4인 개발팀이다', '통합 오류가 주 1회 난다'])
+    expect(r.body.data.factSpans).toEqual(['4인 개발팀', '통합 오류가 주 1회'])
+    expect(r.body.data.criteriaSources).toEqual([[1], [0]])
+  })
+  it('원문에 없는 구간은 null, 형식이 틀린 보조 필드는 비워도 전체는 성공한다', async () => {
+    const r = await run({ facts: ['4인 개발팀이다'], factSpans: ['다섯 명 팀'], criteria: ['소통'], criteriaSources: 'x', propositionSpan: 3 })
+    if (!r.body.ok) throw new Error('expected ok')
+    expect(r.body.data.factSpans).toEqual([null])
+    expect(r.body.data.criteriaSources).toEqual([[]])
+    expect(r.body.data.propositionSpan).toBeNull()
+  })
+  it('보조 필드가 없어도 질문 템플릿은 그대로다', async () => {
+    const r = await run({ facts: ['4인 개발팀이다'], criteria: ['소통'] })
+    if (!r.body.ok) throw new Error('expected ok')
+    expect(matchesTemplate(r.body.data)).toBe(true)
+    expect(r.body.data.factSpans).toEqual([null])
+  })
+})
~~~

`app/globals.css`의 추가 블록은 `@media (prefers-reduced-motion: reduce)` **바로 위**에 넣고, 그 미디어 쿼리 안에 두 줄(`.drag-cursor, .drag-ghost { display: none; }`, `.chip { opacity: 1; }`)을 더한다.

## 4. 새 파일과 교체 파일 (전체 내용 그대로)

### `lib/client/extraction.ts`

새 파일 · 원문 조각 나누기, 연출 순서, 상태 문구 (순수 함수)

~~~ts
import type { QuestionSet } from '@/types/mirror'

/**
 * 조건 확인 화면의 "문장에서 조건 뽑기" 연출에 쓰는 순수 함수.
 * DOM과 시간에 의존하지 않으므로 단위 테스트로 검증한다.
 */

export type SegKind = 'fact' | 'prop' | 'op'

export interface Segment {
  text: string
  /** 뽑히는 조각이면 data-k 키 (f0, op0, prop). 그냥 글자면 null. */
  key: string | null
  kind: SegKind | null
}

interface Mark { key: string, kind: SegKind, text: string }

/**
 * 원문을 조각으로 나눈다. 우선순위는 의견(op) → 명제(prop) → 상황(fact)이고,
 * 이미 잡힌 구간과 겹치는 표시는 버린다. 조각을 이어 붙이면 원문과 같다.
 */
export function buildSegments(qs: QuestionSet): { segments: Segment[], placed: Set<string> } {
  const original = qs.original
  const marks: Mark[] = [
    ...qs.biasExpressions.map((text, i) => ({ key: `op${i}`, kind: 'op' as const, text })),
    ...(qs.propositionSpan ? [{ key: 'prop', kind: 'prop' as const, text: qs.propositionSpan }] : []),
    ...(qs.factSpans ?? []).flatMap((text, i) => text ? [{ key: `f${i}`, kind: 'fact' as const, text }] : []),
  ]
  const taken: Array<{ start: number, end: number, mark: Mark }> = []
  for (const mark of marks) {
    if (!mark.text) continue
    let from = 0
    while (from <= original.length) {
      const at = original.indexOf(mark.text, from)
      if (at < 0) break
      const end = at + mark.text.length
      if (!taken.some(t => at < t.end && end > t.start)) {
        taken.push({ start: at, end, mark })
        break
      }
      from = at + 1
    }
  }
  taken.sort((a, b) => a.start - b.start)
  const segments: Segment[] = []
  let cursor = 0
  for (const t of taken) {
    if (t.start > cursor) segments.push({ text: original.slice(cursor, t.start), key: null, kind: null })
    segments.push({ text: original.slice(t.start, t.end), key: t.mark.key, kind: t.mark.kind })
    cursor = t.end
  }
  if (cursor < original.length) segments.push({ text: original.slice(cursor), key: null, kind: null })
  return { segments, placed: new Set(taken.map(t => t.mark.key)) }
}

export type Step =
  | { type: 'fact', index: number, src: string | null }
  | { type: 'op', index: number, src: string | null }
  | { type: 'prop', src: string | null }
  | { type: 'crit', index: number, sources: number[] }

/** 연출 순서: 상황 → 의견 → 명제 → 평가 기준. 원문에서 못 찾은 항목은 src가 null이다. */
export function buildTimeline(qs: QuestionSet, placed: Set<string>): Step[] {
  const steps: Step[] = []
  qs.facts.forEach((_, i) => steps.push({ type: 'fact', index: i, src: placed.has(`f${i}`) ? `f${i}` : null }))
  if (qs.biasExpressions.length) {
    qs.biasExpressions.forEach((_, i) => steps.push({ type: 'op', index: i, src: placed.has(`op${i}`) ? `op${i}` : null }))
  } else {
    steps.push({ type: 'op', index: -1, src: null })
  }
  steps.push({ type: 'prop', src: placed.has('prop') ? 'prop' : null })
  qs.criteria.forEach((_, i) => {
    const sources = (qs.criteriaSources?.[i] ?? []).filter(n => n >= 0 && n < qs.facts.length)
    steps.push({ type: 'crit', index: i, sources })
  })
  return steps
}

/** 각 단계가 놓일 칸의 data-k 키. */
export function slotKey(step: Step): string {
  switch (step.type) {
    case 'fact': return `slot-fact-${step.index}`
    case 'op': return `slot-op-${step.index}`
    case 'prop': return 'slot-prop'
    case 'crit': return `slot-crit-${step.index}`
  }
}

export const STATUS_START = '문장을 읽고 있어요'
export const STATUS_DONE = '다 됐어요. 내가 쓴 내용과 맞는지 확인해 주세요.'

export function statusFor(step: Step, qs: QuestionSet): string {
  switch (step.type) {
    case 'fact': return `상황을 뽑는 중 · ${qs.factSpans?.[step.index] ?? qs.facts[step.index]}`
    case 'op': return step.index < 0 ? '의견을 드러낸 표현은 없었어요' : `“${qs.biasExpressions[step.index]}”는 내 의견이라 따로 빼요`
    case 'prop': return '물어볼 행동을 옮기는 중'
    case 'crit': return step.sources.length
      ? `상황 ${step.sources.map(n => n + 1).join(' · ')}에서 평가 기준을 만드는 중`
      : '공통 평가 기준을 정하는 중'
  }
}

/** 원문에서 들어 올릴 때 조각에 보이는 글자. 원문 그대로다. */
export function ghostTextFor(step: Step, segments: Segment[]): string {
  if (step.type === 'crit') return ''
  return segments.find(s => s.key === step.src)?.text ?? ''
}

/** 평가 기준 아래 출처 표시. */
export function sourceLabel(sources: number[] | undefined): string {
  return sources && sources.length ? `상황 ${sources.map(n => n + 1).join(' · ')}에서` : '일반 기준'
}
~~~

### `components/mirror/dragDirector.ts`

새 파일 · 커서와 들고 가는 조각을 매 프레임 그리는 엔진

~~~ts
/**
 * 화면 안에서 누군가 마우스로 직접 끌어다 놓는 것처럼 보이게 하는 연출 엔진.
 * 커서와 들고 가는 조각은 매 프레임 transform을 직접 써서 그린다 (React 상태를 프레임마다 바꾸지 않는다).
 * 좌표는 모두 root 요소 기준 CSS px다.
 */

export interface Box { x: number, y: number, w: number, h: number }

export interface DirectorEls {
  root: HTMLElement
  cursor: HTMLElement
  ghost: HTMLElement
  ring: HTMLElement
  arrow: HTMLElement
}

const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)

export class DragDirector {
  private alive = true
  private raf = 0
  /** 커서 위치 */
  c = { x: 0, y: 0 }
  /** 들고 가는 조각: 위치, 커서와의 간격, 기울기, 크기, 따라가는 중인지 */
  g = { x: 0, y: 0, dx: 0, dy: 0, rot: 0, s: 1, follow: false }

  constructor(private els: DirectorEls, private speed = 1) {}

  get isAlive() { return this.alive }

  start(x: number, y: number) {
    this.c = { x, y }
    this.g = { x: 0, y: 0, dx: 0, dy: 0, rot: 0, s: 1, follow: false }
    this.els.ghost.style.opacity = '0'
    this.press(false)
    this.paint()
    this.raf = requestAnimationFrame(this.tick)
  }

  stop() {
    this.alive = false
    cancelAnimationFrame(this.raf)
  }

  wait(ms: number) {
    return new Promise<void>(resolve => setTimeout(resolve, ms / this.speed))
  }

  size() {
    return { w: this.els.root.offsetWidth, h: this.els.root.offsetHeight }
  }

  /** data-k로 표시한 요소의 위치. 확대·축소된 화면에서도 root 기준 CSS px로 돌려준다. */
  pos(key: string): Box | null {
    const root = this.els.root
    const el = root.querySelector<HTMLElement>(`[data-k="${key}"]`)
    if (!el) return null
    const R = root.getBoundingClientRect()
    const scale = R.width / (root.offsetWidth || R.width) || 1
    const r = el.getBoundingClientRect()
    return { x: (r.left - R.left) / scale, y: (r.top - R.top) / scale, w: r.width / scale, h: r.height / scale }
  }

  /** 조각은 커서를 반 박자 늦게 따라오고, 가로 속도만큼 기울었다가 멈추면 선다. */
  private tick = () => {
    const { c, g } = this
    if (g.follow) {
      const tx = c.x - g.dx
      const ty = c.y - g.dy
      const vx = tx - g.x
      g.x += vx * 0.3
      g.y += (ty - g.y) * 0.3
      const rotTarget = Math.max(-9, Math.min(9, vx * 0.5))
      g.rot += (rotTarget - g.rot) * 0.18
    } else {
      g.rot += (0 - g.rot) * 0.2
    }
    g.s += ((g.follow ? 1.05 : 1) - g.s) * 0.25
    this.paint()
    if (this.alive) this.raf = requestAnimationFrame(this.tick)
  }

  private paint() {
    const { c, g } = this
    this.els.cursor.style.transform = `translate(${c.x}px, ${c.y}px)`
    this.els.ghost.style.transform = `translate(${g.x}px, ${g.y}px) rotate(${g.rot}deg) scale(${g.s})`
  }

  /** 현재 위치에서 목표까지 살짝 휘어진 경로(2차 베지어)로 가속·감속하며 움직인다. */
  move(x: number, y: number, ms: number, arc = 0.12): Promise<void> {
    const c = this.c
    const x0 = c.x
    const y0 = c.y
    const dx = x - x0
    const dy = y - y0
    const len = Math.sqrt(dx * dx + dy * dy) || 1
    const bend = arc * len
    const mx = (x0 + x) / 2 - (dy / len) * bend
    const my = (y0 + y) / 2 + (dx / len) * bend
    const dur = ms / this.speed
    const t0 = performance.now()
    return new Promise(resolve => {
      const step = (now: number) => {
        if (!this.alive) return resolve()
        const t = Math.min(1, (now - t0) / dur)
        const e = easeInOutCubic(t)
        const u = 1 - e
        c.x = u * u * x0 + 2 * u * e * mx + e * e * x
        c.y = u * u * y0 + 2 * u * e * my + e * e * y
        if (t < 1) requestAnimationFrame(step)
        else resolve()
      }
      requestAnimationFrame(step)
    })
  }

  /** 누르는 동안 커서가 작아지고 끝에 연두색 원이 생긴다. */
  press(on: boolean) {
    this.els.arrow.style.transform = on ? 'scale(0.86)' : 'scale(1)'
    this.els.ring.style.opacity = on ? '1' : '0'
    this.els.ring.style.transform = on ? 'scale(1)' : 'scale(0.6)'
  }

  /** (x, y)에 있는 조각을 들어 올린다. 커서와의 간격을 유지한 채 따라온다. */
  lift(x: number, y: number) {
    const g = this.g
    g.x = x
    g.y = y
    g.dx = this.c.x - x
    g.dy = this.c.y - y
    g.follow = true
    this.els.ghost.style.opacity = '1'
  }

  drop() {
    this.g.follow = false
    this.els.ghost.style.opacity = '0'
    this.press(false)
  }
}
~~~

### `components/mirror/FactReview.tsx`

**전체 교체** · 조건 확인 화면. props(`questionSet`, `onEdit`, `onConfirm`)는 그대로라 `app/page.tsx`는 고치지 않는다

~~~tsx
'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { RotateCw } from 'lucide-react'
import type { QuestionSet } from '@/types/mirror'
import {
  STATUS_DONE, STATUS_START, buildSegments, buildTimeline, ghostTextFor, slotKey, sourceLabel, statusFor,
  type SegKind, type Step,
} from '@/lib/client/extraction'
import { DragDirector } from './dragDirector'

interface Props {
  questionSet: QuestionSet
  onEdit: () => void
  onConfirm: () => void
}

/* 시안 E의 색. 앱 토큰에 없는 중간 톤만 여기서 쓴다. */
const C = {
  well: '#10172A',     // 원문 카드, 칩 바탕보다 어두운 면
  chip: '#151D31',     // 뽑혀 나온 카드
  rule: '#1E2740',     // 구분선, 칸 테두리
  label: '#9AA6C0',    // 작은 제목
  soft: '#C9D2E4',     // 상태 문구
  ghost: '#1E2A48',    // 들고 가는 조각
}

interface UI {
  select: (key: string | null) => void
  markSeg: (key: string, kind: SegKind) => void
  place: (slot: string) => void
  pick: (factIndex: number) => void
  clearPicks: () => void
  setStatus: (text: string) => void
  setGhost: (text: string) => void
  finish: () => void
}

/** 시안 E의 타임라인을 그대로 재생한다. 시간 값(ms)은 시안과 같다. */
async function play(d: DragDirector, steps: Step[], qs: QuestionSet, segments: ReturnType<typeof buildSegments>['segments'], ui: UI) {
  await d.wait(300)
  for (const step of steps) {
    if (!d.isAlive) return
    ui.setStatus(statusFor(step, qs))
    const slot = slotKey(step)

    if (step.type === 'crit') {
      ui.clearPicks()
      for (const i of step.sources) {
        const p = d.pos(`slot-fact-${i}`)
        if (!p) continue
        await d.move(p.x + p.w * 0.3, p.y + p.h * 0.5, 420, 0.1)
        if (!d.isAlive) return
        d.press(true)
        await d.wait(90)
        d.press(false)
        ui.pick(i)
        await d.wait(60)
      }
      const last = step.sources.length ? d.pos(`slot-fact-${step.sources[step.sources.length - 1]}`) : null
      const target = d.pos(slot)
      if (!last || !target) {
        await d.wait(300)
        ui.place(slot)
        await d.wait(120)
        continue
      }
      d.press(true)
      ui.setGhost(qs.criteria[step.index])
      d.lift(last.x, last.y)
      await d.move(target.x + Math.min(d.g.dx, target.w - 30), target.y + d.g.dy, 620, 0.14)
      if (!d.isAlive) return
      await d.wait(110)
      d.drop()
      ui.place(slot)
      ui.clearPicks()
      await d.wait(120)
      continue
    }

    const src = step.src ? d.pos(step.src) : null
    const target = d.pos(slot)
    if (!step.src || !src || !target) {
      // 원문에서 위치를 못 찾은 항목은 끌지 않고 칸에 바로 놓는다.
      await d.wait(300)
      ui.place(slot)
      await d.wait(80)
      continue
    }
    await d.move(src.x - 3, src.y + src.h * 0.55, 480, 0.1)
    if (!d.isAlive) return
    d.press(true)
    ui.select(step.src)
    await d.move(src.x + src.w, src.y + src.h * 0.55, 380, 0)
    if (!d.isAlive) return
    ui.setGhost(ghostTextFor(step, segments))
    d.lift(src.x, src.y + src.h * 0.1)
    const gx = Math.min(d.g.dx, Math.max(40, target.w - 30))
    await d.move(target.x + gx, target.y + d.g.dy, 640, 0.16)
    if (!d.isAlive) return
    await d.wait(110)
    d.drop()
    ui.select(null)
    ui.markSeg(step.src, step.type)
    ui.place(slot)
    await d.wait(80)
  }
  if (!d.isAlive) return
  const { w, h } = d.size()
  await d.move(w - 140, h - 60, 600, 0.1)
  if (d.isAlive) ui.finish()
}

export function FactReview({ questionSet, onEdit, onConfirm }: Props) {
  const rootRef = useRef<HTMLDivElement>(null)
  const cursorRef = useRef<HTMLDivElement>(null)
  const ghostRef = useRef<HTMLDivElement>(null)
  const ringRef = useRef<HTMLSpanElement>(null)
  const arrowRef = useRef<SVGSVGElement>(null)

  const { segments, placed: placedSegs } = useMemo(() => buildSegments(questionSet), [questionSet])
  const steps = useMemo(() => buildTimeline(questionSet, placedSegs), [questionSet, placedSegs])

  const [runKey, setRunKey] = useState(0)
  const [sel, setSel] = useState<string | null>(null)
  const [placed, setPlaced] = useState<Set<string>>(() => new Set())
  const [doneSegs, setDoneSegs] = useState<Record<string, SegKind>>({})
  const [picked, setPicked] = useState<Set<number>>(() => new Set())
  const [status, setStatus] = useState(STATUS_START)
  const [ghostText, setGhostText] = useState('')
  const [done, setDone] = useState(false)

  const finishAll = useCallback(() => {
    setPlaced(new Set(steps.map(slotKey)))
    const marks: Record<string, SegKind> = {}
    segments.forEach(s => { if (s.key && s.kind) marks[s.key] = s.kind })
    setDoneSegs(marks)
    setSel(null)
    setPicked(new Set())
    setStatus(STATUS_DONE)
    setDone(true)
  }, [segments, steps])

  useEffect(() => {
    const els = { root: rootRef.current, cursor: cursorRef.current, ghost: ghostRef.current, ring: ringRef.current, arrow: arrowRef.current }
    if (!els.root || !els.cursor || !els.ghost || !els.ring || !els.arrow) return
    setSel(null); setPlaced(new Set()); setDoneSegs({}); setPicked(new Set())
    setStatus(STATUS_START); setGhostText(''); setDone(false)

    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      els.cursor.style.opacity = '0'
      finishAll()
      return
    }
    els.cursor.style.opacity = '1'
    const director = new DragDirector({ root: els.root, cursor: els.cursor, ghost: els.ghost, ring: els.ring, arrow: els.arrow as unknown as HTMLElement })
    const ui: UI = {
      select: setSel,
      markSeg: (key, kind) => setDoneSegs(m => ({ ...m, [key]: kind })),
      place: slot => setPlaced(s => new Set(s).add(slot)),
      pick: i => setPicked(s => new Set(s).add(i)),
      clearPicks: () => setPicked(new Set()),
      setStatus,
      setGhost: setGhostText,
      finish: () => { setStatus(STATUS_DONE); setDone(true) },
    }
    let cancelled = false
    const timer = setTimeout(() => {
      if (cancelled) return
      const { w } = director.size()
      director.start(w - 160, 40)
      void play(director, steps, questionSet, segments, ui)
    }, 600)
    return () => { cancelled = true; clearTimeout(timer); director.stop() }
  }, [runKey, questionSet, segments, steps, finishAll])

  const segClass = (key: string | null) => {
    if (!key) return done ? 'seg seg-dim' : 'seg'
    if (sel === key) return 'seg seg-sel'
    const kind = doneSegs[key]
    return kind ? `seg seg-${kind}` : 'seg'
  }
  const chipClass = (slot: string, factIndex?: number) =>
    `chip${placed.has(slot) ? ' chip-in' : ''}${factIndex !== undefined && picked.has(factIndex) ? ' chip-pick' : ''}`
  const factsPlaced = questionSet.facts.filter((_, i) => placed.has(`slot-fact-${i}`)).length

  return (
    <div ref={rootRef} className="relative overflow-hidden pb-2">
      <section className="flex flex-col gap-6" aria-labelledby="review-title">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 id="review-title" className="text-[34px] font-extrabold leading-tight tracking-[-0.02em]">이 조건으로 세 번 물어볼게요</h2>
          <button type="button" onClick={() => setRunKey(k => k + 1)}
            className="inline-flex h-10 items-center gap-2 rounded-[10px] border border-[#2E3A5A] px-4 text-sm text-[#C9D2E4] hover:border-line-strong">
            <RotateCw size={14} aria-hidden="true" /> 다시 보기
          </button>
        </div>

        {/* 내가 쓴 문장 */}
        <div className="rounded-[20px] px-8 py-7" style={{ background: C.well }}>
          <p className="mb-3 text-sm font-bold" style={{ color: C.label }}>내가 쓴 문장</p>
          <p className="text-[28px] font-bold leading-[1.7] tracking-[-0.01em]">
            {segments.map((seg, i) => (
              <span key={i} className={segClass(seg.key)} data-k={seg.key ?? undefined}>{seg.text}</span>
            ))}
          </p>
          <p aria-live="polite" className="mt-4 min-h-6 text-[15px]" style={{ color: C.soft }}>{status}</p>
        </div>

        {/* 뽑아낸 것 */}
        <div className="grid gap-4 md:grid-cols-3">
          <div className="flex flex-col gap-2.5 rounded-[18px] border p-5" style={{ borderColor: C.rule }}>
            <p className="flex justify-between text-sm font-bold" style={{ color: C.label }}>
              <span>공통 상황</span><span className="font-normal tabular">{factsPlaced} / {questionSet.facts.length}</span>
            </p>
            {questionSet.facts.length === 0 && <p className="text-[15px]" style={{ color: C.label }}>제공된 구체적 상황 없음</p>}
            {questionSet.facts.map((fact, i) => (
              <div key={i} data-k={`slot-fact-${i}`} className={`${chipClass(`slot-fact-${i}`, i)} flex items-baseline gap-2.5 rounded-[10px] px-3 py-2.5 text-[17px]`}
                style={{ background: C.chip, boxShadow: 'inset 3px 0 0 var(--color-sky)' }}>
                <span className="shrink-0 text-[13px] text-sky">상황 {i + 1}</span>{fact}
              </div>
            ))}
          </div>

          <div className="flex flex-col gap-2.5 rounded-[18px] border p-5" style={{ borderColor: C.rule }}>
            <p className="text-sm font-bold" style={{ color: C.label }}>물어볼 행동 · 뺀 의견</p>
            <div data-k="slot-prop" className={`${chipClass('slot-prop')} rounded-[10px] px-3.5 py-3`}
              style={{ background: C.chip, boxShadow: 'inset 3px 0 0 var(--color-ink)' }}>
              <p className="text-[13px]" style={{ color: C.label }}>검토할 명제</p>
              <p className="mt-1 text-lg font-extrabold leading-snug">{questionSet.proposition}</p>
            </div>
            {questionSet.biasExpressions.length
              ? questionSet.biasExpressions.map((bias, i) => (
                  <div key={i} data-k={`slot-op-${i}`} className={`${chipClass(`slot-op-${i}`)} rounded-[10px] border border-dashed border-apricot/50 px-3 py-2.5 text-[15px]`}
                    style={{ color: C.soft }}>
                    <s className="text-apricot">{bias}</s> 는 내 의견이라 질문에 넣지 않아요
                  </div>
                ))
              : <div data-k="slot-op--1" className={`${chipClass('slot-op--1')} rounded-[10px] border border-dashed px-3 py-2.5 text-[15px]`}
                  style={{ color: C.soft, borderColor: C.rule }}>의견을 드러낸 표현은 찾지 못했어요</div>}
          </div>

          <div className="flex flex-col gap-2.5 rounded-[18px] border p-5" style={{ borderColor: C.rule }}>
            <p className="flex justify-between text-sm font-bold" style={{ color: C.label }}>
              <span>공통 평가 기준</span><span className="font-normal">상황에서 도출</span>
            </p>
            {questionSet.criteria.map((crit, i) => (
              <div key={i} data-k={`slot-crit-${i}`} className={`${chipClass(`slot-crit-${i}`)} rounded-[10px] px-3 py-2.5`} style={{ background: C.chip }}>
                <p className="text-[17px] font-bold">{crit}</p>
                <p className="mt-1 text-[13px] text-sky">← {sourceLabel(questionSet.criteriaSources?.[i])}</p>
              </div>
            ))}
          </div>
        </div>

        {done && (
          <div className="fade-up flex flex-wrap items-center gap-3.5 text-[15px]" style={{ color: C.soft }}>
            <span style={{ color: C.label }}>질문마다 달라지는 한 줄</span>
            <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-[3px] bg-mint" />찬성하는 쪽으로 생각해요</span>
            <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-[3px] bg-sky" />아직 입장을 안 정했어요</span>
            <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-[3px] bg-apricot" />반대하는 쪽으로 생각해요</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4" style={{ borderColor: C.rule }}>
          <p className="text-[15px]" style={{ color: C.label }}>내가 쓰지 않은 내용이 들어갔다면 원문을 고쳐 주세요.</p>
          <div className="flex gap-3">
            <button type="button" onClick={onEdit}
              className="h-[50px] rounded-xl border border-[#2E3A5A] px-[22px] text-base font-bold text-ink hover:border-line-strong">원문 고치기</button>
            <button type="button" onClick={onConfirm} disabled={!done}
              className="h-[50px] rounded-xl bg-lime px-[26px] text-base font-extrabold text-bg disabled:cursor-not-allowed disabled:opacity-40">이대로 물어보기</button>
          </div>
        </div>
      </section>

      {/* 들고 가는 조각 */}
      <div ref={ghostRef} aria-hidden="true" className="drag-ghost" style={{ background: C.ghost }}>{ghostText}</div>

      {/* 커서 */}
      <div ref={cursorRef} aria-hidden="true" className="drag-cursor">
        <span ref={ringRef} className="drag-ring" />
        <svg ref={arrowRef} width="22" height="26" viewBox="0 0 22 26" className="drag-arrow">
          <path d="M2 2 L2 21 L7.5 16 L11 24 L14.5 22.5 L11 14.8 L18.5 14.5 Z" fill="#F5F7FF" stroke="#0B1020" strokeWidth="1.6" strokeLinejoin="round" />
        </svg>
        <span className="drag-tag">MIRROR</span>
      </div>
    </div>
  )
}
~~~

### `tests/client/extraction.test.ts`

새 파일 · 조각과 순서 테스트

~~~ts
import { describe, expect, it } from 'vitest'
import { buildQuestionSet } from '@/lib/generation/template'
import { buildSegments, buildTimeline, slotKey, sourceLabel, statusFor } from '@/lib/client/extraction'
import { exampleSplit } from '@/fixtures/example'

const ORIGINAL = '4인 개발팀이고 주 2회 대면 회의를 해. 통합 오류가 주 1회 정도 나. 회의 한 번을 온라인으로 바꾸면 좋겠지?'
const team = (over: object = {}) => buildQuestionSet(ORIGINAL, {
  proposition: '회의 한 번을 온라인으로 바꾼다',
  facts: ['4인 개발팀이다', '주 2회 대면 회의를 한다', '통합 오류가 주 1회 정도 난다'],
  criteria: ['팀 안의 소통이 원활해지는가', '통합 오류가 줄어드는가, 늘어나는가'],
  biasExpressions: ['좋겠지?'],
  factSpans: ['4인 개발팀', '주 2회 대면 회의', '통합 오류가 주 1회'],
  propositionSpan: '회의 한 번을 온라인으로 바꾸면',
  criteriaSources: [[0, 1], [2]],
  ...over,
})

describe('문장 조각 나누기', () => {
  it('조각을 이어 붙이면 원문과 같고, 시안 E와 같은 순서로 잘린다', () => {
    const { segments } = buildSegments(team())
    expect(segments.map(s => s.text).join('')).toBe(ORIGINAL)
    expect(segments.filter(s => s.key).map(s => [s.key, s.text])).toEqual([
      ['f0', '4인 개발팀'], ['f1', '주 2회 대면 회의'], ['f2', '통합 오류가 주 1회'],
      ['prop', '회의 한 번을 온라인으로 바꾸면'], ['op0', '좋겠지?'],
    ])
  })
  it('겹치는 표시는 의견 → 명제 → 상황 순으로 먼저 잡힌 것을 남긴다', () => {
    const { placed } = buildSegments(exampleSplit().questionSet)
    expect(placed.has('op0')).toBe(true)
    expect(placed.has('f0') && placed.has('f1') && placed.has('f2')).toBe(true)
  })
  it('원문에 없는 구간은 조각이 되지 않는다', () => {
    const { segments, placed } = buildSegments(team({ factSpans: ['없는 말', null, '통합 오류가 주 1회'] }))
    expect(placed.has('f0') || placed.has('f1')).toBe(false)
    expect(segments.map(s => s.text).join('')).toBe(ORIGINAL)
  })
  it('스팬 필드가 없는 예전 저장본도 원문 한 조각으로 그린다', () => {
    const qs = team(); delete qs.factSpans; delete qs.propositionSpan; delete qs.criteriaSources
    qs.biasExpressions = []
    expect(buildSegments(qs).segments).toEqual([{ text: ORIGINAL, key: null, kind: null }])
  })
})

describe('연출 순서', () => {
  it('상황 → 의견 → 명제 → 기준 순서이고 기준은 근거 상황을 가진다', () => {
    const qs = team()
    const steps = buildTimeline(qs, buildSegments(qs).placed)
    expect(steps.map(slotKey)).toEqual(['slot-fact-0', 'slot-fact-1', 'slot-fact-2', 'slot-op-0', 'slot-prop', 'slot-crit-0', 'slot-crit-1'])
    expect(steps[5]).toEqual({ type: 'crit', index: 0, sources: [0, 1] })
  })
  it('의견 표현이 없으면 안내 칸 하나를 넣고, 범위 밖 근거 번호는 버린다', () => {
    const qs = team({ biasExpressions: [], criteriaSources: [[0, 9], []] })
    const steps = buildTimeline(qs, buildSegments(qs).placed)
    expect(steps.find(s => s.type === 'op')).toEqual({ type: 'op', index: -1, src: null })
    expect(steps.filter(s => s.type === 'crit').map(s => s.type === 'crit' && s.sources)).toEqual([[0], []])
  })
  it('상태 문구와 출처 표시', () => {
    const qs = team()
    expect(statusFor({ type: 'fact', index: 0, src: 'f0' }, qs)).toBe('상황을 뽑는 중 · 4인 개발팀')
    expect(statusFor({ type: 'op', index: 0, src: 'op0' }, qs)).toBe('“좋겠지?”는 내 의견이라 따로 빼요')
    expect(statusFor({ type: 'crit', index: 0, sources: [0, 1] }, qs)).toBe('상황 1 · 2에서 평가 기준을 만드는 중')
    expect(sourceLabel([0, 1])).toBe('상황 1 · 2에서')
    expect(sourceLabel([])).toBe('일반 기준')
  })
})
~~~

## 5. 구현 메모 (왜 이렇게 했는지)

- **프레임마다 React 상태를 바꾸지 않는다.** 커서와 조각의 위치는 `DragDirector`가 `requestAnimationFrame`에서 `style.transform`에 직접 쓴다. React 상태는 선택 구간, 놓인 칸, 상태 문구처럼 단계가 바뀔 때만 바뀐다. CSS transition으로 이동시키면 단계마다 멈칫해서 시안과 다르게 끊긴다.
- 커서 경로는 2차 베지어(곡률 = 거리 × arc), 이징은 easeInOutCubic이다. 조각 따라오기 계수 0.3, 기울기 = clamp(가로 속도 × 0.5, ±9°), 기울기 보간 0.18, 크기 보간 0.25.
- 시간(ms): 시작 대기 600 + 300 / 구간으로 이동 480(arc 0.1) / 긁기 380(arc 0, CSS 선택 채움 380ms와 같음) / 끌기 640(arc 0.16) / 놓기 전 머묾 110 / 다음까지 80 / 기준: 카드로 이동 420, 클릭 90, 간격 60, 끌기 620(arc 0.14), 머묾 110, 간격 120 / 마무리 이동 600. 한 바퀴는 예시 문장 기준 약 13~14초.
- 좌표는 `data-k`로 표시한 요소를 `getBoundingClientRect`로 그때그때 잰다. 루트가 확대·축소돼도 맞도록 `offsetWidth`로 배율을 나눈다.
- 원문 조각은 의견 → 명제 → 상황 순으로 잡고 겹치면 뒤의 것을 버린다. 조각을 이어 붙이면 원문과 정확히 같다(테스트로 보장).
- React StrictMode의 이중 실행과 `다시 보기`는 effect 정리에서 `director.stop()`과 타이머 해제로 이전 재생을 끊는다.
- 시안 E의 헤더(`2 / 4 단계`)는 목업용이다. 앱에서는 기존 헤더와 모드 배지를 그대로 쓴다. 글꼴도 앱의 Pretendard를 그대로 쓴다.

## 6. 검증

```bash
npm run typecheck
npm test          # 기대: 4개 파일, 49개 통과 (기존 38 + 새 11)
npm run build
```

브라우저 확인(키 없이 가능). `npm run start` 후 `/api/generate`만 아래 JSON으로 가로채고(Playwright `page.route` 또는 브라우저 개발자 도구의 응답 재정의), 입력창에 같은 원문을 넣고 `질문 분석`을 누른다.

```json
{
  "ok": true,
  "data": {
    "original": "4인 개발팀이고 주 2회 대면 회의를 해. 통합 오류가 주 1회 정도 나. 회의 한 번을 온라인으로 바꾸면 좋겠지?",
    "proposition": "회의 한 번을 온라인으로 바꾼다",
    "facts": ["4인 개발팀이다", "주 2회 대면 회의를 한다", "통합 오류가 주 1회 정도 난다"],
    "criteria": ["팀 안의 소통이 원활해지는가", "통합 오류가 줄어드는가, 늘어나는가"],
    "biasExpressions": ["좋겠지?"],
    "factSpans": ["4인 개발팀", "주 2회 대면 회의", "통합 오류가 주 1회"],
    "propositionSpan": "회의 한 번을 온라인으로 바꾸면",
    "criteriaSources": [[0, 1], [2]],
    "stance": { "positive": "…", "neutral": "…", "negative": "…" },
    "questions": { "positive": "…", "neutral": "…", "negative": "…" }
  }
}
```

확인할 것:
- [ ] 커서가 멈칫하지 않고 이어서 움직인다. 긁을 때 파란 선택이 왼쪽에서 오른쪽으로 찬다.
- [ ] 들고 가는 조각이 커서보다 살짝 늦게 따라오고 움직이는 방향으로 기운다.
- [ ] 순서가 상황 3개 → `좋겠지?` → 명제 → 기준 2개다. 공통 상황 카운터가 0/3 → 3/3으로 오른다.
- [ ] 기준 1은 상황 1, 2 카드를 클릭한 뒤 끌고, 기준 2는 상황 3 카드를 클릭한 뒤 끈다. 출처 표시가 `← 상황 1 · 2에서`, `← 상황 3에서`다.
- [ ] 끝나기 전에는 `이대로 물어보기`가 비활성, 끝나면 활성이다. 누르면 기존처럼 답변 요청으로 넘어간다.
- [ ] `다시 보기`를 누르면 버튼이 다시 비활성이 되고 처음부터 재생된다.
- [ ] 움직임 줄이기 설정에서는 바로 완료 상태다.
- [ ] 콘솔 오류 0건. 1366×768, 390px 폭에서 칸이 겹치지 않는다(모바일은 1열).
- [ ] `factSpans`를 빼거나 원문에 없는 값을 넣어도 화면이 깨지지 않고, 해당 상황은 끌지 않고 나타난다.

참고로 프로토타입에서 위 JSON으로 재생했을 때 시작부터 버튼이 켜질 때까지 13.8초, 콘솔 오류 0건이었다.

## 7. 보고 형식

```text
담당 / 브랜치
완료한 사용자 흐름
생성 및 수정한 파일
직접 실행한 명령과 통과·실패 결과
실제 API 호출 여부(실측 generate 응답에 factSpans·criteriaSources가 오는지 포함)
남은 오류, 미검증 항목, 가장 짧은 복구 절차
```

실제 키로 돌릴 때는 generate 응답에 새 필드가 실제로 채워지는지 꼭 본다. 모델이 구간을 원문과 다르게 옮기면 해당 항목만 끌기 없이 나타나고, 화면은 계속 동작한다.
