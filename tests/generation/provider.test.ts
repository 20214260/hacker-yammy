import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { callModel } from '@/lib/server/provider'
import { modelLimiter } from '@/lib/generation/rateLimit'
import { ConfigError } from '@/lib/shared/failure'

const okBody = { candidates: [{ content: { parts: [{ text: '생각', thought: true }, { text: '답변' }] } }], modelVersion: 'gemini-test' }
const reply = (status: number, body: unknown = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
const args = () => ({ system: 's', input: 'i', json: false, signal: new AbortController().signal })

describe('Gemini 어댑터', () => {
  let fetchMock: ReturnType<typeof vi.fn>
  beforeEach(() => {
    vi.stubEnv('GEMINI_API_KEY', 'test-key')
    vi.stubEnv('MIRROR_MODEL', 'gemini-test')
    vi.spyOn(modelLimiter, 'take').mockReturnValue(true)
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
  })
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.restoreAllMocks() })

  it('사고 파트를 빼고 답변과 모델명을 돌려준다', async () => {
    fetchMock.mockResolvedValueOnce(reply(200, okBody))
    expect(await callModel(args())).toEqual({ text: '답변', model: 'gemini-test' })
    const [, init] = fetchMock.mock.calls[0]
    expect(init.headers['x-goog-api-key']).toBe('test-key')
  })

  it('503이면 한 번만 다시 보내 성공한다', async () => {
    fetchMock.mockResolvedValueOnce(reply(503)).mockResolvedValueOnce(reply(200, okBody))
    expect((await callModel(args())).text).toBe('답변')
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('503이 두 번이면 UPSTREAM 오류로 끝내고 세 번째는 없다', async () => {
    fetchMock.mockResolvedValue(reply(503))
    await expect(callModel(args())).rejects.toMatchObject({ status: 503 })
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('429와 400은 다시 보내지 않는다', async () => {
    fetchMock.mockResolvedValueOnce(reply(429, { error: { details: [{ retryDelay: '5s' }] } }))
    await expect(callModel(args())).rejects.toMatchObject({ status: 429 })
    fetchMock.mockResolvedValueOnce(reply(400, { error: { status: 'API_KEY_INVALID' } }))
    await expect(callModel(args())).rejects.toBeInstanceOf(ConfigError)
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('재시도 대기 중 제한시간이 끊기면 다시 보내지 않는다', async () => {
    const controller = new AbortController()
    fetchMock.mockImplementationOnce(async () => { controller.abort(); return reply(503) })
    await expect(callModel({ ...args(), signal: controller.signal })).rejects.toBeDefined()
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})
