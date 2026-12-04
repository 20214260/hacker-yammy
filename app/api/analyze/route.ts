import { runAnalyze } from '@/lib/analysis/analyze'
import { callModel } from '@/lib/server/provider'
import { fail, failure, readJson, send, timeoutMs } from '@/lib/shared/failure'

export async function POST(req: Request) {
  const body = await readJson(req)
  if (body === undefined) return send(fail(failure('INVALID_INPUT')))
  return send(await runAnalyze(body, callModel, timeoutMs(), req.signal))
}
