import OpenAI from 'openai'
import type { ModelCall } from '@/types/mirror'
import { ConfigError } from '@/lib/shared/failure'

/**
 * 서버 전용 모델 어댑터. 라우트 핸들러에서만 import한다.
 * 키와 모델명은 호출 시점에 읽는다. 없으면 빌드가 아니라 호출이 실패한다.
 * 요청마다 메시지를 새로 만들고 이전 응답 ID, 대화 기록, 도구를 넘기지 않는다.
 */
export const callModel: ModelCall = async ({ system, input, signal, json }) => {
  const apiKey = process.env.OPENAI_API_KEY
  const model = process.env.MIRROR_MODEL
  if (!apiKey || !model) throw new ConfigError()

  // 앱은 사용자 재시도만 제공하므로 SDK 자동 재시도는 끈다.
  const client = new OpenAI({ apiKey, maxRetries: 0 })
  const completion = await client.chat.completions.create({
    model,
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: input },
    ],
    ...(json ? { response_format: { type: 'json_object' as const } } : {}),
  }, { signal })

  return {
    text: completion.choices[0]?.message?.content ?? '',
    model: completion.model || model,
  }
}
