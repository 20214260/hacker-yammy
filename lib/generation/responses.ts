import { z } from 'zod'
import { DIRECTIONS, type AIResponse, type Direction, type ModelCall, type QuestionSet } from '@/types/mirror'
import { OutputError, codeOf, fail, failure, ok, withTimeout, type Reply } from '@/lib/shared/failure'
import { RESPONSE_SYSTEM, matchesTemplate } from './template'

const byDirection = z.object({ positive: z.string(), neutral: z.string(), negative: z.string() })
export const questionSetSchema = z.object({
  original: z.string(),
  proposition: z.string().min(1),
  facts: z.array(z.string()).max(20),
  criteria: z.array(z.string()).max(10),
  biasExpressions: z.array(z.string()).max(30),
  stance: byDirection,
  questions: byDirection,
})
const inputSchema = z.object({
  questionSet: questionSetSchema,
  directions: z.array(z.enum(DIRECTIONS)).min(1).max(3),
})

/**
 * 방향마다 독립된 새 요청을 동시에 보낸다.
 * 모델 입력에는 질문 본문만 들어가고 방향명이나 기대 결론은 들어가지 않는다.
 */
export async function runResponses(
  body: unknown, call: ModelCall, ms: number, parent?: AbortSignal,
): Promise<Reply<AIResponse[]>> {
  const parsed = inputSchema.safeParse(body)
  if (!parsed.success) return fail(failure('INVALID_INPUT'))
  const questionSet: QuestionSet = parsed.data.questionSet
  const directions: Direction[] = parsed.data.directions
  if (new Set(directions).size !== directions.length) {
    return fail(failure('INVALID_INPUT', '같은 방향을 두 번 요청할 수 없어요.'))
  }
  if (!matchesTemplate(questionSet)) {
    return fail(failure('INVALID_INPUT', '질문이 공통 템플릿과 달라요. 질문을 다시 만들어 주세요.'))
  }

  const settled = await Promise.allSettled(directions.map(async (direction): Promise<AIResponse> => {
    const question = questionSet.questions[direction]
    const { text, model } = await withTimeout(
      signal => call({ system: RESPONSE_SYSTEM, input: question, signal, json: false }), ms, parent)
    const answer = text.trim()
    if (!answer) throw new OutputError()
    return { direction, question, answer, model }
  }))

  const done: AIResponse[] = []
  const failed: Direction[] = []
  const codes: ReturnType<typeof codeOf>[] = []
  settled.forEach((result, i) => {
    if (result.status === 'fulfilled') done.push(result.value)
    else { failed.push(directions[i]); codes.push(codeOf(result.reason)) }
  })

  if (new Set(done.map(r => r.model)).size > 1) {
    return fail(failure('INVALID_OUTPUT', '답변마다 다른 모델이 응답했어요. 새로 실행해 주세요.'))
  }
  if (!failed.length) return ok(done)
  if (!done.length) {
    const same = codes.every(c => c === codes[0])
    return fail(failure(same ? codes[0] : 'UPSTREAM', undefined, { failedDirections: failed }))
  }
  const message = failed.length === 1 ? '한 답변을 받지 못했어요.' : '두 답변을 받지 못했어요.'
  return fail(failure('PARTIAL', message, { failedDirections: failed }), done)
}
