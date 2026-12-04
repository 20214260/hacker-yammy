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
