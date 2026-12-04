import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  CallLimiter, DEFAULT_COOLDOWN_MS, DEFAULT_PER_MINUTE, modelLimiter, perMinuteFromEnv, rateLimitMessage, retryDelayMs,
} from '@/lib/generation/rateLimit'
import { POST as responses } from '@/app/api/responses/route'
import { POST as generate } from '@/app/api/generate/route'

function clock(start = 0) {
  let t = start
  return { now: () => t, advance: (ms: number) => { t += ms } }
}

describe('분당 호출 제한', () => {
  it('1분에 정한 횟수까지만 허용하고 1분이 지나면 다시 허용한다', () => {
    const c = clock()
    const limiter = new CallLimiter(() => 3, c.now)
    expect([limiter.take(), limiter.take(), limiter.take(), limiter.take()]).toEqual([true, true, true, false])
    c.advance(59_999)
    expect(limiter.take()).toBe(false)
    c.advance(1)
    expect(limiter.take()).toBe(true)
  })

  it('세 답변처럼 여러 번을 한꺼번에 쓸 수 있는지 미리 본다', () => {
    const c = clock()
    const limiter = new CallLimiter(() => 5, c.now)
    limiter.take(); limiter.take(); limiter.take()
    expect(limiter.canTake(2)).toBe(true)
    expect(limiter.canTake(3)).toBe(false)
    expect(limiter.waitMs(3)).toBe(60_000)
  })

  it('공급자 429 뒤에는 대기시간 동안 막는다', () => {
    const c = clock()
    const limiter = new CallLimiter(() => 100, c.now)
    limiter.block(23_000)
    expect(limiter.take()).toBe(false)
    expect(limiter.waitMs()).toBe(23_000)
    c.advance(23_000)
    expect(limiter.take()).toBe(true)
  })

  it('retryDelay를 읽고 없으면 기본값', () => {
    expect(retryDelayMs('{"retryDelay": "23s"}')).toBe(23_000)
    expect(retryDelayMs('{"retryDelay":"1.5s"}')).toBe(1500)
    expect(retryDelayMs('no detail')).toBe(DEFAULT_COOLDOWN_MS)
  })

  it('MIRROR_RPM을 읽고 잘못된 값이면 기본값', () => {
    vi.stubEnv('MIRROR_RPM', '20')
    expect(perMinuteFromEnv()).toBe(20)
    vi.stubEnv('MIRROR_RPM', 'abc')
    expect(perMinuteFromEnv()).toBe(DEFAULT_PER_MINUTE)
    vi.unstubAllEnvs()
  })

  it('안내 문구에 남은 초를 쓴다', () => {
    expect(rateLimitMessage(12_300)).toBe('요청이 많아요. 약 13초 뒤에 다시 시도해 주세요.')
  })
})

describe('라우트가 한도를 먼저 확인한다', () => {
  afterEach(() => { vi.restoreAllMocks() })
  const post = (body: unknown) => new Request('http://localhost/api', { method: 'POST', body: JSON.stringify(body) })

  it('세 답변을 받을 한도가 없으면 모델을 부르지 않고 429', async () => {
    vi.spyOn(modelLimiter, 'canTake').mockImplementation((n = 1) => n < 3)
    vi.spyOn(modelLimiter, 'waitMs').mockReturnValue(20_000)
    const res = await responses(post({ questionSet: {}, directions: ['positive', 'neutral', 'negative'] }))
    expect(res.status).toBe(429)
    expect(await res.json()).toMatchObject({ ok: false, error: { code: 'RATE_LIMIT', retryable: true } })
  })

  it('질문 생성도 한도가 없으면 429', async () => {
    vi.spyOn(modelLimiter, 'canTake').mockReturnValue(false)
    vi.spyOn(modelLimiter, 'waitMs').mockReturnValue(5_000)
    const res = await generate(post({ original: '대학교 4학년이고 창업을 고민하고 있어요.' }))
    expect(res.status).toBe(429)
  })
})
