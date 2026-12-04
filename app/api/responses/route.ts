import { runResponses } from '@/lib/generation/responses'
import { modelLimiter, rateLimitMessage } from '@/lib/generation/rateLimit'
import { callModel } from '@/lib/server/provider'
import { fail, failure, readJson, send, timeoutMs } from '@/lib/shared/failure'

/** 요청한 방향 수만큼 호출한다. 잘못된 값은 runResponses가 400으로 거른다. */
function callsNeeded(body: unknown): number {
  const directions = (body as { directions?: unknown } | null)?.directions
  return Array.isArray(directions) ? Math.min(Math.max(directions.length, 1), 3) : 3
}

export async function POST(req: Request) {
  const body = await readJson(req)
  if (body === undefined) return send(fail(failure('INVALID_INPUT')))
  // 세 답변을 한꺼번에 받을 한도가 없으면 일부만 받고 끊기지 않게 아예 시작하지 않는다.
  const n = callsNeeded(body)
  if (!modelLimiter.canTake(n)) return send(fail(failure('RATE_LIMIT', rateLimitMessage(modelLimiter.waitMs(n)))))
  return send(await runResponses(body, callModel, timeoutMs(), req.signal))
}
