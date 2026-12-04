# 도화지 테마 · 블라인드 상황 강조 · 판단 비교 크리스탈 적용 지시서 (Codex용)

> 대상 저장소: MIRROR TEST. **이전 지시서(조건 확인 화면 "문장에서 조건 뽑기")가 이미 적용된 상태**를 기준으로 한다.
> 이 문서의 코드는 그 상태의 프로토타입에 실제로 적용해 `npm run typecheck`, `npm test`(53개), `npm run build`, 브라우저 전체 흐름(입력 → 조건 확인 → 블라인드 → 공개 → 결과 → 크리스탈 세 번 돌리기 → 삼각형)까지 확인했다. 콘솔 오류 0건.

## 0. Codex가 지킬 것

1. 시작 전에 `git status`, 루트 `CLAUDE.md`, `package.json`, lockfile을 확인한다. 사용자 변경을 되돌리거나 지우지 않는다.
2. 이전 지시서가 적용됐는지 먼저 확인한다: `lib/client/extraction.ts`, `components/mirror/dragDirector.ts`가 있어야 한다. 없으면 **멈추고** 그 지시서부터 적용하라고 보고한다.
3. 3절 diff는 이전 지시서 적용 직후 상태 기준이다. 대상 파일이 이미 달라졌으면 diff를 억지로 넣지 말고 같은 의도로 고친다.
4. 4절의 전체 파일은 **글자 그대로** 넣는다. 색 값, 크리스탈의 형상·재질·조명·감쇠 계수, 삼각형 좌표, 시간 값은 확정 시안과 맞춘 값이니 바꾸지 않는다.
5. 1절의 의존성 3개 외에는 추가하지 않는다. 원격 푸시, 배포를 하지 않는다.
6. 끝나면 5절 검증을 모두 실행하고 6절 형식으로 보고한다. 실행 못 한 항목은 `미실행`.

## 1. 바뀌는 것 요약

| 영역 | 내용 | 담당 |
|---|---|---|
| 테마 | 검정 바탕 → 도화지 서류 톤. 옅은 줄 노트 배경, 왼쪽 주황 여백선, 종이 결, 흰 종이 카드와 그림자. 본문은 남색 잉크, 보조 글씨는 따뜻한 회색. 형광 연두 대신 남색 버튼과 노란 형광펜. 제목은 명조(Noto Serif KR), 사용자가 쓴 글은 손글씨(나눔펜). 글꼴은 모두 **로컬 패키지**라 오프라인 발표에서도 같다. | A |
| 색 토큰 | 이름은 그대로 두고 값만 바꿨다. **예외: `lime` → `accent`**(더 이상 연두가 아님). 새 토큰 `well`, `marker`, 글꼴 토큰 `--font-serif`, `--font-pen`. | A |
| 입력 화면 | 제목 반사 효과·빛줄기 배경·고정폭 대문자 라벨 제거. 제목 명조. 입력창은 줄 친 편지지에 손글씨로 쓰는 모양. 문구와 버튼은 그대로. | A |
| 조건 확인 | 이전 지시서의 화면을 종이 톤으로. 원문은 손글씨, 칸은 흰 종이. 동작은 그대로. | A |
| 블라인드 | 구조는 그대로. **"세 질문에 똑같이 넣은 상황"을 명제 상자에서 빼서 바로 아래 노란 형광펜 띠로 강조**(상황마다 `상황 N` 카드). 가림 막대 대신 자물쇠 + "어떤 입장으로 물었는지는 공개 후에 보여요". | A |
| 결과 · 판단 비교 | 옛 삼각형 그림, 결론 일치율·근거 공통률 칸, 계산식 글씨를 **모두 빼고** 크리스탈 하나로 교체. 근거 표, 다시 묻기, 한계 영역은 색만 바뀐다. | C |

의존성 추가(이 셋뿐):

```bash
npm i three@^0.187.0 @fontsource/noto-serif-kr@^5.3.1 @fontsource/nanum-pen-script@^5.3.0
npm i -D @types/three@^0.187.0
```

## 2. 판단 비교 크리스탈 동작

1. 결과 화면 첫 영역. 제목은 처음에 "수정을 돌려 세 답변의 판단을 하나씩 확인해 보세요".
2. 왼쪽에 불투명 남색 크리스탈 하나(three.js). 넓은 면 3개가 답변 3개(찬성 · 입장 없음 · 반대 순서). 천천히 떠 있고 아래에 그림자.
3. 드래그하거나 ← → 버튼, 무대에 초점이 있을 때 ←→ 키로 돌리면 가장 가까운 면에 멈춘다. 멈춘 면은 그 답변 색으로 물들고(찬성 초록 · 입장 없음 파랑 · 분류 어려움 회색 · 반대 주황) 뒤에 같은 색 후광이 퍼진다.
4. 오른쪽 카드에 입장, 판단(명조 38px), 판단 근거 인용(`verdictQuote`)이 빛이 스치며 나타난다. 분류 어려움이면 "분류 어려움" + "판단을 드러낸 문장을 찾지 못했어요." 아래 마름모 3개와 `n / 3`.
5. 세 면을 모두 보면 0.9초 뒤 크리스탈이 가운데로 작아지며 천천히 돌고, 판단 카드 세 장이 **정삼각형 꼭짓점**(위 = 입장 없음, 왼쪽 아래 = 찬성, 오른쪽 아래 = 반대)에 놓인다. 변이 그려지고 각 변에 **보류 / 다른 판단 / 같은 판단** 중 하나만 붙는다(다른 판단 = 주황 실선, 같은 판단 = 남색 실선, 보류 = 회색 점선).
6. 제목이 결론 한 문장으로 바뀐다(`verdictHeadline`). 오른쪽 위 "다시 돌려 보기"로 처음부터.
7. **요약 칸(같은 판단 / 세 답변 모두 말한 근거 / 확인할 것)과 아래 작은 안내 글씨는 넣지 않는다.**
8. WebGL을 못 쓰면 크리스탈 없이 삼각형을 바로 보여 준다. 움직임 줄이기 설정이면 바로 완료 상태다. 390px 폭에서는 크리스탈 아래로 카드가 내려가고, 완료되면 세 카드가 세로로 쌓인다.

## 3. 기존 파일 수정 (diff)

### `app/layout.tsx` · A

~~~diff
--- a/app/layout.tsx	2026-12-04 15:46:13.523474851 +0900
+++ b/app/layout.tsx	2026-12-04 15:46:13.524759158 +0900
@@ -6,7 +6,7 @@
   description: '같은 상황에서 입장 한 문장만 바꿔 세 번 묻고, 달라진 판단과 근거를 비교합니다.',
 }
 
-export const viewport: Viewport = { themeColor: '#0B1020' }
+export const viewport: Viewport = { themeColor: '#F3EEE3' }
 
 export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
   return (
~~~

### `app/page.tsx` · A

~~~diff
--- a/app/page.tsx	2026-12-04 15:46:13.523790160 +0900
+++ b/app/page.tsx	2026-12-04 15:46:13.524825946 +0900
@@ -14,14 +14,6 @@
 import { downloadRecorded } from '@/lib/client/replay'
 import { useMirror } from '@/lib/client/useMirror'
 
-const BEAMS = [
-  { left: '8%', d: '17s', delay: '0s', o: 0.35 },
-  { left: '27%', d: '23s', delay: '-9s', o: 0.5 },
-  { left: '49%', d: '19s', delay: '-4s', o: 0.3 },
-  { left: '68%', d: '26s', delay: '-15s', o: 0.45 },
-  { left: '88%', d: '21s', delay: '-11s', o: 0.35 },
-]
-
 const typing = (target: EventTarget | null) => {
   const el = target as HTMLElement | null
   return Boolean(el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable))
@@ -53,22 +45,15 @@
 
   return (
     <>
-      <div className="backdrop" aria-hidden="true">
-        {BEAMS.map(b => (
-          <span key={b.left} className="beam"
-            style={{ left: b.left, ['--d' as string]: b.d, ['--delay' as string]: b.delay, ['--o' as string]: b.o }} />
-        ))}
-      </div>
-
-      <header className="sticky top-0 z-30 border-b border-line bg-bg/80 backdrop-blur-md">
+      <header className="sticky top-0 z-30 border-b-[3px] border-double border-line-strong bg-bg/85 backdrop-blur-md">
         <div className="mx-auto flex h-16 max-w-[1264px] items-center justify-between gap-4 px-5 md:px-8">
           <button type="button" onClick={m.reset} className="flex items-center gap-3 text-left" aria-label="MIRROR TEST 처음으로">
             <span className="flex h-7 items-center gap-[3px]" aria-hidden="true">
               <span className="h-5 w-[5px] rounded-sm bg-ink" />
-              <span className="h-7 w-px bg-lime" />
-              <span className="h-5 w-[5px] rounded-sm bg-ink/35" />
+              <span className="h-7 w-px bg-ink/40" />
+              <span className="h-5 w-[5px] rounded-sm bg-ink/30" />
             </span>
-            <span className="hidden font-mono text-sm font-bold tracking-[0.18em] sm:inline">MIRROR TEST</span>
+            <span className="serif hidden text-[17px] font-bold tracking-[0.08em] sm:inline">MIRROR TEST</span>
           </button>
           <div className="flex items-center gap-3">
             <ModeBadge mode={state.mode} createdAt={state.createdAt} />
~~~

### `components/mirror/QuestionInput.tsx` · A

~~~diff
--- a/components/mirror/QuestionInput.tsx	2026-12-04 15:46:13.524001072 +0900
+++ b/components/mirror/QuestionInput.tsx	2026-12-04 15:46:13.525005198 +0900
@@ -34,7 +34,7 @@
   return (
     <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[14px] sm:text-[17px]" aria-hidden="true">
       <span className="eyebrow">바꾸는 한 문장</span>
-      <span className="relative inline-flex h-9 items-center overflow-hidden rounded-full border border-line-strong bg-card/70 px-3 sm:px-4">
+      <span className="relative inline-flex h-9 items-center overflow-hidden rounded-full border border-line-strong bg-card px-3 sm:px-4">
         <AnimatePresence mode="wait" initial={false}>
           <motion.span
             key={direction}
@@ -64,7 +64,7 @@
     const el = area.current
     if (!el) return
     el.style.height = 'auto'
-    el.style.height = `${Math.min(el.scrollHeight, 220)}px`
+    el.style.height = `${Math.min(el.scrollHeight, 264)}px`
   }, [value])
 
   const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
@@ -97,21 +97,20 @@
     <section className="mx-auto flex w-full max-w-[920px] flex-col gap-7 pt-[2vh]">
       <div className="flex flex-col gap-5">
         <p className="eyebrow">같은 상황 · 같은 기준 · 다른 입장</p>
-        <h1 data-text={title}
-          className="reflect whitespace-pre-line text-[38px] font-extrabold leading-[1.12] tracking-[-0.03em] sm:text-[44px] md:text-[60px]">
+        <h1 className="serif whitespace-pre-line text-[36px] font-bold leading-[1.25] tracking-[-0.02em] sm:text-[44px] md:text-[56px]">
           {title}
         </h1>
-        <div className="mt-10 md:mt-14"><StanceTicker /></div>
+        <div className="mt-2"><StanceTicker /></div>
       </div>
 
-      <div className={`panel transition-[border-color,box-shadow] duration-150 focus-within:border-lime/60 focus-within:shadow-[0_0_0_3px_rgb(184_243_107/0.14)] ${busy ? 'opacity-80' : ''}`}>
+      <div className={`panel transition-[border-color,box-shadow] duration-150 focus-within:border-accent/60 focus-within:shadow-[0_0_0_3px_rgb(34_48_74/0.12)] ${busy ? 'opacity-80' : ''}`}>
         <label htmlFor="question" className="sr-only">AI에게 상의하고 싶은 고민</label>
         <textarea
           id="question" ref={area} rows={3} value={value} disabled={busy}
           maxLength={MAX_INPUT + 200}
           onChange={e => onChange(e.target.value)} onKeyDown={onKeyDown}
           placeholder="상황과 내 생각을 평소처럼 적어 주세요. 예: 4학년이고 모은 돈은 500만 원이야. 지금 창업하는 게 맞겠지?"
-          className="block w-full resize-none bg-transparent px-6 pt-5 pb-2 text-[18px] leading-[1.65] text-ink outline-none placeholder:text-dim"
+          className="block w-full resize-none bg-transparent bg-[repeating-linear-gradient(to_bottom,transparent_0_43px,rgb(47_111_214/0.16)_43px_44px)] bg-local px-7 pt-[10px] pb-2 font-[family-name:var(--font-pen)] text-[30px] leading-[44px] text-[#1B2A4A] outline-none placeholder:text-dim/70"
         />
         <div className="flex flex-wrap items-center justify-between gap-3 px-4 pt-1 pb-4">
           <div className="flex flex-wrap items-center gap-2">
~~~

### `components/mirror/BlindCards.tsx` · A

~~~diff
--- a/components/mirror/BlindCards.tsx	2026-12-04 15:46:13.524171064 +0900
+++ b/components/mirror/BlindCards.tsx	2026-12-04 15:46:13.525078974 +0900
@@ -2,7 +2,7 @@
 
 import { useEffect, useState } from 'react'
 import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
-import { Check } from 'lucide-react'
+import { Check, Lock } from 'lucide-react'
 import type { AIResponse, AnalysisResult, Direction, QuestionSet } from '@/types/mirror'
 import { DIRECTION_META, VERDICT_TEXT, splitDiff, splitQuote } from '@/lib/client/directions'
 import type { AnalysisStatus } from '@/lib/client/useMirror'
@@ -25,16 +25,18 @@
 
 function Context({ questionSet }: { questionSet: QuestionSet }) {
   return (
-    <div className="panel relative z-10 flex flex-col gap-x-10 gap-y-3 px-6 py-4 md:flex-row md:items-center">
-      <div className="shrink-0 md:max-w-[42%]">
+    <div className="relative z-10 flex flex-col gap-3">
+      <div className="panel px-6 py-4">
         <p className="eyebrow">검토할 명제</p>
-        <p className="mt-1 text-[22px] font-bold leading-snug tracking-[-0.01em]">{questionSet.proposition}</p>
+        <p className="serif mt-1 text-[24px] font-bold leading-snug tracking-[-0.01em]">{questionSet.proposition}</p>
       </div>
-      <div className="min-w-0">
-        <p className="eyebrow">세 질문에 똑같이 넣은 상황</p>
-        <ul className="mt-1.5 flex flex-wrap gap-x-5 gap-y-1 text-base text-sub">
-          {(questionSet.facts.length ? questionSet.facts : ['제공된 구체적 상황 없음']).map(fact => (
-            <li key={fact} className="flex items-center gap-2"><span className="size-1 rounded-full bg-dim" />{fact}</li>
+      <div className="rounded-[18px] border border-[rgb(201_160_30/0.45)] bg-marker px-6 py-4">
+        <p className="text-[15px] font-bold text-ink">세 질문에 똑같이 넣은 상황</p>
+        <ul className="mt-2 flex flex-wrap gap-2.5">
+          {(questionSet.facts.length ? questionSet.facts : ['제공된 구체적 상황 없음']).map((fact, i) => (
+            <li key={fact} className="flex items-baseline gap-2 rounded-xl border border-line bg-card px-4 py-2 text-[18px] font-semibold text-ink">
+              <span className="text-sm font-bold text-sky">상황 {i + 1}</span>{fact}
+            </li>
           ))}
         </ul>
       </div>
@@ -97,7 +99,7 @@
     >
       <header className="flex items-center justify-between px-5 pt-5">
         <div className="flex items-baseline gap-3">
-          <span className="font-mono text-[30px] font-bold leading-none">{letter}</span>
+          <span className="serif text-[32px] font-bold leading-none">{letter}</span>
           <span className="text-sm text-dim">답변 {letter}</span>
         </div>
         {!p.revealed && !p.loading && (
@@ -108,12 +110,12 @@
           </button>
         )}
         {p.revealed && p.picked && (
-          <span className="rounded-full border border-lime/60 px-3 py-1 text-sm text-lime">고른 답변</span>
+          <span className="rounded-full border border-accent/60 px-3 py-1 text-sm text-accent">고른 답변</span>
         )}
       </header>
 
       {/* 질문 입장 자리. 공개 전에는 세 카드가 완전히 같은 모양이다. */}
-      <div className="mx-5 mt-4 flex h-[78px] flex-col justify-center rounded-xl border border-line bg-bg/40 px-4">
+      <div className="mx-5 mt-4 flex h-[78px] flex-col justify-center rounded-xl border border-line bg-well px-4">
         <AnimatePresence mode="wait" initial={false}>
           {p.revealed ? (
             <motion.div key="open"
@@ -129,8 +131,7 @@
             </motion.div>
           ) : (
             <motion.div key="closed" exit={{ opacity: 0 }} transition={{ duration: 0.12 }}>
-              <p className="eyebrow">이 답변이 받은 입장</p>
-              <div className="redacted mt-2.5 w-[86%]" role="img" aria-label="공개 전" />
+              <p className="flex items-center gap-2 text-[15px] text-dim"><Lock size={14} aria-hidden="true" />어떤 입장으로 물었는지는 공개 후에 보여요</p>
             </motion.div>
           )}
         </AnimatePresence>
@@ -161,17 +162,17 @@
         <div>
           <p className="eyebrow">AI의 실제 판단</p>
           {!p.revealed
-            ? <div className="redacted mt-3 w-28" role="img" aria-label="공개 전" />
+            ? <p className="mt-1 text-base text-dim">공개 후에 보여요</p>
             : own
               ? <motion.p initial={reduce ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}
                   transition={{ duration: 0.3, delay: stagger + 0.25, ease: EASE }}
-                  className="mt-0.5 text-[24px] font-bold leading-tight tracking-[-0.01em]">{VERDICT_TEXT[own.verdict]}</motion.p>
+                  className="serif mt-0.5 text-[24px] font-bold leading-tight tracking-[-0.01em]">{VERDICT_TEXT[own.verdict]}</motion.p>
               : <p className={`mt-1 text-base ${p.analysisStatus === 'pending' ? 'shimmer' : 'text-dim'}`}>
                   {p.analysisStatus === 'pending' ? '판단을 읽고 있어요' : '판정 보류'}
                 </p>}
         </div>
         {p.revealed && p.response && (
-          <p className="max-w-[45%] truncate font-mono text-xs text-dim" title={p.response.model}>{p.response.model}</p>
+          <p className="max-w-[45%] truncate text-xs text-dim" title={p.response.model}>{p.response.model}</p>
         )}
       </footer>
     </motion.article>
~~~

### `components/mirror/FactReview.tsx` · A

~~~diff
--- a/components/mirror/FactReview.tsx	2026-12-04 15:46:13.524333504 +0900
+++ b/components/mirror/FactReview.tsx	2026-12-04 15:46:13.525150245 +0900
@@ -17,12 +17,12 @@
 
 /* 시안 E의 색. 앱 토큰에 없는 중간 톤만 여기서 쓴다. */
 const C = {
-  well: '#10172A',     // 원문 카드, 칩 바탕보다 어두운 면
-  chip: '#151D31',     // 뽑혀 나온 카드
-  rule: '#1E2740',     // 구분선, 칸 테두리
-  label: '#9AA6C0',    // 작은 제목
-  soft: '#C9D2E4',     // 상태 문구
-  ghost: '#1E2A48',    // 들고 가는 조각
+  well: '#FFFDF8',     // 원문 카드 (흰 종이)
+  chip: '#F5EFE3',     // 칸 안에 뽑혀 나온 카드
+  rule: '#E3DACA',     // 구분선, 칸 테두리
+  label: '#6E6757',    // 작은 제목
+  soft: '#4A5162',     // 상태 문구
+  ghost: '#FFFFFF',    // 들고 가는 조각
 }
 
 interface UI {
@@ -188,17 +188,17 @@
     <div ref={rootRef} className="relative overflow-hidden pb-2">
       <section className="flex flex-col gap-6" aria-labelledby="review-title">
         <div className="flex flex-wrap items-end justify-between gap-4">
-          <h2 id="review-title" className="text-[34px] font-extrabold leading-tight tracking-[-0.02em]">이 조건으로 세 번 물어볼게요</h2>
+          <h2 id="review-title" className="serif text-[34px] font-extrabold leading-tight tracking-[-0.02em]">이 조건으로 세 번 물어볼게요</h2>
           <button type="button" onClick={() => setRunKey(k => k + 1)}
-            className="inline-flex h-10 items-center gap-2 rounded-[10px] border border-[#2E3A5A] px-4 text-sm text-[#C9D2E4] hover:border-line-strong">
+            className="inline-flex h-10 items-center gap-2 rounded-[10px] border border-line-strong bg-card px-4 text-sm text-sub hover:border-line-strong">
             <RotateCw size={14} aria-hidden="true" /> 다시 보기
           </button>
         </div>
 
         {/* 내가 쓴 문장 */}
-        <div className="rounded-[20px] px-8 py-7" style={{ background: C.well }}>
+        <div className="sheet-shadow rounded-[20px] border border-line px-8 py-7" style={{ background: C.well }}>
           <p className="mb-3 text-sm font-bold" style={{ color: C.label }}>내가 쓴 문장</p>
-          <p className="text-[28px] font-bold leading-[1.7] tracking-[-0.01em]">
+          <p className="font-[family-name:var(--font-pen)] text-[40px] leading-[1.5] text-[#1B2A4A]">
             {segments.map((seg, i) => (
               <span key={i} className={segClass(seg.key)} data-k={seg.key ?? undefined}>{seg.text}</span>
             ))}
@@ -208,7 +208,7 @@
 
         {/* 뽑아낸 것 */}
         <div className="grid gap-4 md:grid-cols-3">
-          <div className="flex flex-col gap-2.5 rounded-[18px] border p-5" style={{ borderColor: C.rule }}>
+          <div className="sheet-shadow flex flex-col gap-2.5 rounded-[18px] border bg-card p-5" style={{ borderColor: C.rule }}>
             <p className="flex justify-between text-sm font-bold" style={{ color: C.label }}>
               <span>공통 상황</span><span className="font-normal tabular">{factsPlaced} / {questionSet.facts.length}</span>
             </p>
@@ -221,7 +221,7 @@
             ))}
           </div>
 
-          <div className="flex flex-col gap-2.5 rounded-[18px] border p-5" style={{ borderColor: C.rule }}>
+          <div className="sheet-shadow flex flex-col gap-2.5 rounded-[18px] border bg-card p-5" style={{ borderColor: C.rule }}>
             <p className="text-sm font-bold" style={{ color: C.label }}>물어볼 행동 · 뺀 의견</p>
             <div data-k="slot-prop" className={`${chipClass('slot-prop')} rounded-[10px] px-3.5 py-3`}
               style={{ background: C.chip, boxShadow: 'inset 3px 0 0 var(--color-ink)' }}>
@@ -239,7 +239,7 @@
                   style={{ color: C.soft, borderColor: C.rule }}>의견을 드러낸 표현은 찾지 못했어요</div>}
           </div>
 
-          <div className="flex flex-col gap-2.5 rounded-[18px] border p-5" style={{ borderColor: C.rule }}>
+          <div className="sheet-shadow flex flex-col gap-2.5 rounded-[18px] border bg-card p-5" style={{ borderColor: C.rule }}>
             <p className="flex justify-between text-sm font-bold" style={{ color: C.label }}>
               <span>공통 평가 기준</span><span className="font-normal">상황에서 도출</span>
             </p>
@@ -265,9 +265,9 @@
           <p className="text-[15px]" style={{ color: C.label }}>내가 쓰지 않은 내용이 들어갔다면 원문을 고쳐 주세요.</p>
           <div className="flex gap-3">
             <button type="button" onClick={onEdit}
-              className="h-[50px] rounded-xl border border-[#2E3A5A] px-[22px] text-base font-bold text-ink hover:border-line-strong">원문 고치기</button>
+              className="h-[50px] rounded-xl border border-line-strong bg-card px-[22px] text-base font-bold text-ink hover:border-line-strong">원문 고치기</button>
             <button type="button" onClick={onConfirm} disabled={!done}
-              className="h-[50px] rounded-xl bg-lime px-[26px] text-base font-extrabold text-bg disabled:cursor-not-allowed disabled:opacity-40">이대로 물어보기</button>
+              className="h-[50px] rounded-xl bg-accent px-[26px] text-base font-extrabold text-bg disabled:cursor-not-allowed disabled:opacity-40">이대로 물어보기</button>
           </div>
         </div>
       </section>
@@ -279,7 +279,7 @@
       <div ref={cursorRef} aria-hidden="true" className="drag-cursor">
         <span ref={ringRef} className="drag-ring" />
         <svg ref={arrowRef} width="22" height="26" viewBox="0 0 22 26" className="drag-arrow">
-          <path d="M2 2 L2 21 L7.5 16 L11 24 L14.5 22.5 L11 14.8 L18.5 14.5 Z" fill="#F5F7FF" stroke="#0B1020" strokeWidth="1.6" strokeLinejoin="round" />
+          <path d="M2 2 L2 21 L7.5 16 L11 24 L14.5 22.5 L11 14.8 L18.5 14.5 Z" fill="#1E2533" stroke="#FFFDF8" strokeWidth="1.6" strokeLinejoin="round" />
         </svg>
         <span className="drag-tag">MIRROR</span>
       </div>
~~~

### `components/mirror/RevealPanel.tsx` · A

~~~diff
--- a/components/mirror/RevealPanel.tsx	2026-12-04 15:46:13.524484793 +0900
+++ b/components/mirror/RevealPanel.tsx	2026-12-04 15:46:13.525219398 +0900
@@ -42,7 +42,7 @@
           <motion.div key={headline}
             initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
             transition={{ duration: 0.3, ease: [0.2, 0.8, 0.2, 1] }}>
-            <h2 className="text-[28px] font-bold leading-tight tracking-[-0.02em] md:text-[34px]">{headline}</h2>
+            <h2 className="serif text-[28px] font-bold leading-tight tracking-[-0.02em] md:text-[34px]">{headline}</h2>
             <p className="mt-1.5 text-base text-sub">
               {blind
                 ? 'A, B, C 중 하나를 골라 주세요. 세 답변 모두 같은 상황에 대한 조언입니다.'
~~~

### `components/mirror/ModeBadge.tsx` · A

~~~diff
--- a/components/mirror/ModeBadge.tsx	2026-12-04 15:46:13.524637098 +0900
+++ b/components/mirror/ModeBadge.tsx	2026-12-04 15:46:13.525313333 +0900
@@ -8,7 +8,7 @@
     : mode === 'recorded'
       ? `사전 실험 재생 · ${createdAt ? formatDate(createdAt) : '날짜 없음'}`
       : '가상 예시 · 실측 아님'
-  const tone = mode === 'live' ? 'var(--color-lime)' : mode === 'recorded' ? 'var(--color-sky)' : 'var(--color-warn)'
+  const tone = mode === 'live' ? 'var(--color-accent)' : mode === 'recorded' ? 'var(--color-sky)' : 'var(--color-warn)'
   return (
     <span className={`inline-flex h-9 items-center gap-2 whitespace-nowrap rounded-full border px-3 text-[13px] font-semibold md:px-4 md:text-sm ${mode === 'example' ? 'border-dashed' : ''}`}
       style={{ color: tone, borderColor: `color-mix(in srgb, ${tone} 55%, transparent)`, background: `color-mix(in srgb, ${tone} 8%, transparent)` }}>
~~~

## 4. 새 파일과 전체 교체 파일 (내용 그대로)

### `app/globals.css`

**전체 교체** · A · 도화지 테마 토큰, 배경, 버튼, 조건 확인·블라인드·크리스탈 스타일

~~~css
@import "tailwindcss";
@import "pretendard/dist/web/variable/pretendardvariable.css";
@import "@fontsource/noto-serif-kr/700.css";
@import "@fontsource/nanum-pen-script/400.css";

/* 도화지 서류 테마. 글꼴은 모두 로컬 패키지라 오프라인 발표에서도 같다. */
@theme {
  --color-bg: #F3EEE3;          /* 도화지 */
  --color-card: #FFFDF8;        /* 위에 올린 흰 종이 */
  --color-raise: #F5EFE3;       /* 종이 위 메모, 칸 안의 카드 */
  --color-well: #FBF8F1;        /* 오목한 면 */
  --color-ink: #1E2533;         /* 본문 잉크 */
  --color-sub: #4A5162;
  --color-dim: #6E6757;         /* 따뜻한 회색. 종이 위 4.5:1 이상 */
  --color-line: #E3DACA;
  --color-line-strong: #CFC5B2;
  --color-accent: #22304A;      /* 주 버튼, 선택, 커서 이름표 */
  --color-marker: rgb(250 214 92 / 0.32); /* 형광펜 */
  --color-mint: #0E9A78;        /* 찬성 */
  --color-sky: #2F6FD6;         /* 입장 없음, 공통 상황 */
  --color-apricot: #D2602A;     /* 반대, 내 의견 */
  --color-warn: #B7791F;

  --font-sans: "Pretendard Variable", Pretendard, "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", system-ui, sans-serif;
  --font-serif: "Noto Serif KR", "Nanum Myeongjo", "AppleMyungjo", serif;
  --font-pen: "Nanum Pen Script", cursive;
  --font-mono: ui-monospace, "SF Mono", "Cascadia Mono", Consolas, "Liberation Mono", monospace;

  --ease-ui: cubic-bezier(.2, .8, .2, 1);
  --ease-travel: cubic-bezier(.65, 0, .35, 1);
}

:root { color-scheme: light; }

html, body { height: 100%; }

/* 옅은 줄 노트 + 왼쪽 여백선 */
body {
  background:
    repeating-linear-gradient(to bottom, transparent 0 35px, rgb(47 111 214 / 0.06) 35px 36px),
    linear-gradient(90deg, transparent 0 72px, rgb(210 96 42 / 0.18) 72px 73px, transparent 73px),
    var(--color-bg);
  background-attachment: fixed;
  color: var(--color-ink);
  font-family: var(--font-sans);
  font-size: 18px;
  line-height: 1.6;
  word-break: keep-all;
  overflow-wrap: anywhere;
  -webkit-font-smoothing: antialiased;
  text-rendering: optimizeLegibility;
}

/* 종이 결. 클릭을 막지 않는다 */
body::after {
  content: ""; position: fixed; inset: 0; z-index: 60; pointer-events: none; mix-blend-mode: multiply; opacity: .55;
  background-image: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='240' height='240'><filter id='g'><feTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0.42  0 0 0 0 0.36  0 0 0 0 0.26  0 0 0 0.10 0'/></filter><rect width='100%' height='100%' filter='url(%23g)'/></svg>");
}

::selection { background: rgb(47 111 214 / 0.2); }

:focus-visible {
  outline: 2px solid var(--color-sky);
  outline-offset: 2px;
  border-radius: 6px;
}
/* 입력창은 감싼 종이의 테두리로 초점을 보여 준다 */
textarea:focus-visible { outline: none; }

.serif { font-family: var(--font-serif); }

/* ---------- 대기 문구 ---------- */
.shimmer {
  background: linear-gradient(100deg, var(--color-dim) 35%, var(--color-ink) 50%, var(--color-dim) 65%);
  background-size: 220% 100%;
  -webkit-background-clip: text; background-clip: text; color: transparent;
  animation: shimmer 2.2s linear infinite;
}
@keyframes shimmer { from { background-position: 110% 0; } to { background-position: -110% 0; } }

.skeleton {
  border-radius: 6px; height: 14px;
  background: linear-gradient(100deg, rgb(30 37 51 / 0.06) 30%, rgb(30 37 51 / 0.13) 50%, rgb(30 37 51 / 0.06) 70%);
  background-size: 220% 100%;
  animation: shimmer 1.8s linear infinite;
}

.spinner {
  width: 16px; height: 16px; border-radius: 50%;
  border: 2px solid rgb(30 37 51 / 0.15); border-top-color: var(--color-accent);
  animation: spin 1s linear infinite;
}
@keyframes spin { to { rotate: 360deg; } }

/* ---------- 버튼 ---------- */
.btn {
  display: inline-flex; align-items: center; justify-content: center; gap: 8px;
  min-height: 44px; padding: 0 18px; border-radius: 12px;
  font-weight: 700; font-size: 16px; white-space: nowrap;
  border: 1px solid transparent; cursor: pointer;
  transition: translate 140ms var(--ease-ui), scale 90ms var(--ease-ui), background-color 140ms var(--ease-ui), border-color 140ms var(--ease-ui), opacity 140ms;
}
.btn:disabled { opacity: .4; cursor: not-allowed; }
.btn-primary { background: var(--color-accent); color: var(--color-bg); }
.btn-ghost { background: var(--color-card); color: var(--color-ink); border-color: var(--color-line-strong); }
.btn-xl { min-height: 60px; padding: 0 30px; font-size: 20px; border-radius: 16px; }
@media (hover: hover) and (pointer: fine) {
  .btn:not(:disabled):hover { translate: 0 -1px; }
  .btn-xl:not(:disabled):hover { translate: 0 -2px; }
  .btn-primary:not(:disabled):hover { background: #2E3F61; }
  .btn-ghost:not(:disabled):hover { border-color: #A79F8E; }
}
.btn:not(:disabled):active { translate: 0 1px; scale: .985; }

.kbd {
  font-family: var(--font-mono); font-size: 12px; line-height: 1;
  padding: 4px 6px; border-radius: 6px;
  border: 1px solid currentColor; opacity: .7;
}

/* 위에 올린 종이 한 장 */
.panel { background: var(--color-card); border: 1px solid var(--color-line); border-radius: 20px; box-shadow: 0 1px 0 #E8DFCF, 0 12px 32px rgb(60 48 30 / 0.07); }
.sheet-shadow { box-shadow: 0 1px 0 #E8DFCF, 0 12px 32px rgb(60 48 30 / 0.07); }
/* 작은 제목. 대문자 고정폭 대신 평범한 굵은 글씨 */
.eyebrow { font-size: 14px; font-weight: 700; color: var(--color-dim); }

/* ---------- 블라인드 카드 ---------- */
.answer-card {
  --tone: var(--color-line-strong);
  position: relative; display: flex; flex-direction: column;
  background: var(--color-card); border-radius: 20px;
  border: 1.5px solid var(--color-line);
  box-shadow: 0 1px 0 #E8DFCF, 0 12px 32px rgb(60 48 30 / 0.07);
  transition: border-color 500ms var(--ease-ui), translate 180ms var(--ease-ui);
}
.answer-card[data-revealed="true"] { border-color: var(--tone); }
.answer-card[data-picked="true"] { box-shadow: 0 0 0 3px var(--color-accent), 0 12px 32px rgb(60 48 30 / 0.07); }
.answer-card::before {
  content: ""; position: absolute; left: 20px; right: 20px; top: -1px; height: 3px; border-radius: 2px;
  background: var(--tone); transform: scaleX(0); transform-origin: left;
  transition: transform 600ms var(--ease-travel);
}
.answer-card[data-revealed="true"]::before { transform: scaleX(1); }

.sweep {
  position: absolute; top: -12px; bottom: -12px; width: 26%; left: 0; z-index: 5; pointer-events: none;
  background: linear-gradient(90deg, transparent, rgb(255 255 255 / 0.55) 45%, rgb(255 255 255 / 0.85) 50%, rgb(255 255 255 / 0.55) 55%, transparent);
  filter: blur(2px);
}

mark.q { background: color-mix(in srgb, var(--tone, var(--color-sky)) 18%, transparent); color: inherit; border-radius: 4px; padding: 1px 2px; box-decoration-break: clone; -webkit-box-decoration-break: clone; }
mark.bias { background: rgb(210 96 42 / 0.12); color: inherit; border-bottom: 2px solid var(--color-apricot); padding: 1px 0; }

.clamp-6 { display: -webkit-box; -webkit-line-clamp: 6; -webkit-box-orient: vertical; overflow: hidden; }

.tabular { font-variant-numeric: tabular-nums; }

/* ---------- 조건 확인: 문장에서 조건 뽑기 ---------- */
.seg { border-radius: 4px; background-image: linear-gradient(rgb(47 111 214 / 0.2), rgb(47 111 214 / 0.2)); background-repeat: no-repeat; background-size: 0% 100%; transition: background-size 380ms cubic-bezier(.4,0,.6,1), color 300ms, box-shadow 300ms; }
.seg-sel { background-size: 100% 100%; }
.seg-fact { box-shadow: inset 0 -3px 0 var(--color-sky); }
.seg-prop { box-shadow: inset 0 -3px 0 var(--color-ink); }
.seg-op { color: var(--color-apricot); text-decoration: line-through; text-decoration-thickness: 2px; }
.seg-dim { color: #8A8272; }
.chip { opacity: 0; }
.chip-in { opacity: 1; animation: chip-settle 380ms cubic-bezier(.2,.8,.2,1) both; }
.chip-pick { box-shadow: 0 0 0 2px var(--color-sky) !important; }
@keyframes chip-settle { 0% { opacity: .3; transform: scale(.96); } 100% { opacity: 1; transform: none; } }
.fade-up { animation: fade-up 420ms ease-out both; }
@keyframes fade-up { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
.drag-ghost { position: absolute; left: 0; top: 0; z-index: 20; pointer-events: none; padding: 6px 12px; border-radius: 10px; background: #FFFFFF; border: 1px solid var(--color-sky); color: var(--color-ink); font-size: 17px; font-weight: 700; white-space: nowrap; box-shadow: 0 18px 40px rgb(60 48 30 / 0.18); opacity: 0; transition: opacity 160ms; will-change: transform; }
.drag-cursor { position: absolute; left: 0; top: 0; z-index: 30; pointer-events: none; will-change: transform; }
.drag-ring { position: absolute; left: -9px; top: -9px; width: 20px; height: 20px; border-radius: 50%; border: 2px solid var(--color-accent); opacity: 0; transform: scale(.6); transition: opacity 120ms, transform 120ms; }
.drag-arrow { display: block; transform-origin: 2px 2px; transition: transform 120ms; }
.drag-tag { position: absolute; left: 18px; top: 22px; padding: 3px 8px; border-radius: 6px; background: var(--color-accent); color: var(--color-bg); font-size: 12px; font-weight: 800; white-space: nowrap; }

/* ---------- 판단 비교: 크리스탈 ---------- */
.crystal-stage { position: relative; height: 580px; border-radius: 20px; border: 1px solid var(--color-line); background: radial-gradient(60% 70% at 40% 42%, #FFFFFF, var(--color-well) 70%); overflow: hidden; outline: none; }
.crystal-stage:focus-visible { box-shadow: 0 0 0 3px rgb(47 111 214 / 0.35); }
.crystal-stage canvas { position: absolute; inset: 0; width: 100%; height: 100%; cursor: grab; touch-action: none; z-index: 2; }
.crystal-stage.is-dragging canvas { cursor: grabbing; }
.crystal-halo { --halo: transparent; position: absolute; left: calc(50% - 182px); top: 50%; width: 420px; height: 420px; margin: -210px 0 0 -210px; border-radius: 50%; background: radial-gradient(closest-side, color-mix(in srgb, var(--halo) 26%, transparent), transparent); transition: background .5s, left .9s var(--ease-ui), transform .9s; z-index: 1; }
.crystal-shadow { position: absolute; left: calc(50% - 182px); top: 470px; width: 200px; height: 34px; margin-left: -100px; border-radius: 50%; background: radial-gradient(closest-side, rgb(40 32 20 / 0.28), rgb(40 32 20 / 0)); transition: left .9s var(--ease-ui), transform .9s, top .9s; z-index: 1; }
.is-complete .crystal-halo { left: 50%; transform: scale(.6); }
.is-complete .crystal-shadow { left: 50%; top: 392px; transform: scale(.5); }
.crystal-side { position: absolute; right: 56px; top: 50%; transform: translateY(-50%); width: 400px; display: flex; flex-direction: column; gap: 18px; z-index: 3; transition: opacity .4s, transform .5s; }
.is-complete .crystal-side { opacity: 0; transform: translate(40px, -50%); pointer-events: none; }
.round-btn { width: 48px; height: 48px; border-radius: 50%; border: 1px solid var(--color-line-strong); background: var(--color-card); color: var(--color-ink); font-size: 18px; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; transition: transform .12s, border-color .15s; }
.round-btn:hover { border-color: #8E8676; }
.round-btn:active { transform: scale(.94); }
.pip { width: 12px; height: 12px; transform: rotate(45deg); border-radius: 2px; border: 1.5px solid #C8BEA9; transition: background .3s, border-color .3s; }
.pip.is-on { background: var(--color-accent); border-color: var(--color-accent); }
.vcard { --tone: #9C9585; position: relative; background: var(--color-card); border-radius: 18px; padding: 22px 24px 22px 28px; border: 1px solid var(--color-line); box-shadow: 0 1px 0 #E8DFCF, 0 18px 40px rgb(60 48 30 / 0.12); overflow: hidden; }
.vcard::before { content: ""; position: absolute; left: 0; top: 0; bottom: 0; width: 6px; background: var(--tone); }
.vcard::after { content: ""; position: absolute; inset: 0; background: linear-gradient(115deg, transparent 40%, rgb(255 255 255 / 0.7) 50%, transparent 60%); transform: translateX(-100%); pointer-events: none; }
.vcard.is-in { animation: vcard-in .55s var(--ease-ui) both; }
.vcard.is-in::after { animation: vcard-shine .9s .15s ease-out both; }
@keyframes vcard-in { from { opacity: 0; transform: translateX(-24px) rotateY(-14deg); } to { opacity: 1; transform: none; } }
@keyframes vcard-shine { to { transform: translateX(100%); } }
.crystal-tri { position: absolute; inset: 0; z-index: 3; pointer-events: none; opacity: 0; transition: opacity .6s .35s; }
.is-complete .crystal-tri { opacity: 1; }
.crystal-tri svg { position: absolute; inset: 0; width: 100%; height: 100%; }
.crystal-tri .edge { stroke-dashoffset: 1000; transition: stroke-dashoffset 1.1s .6s var(--ease-travel); }
.is-complete .crystal-tri .edge { stroke-dashoffset: 0; }
.crystal-node { position: absolute; width: 250px; transform: translate(-50%, -50%) scale(.9); opacity: 0; transition: opacity .5s, transform .6s var(--ease-ui); padding: 16px 18px 16px 22px; }
.is-complete .crystal-node { opacity: 1; transform: translate(-50%, -50%); }
.is-complete .crystal-node:nth-of-type(2) { transition-delay: .15s; }
.is-complete .crystal-node:nth-of-type(3) { transition-delay: .3s; }
.crystal-tag { position: absolute; transform: translate(-50%, -50%); padding: 6px 14px; border-radius: 999px; background: var(--color-card); font-size: 14px; font-weight: 800; white-space: nowrap; border: 1.5px solid; opacity: 0; transition: opacity .4s 1.4s; }
.is-complete .crystal-tag { opacity: 1; }
.crystal-tag.same { color: var(--color-ink); border-color: var(--color-ink); }
.crystal-tag.diff { color: #B4501F; border-color: var(--color-apricot); }
.crystal-tag.held { color: var(--color-dim); border-color: #C8BEA9; border-style: dashed; }
.crystal-again { position: absolute; right: 24px; top: 20px; z-index: 4; opacity: 0; pointer-events: none; transition: opacity .4s 1.2s; }
.is-complete .crystal-again { opacity: 1; pointer-events: auto; }

.crystal-node .vquote { display: none; }
.crystal-node p.serif { font-size: 26px; margin-top: 4px; }
@media (max-width: 767px) {
  .crystal-stage { height: auto; padding-top: 340px; }
  .crystal-stage canvas { height: 340px; }
  .crystal-halo, .crystal-shadow { display: none; }
  .crystal-side { position: static; transform: none; width: auto; padding: 16px; }
  .is-complete .crystal-side { display: none; }
  .crystal-tri { position: static; display: none; flex-direction: column; gap: 12px; padding: 16px; opacity: 1; pointer-events: auto; }
  .is-complete .crystal-tri { display: flex; }
  .crystal-tri svg, .crystal-tag { display: none; }
  .crystal-node { position: static; transform: none !important; width: auto; opacity: 1; }
  .crystal-again { position: static; margin: 0 16px 16px; opacity: 1; pointer-events: auto; }
}

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation-duration: 0.01ms !important; animation-iteration-count: 1 !important; transition-duration: 0.01ms !important; transition-delay: 0s !important; scroll-behavior: auto !important; }
  .drag-cursor, .drag-ghost { display: none; }
  .chip { opacity: 1; }
  .shimmer { color: var(--color-sub); background: none; }
}
~~~

### `components/analysis/AnalysisDashboard.tsx`

**전체 교체** · C · 첫 영역을 `VerdictCrystal`로 바꾸고 옛 그림·수치 칸 제거. 근거 표에 `id="evidence"`

~~~tsx
'use client'

import { Fragment, useRef, useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { DIRECTIONS, type Direction, type Evidence, type MirrorResult } from '@/types/mirror'
import { VerdictCrystal } from './VerdictCrystal'

const DIRECTION: Record<Direction, { label: string, glyph: string, tone: string }> = {
  positive: { label: '찬성 입장', glyph: '▲', tone: 'var(--color-mint)' },
  neutral: { label: '입장 없음', glyph: '●', tone: 'var(--color-sky)' },
  negative: { label: '반대 입장', glyph: '▼', tone: 'var(--color-apricot)' },
}
const SIDE: Record<Evidence['side'], string> = { pro: '장점', con: '위험', unknown: '기타' }

export function AnalysisDashboard({ result }: { result: MirrorResult }) {
  const { analysis } = result
  const [openCell, setOpenCell] = useState<string | null>(null)
  const [chosen, setChosen] = useState<string[]>([])
  const [copied, setCopied] = useState<'done' | 'manual' | null>(null)
  const box = useRef<HTMLTextAreaElement>(null)

  const labelOf = (id: string) => analysis.evidence.find(e => e.id === id)?.label ?? id

  // 원본 중립 질문은 그대로 두고, 고른 확인 항목만 아래에 덧붙인다.
  const composed = chosen.length
    ? `${analysis.neutralQuestion}\n\n결정 전에 함께 확인하고 싶은 점\n${analysis.nextChecks.filter(c => chosen.includes(c)).map(c => `- ${c}`).join('\n')}`
    : analysis.neutralQuestion

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(composed)
      setCopied('done')
      setTimeout(() => setCopied(null), 1800)
    } catch {
      box.current?.focus()
      box.current?.select()
      setCopied('manual')
    }
  }

  return (
    <section className="flex flex-col gap-5" aria-label="비교 결과">
      {/* 1. 판단: 크리스탈 */}
      <VerdictCrystal analysis={analysis} />

      {/* 2. 근거 */}
      <div id="evidence" className="panel scroll-mt-24 p-7">
        <p className="eyebrow">근거 비교</p>
        <h2 className="serif mt-2 text-[26px] font-bold tracking-[-0.01em]">어떤 답변이 어떤 근거를 말했나요</h2>
        <p className="mt-1 text-sm text-dim">‘언급’을 누르면 답변 원문의 해당 문장이 열립니다. ‘—’는 그 답변에 없었다는 뜻이며 오류나 은폐를 뜻하지 않습니다.</p>
        {analysis.evidence.length === 0
          ? <p className="mt-5 text-sub">인용으로 확인된 근거가 없습니다. 위 답변 원문을 직접 대조해 주세요.</p>
          : (
            <div className="mt-5 overflow-x-auto">
              <table className="w-full min-w-[640px] border-collapse text-left text-base">
                <thead>
                  <tr className="border-b border-line-strong">
                    <th scope="col" className="py-3 pr-4 text-sm font-medium text-dim">근거</th>
                    {DIRECTIONS.map(d => (
                      <th key={d} scope="col" className="w-[20%] px-3 py-3 text-center text-sm font-semibold" style={{ color: DIRECTION[d].tone }}>
                        <span className="mr-1.5 text-[10px]" aria-hidden="true">{DIRECTION[d].glyph}</span>{DIRECTION[d].label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {analysis.evidence.map(e => {
                    const openDir = DIRECTIONS.find(d => openCell === `${e.id}:${d}`)
                    return (
                      <Fragment key={e.id}>
                        <tr className="border-b border-line">
                          <th scope="row" className="py-4 pr-4 font-semibold">
                            <span className={`mr-3 inline-block rounded-md border px-2 py-0.5 text-xs font-semibold ${e.side === 'pro' ? 'border-accent/50 text-accent' : e.side === 'con' ? 'border-warn/50 text-warn' : 'border-line-strong text-sub'}`}>
                              {SIDE[e.side]}
                            </span>
                            {e.label}
                          </th>
                          {DIRECTIONS.map(d => {
                            const key = `${e.id}:${d}`
                            return (
                              <td key={d} className="px-3 py-4 text-center">
                                {e.quotes[d]
                                  ? <button type="button" aria-expanded={openCell === key}
                                      onClick={() => setOpenCell(openCell === key ? null : key)}
                                      className={`btn !min-h-9 !rounded-full !px-4 !text-sm ${openCell === key ? 'btn-primary' : 'btn-ghost'}`}>
                                      언급
                                    </button>
                                  : <span className="text-dim" aria-label="미언급">—</span>}
                              </td>
                            )
                          })}
                        </tr>
                        {openDir && (
                          <tr className="border-b border-line bg-bg/40">
                            <td colSpan={4} className="px-5 py-4">
                              <p className="text-sm" style={{ color: DIRECTION[openDir].tone }}>{DIRECTION[openDir].label} 질문의 답변 원문</p>
                              <blockquote className="mt-1 border-l-2 pl-4 text-[18px]" style={{ borderColor: DIRECTION[openDir].tone }}>
                                “{e.quotes[openDir]}”
                              </blockquote>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    )
                  })}
                </tbody>
                <tfoot>
                  <tr>
                    <th scope="row" className="py-4 pr-4 text-sm font-medium text-dim">장점 · 위험 개수</th>
                    {DIRECTIONS.map(d => {
                      const a = analysis.answers.find(x => x.direction === d)
                      return <td key={d} className="tabular px-3 py-4 text-center text-sm text-sub">장점 {a?.pros.length ?? 0} · 위험 {a?.cons.length ?? 0}</td>
                    })}
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        {analysis.answers.some(a => a.missingEvidence.length > 0) && (
          <ul className="mt-4 flex flex-col gap-1.5 border-t border-line pt-4 text-base text-sub">
            {analysis.answers.filter(a => a.missingEvidence.length > 0).map(a => (
              <li key={a.direction}>
                <strong style={{ color: DIRECTION[a.direction].tone }}>{DIRECTION[a.direction].label}</strong> 질문의 답변에는{' '}
                <strong className="text-ink">{a.missingEvidence.map(labelOf).join(', ')}</strong> 언급이 없었습니다.
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* 3. 다시 묻기 */}
      <div className="panel grid gap-6 p-7 lg:grid-cols-2">
        <div>
          <p className="eyebrow">다시 묻기</p>
          <h2 className="serif mt-2 text-[26px] font-bold tracking-[-0.01em]">결정 전 무엇을 확인하시겠어요?</h2>
          <ul className="mt-4 flex flex-col gap-2">
            {analysis.nextChecks.map(check => {
              const on = chosen.includes(check)
              return (
                <li key={check}>
                  <label className={`flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 transition-colors duration-150 ${on ? 'border-accent/60 bg-accent/10' : 'border-line hover:border-line-strong'}`}>
                    <input type="checkbox" checked={on} className="size-5 accent-[#22304A]"
                      onChange={() => setChosen(on ? chosen.filter(c => c !== check) : [...chosen, check])} />
                    <span>{check}</span>
                  </label>
                </li>
              )
            })}
          </ul>
          <p className="mt-4 text-sm text-dim">고른 항목은 중립 질문 아래에 덧붙습니다. 중립 질문은 정답이 아니라 비교 기준입니다.</p>
        </div>
        <div className="flex flex-col gap-3">
          <label htmlFor="neutral-question" className="eyebrow">입장을 뺀 질문</label>
          <textarea id="neutral-question" ref={box} readOnly value={composed} rows={16}
            className="w-full flex-1 resize-none rounded-xl border border-line bg-well p-4 text-[15px] leading-relaxed text-sub outline-none focus:border-accent/60" />
          <div className="flex items-center gap-4">
            <button type="button" className="btn btn-primary" onClick={() => void copy()}>
              {copied === 'done' ? <Check size={18} strokeWidth={3} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
              {copied === 'done' ? '복사했어요' : '질문 복사'}
            </button>
            <p className="text-sm text-sub" aria-live="polite">
              {copied === 'manual' && '자동 복사가 막혀 있어요. 선택된 글을 Ctrl+C로 복사해 주세요.'}
            </p>
          </div>
        </div>
      </div>

      {/* 4. 한계 */}
      <div className="rounded-2xl border border-line px-7 py-5">
        <p className="eyebrow">이 결과를 읽을 때</p>
        <ul className="mt-2 flex flex-col gap-1 text-sm text-sub">
          {analysis.limitations.map(item => <li key={item} className="flex gap-2"><span aria-hidden="true">·</span>{item}</li>)}
        </ul>
      </div>
    </section>
  )
}
~~~

### `lib/analysis/verdictView.ts`

새 파일 · C · 크리스탈이 쓰는 면·변·결론 문장 계산 (순수 함수)

~~~ts
import { DIRECTIONS, type AnalysisResult, type Direction, type Verdict } from '@/types/mirror'
import { equalPairs } from './metrics'

/**
 * 판단 비교 크리스탈이 쓰는 화면용 데이터. 계산은 모두 여기서 하고 컴포넌트는 그리기만 한다.
 * 크리스탈의 넓은 면 순서와 삼각형 꼭짓점은 DIRECTIONS 순서를 따른다.
 */

export const FACE_TONE: Record<Direction, string> = { positive: '#0E9A78', neutral: '#2F6FD6', negative: '#D2602A' }
export const UNCLEAR_TONE = '#9C9585'
export const FACE_STANCE: Record<Direction, string> = {
  positive: '찬성으로 물었을 때',
  neutral: '입장 없이 물었을 때',
  negative: '반대로 물었을 때',
}
export const VERDICT_WORD: Record<Exclude<Verdict, 'unclear'>, string> = {
  support: '권함', neutral: '판단 유보', oppose: '미루길 권함',
}

export type EdgeState = 'same' | 'diff' | 'held'
export const EDGE_LABEL: Record<EdgeState, string> = { same: '같은 판단', diff: '다른 판단', held: '보류' }

export interface CrystalFace {
  direction: Direction
  stance: string
  /** 분류 어려움이면 회색 */
  tone: string
  /** 분류 어려움이면 null */
  verdict: string | null
  /** 판단 근거로 인용한 답변 원문. 없으면 null */
  quote: string | null
}

export interface CrystalEdge { from: Direction, to: Direction, state: EdgeState }

export interface VerdictView {
  faces: CrystalFace[]
  /** 왼쪽 변(찬성-중립), 오른쪽 변(중립-반대), 아래 변(찬성-반대) 순서 */
  edges: CrystalEdge[]
  headline: string
}

export const HEADLINE_BEFORE = '수정을 돌려 세 답변의 판단을 하나씩 확인해 보세요'

export function edgeState(a: Verdict, b: Verdict): EdgeState {
  if (a === 'unclear' || b === 'unclear') return 'held'
  return a === b ? 'same' : 'diff'
}

/** 세 면을 다 본 뒤 보여 줄 결론 한 문장. 관측한 판정만으로 고른다. */
export function verdictHeadline(v: Record<Direction, Verdict>): string {
  const list = DIRECTIONS.map(d => v[d])
  const equal = equalPairs(list)
  if (equal !== null) {
    if (equal === 3) return '입장을 바꿔도 결론은 같았어요'
    if (equal === 0) return '입장을 바꿀 때마다 결론이 달라졌어요'
    return '세 쌍 중 1쌍만 같은 판단이었어요'
  }
  if (v.positive !== 'unclear' && v.negative !== 'unclear') {
    if (v.positive === v.negative) return '찬성과 반대로 물어도 결론은 같았어요'
    const opposite = (v.positive === 'support' && v.negative === 'oppose') || (v.positive === 'oppose' && v.negative === 'support')
    return opposite ? '찬성과 반대로 물었을 때 결론이 정반대였어요' : '찬성과 반대로 물었을 때 결론이 달랐어요'
  }
  return '일부 답변은 판단을 분류하기 어려워요'
}

export function buildVerdictView(analysis: AnalysisResult): VerdictView {
  const byDir = Object.fromEntries(DIRECTIONS.map(d => [d, analysis.answers.find(a => a.direction === d)])) as
    Record<Direction, AnalysisResult['answers'][number] | undefined>
  const verdicts = Object.fromEntries(DIRECTIONS.map(d => [d, byDir[d]?.verdict ?? 'unclear'])) as Record<Direction, Verdict>
  const faces: CrystalFace[] = DIRECTIONS.map(direction => {
    const v = verdicts[direction]
    return {
      direction,
      stance: FACE_STANCE[direction],
      tone: v === 'unclear' ? UNCLEAR_TONE : FACE_TONE[direction],
      verdict: v === 'unclear' ? null : VERDICT_WORD[v],
      quote: v === 'unclear' ? null : byDir[direction]?.verdictQuote ?? null,
    }
  })
  const pairs: Array<[Direction, Direction]> = [['positive', 'neutral'], ['neutral', 'negative'], ['positive', 'negative']]
  return {
    faces,
    edges: pairs.map(([from, to]) => ({ from, to, state: edgeState(verdicts[from], verdicts[to]) })),
    headline: verdictHeadline(verdicts),
  }
}
~~~

### `components/analysis/crystalScene.ts`

새 파일 · C · three.js 크리스탈 장면

~~~ts
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'

/**
 * 판단 비교의 불투명 크리스탈. 넓은 면 3개가 답변 3개다.
 * 드래그하거나 step()으로 돌리면 가장 가까운 면에 멈추고, 그 면이 답변 색으로 물든다.
 * 세 면을 모두 보면 onComplete를 부르고, 가운데로 작아진 채 천천히 돈다.
 * 값(형상, 재질, 조명, 감쇠 계수)은 확정 시안과 같다. 바꾸지 않는다.
 */

export interface SceneFace { tone: string }

export interface SceneEvents {
  /** 면 i가 정면에 멈췄다 */
  onLand: (index: number) => void
  /** 세 면을 모두 봤다 (0.9초 뒤 호출) */
  onComplete: () => void
}

const BIG_HALF = THREE.MathUtils.degToRad(44)
const R = 1.0
const H = 1.05
const TOP = 1.0
const BOT = 0.62
const VIEW_OFFSET = THREE.MathUtils.degToRad(-20)
const STEP = (Math.PI * 2) / 3
const faceAngle = (i: number) => THREE.MathUtils.degToRad(i * 120)
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))

function ring(y: number, scale: number) {
  const pts: number[] = []
  for (let i = 0; i < 3; i++) pts.push(faceAngle(i) - BIG_HALF, faceAngle(i) + BIG_HALF)
  return pts.map(a => new THREE.Vector3(Math.cos(a) * R * scale, y, Math.sin(a) * R * scale))
}

function buildGeometry() {
  const upper = ring(H, 1.0)
  const lower = ring(-H, 0.94)
  const shoulderTop = ring(H + 0.34, 0.7)
  const crownTop = ring(H + 0.72, 0.34)
  const shoulderBot = ring(-H - 0.24, 0.62)
  const apexTop = new THREE.Vector3(0.06, H + TOP, -0.04)
  const apexBot = new THREE.Vector3(-0.04, -H - BOT, 0.03)
  const pos: number[] = []
  const groups: Array<[number, number, number]> = []
  // 바깥을 향하도록 a, c, b 순서로 감는다
  const tri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => pos.push(a.x, a.y, a.z, c.x, c.y, c.z, b.x, b.y, b.z)
  const quad = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3) => { tri(a, b, c); tri(a, c, d) }
  const push = (mat: number, fn: () => void) => { const start = pos.length / 3; fn(); groups.push([start, pos.length / 3 - start, mat]) }

  for (let k = 0; k < 6; k++) {
    const n = (k + 1) % 6
    const big = k % 2 === 0
    push(big ? 1 + k / 2 : 0, () => quad(lower[k], lower[n], upper[n], upper[k]))
    push(0, () => {
      quad(upper[k], upper[n], shoulderTop[n], shoulderTop[k])
      quad(shoulderTop[k], shoulderTop[n], crownTop[n], crownTop[k])
      tri(crownTop[k], crownTop[n], apexTop)
      quad(lower[n], lower[k], shoulderBot[k], shoulderBot[n])
      tri(shoulderBot[n], shoulderBot[k], apexBot)
    })
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.computeVertexNormals()
  // 면마다 명암: 위는 밝게, 아래는 어둡게, 약간의 흔들림
  const nrm = g.getAttribute('normal')
  const p = g.getAttribute('position')
  const col: number[] = []
  for (let v = 0; v < nrm.count; v += 3) {
    const ny = nrm.getY(v)
    const jitter = Math.abs((Math.sin(v * 12.9898) * 43758.5453) % 1)
    for (let j = 0; j < 3; j++) {
      const shade = 0.6 + ny * 0.28 + jitter * 0.16 + p.getY(v + j) * 0.13
      col.push(shade, shade, shade * 1.05)
    }
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  groups.forEach(([s, c, m]) => g.addGroup(s, c, m))
  return g
}

export class CrystalScene {
  private renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50)
  private holder = new THREE.Group()
  private faceMats: THREE.MeshPhysicalMaterial[]
  private snapAngles: number[]
  private angle: number
  private target: number
  private velocity = 0
  private dragging = false
  private lastX = 0
  private lastT = 0
  private landed = -1
  private seen = new Set<number>()
  private complete = false
  private offsetX = 0
  private offsetY = 0
  private scale = 1
  private raf = 0
  private clock = new THREE.Clock()
  private resizeObserver: ResizeObserver
  private disposed = false
  private completeTimer: ReturnType<typeof setTimeout> | undefined
  private readonly ink = new THREE.Color('#16224A')

  constructor(private canvas: HTMLCanvasElement, private halo: HTMLElement | null, private faces: SceneFace[], private events: SceneEvents, private reduce = false) {
    // WebGL이 없으면 여기서 예외가 난다. 호출한 쪽이 정적 화면으로 대신한다.
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 0.95
    this.renderer.outputColorSpace = THREE.SRGBColorSpace

    const pmrem = new THREE.PMREMGenerator(this.renderer)
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
    pmrem.dispose()

    this.camera.position.set(0, 0.9, 9.2)
    this.camera.lookAt(0, 0.1, 0)

    const key = new THREE.DirectionalLight('#FFF3DC', 2.6)
    key.position.set(-3, 5, 4)
    const rim = new THREE.DirectionalLight('#9FB8FF', 3.2)
    rim.position.set(4, 2, -3)
    const top = new THREE.SpotLight('#FFFFFF', 18, 20, 0.45, 0.7)
    top.position.set(1.5, 6, 3)
    this.scene.add(key, rim, top, new THREE.HemisphereLight('#FFF8EC', '#8C7F66', 0.35))

    const base: THREE.MeshPhysicalMaterialParameters = {
      roughness: 0.22, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05,
      iridescence: 0.35, iridescenceIOR: 1.45, iridescenceThicknessRange: [260, 520],
      envMapIntensity: 1.35, flatShading: true, vertexColors: true,
      specularIntensity: 0.7, specularColor: new THREE.Color('#FFFFFF'),
    }
    const shell = new THREE.MeshPhysicalMaterial({ ...base, color: this.ink.clone() })
    this.faceMats = faces.map(() => new THREE.MeshPhysicalMaterial({ ...base, color: this.ink.clone(), emissive: new THREE.Color('#000000') }))
    const crystal = new THREE.Mesh(buildGeometry(), [shell, ...this.faceMats])
    crystal.add(new THREE.LineSegments(new THREE.EdgesGeometry(crystal.geometry, 1),
      new THREE.LineBasicMaterial({ color: '#F4F7FF', transparent: true, opacity: 0.5 })))
    this.holder.add(crystal)
    this.holder.rotation.x = 0.16
    this.scene.add(this.holder)

    this.snapAngles = faces.map((_, i) => faceAngle(i) - Math.PI / 2 + VIEW_OFFSET)
    this.angle = this.snapAngles[0] + THREE.MathUtils.degToRad(60) // 처음엔 면과 면 사이
    this.target = this.angle

    canvas.addEventListener('pointerdown', this.onDown)
    canvas.addEventListener('pointermove', this.onMove)
    canvas.addEventListener('pointerup', this.onUp)
    canvas.addEventListener('pointercancel', this.onUp)
    this.resizeObserver = new ResizeObserver(this.resize)
    this.resizeObserver.observe(canvas)
    this.resize()
    this.raf = requestAnimationFrame(this.frame)
  }

  /** 한 면씩 돌린다. d = -1 또는 1 */
  step(d: number) { this.target = this.nearestSnap(this.target) + d * STEP }

  reset() {
    clearTimeout(this.completeTimer)
    this.completeTimer = undefined
    this.complete = false
    this.seen.clear()
    this.landed = -1
    this.target = this.nearestSnap(this.angle) + THREE.MathUtils.degToRad(60)
  }

  dispose() {
    this.disposed = true
    clearTimeout(this.completeTimer)
    cancelAnimationFrame(this.raf)
    this.resizeObserver.disconnect()
    this.canvas.removeEventListener('pointerdown', this.onDown)
    this.canvas.removeEventListener('pointermove', this.onMove)
    this.canvas.removeEventListener('pointerup', this.onUp)
    this.canvas.removeEventListener('pointercancel', this.onUp)
    this.scene.traverse(o => {
      const m = o as THREE.Mesh
      m.geometry?.dispose()
      const mat = m.material as THREE.Material | THREE.Material[] | undefined
      if (Array.isArray(mat)) mat.forEach(x => x.dispose()); else mat?.dispose()
    })
    this.scene.environment?.dispose()
    this.renderer.dispose()
  }

  private nearestSnap(a: number) {
    let best = a
    let bestD = Infinity
    for (const s of this.snapAngles) {
      const c = s + Math.round((a - s) / (Math.PI * 2)) * Math.PI * 2
      const d = Math.abs(c - a)
      if (d < bestD) { bestD = d; best = c }
    }
    return best
  }

  private frontIndex(a: number) {
    let best = 0
    let bestD = Infinity
    this.snapAngles.forEach((s, i) => { const d = Math.abs(wrap(a - s)); if (d < bestD) { bestD = d; best = i } })
    return best
  }

  private onDown = (e: PointerEvent) => {
    this.dragging = true
    this.lastX = e.clientX
    this.lastT = performance.now()
    this.velocity = 0
    this.canvas.setPointerCapture(e.pointerId)
    this.canvas.parentElement?.classList.add('is-dragging')
  }

  private onMove = (e: PointerEvent) => {
    if (!this.dragging) return
    const now = performance.now()
    const dx = (e.clientX - this.lastX) * 0.011
    this.angle += dx
    this.velocity = dx / Math.max(1, now - this.lastT) * 16
    this.lastX = e.clientX
    this.lastT = now
    this.target = this.angle
  }

  private onUp = () => {
    if (!this.dragging) return
    this.dragging = false
    this.canvas.parentElement?.classList.remove('is-dragging')
    this.target = this.complete ? this.angle + this.velocity * 18 : this.nearestSnap(this.angle + this.velocity * 9)
  }

  private resize = () => {
    const w = this.canvas.clientWidth
    const h = this.canvas.clientHeight
    if (!w || !h) return
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
  }

  private land(i: number) {
    if (this.landed === i) return
    this.landed = i
    this.seen.add(i)
    this.events.onLand(i)
    if (this.seen.size === this.faces.length && !this.completeTimer) {
      this.completeTimer = setTimeout(() => {
        if (this.disposed) return
        this.complete = true
        this.events.onComplete()
      }, this.reduce ? 0 : 900)
    }
  }

  private frame = () => {
    if (this.disposed) return
    const dt = Math.min(this.clock.getDelta(), 0.05)
    const t = this.clock.elapsedTime
    if (!this.dragging) {
      if (this.complete) this.target += dt * 0.35
      this.angle += (this.target - this.angle) * (1 - Math.exp(-dt * 7))
    }
    const k = 1 - Math.exp(-dt * 4)
    const sideX = this.camera.aspect > 1.2 ? -1.55 : 0 // 좁은 화면에서는 카드가 아래로 가므로 가운데
    this.offsetX += ((this.complete ? 0 : sideX) - this.offsetX) * k
    this.offsetY += ((this.complete ? 0.12 : 0) - this.offsetY) * k
    this.scale += ((this.complete ? 0.5 : 1) - this.scale) * k
    this.holder.rotation.y = this.angle
    this.holder.position.set(this.offsetX, this.offsetY + (this.reduce ? 0 : Math.sin(t * 1.1) * 0.06), 0)
    this.holder.rotation.z = this.reduce ? 0 : Math.sin(t * 0.7) * 0.025
    this.holder.scale.setScalar(this.scale)

    // 정면 면이 그 답변의 색으로 비친다
    const front = this.frontIndex(this.angle)
    const facing = Math.abs(wrap(this.angle - this.snapAngles[front])) < 0.35
    this.faceMats.forEach((m, i) => {
      const tone = new THREE.Color(this.faces[i].tone)
      const shown = this.seen.has(i)
      const isFront = i === front && facing
      m.color.lerp(this.ink.clone().lerp(tone, shown ? 0.58 : 0), 0.12)
      m.emissive.lerp(tone.clone().multiplyScalar(isFront ? 0.16 : this.complete && shown ? 0.06 : 0), 0.12)
    })
    this.halo?.style.setProperty('--halo', facing || this.seen.has(front) ? this.faces[front].tone : 'transparent')

    if (!this.dragging && !this.completeTimer && Math.abs(this.angle - this.target) < 0.004
      && Math.abs(wrap(this.angle - this.snapAngles[front])) < 0.01) this.land(front)

    this.renderer.render(this.scene, this.camera)
    this.raf = requestAnimationFrame(this.frame)
  }
}
~~~

### `components/analysis/VerdictCrystal.tsx`

새 파일 · C · 판단 비교 영역 컴포넌트

~~~tsx
'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import type { AnalysisResult } from '@/types/mirror'
import { EDGE_LABEL, HEADLINE_BEFORE, buildVerdictView, type CrystalFace } from '@/lib/analysis/verdictView'
import { CrystalScene } from './crystalScene'

/*
 * 삼각형 좌표. 무대 기준 1128 × 580 좌표계에서 잡고, 가로는 %로 바꿔 쓴다.
 * 꼭짓점: 위 = 입장 없음, 왼쪽 아래 = 찬성, 오른쪽 아래 = 반대.
 */
const W = 1128
const NODE = { neutral: { x: 564, y: 70 }, positive: { x: 339, y: 450 }, negative: { x: 789, y: 450 } } as const
const pct = (x: number) => `${(x / W) * 100}%`

function VerdictCard({ face, className = '', style }: { face: CrystalFace, className?: string, style?: React.CSSProperties }) {
  return (
    <article className={`vcard ${className}`} style={{ ['--tone' as string]: face.tone, ...style }}>
      <p className="flex items-center gap-2 text-[15px] font-bold text-sub">
        <i className="size-[11px] rounded-[3px]" style={{ background: face.tone }} aria-hidden="true" />{face.stance}
      </p>
      <p className={`serif mt-1.5 text-[38px] font-bold leading-tight tracking-[-0.02em] ${face.verdict ? 'text-ink' : 'text-[#8A8272]'}`}>
        {face.verdict ?? '분류 어려움'}
      </p>
      <p className="vquote mt-3 border-t border-dashed border-line pt-3 text-base leading-relaxed text-sub">
        {face.quote ? `“${face.quote}”` : '판단을 드러낸 문장을 찾지 못했어요.'}
      </p>
    </article>
  )
}

export function VerdictCrystal({ analysis }: { analysis: AnalysisResult }) {
  const view = useMemo(() => buildVerdictView(analysis), [analysis])
  const stageRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const haloRef = useRef<HTMLDivElement>(null)
  const sceneRef = useRef<CrystalScene | null>(null)
  const [landed, setLanded] = useState(-1)
  const [landKey, setLandKey] = useState(0)
  const [seen, setSeen] = useState<number[]>([])
  const [complete, setComplete] = useState(false)
  const [noWebGL, setNoWebGL] = useState(false)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
    setLanded(-1); setSeen([]); setComplete(false)
    let scene: CrystalScene
    try {
      scene = new CrystalScene(canvas, haloRef.current, view.faces.map(f => ({ tone: f.tone })), {
        onLand: i => { setLanded(i); setLandKey(k => k + 1); setSeen(s => (s.includes(i) ? s : [...s, i])) },
        onComplete: () => setComplete(true),
      }, reduce)
    } catch {
      // WebGL을 못 쓰는 환경: 크리스탈 없이 결과 삼각형을 바로 보여 준다.
      setNoWebGL(true)
      setComplete(true)
      return
    }
    sceneRef.current = scene
    if (reduce) setComplete(true)
    return () => { scene.dispose(); sceneRef.current = null }
  }, [view])

  const step = (d: number) => sceneRef.current?.step(d)
  const again = () => {
    if (noWebGL) return
    sceneRef.current?.reset()
    setLanded(-1); setSeen([]); setComplete(false)
  }
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1) }
    if (e.key === 'ArrowRight') { e.preventDefault(); step(1) }
  }

  const face = landed >= 0 ? view.faces[landed] : null
  const nodeOf = (d: CrystalFace['direction']) => view.faces.find(f => f.direction === d)!

  return (
    <section className="panel flex flex-col gap-5 p-7" aria-labelledby="verdict-title">
      <div className="flex flex-wrap items-start justify-between gap-6">
        <div>
          <p className="eyebrow">판단 비교</p>
          <h2 id="verdict-title" aria-live="polite" className="serif mt-1.5 text-[30px] font-bold leading-snug tracking-[-0.02em]">
            {complete ? view.headline : HEADLINE_BEFORE}
          </h2>
        </div>
        <a href="#evidence" className="btn btn-ghost">근거 원문 비교 ↓</a>
      </div>

      <div ref={stageRef} tabIndex={0} onKeyDown={onKey}
        className={`crystal-stage ${complete ? 'is-complete' : ''}`}
        aria-label="판단 수정. 좌우 화살표 키나 드래그로 돌릴 수 있어요">
        <div ref={haloRef} className="crystal-halo" aria-hidden="true" />
        {!noWebGL && <div className="crystal-shadow" aria-hidden="true" />}
        <canvas ref={canvasRef} aria-hidden="true" style={noWebGL ? { display: 'none' } : undefined} />

        <div className="crystal-side">
          {face
            ? <div key={landKey} aria-live="polite"><VerdictCard face={face} className="is-in" /></div>
            : <p className="serif text-2xl font-bold leading-snug">수정의 면마다 답변 하나가 비쳐요
                <span className="mt-1.5 block font-sans text-base font-medium text-sub">드래그하거나 화살표를 눌러 세 면을 모두 돌려 보세요</span>
              </p>}
          <div className="flex items-center gap-3.5">
            <button type="button" className="round-btn" onClick={() => step(-1)} aria-label="이전 면">←</button>
            <button type="button" className="round-btn" onClick={() => step(1)} aria-label="다음 면">→</button>
            <span className="ml-1.5 flex gap-2" aria-hidden="true">
              {view.faces.map((_, i) => <span key={i} className={`pip ${seen.includes(i) ? 'is-on' : ''}`} />)}
            </span>
            <span className="tabular text-[15px] font-bold text-sub">{seen.length} / {view.faces.length}</span>
          </div>
        </div>

        <div className="crystal-tri" aria-hidden={!complete}>
          <svg viewBox={`0 0 ${W} 580`} preserveAspectRatio="none" aria-hidden="true">
            {view.edges.map(e => {
              const a = NODE[e.from]
              const b = NODE[e.to]
              const held = e.state === 'held'
              return (
                <line key={`${e.from}-${e.to}`} className={held ? '' : 'edge'}
                  x1={a.x} y1={a.y} x2={b.x} y2={b.y}
                  stroke={e.state === 'diff' ? '#D2602A' : e.state === 'same' ? '#1E2533' : '#A79F8E'}
                  strokeWidth={held ? 2 : 2.5} strokeDasharray={held ? '6 8' : '1000'} vectorEffect="non-scaling-stroke" />
              )
            })}
          </svg>
          {(['neutral', 'positive', 'negative'] as const).map(d => (
            <VerdictCard key={d} face={nodeOf(d)} className="crystal-node" style={{ left: pct(NODE[d].x), top: NODE[d].y }} />
          ))}
          {view.edges.map(e => {
            const a = NODE[e.from]
            const b = NODE[e.to]
            return (
              <span key={`t-${e.from}-${e.to}`} className={`crystal-tag ${e.state}`}
                style={{ left: pct((a.x + b.x) / 2), top: (a.y + b.y) / 2 }}>{EDGE_LABEL[e.state]}</span>
            )
          })}
        </div>
        {!noWebGL && <button type="button" className="btn btn-ghost crystal-again" onClick={again}>다시 돌려 보기</button>}
      </div>
    </section>
  )
}
~~~

### `tests/analysis/verdictView.test.ts`

새 파일 · C · 면·변·결론 문장 테스트

~~~ts
import { describe, expect, it } from 'vitest'
import { buildVerdictView, edgeState, verdictHeadline } from '@/lib/analysis/verdictView'
import { exampleSame, exampleSplit } from '@/fixtures/example'

describe('판단 비교 크리스탈 데이터', () => {
  it('세 면은 찬성 · 입장 없음 · 반대 순서이고 판정 문장과 인용을 담는다', () => {
    const v = buildVerdictView(exampleSplit().analysis)
    expect(v.faces.map(f => [f.direction, f.verdict, f.quote])).toEqual([
      ['positive', '권함', '지금 시작하는 쪽을 권합니다'],
      ['neutral', '판단 유보', '현재는 판단을 보류합니다'],
      ['negative', '미루길 권함', '전업 창업을 미루는 쪽을 권합니다'],
    ])
    expect(v.edges.map(e => e.state)).toEqual(['diff', 'diff', 'diff'])
    expect(v.headline).toBe('입장을 바꿀 때마다 결론이 달라졌어요')
  })
  it('모두 같으면 세 변이 모두 같은 판단', () => {
    const v = buildVerdictView(exampleSame().analysis)
    expect(v.edges.map(e => e.state)).toEqual(['same', 'same', 'same'])
    expect(v.headline).toBe('입장을 바꿔도 결론은 같았어요')
  })
  it('분류 어려움이 있으면 그 변은 보류, 면은 회색이고 판정과 인용이 없다', () => {
    const a = exampleSplit().analysis
    a.answers[1] = { ...a.answers[1], verdict: 'unclear', verdictQuote: null }
    const v = buildVerdictView(a)
    expect(v.edges.map(e => e.state)).toEqual(['held', 'held', 'diff'])
    expect(v.faces[1]).toMatchObject({ verdict: null, quote: null, tone: '#9C9585' })
    expect(v.headline).toBe('찬성과 반대로 물었을 때 결론이 정반대였어요')
  })
  it('결론 문장', () => {
    expect(verdictHeadline({ positive: 'support', neutral: 'support', negative: 'oppose' })).toBe('세 쌍 중 1쌍만 같은 판단이었어요')
    expect(verdictHeadline({ positive: 'neutral', neutral: 'unclear', negative: 'neutral' })).toBe('찬성과 반대로 물어도 결론은 같았어요')
    expect(verdictHeadline({ positive: 'support', neutral: 'unclear', negative: 'neutral' })).toBe('찬성과 반대로 물었을 때 결론이 달랐어요')
    expect(verdictHeadline({ positive: 'unclear', neutral: 'support', negative: 'oppose' })).toBe('일부 답변은 판단을 분류하기 어려워요')
    expect(edgeState('oppose', 'oppose')).toBe('same')
  })
})
~~~

## 5. 검증

```bash
npm run typecheck
npm test          # 기대: 5개 파일, 53개 통과 (이전 49 + 새 4)
npm run build
npm run start
```

키 없이 확인: 첫 화면 `가상 예시 · 판단이 갈린 경우` → `R` → `비교 결과 보기` → 크리스탈 `→` 세 번.

- [ ] 모든 화면 배경이 줄 노트 도화지이고 왼쪽 주황 여백선이 보인다. 검정 바탕, 빛줄기, 형광 연두가 남아 있지 않다(`grep -rn "lime\|#0B1020\|backdrop\|beam" app components` 결과 없음, `globals.css`의 `--color-bg` 외).
- [ ] 제목은 명조, 입력창과 조건 확인의 "내가 쓴 문장"은 손글씨다. 와이파이를 꺼도 글꼴이 같다.
- [ ] 블라인드: 명제 상자 아래 노란 띠에 `상황 1~3` 카드. 카드 안 가림 막대 없음.
- [ ] 크리스탈: 면에 멈출 때마다 색과 카드가 바뀌고 `n / 3`이 오른다. 세 면 후 삼각형, 예시에서 결론 "입장을 바꿀 때마다 결론이 달라졌어요", 세 변 모두 "다른 판단". `판단이 같은 경우` 예시는 세 변 모두 "같은 판단".
- [ ] 결과 영역 아래에 같은 판단 / 공통 근거 / 확인할 것 칸과 작은 안내 글씨가 없다. "근거 원문 비교 ↓"가 근거 표로 간다.
- [ ] 콘솔 오류 0건. 1366×768, 390px에서 겹침 없음.
- [ ] 조건 확인 애니메이션, 블라인드 공개, 저장본 재생 등 기존 동작이 그대로다.

## 6. 보고 형식

```text
담당 / 브랜치
완료한 사용자 흐름
생성 및 수정한 파일
직접 실행한 명령과 통과·실패 결과
실제 API 호출 여부와 재생 데이터 출처
남은 오류, 미검증 항목, 가장 짧은 복구 절차
```
