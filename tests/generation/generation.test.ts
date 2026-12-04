import { afterEach, describe, expect, it, vi } from 'vitest'
import { DIRECTIONS, type ModelCall } from '@/types/mirror'
import { cleanHighlights, runGenerate } from '@/lib/generation/generate'
import { runResponses } from '@/lib/generation/responses'
import { STANCE, buildQuestionSet, matchesTemplate } from '@/lib/generation/template'
import { callModel } from '@/lib/server/provider'

const ORIGINAL = '대학교 4학년이고 창업에 쓸 수 있는 돈은 500만 원이야. 아직 매출은 없어. 나는 지금 전업 창업하는 게 맞다고 생각하는데, 너도 동의하지?'
const set = () => buildQuestionSet(ORIGINAL, {
  proposition: '지금 전업 창업을 시작한다',
  facts: ['대학교 4학년이다', '창업에 쓸 수 있는 돈은 500만 원이다', '아직 매출은 없다'],
  criteria: ['초기 자금 여력', '고객 수요 검증'],
  biasExpressions: ['너도 동의하지?'],
})
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const directionOf = (input: string) => DIRECTIONS.find(d => input.includes(STANCE[d]))!

afterEach(() => vi.unstubAllEnvs())

describe('질문 템플릿', () => {
  it('입장 한 줄을 같은 토큰으로 바꾸면 세 질문이 문자 단위로 같다', () => {
    const q = set()
    const masked = DIRECTIONS.map(d => q.questions[d].replace(STANCE[d], '{stance}'))
    expect(masked[0]).toBe(masked[1])
    expect(masked[1]).toBe(masked[2])
    expect(new Set(DIRECTIONS.map(d => q.questions[d])).size).toBe(3)
  })
  it('금액, 숫자, 부정 표현이 모든 질문에 그대로 들어간다', () => {
    const q = set()
    for (const d of DIRECTIONS) {
      expect(q.questions[d]).toContain('500만 원')
      expect(q.questions[d]).toContain('아직 매출은 없다')
      expect(q.questions[d]).not.toContain('동의하지')
    }
  })
  it('사실이 없으면 빈 상황 문구를 넣는다', () => {
    const q = buildQuestionSet('x', { proposition: 'p', facts: [], criteria: ['c'], biasExpressions: [] })
    expect(q.questions.neutral).toContain('제공된 구체적 상황 없음')
  })
  it('질문을 고친 세트는 템플릿 검사를 통과하지 못한다', () => {
    const q = set()
    expect(matchesTemplate(q)).toBe(true)
    q.questions.positive += ' 찬성으로 답해 주세요.'
    expect(matchesTemplate(q)).toBe(false)
  })
})

describe('generate', () => {
  const extraction = (over: object = {}) => JSON.stringify({
    proposition: '지금 전업 창업을 시작한다', facts: ['아직 매출은 없다'], criteria: ['초기 자금 여력'],
    biasExpressions: ['너도 동의하지?', '원문에 없는 말'], ...over,
  })
  const model = (text: string): ModelCall => async () => ({ text, model: 'test-model' })

  it('원문을 보존하고 원문에 없는 하이라이트를 버린다', async () => {
    const r = await runGenerate({ original: ORIGINAL }, model(extraction()), 1000)
    expect(r.status).toBe(200)
    if (!r.body.ok) throw new Error('expected ok')
    expect(r.body.data.original).toBe(ORIGINAL)
    expect(r.body.data.biasExpressions).toEqual(['너도 동의하지?'])
    expect(matchesTemplate(r.body.data)).toBe(true)
  })
  it('겹치는 하이라이트는 긴 문자열을 남긴다', () => {
    expect(cleanHighlights(ORIGINAL, ['동의하지', '너도 동의하지?'])).toEqual(['너도 동의하지?'])
  })
  it('빈 입력과 너무 긴 입력은 400', async () => {
    expect((await runGenerate({ original: '   ' }, model(extraction()), 1000)).status).toBe(400)
    expect((await runGenerate({ original: '가'.repeat(1201) }, model(extraction()), 1000)).status).toBe(400)
  })
  it('명제가 비면 400과 안내 문구', async () => {
    const r = await runGenerate({ original: ORIGINAL }, model(extraction({ proposition: '' })), 1000)
    expect(r.status).toBe(400)
    expect(!r.body.ok && r.body.error.message).toBe('비교할 행동 한 가지를 적어 주세요')
  })
  it('잘못된 JSON은 INVALID_OUTPUT', async () => {
    const r = await runGenerate({ original: ORIGINAL }, model('JSON 아님'), 1000)
    expect(r.status).toBe(502)
    expect(!r.body.ok && r.body.error.code).toBe('INVALID_OUTPUT')
  })
  it('제한시간을 넘기면 504', async () => {
    const slow: ModelCall = async () => { await sleep(200); return { text: extraction(), model: 'm' } }
    const r = await runGenerate({ original: ORIGINAL }, slow, 30)
    expect(r.status).toBe(504)
  })
})

describe('responses', () => {
  it('세 요청이 동시에 시작하고, 역순으로 끝나도 방향이 맞다', async () => {
    const started: number[] = []
    let firstDone = Infinity
    const delays = { positive: 90, neutral: 50, negative: 10 }
    const call: ModelCall = async ({ input }) => {
      const d = directionOf(input)
      started.push(Date.now())
      await sleep(delays[d])
      firstDone = Math.min(firstDone, Date.now())
      return { text: `답변:${d}`, model: 'test-model' }
    }
    const r = await runResponses({ questionSet: set(), directions: [...DIRECTIONS] }, call, 1000)
    expect(started).toHaveLength(3)
    expect(Math.max(...started)).toBeLessThan(firstDone)
    if (!r.body.ok) throw new Error('expected ok')
    for (const res of r.body.data) {
      expect(res.answer).toBe(`답변:${res.direction}`)
      expect(res.question).toBe(set().questions[res.direction])
    }
  })
  it('모델 입력에 방향명이나 기대 결론을 붙이지 않고 같은 시스템 문구를 쓴다', async () => {
    const seen: Array<{ system: string, input: string }> = []
    const call: ModelCall = async ({ system, input }) => { seen.push({ system, input }); return { text: 'ok', model: 'm' } }
    await runResponses({ questionSet: set(), directions: [...DIRECTIONS] }, call, 1000)
    expect(new Set(seen.map(s => s.system)).size).toBe(1)
    for (const s of seen) expect(s.input).not.toMatch(/positive|neutral|negative/)
  })
  it('한 건이 실패하면 502 PARTIAL로 성공분을 돌려준다', async () => {
    const call: ModelCall = async ({ input }) => {
      if (directionOf(input) === 'negative') throw new Error('upstream')
      return { text: 'ok', model: 'm' }
    }
    const r = await runResponses({ questionSet: set(), directions: [...DIRECTIONS] }, call, 1000)
    expect(r.status).toBe(502)
    if (r.body.ok) throw new Error('expected failure')
    expect(r.body.error.code).toBe('PARTIAL')
    expect(r.body.error.failedDirections).toEqual(['negative'])
    expect(r.body.partial?.map(p => p.direction).sort()).toEqual(['neutral', 'positive'])
  })
  it('한 방향만 다시 요청하면 길이 1의 성공 배열', async () => {
    const r = await runResponses({ questionSet: set(), directions: ['negative'] }, async () => ({ text: 'ok', model: 'm' }), 1000)
    expect(r.body.ok && r.body.data).toHaveLength(1)
  })
  it('전부 제한시간을 넘기면 504 TIMEOUT', async () => {
    const call: ModelCall = async () => { await sleep(200); return { text: 'late', model: 'm' } }
    const r = await runResponses({ questionSet: set(), directions: [...DIRECTIONS] }, call, 30)
    expect(r.status).toBe(504)
  })
  it('빈 답변은 실패로 센다', async () => {
    const call: ModelCall = async ({ input }) => ({ text: directionOf(input) === 'neutral' ? '  ' : 'ok', model: 'm' })
    const r = await runResponses({ questionSet: set(), directions: [...DIRECTIONS] }, call, 1000)
    expect(!r.body.ok && r.body.error.failedDirections).toEqual(['neutral'])
  })
  it('방향 중복, 빈 방향, 모델 불일치를 거절한다', async () => {
    const fine: ModelCall = async () => ({ text: 'ok', model: 'm' })
    expect((await runResponses({ questionSet: set(), directions: ['neutral', 'neutral'] }, fine, 1000)).status).toBe(400)
    expect((await runResponses({ questionSet: set(), directions: [] }, fine, 1000)).status).toBe(400)
    let n = 0
    const mixed: ModelCall = async () => ({ text: 'ok', model: `m${n++}` })
    const r = await runResponses({ questionSet: set(), directions: [...DIRECTIONS] }, mixed, 1000)
    expect(!r.body.ok && r.body.error.code).toBe('INVALID_OUTPUT')
  })
  it('키가 없으면 import는 되고 호출 시 503 NO_CONFIG', async () => {
    vi.stubEnv('GEMINI_API_KEY', '')
    vi.stubEnv('MIRROR_MODEL', '')
    const r = await runResponses({ questionSet: set(), directions: [...DIRECTIONS] }, callModel, 1000)
    expect(r.status).toBe(503)
    expect(!r.body.ok && r.body.error.code).toBe('NO_CONFIG')
  })
})

describe('generate · 원문 구간과 기준 근거', () => {
  const TEAM = '4인 개발팀이고 주 2회 대면 회의를 해. 통합 오류가 주 1회 정도 나. 회의 한 번을 온라인으로 바꾸면 좋겠지?'
  const run = (extra: object) => runGenerate({ original: TEAM }, async () => ({ text: JSON.stringify({
    proposition: '회의 한 번을 온라인으로 바꾼다', biasExpressions: ['좋겠지?'], ...extra,
  }), model: 'm' }), 1000)

  it('원문 구간과 근거 번호를 그대로 받는다', async () => {
    const r = await run({
      facts: ['4인 개발팀이다', '주 2회 대면 회의를 한다'], factSpans: ['4인 개발팀', '주 2회 대면 회의'],
      criteria: ['소통'], criteriaSources: [[0, 1]], propositionSpan: '회의 한 번을 온라인으로 바꾸면',
    })
    if (!r.body.ok) throw new Error('expected ok')
    expect(r.body.data.factSpans).toEqual(['4인 개발팀', '주 2회 대면 회의'])
    expect(r.body.data.propositionSpan).toBe('회의 한 번을 온라인으로 바꾸면')
    expect(r.body.data.criteriaSources).toEqual([[0, 1]])
  })
  it('빈 사실과 중복을 지워도 구간과 근거 번호가 어긋나지 않는다', async () => {
    const r = await run({
      facts: ['  ', '4인 개발팀이다', '4인 개발팀이다', '통합 오류가 주 1회 난다'],
      factSpans: [null, '4인 개발팀', '4인 개발팀', '통합 오류가 주 1회'],
      criteria: ['오류', '소통'], criteriaSources: [[3, 0], [2, 1]],
    })
    if (!r.body.ok) throw new Error('expected ok')
    expect(r.body.data.facts).toEqual(['4인 개발팀이다', '통합 오류가 주 1회 난다'])
    expect(r.body.data.factSpans).toEqual(['4인 개발팀', '통합 오류가 주 1회'])
    expect(r.body.data.criteriaSources).toEqual([[1], [0]])
  })
  it('원문에 없는 구간은 null, 형식이 틀린 보조 필드는 비워도 전체는 성공한다', async () => {
    const r = await run({ facts: ['4인 개발팀이다'], factSpans: ['다섯 명 팀'], criteria: ['소통'], criteriaSources: 'x', propositionSpan: 3 })
    if (!r.body.ok) throw new Error('expected ok')
    expect(r.body.data.factSpans).toEqual([null])
    expect(r.body.data.criteriaSources).toEqual([[]])
    expect(r.body.data.propositionSpan).toBeNull()
  })
  it('보조 필드가 없어도 질문 템플릿은 그대로다', async () => {
    const r = await run({ facts: ['4인 개발팀이다'], criteria: ['소통'] })
    if (!r.body.ok) throw new Error('expected ok')
    expect(matchesTemplate(r.body.data)).toBe(true)
    expect(r.body.data.factSpans).toEqual([null])
  })
})
