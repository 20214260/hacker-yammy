import type { ApiResult, Failure } from '@/types/mirror'

const generic = (message: string, retryable = true): Failure => ({ code: 'UPSTREAM', message, retryable })

/** HTTP 오류여도 JSON 봉투를 읽는다. JSON이 아니면 공통 오류로 바꾼다. */
export async function postJson<T>(path: string, body: unknown, signal?: AbortSignal): Promise<ApiResult<T>> {
  let res: Response
  try {
    res = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      cache: 'no-store',
      signal,
    })
  } catch (err) {
    if (signal?.aborted) throw err
    return { ok: false, error: generic('서버에 연결하지 못했어요. 네트워크를 확인해 주세요.') }
  }
  try {
    const json = await res.json() as ApiResult<T>
    if (json && typeof json === 'object' && 'ok' in json) return json
  } catch { /* JSON이 아닌 응답 */ }
  return { ok: false, error: generic('서버 응답을 읽지 못했어요.') }
}
