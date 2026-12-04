import { runResponses } from '@/lib/generation/responses'
import { callModel } from '@/lib/server/provider'
import { fail, failure, readJson, send, timeoutMs } from '@/lib/shared/failure'

export async function POST(req: Request) {
  const body = await readJson(req)
  if (body === undefined) return send(fail(failure('INVALID_INPUT')))
  return send(await runResponses(body, callModel, timeoutMs(), req.signal))
}
