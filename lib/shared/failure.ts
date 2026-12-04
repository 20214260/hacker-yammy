import type { AIResponse, ApiResult, Failure } from '@/types/mirror'

/** 서버 라우트가 돌려줄 HTTP 상태와 본문 한 쌍. */
export interface Reply<T> { status: number, body: ApiResult<T> }

const STATUS: Record<Failure['code'], number> = {
  INVALID_INPUT: 400,
  RATE_LIMIT: 429,
  UPSTREAM: 502,
  PARTIAL: 502,
  INVALID_OUTPUT: 502,
  NO_CONFIG: 503,
  TIMEOUT: 504,
}

const MESSAGE: Record<Failure['code'], string> = {
  INVALID_INPUT: '입력을 다시 확인해 주세요.',
  RATE_LIMIT: '요청이 많아 잠시 뒤에 다시 시도해 주세요.',
  UPSTREAM: 'AI 응답을 받지 못했어요.',
  PARTIAL: '일부 답변을 받지 못했어요.',
  INVALID_OUTPUT: 'AI 응답 형식을 읽지 못했어요.',
  NO_CONFIG: '서버에 모델 설정이 없어요. 저장본이나 가상 예시로 볼 수 있어요.',
  TIMEOUT: '응답이 제한시간 안에 오지 않았어요.',
}

const RETRYABLE: Record<Failure['code'], boolean> = {
  INVALID_INPUT: false, NO_CONFIG: false,
  RATE_LIMIT: true, UPSTREAM: true, PARTIAL: true, INVALID_OUTPUT: true, TIMEOUT: true,
}

export function failure(code: Failure['code'], message?: string, extra?: Partial<Failure>): Failure {
  return { code, message: message ?? MESSAGE[code], retryable: RETRYABLE[code], ...extra }
}

export function ok<T>(data: T): Reply<T> {
  return { status: 200, body: { ok: true, data } }
}

export function fail<T>(error: Failure, partial?: AIResponse[]): Reply<T> {
  return { status: STATUS[error.code], body: partial ? { ok: false, error, partial } : { ok: false, error } }
}

export class ConfigError extends Error { constructor() { super('NO_CONFIG') } }
export class TimeoutError extends Error { constructor() { super('TIMEOUT') } }
export class OutputError extends Error { constructor(message = 'INVALID_OUTPUT') { super(message) } }

/** 내부 오류문을 밖으로 내보내지 않고 코드만 고른다. */
export function codeOf(err: unknown): Failure['code'] {
  if (err instanceof ConfigError) return 'NO_CONFIG'
  if (err instanceof TimeoutError) return 'TIMEOUT'
  if (err instanceof OutputError) return 'INVALID_OUTPUT'
  const status = typeof err === 'object' && err !== null && 'status' in err
    ? Number((err as { status: unknown }).status) : NaN
  if (status === 429) return 'RATE_LIMIT'
  return 'UPSTREAM'
}

/**
 * 제한시간과 상위 취소를 하나의 signal로 묶어 run에 넘긴다.
 * run이 signal을 무시해도 제한시간이 지나면 TimeoutError로 끝난다.
 */
export async function withTimeout<T>(
  run: (signal: AbortSignal) => Promise<T>, ms: number, parent?: AbortSignal,
): Promise<T> {
  const controller = new AbortController()
  let timedOut = false
  const timer = setTimeout(() => { timedOut = true; controller.abort() }, ms)
  const onParent = () => controller.abort()
  parent?.addEventListener('abort', onParent, { once: true })
  if (parent?.aborted) controller.abort()
  try {
    return await Promise.race([
      run(controller.signal),
      new Promise<never>((_, reject) => {
        const stop = () => reject(timedOut ? new TimeoutError() : new Error('ABORTED'))
        if (controller.signal.aborted) stop()
        else controller.signal.addEventListener('abort', stop, { once: true })
      }),
    ])
  } catch (err) {
    if (timedOut) throw new TimeoutError()
    throw err
  } finally {
    clearTimeout(timer)
    parent?.removeEventListener('abort', onParent)
  }
}

export function timeoutMs(): number {
  const n = Number(process.env.MIRROR_TIMEOUT_MS)
  return Number.isFinite(n) && n >= 1000 ? n : 20000
}

/** 본문을 직접 읽어 크기와 JSON 여부를 확인한다. */
export async function readJson(req: Request, maxChars = 60000): Promise<unknown | undefined> {
  try {
    const text = await req.text()
    if (text.length > maxChars) return undefined
    return JSON.parse(text)
  } catch {
    return undefined
  }
}

export function send<T>(reply: Reply<T>): Response {
  return Response.json(reply.body, { status: reply.status, headers: { 'Cache-Control': 'no-store' } })
}
