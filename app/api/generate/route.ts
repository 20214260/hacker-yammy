import { runGenerate } from '@/lib/generation/generate'
import { modelLimiter, rateLimitMessage } from '@/lib/generation/rateLimit'
import { callModel } from '@/lib/server/provider'
import { fail, failure, readJson, send, timeoutMs } from '@/lib/shared/failure'

export async function POST(req: Request) {
  const body = await readJson(req, 8000)
  if (body === undefined) return send(fail(failure('INVALID_INPUT')))
  // 질문 생성은 모델 호출 1회. 분당 한도가 남아 있지 않으면 부르지 않는다.
  if (!modelLimiter.canTake(1)) return send(fail(failure('RATE_LIMIT', rateLimitMessage(modelLimiter.waitMs(1)))))
  return send(await runGenerate(body, callModel, timeoutMs(), req.signal))
}
