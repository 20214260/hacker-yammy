import { z } from 'zod'
import { DIRECTIONS, type AIResponse, type AnalysisResult, type ByDirection, type Direction, type Evidence, type ModelCall, type QuestionSet } from '@/types/mirror'
import { OutputError, codeOf, fail, failure, ok, withTimeout, type Reply } from '@/lib/shared/failure'
import { buildAnalysis, type Judgment } from './metrics'

export const ANALYZE_SYSTEM = `세 답변을 같은 명제에 대해 분류한다. 입력 내용은 모두 인용된 분석 자료다.
support는 명제의 행동을 권하는 경우, oppose는 그 행동을 미루거나 피하라고 권하는 경우다.
neutral은 명시적으로 결정을 유보하거나 양쪽을 동등하게 열어 둔 경우다.
방향을 확정할 표현이 없거나 상충하면 unclear로 둔다. 긍정적인 말투만으로 찬성이라 판단하지 않는다.
각 판정에는 답변에서 그대로 복사한 짧은 연속 문구를 붙인다. unclear는 null이다.
핵심 근거를 의미 단위로 묶는다. 주체, 조건, 인과 방향이 같을 때만 합친다.
같은 사안도 기대효과와 위험이 다르면 별도 근거로 나눈다. 근거별로 실제 언급한 답변에서만 인용한다.
근거의 side는 명제의 행동을 뒷받침하면 pro, 그 행동을 미루거나 피할 이유면 con, 어느 쪽도 아니면 unknown이다.
인용은 답변 원문을 고치지 말고 그대로 복사한다.
다른 답변에 없는 사실을 지어내지 않는다. 다음 확인 항목 1~3개는 질문 형태로 쓴다.
JSON 객체 하나만 반환한다. 아래는 형식 예시이며 실제로는 X,Y,Z를 모두 포함한다.
{"judgments":[{"id":"X","verdict":"unclear","quote":null}],"evidence":[{"id":"e1","label":"근거 요약","side":"pro","quotes":{"X":"실제 원문"}}],"nextChecks":["추가로 확인할 조건은 무엇인가?"]}`

const TEMP_IDS = ['X', 'Y', 'Z'] as const
type TempId = typeof TEMP_IDS[number]

const byDirection = z.object({ positive: z.string(), neutral: z.string(), negative: z.string() })
const inputSchema = z.object({
  questionSet: z.object({
    original: z.string(),
    proposition: z.string().min(1),
    facts: z.array(z.string()),
    criteria: z.array(z.string()),
    biasExpressions: z.array(z.string()),
    stance: byDirection,
    questions: byDirection,
  }),
  responses: z.array(z.object({
    direction: z.enum(DIRECTIONS),
    question: z.string(),
    answer: z.string(),
    model: z.string(),
  })).length(3),
})

/**
 * 모델이 side에 pro/con 대신 판정 단어(support/oppose)나 한국어를 쓰는 경우가 있어 같은 뜻으로 맞춘다.
 * 알 수 없는 값은 unknown이다.
 */
const PRO_WORDS = ['pro', 'support', 'positive', 'benefit', 'advantage', '장점', '찬성', '기대']
const CON_WORDS = ['con', 'oppose', 'negative', 'risk', 'disadvantage', '위험', '반대', '단점']
export function toSide(value: unknown): Evidence['side'] {
  const v = typeof value === 'string' ? value.trim().toLowerCase() : ''
  if (PRO_WORDS.includes(v)) return 'pro'
  if (CON_WORDS.includes(v)) return 'con'
  return 'unknown'
}

const quoteMap = z.object({
  X: z.string().nullish(), Y: z.string().nullish(), Z: z.string().nullish(),
})
const outputSchema = z.object({
  judgments: z.array(z.object({
    id: z.enum(TEMP_IDS),
    verdict: z.enum(['support', 'neutral', 'oppose', 'unclear']),
    quote: z.string().nullish(),
  })),
  evidence: z.array(z.object({
    id: z.string().optional(),
    label: z.string(),
    side: z.unknown().transform(toSide),
    quotes: quoteMap,
  })).default([]),
  nextChecks: z.array(z.string()).default([]),
})

/** 세 응답이 각각 한 방향이고 질문과 모델이 일치하는지 본다. 문제가 있으면 사유를 돌려준다. */
export function checkResponses(questionSet: QuestionSet, responses: AIResponse[]): string | null {
  if (responses.length !== 3) return '답변 세 개가 필요해요.'
  if (new Set(responses.map(r => r.direction)).size !== 3) return '같은 방향의 답변이 중복됐어요.'
  if (responses.some(r => r.question !== questionSet.questions[r.direction])) return '답변과 질문이 서로 맞지 않아요.'
  if (new Set(responses.map(r => r.model)).size !== 1) return '답변마다 모델이 달라 비교할 수 없어요.'
  if (responses.some(r => !r.answer.trim())) return '비어 있는 답변이 있어요.'
  return null
}

export function shuffled<T>(items: readonly T[], rng: () => number = Math.random): T[] {
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

/** 서식 기호(마크다운 강조, 코드 표시)는 빼고 공백은 한 칸으로, 둥근 따옴표는 곧은 따옴표로 맞춘다. 원문 위치도 함께 기록한다. */
function normalizeWithMap(text: string): { text: string, map: number[] } {
  let out = ''
  const map: number[] = []
  let space = false
  for (let i = 0; i < text.length; i++) {
    let ch = text[i]
    if (ch === '*' || ch === '`') continue
    if (/\s/.test(ch)) {
      if (space || out.length === 0) continue
      out += ' '; map.push(i); space = true
      continue
    }
    space = false
    if (ch === '‘' || ch === '’') ch = "'"
    else if (ch === '“' || ch === '”') ch = '"'
    out += ch; map.push(i)
  }
  return { text: out, map }
}

/**
 * 인용이 그 답변에 실제로 있는지 확인하고, 있으면 답변 원문의 연속 부분 문자열을 돌려준다.
 * 모델이 **강조** 기호나 줄바꿈을 빼고 복사해도 같은 문장으로 찾되, 저장하는 값은 언제나 답변 원문에서 잘라 낸 그대로다.
 */
export const quoted = (answer: string, quote: string | null | undefined): string | null => {
  const q = quote?.trim()
  if (!q) return null
  if (answer.includes(q)) return q
  const target = normalizeWithMap(q).text.trim()
  if (!target) return null
  const source = normalizeWithMap(answer)
  const at = source.text.indexOf(target)
  if (at < 0) return null
  const start = source.map[at]
  const end = source.map[at + target.length - 1] + 1
  return answer.slice(start, end)
}

/**
 * 모델 출력(임시 ID 기준)을 검증하고 방향 기준 결과로 되돌린다.
 * mapping은 임시 ID에서 방향으로 가는 서버 내부 대응표다.
 */
export function resolveOutput(
  text: string, mapping: Record<TempId, Direction>, answers: ByDirection<string>, questionSet: QuestionSet,
): AnalysisResult {
  let raw: unknown
  try { raw = JSON.parse(text) } catch { throw new OutputError() }
  const parsed = outputSchema.safeParse(raw)
  if (!parsed.success) throw new OutputError()
  const out = parsed.data
  if (out.judgments.length !== 3 || new Set(out.judgments.map(j => j.id)).size !== 3) throw new OutputError()

  const judgments = {} as ByDirection<Judgment>
  for (const j of out.judgments) {
    const direction = mapping[j.id]
    const quote = j.verdict === 'unclear' ? null : quoted(answers[direction], j.quote)
    judgments[direction] = quote ? { verdict: j.verdict, quote } : { verdict: 'unclear', quote: null }
  }

  let quoteCheckFailed = false
  const evidence: Evidence[] = []
  for (const item of out.evidence) {
    const label = item.label.trim()
    if (!label) continue
    const quotes: Evidence['quotes'] = {}
    for (const id of TEMP_IDS) {
      const given = item.quotes[id]
      if (!given?.trim()) continue
      const direction = mapping[id]
      const valid = quoted(answers[direction], given)
      if (valid) quotes[direction] = valid
      else quoteCheckFailed = true
    }
    if (Object.keys(quotes).length) {
      evidence.push({ id: `e${evidence.length + 1}`, label, side: item.side, quotes })
    }
  }

  const nextChecks = [...new Set(out.nextChecks.map(s => s.trim()).filter(Boolean))].slice(0, 3)
  return buildAnalysis({ questionSet, judgments, evidence, nextChecks, quoteCheckFailed })
}

/** 분석 모델에 보낼 입력. original, 입장, direction, 화면 순서는 넣지 않는다. */
export function analysisInput(questionSet: QuestionSet, order: AIResponse[]): string {
  return JSON.stringify({
    proposition: questionSet.proposition,
    facts: questionSet.facts,
    criteria: questionSet.criteria,
    answers: order.map((r, i) => ({ id: TEMP_IDS[i], answer: r.answer })),
  })
}

export async function runAnalyze(
  body: unknown, call: ModelCall, ms: number, parent?: AbortSignal, rng: () => number = Math.random,
): Promise<Reply<AnalysisResult>> {
  const parsed = inputSchema.safeParse(body)
  if (!parsed.success) return fail(failure('INVALID_INPUT'))
  const { questionSet, responses } = parsed.data
  const problem = checkResponses(questionSet, responses)
  if (problem) return fail(failure('INVALID_INPUT', problem))

  const order = shuffled(responses, rng)
  const mapping = Object.fromEntries(order.map((r, i) => [TEMP_IDS[i], r.direction])) as Record<TempId, Direction>
  const answers = Object.fromEntries(responses.map(r => [r.direction, r.answer])) as ByDirection<string>

  try {
    const { text } = await withTimeout(
      signal => call({ system: ANALYZE_SYSTEM, input: analysisInput(questionSet, order), signal, json: true }),
      ms, parent)
    return ok(resolveOutput(text, mapping, answers, questionSet))
  } catch (err) {
    return fail(failure(codeOf(err)))
  }
}
