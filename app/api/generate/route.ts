import { runGenerate } from '@/lib/generation/generate'
import { callModel } from '@/lib/server/provider'
import { fail, failure, readJson, send, timeoutMs } from '@/lib/shared/failure'

export async function POST(req: Request) {
  const body = await readJson(req, 8000)
  if (body === undefined) return send(fail(failure('INVALID_INPUT')))
  return send(await runGenerate(body, callModel, timeoutMs(), req.signal))
}
