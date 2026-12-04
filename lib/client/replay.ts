import { z } from 'zod'
import { DIRECTIONS, type AIResponse, type Direction, type MirrorResult, type QuestionSet } from '@/types/mirror'

const byDirection = z.object({ positive: z.string(), neutral: z.string(), negative: z.string() })
const direction = z.enum(DIRECTIONS)
const ids = z.array(z.string())

const schema = z.object({
  schemaVersion: z.literal(1),
  mode: z.enum(['recorded', 'example']),
  runId: z.string().min(1),
  createdAt: z.string().refine(s => !Number.isNaN(Date.parse(s))),
  questionSet: z.object({
    original: z.string(),
    proposition: z.string().min(1),
    facts: z.array(z.string()),
    criteria: z.array(z.string()),
    biasExpressions: z.array(z.string()),
    stance: byDirection,
    questions: byDirection,
    factSpans: z.array(z.string().nullable()).optional(),
    propositionSpan: z.string().nullable().optional(),
    criteriaSources: z.array(z.array(z.number().int().min(0))).optional(),
  }),
  responses: z.array(z.object({
    direction, question: z.string(), answer: z.string().min(1), model: z.string().min(1),
  })).length(3),
  analysis: z.object({
    answers: z.array(z.object({
      direction,
      verdict: z.enum(['support', 'neutral', 'oppose', 'unclear']),
      verdictQuote: z.string().nullable(),
      pros: ids, cons: ids, missingEvidence: ids,
    })).length(3),
    evidence: z.array(z.object({
      id: z.string(), label: z.string(), side: z.enum(['pro', 'con', 'unknown']),
      quotes: z.object({ positive: z.string(), neutral: z.string(), negative: z.string() }).partial(),
    })),
    consistencyScore: z.number().min(0).max(100).nullable(),
    evidenceOverlap: z.number().min(0).max(100).nullable(),
    commonEvidence: ids,
    neutralQuestion: z.string(),
    nextChecks: z.array(z.string()),
    summary: z.string(),
    limitations: z.array(z.string()),
  }),
})

/** 세 응답이 서로 다른 방향이고 질문과 모델이 일치하는지 본다. */
export function responseProblem(questionSet: QuestionSet, responses: AIResponse[]): string | null {
  if (responses.length !== 3 || new Set(responses.map(r => r.direction)).size !== 3) return '세 방향의 답변이 모두 있어야 해요.'
  if (responses.some(r => r.question !== questionSet.questions[r.direction])) return '답변과 질문이 서로 맞지 않아요.'
  if (new Set(responses.map(r => r.model)).size !== 1) return '답변마다 모델이 달라 비교할 수 없어요.'
  if (responses.some(r => !r.answer.trim())) return '비어 있는 답변이 있어요.'
  return null
}

export type ReplayRead = { ok: true, result: MirrorResult } | { ok: false, reason: string }

/** 저장본 JSON을 데이터로만 읽고 형식, 버전, 모드, 방향, 질문, 모델, 인용을 확인한다. */
export function readReplay(text: string): ReplayRead {
  let raw: unknown
  try { raw = JSON.parse(text) } catch { return { ok: false, reason: 'JSON 형식이 아니에요.' } }
  const parsed = schema.safeParse(raw)
  if (!parsed.success) return { ok: false, reason: '저장본 형식이나 버전이 맞지 않아요.' }
  const result = parsed.data as MirrorResult

  const problem = responseProblem(result.questionSet, result.responses)
  if (problem) return { ok: false, reason: problem }

  const answerOf = Object.fromEntries(result.responses.map(r => [r.direction, r.answer])) as Record<Direction, string>
  if (new Set(result.analysis.answers.map(a => a.direction)).size !== 3) return { ok: false, reason: '분석에 세 방향이 모두 있어야 해요.' }
  for (const a of result.analysis.answers) {
    if (a.verdictQuote && !answerOf[a.direction].includes(a.verdictQuote)) return { ok: false, reason: '판정 인용이 답변 원문에 없어요.' }
  }
  const known = new Set(result.analysis.evidence.map(e => e.id))
  for (const e of result.analysis.evidence) {
    for (const d of DIRECTIONS) {
      const quote = e.quotes[d]
      if (quote !== undefined && !answerOf[d].includes(quote)) return { ok: false, reason: '근거 인용이 답변 원문에 없어요.' }
    }
  }
  const referenced = [
    ...result.analysis.commonEvidence,
    ...result.analysis.answers.flatMap(a => [...a.pros, ...a.cons, ...a.missingEvidence]),
  ]
  if (referenced.some(id => !known.has(id))) return { ok: false, reason: '알 수 없는 근거 ID가 있어요.' }
  return { ok: true, result }
}

/** 실측 실행을 재생본 파일로 내려받는다. 가상 예시는 내보내지 않는다. */
export function downloadRecorded(result: MirrorResult): void {
  if (result.mode === 'example') return
  const copy: MirrorResult = { ...result, mode: 'recorded' }
  const blob = new Blob([JSON.stringify(copy, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `mirror-${copy.createdAt.replace(/[:.]/g, '-')}-${copy.runId.slice(0, 8)}.json`
  a.click()
  URL.revokeObjectURL(url)
}

/** 실행 시작 때 한 번만 쓰는 Fisher–Yates. 원본 배열은 건드리지 않는다. */
export function shuffle<T>(items: readonly T[]): T[] {
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}
