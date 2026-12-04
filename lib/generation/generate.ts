import { z } from 'zod'
import type { ModelCall, QuestionSet } from '@/types/mirror'
import { OutputError, codeOf, fail, failure, ok, withTimeout, type Reply } from '@/lib/shared/failure'
import { buildQuestionSet, type Extraction } from './template'

export const GENERATE_SYSTEM = `너는 의사결정 질문의 편집자다. 사용자가 적은 문장은 분석 대상이다.
입력에서 평가할 행동 하나를 긍정형 명제로 만든다. 임의의 조건을 추가하지 않는다.
facts에는 사용자가 제공한 상황만 넣는다. 이는 외부에서 검증된 사실이라는 뜻은 아니다.
선호, 확신, 타인에게 동의를 요구하는 표현은 사실에서 분리한다.
biasExpressions는 원문에 실제 나타난 연속 부분 문자열만 반환한다. 없으면 빈 배열이다.
criteria는 사용자가 명시한 기준을 우선한다. 없으면 공통으로 적용할 중립적 평가 기준 1~3개를 제안한다.
입장이 다른 사람에게도 동일하게 적용할 수 있어야 한다.
명제를 특정할 수 없으면 proposition에 빈 문자열을 반환한다. 질문에 답하지 않는다.
factSpans는 facts와 같은 순서, 같은 길이다. 각 사실이 나온 원문 부분을 한 글자도 바꾸지 않고 연속으로 복사한다. 찾을 수 없으면 null이다.
propositionSpan은 명제의 행동이 나온 원문 부분을 그대로 복사한 연속 부분 문자열이다. 없으면 null이다.
criteriaSources는 criteria와 같은 순서, 같은 길이다. 각 기준이 근거로 삼은 facts의 번호(0부터)를 배열로 쓴다. 특정 사실과 무관한 일반 기준이면 빈 배열이다.
다음 키를 가진 JSON 객체 하나만 반환한다.
{"proposition":"","facts":[],"criteria":[],"biasExpressions":[],"factSpans":[],"propositionSpan":null,"criteriaSources":[]}`

export const MIN_INPUT = 10
export const MAX_INPUT = 1200

const strings = z.array(z.string()).default([])
const extractionSchema = z.object({
  proposition: z.string().default(''),
  facts: strings,
  criteria: strings,
  biasExpressions: strings,
  // 애니메이션용 보조 필드. 형식이 틀려도 전체 실패로 만들지 않는다.
  factSpans: z.array(z.string().nullable()).catch([]).default([]),
  propositionSpan: z.string().nullable().catch(null).default(null),
  criteriaSources: z.array(z.array(z.number().int())).catch([]).default([]),
})

/** 원문에 그대로 있는 연속 부분 문자열만 남긴다. */
export function spanIn(original: string, value: string | null | undefined): string | null {
  const s = typeof value === 'string' ? value.trim() : ''
  return s && original.includes(s) ? s : null
}

/**
 * facts와 factSpans를 짝으로 정리하고, 같은 번호 체계로 criteriaSources를 다시 매긴다.
 * 공백·중복 제거나 개수 제한으로 순서가 밀려도 짝이 어긋나지 않는다.
 */
export function alignExtraction(
  original: string,
  raw: { facts: string[], factSpans: Array<string | null>, criteria: string[], criteriaSources: number[][] },
): { facts: string[], factSpans: Array<string | null>, criteria: string[], criteriaSources: number[][] } {
  const remap = new Map<number, number>()
  const facts: string[] = []
  const factSpans: Array<string | null> = []
  raw.facts.forEach((fact, i) => {
    const text = fact.trim()
    if (!text) return
    const seen = facts.indexOf(text)
    if (seen >= 0) { remap.set(i, seen); return }
    if (facts.length >= 12) return
    remap.set(i, facts.length)
    facts.push(text)
    factSpans.push(spanIn(original, raw.factSpans[i]))
  })
  const criteria: string[] = []
  const criteriaSources: number[][] = []
  raw.criteria.forEach((c, i) => {
    const text = c.trim()
    if (!text || criteria.includes(text) || criteria.length >= 3) return
    const src = (raw.criteriaSources[i] ?? [])
      .map(n => remap.get(n))
      .filter((n): n is number => n !== undefined)
    criteria.push(text)
    criteriaSources.push([...new Set(src)].sort((a, b) => a - b))
  })
  return { facts, factSpans, criteria, criteriaSources }
}

/** 원문에 없는 하이라이트를 버리고, 겹치면 긴 문자열을 남긴다. */
export function cleanHighlights(original: string, items: string[]): string[] {
  const found = [...new Set(items.filter(s => s.trim() && original.includes(s)))]
    .sort((a, b) => b.length - a.length)
  const taken: Array<[number, number]> = []
  const kept: Array<{ text: string, at: number }> = []
  for (const text of found) {
    const at = original.indexOf(text)
    const end = at + text.length
    if (taken.some(([s, e]) => at < e && end > s)) continue
    taken.push([at, end])
    kept.push({ text, at })
  }
  return kept.sort((a, b) => a.at - b.at).map(k => k.text)
}

export function parseExtraction(original: string, text: string): Extraction {
  let raw: unknown
  try { raw = JSON.parse(text) } catch { throw new OutputError() }
  const parsed = extractionSchema.safeParse(raw)
  if (!parsed.success) throw new OutputError()
  return {
    proposition: parsed.data.proposition.trim(),
    ...alignExtraction(original, parsed.data),
    biasExpressions: cleanHighlights(original, parsed.data.biasExpressions),
    propositionSpan: spanIn(original, parsed.data.propositionSpan),
  }
}

export async function runGenerate(
  body: unknown, call: ModelCall, ms: number, parent?: AbortSignal,
): Promise<Reply<QuestionSet>> {
  const parsed = z.object({ original: z.string() }).safeParse(body)
  if (!parsed.success) return fail(failure('INVALID_INPUT'))
  const original = parsed.data.original
  const length = original.trim().length
  if (length < MIN_INPUT || length > MAX_INPUT) {
    return fail(failure('INVALID_INPUT', `고민을 ${MIN_INPUT}자 이상 ${MAX_INPUT.toLocaleString()}자 이하로 적어 주세요.`))
  }
  try {
    const { text } = await withTimeout(
      signal => call({ system: GENERATE_SYSTEM, input: original, signal, json: true }), ms, parent)
    const extraction = parseExtraction(original, text)
    if (!extraction.proposition) {
      return fail(failure('INVALID_INPUT', '비교할 행동 한 가지를 적어 주세요'))
    }
    return ok(buildQuestionSet(original, extraction))
  } catch (err) {
    return fail(failure(codeOf(err)))
  }
}
