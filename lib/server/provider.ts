import type { ModelCall } from '@/types/mirror'
import { ConfigError, OutputError } from '@/lib/shared/failure'
import { modelLimiter, retryDelayMs } from '@/lib/generation/rateLimit'

/**
 * 서버 전용 모델 어댑터 (Google Gemini). 라우트 핸들러에서만 import한다.
 * 새 의존성 없이 Gemini REST API를 fetch로 직접 부른다. 재시도는 Gemini 과부하(503)와
 * 내부 오류(500)에 한해 같은 모델로 한 번만 하고, 나머지는 앱의 사용자 재시도에 맡긴다.
 * 키와 모델명은 호출 시점에 읽는다. 없으면 빌드가 아니라 호출이 실패한다.
 * 요청마다 새로 만들고 이전 대화 기록이나 도구를 넘기지 않는다.
 */
const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models'

interface GeminiResponse {
  candidates?: Array<{ content?: { parts?: Array<{ text?: string, thought?: boolean }> } }>
  modelVersion?: string
}

/** HTTP 상태를 담아 공통 codeOf가 429를 RATE_LIMIT으로 고르게 한다. */
class GeminiHttpError extends Error {
  constructor(readonly status: number) { super(`GEMINI_${status}`) }
}

/** Gemini 서버 과부하(503)나 내부 오류(500)는 같은 모델로 딱 한 번만 다시 보낸다. */
const RETRY_STATUSES = new Set([500, 503])
export const RETRY_DELAY_MS = 800

function pause(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) return reject(signal.reason)
    const timer = setTimeout(() => { signal.removeEventListener('abort', onAbort); resolve() }, ms)
    const onAbort = () => { clearTimeout(timer); reject(signal.reason) }
    signal.addEventListener('abort', onAbort, { once: true })
  })
}

export const callModel: ModelCall = async ({ system, input, signal, json }) => {
  const apiKey = process.env.GEMINI_API_KEY?.trim()
  const model = process.env.MIRROR_MODEL?.trim()
  if (!apiKey || !model) throw new ConfigError()

  const send = () => fetch(`${ENDPOINT}/${encodeURIComponent(model)}:generateContent`, {
    method: 'POST',
    signal,
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: 'user', parts: [{ text: input }] }],
      ...(json ? { generationConfig: { responseMimeType: 'application/json' } } : {}),
    }),
  })

  // 앱 자체 분당 한도. 넘으면 공급자를 부르지 않고 바로 RATE_LIMIT으로 끝낸다.
  if (!modelLimiter.take()) throw new GeminiHttpError(429)
  let res = await send()
  // 과부하면 잠깐 쉬고 한 번만 더. 재시도도 분당 한도에 포함하고, 제한시간 신호가 끊기면 멈춘다.
  if (RETRY_STATUSES.has(res.status)) {
    console.warn(`[gemini] ${model} HTTP ${res.status}, 한 번 다시 시도`)
    await pause(RETRY_DELAY_MS, signal)
    if (modelLimiter.take()) res = await send()
  }

  if (!res.ok) {
    // 원인 추적용으로 상태 코드만 남긴다. 입력 원문, 키, 헤더, 응답 본문은 남기지 않는다.
    console.warn(`[gemini] ${model} HTTP ${res.status}`)
    // 키가 틀렸거나(400 API_KEY_INVALID) 권한이 없거나 모델 이름이 없으면 설정 문제로 본다.
    const detail = res.status === 400 || res.status === 429 ? await res.text().catch(() => '') : ''
    // 공급자 한도에 닿으면 알려 준 대기시간(없으면 30초) 동안 새 호출을 막는다.
    if (res.status === 429) modelLimiter.block(retryDelayMs(detail))
    if (res.status === 401 || res.status === 403 || res.status === 404 || /API_KEY_INVALID|API key/i.test(detail)) {
      throw new ConfigError()
    }
    throw new GeminiHttpError(res.status)
  }

  let data: GeminiResponse
  try { data = await res.json() as GeminiResponse } catch { throw new OutputError() }
  // 사고 과정 파트는 빼고 실제 답변 텍스트만 잇는다. 차단되면 빈 문자열이 되고 호출부가 처리한다.
  const text = (data.candidates?.[0]?.content?.parts ?? [])
    .filter(part => !part.thought)
    .map(part => part.text ?? '')
    .join('')
  return { text, model: data.modelVersion || model }
}
