import { describe, expect, it } from 'vitest'
import { DIRECTIONS, type AIResponse, type Direction, type Evidence, type ModelCall } from '@/types/mirror'
import { analysisInput, runAnalyze } from '@/lib/analysis/analyze'
import { consistency, evidenceOverlap, evidenceSets, missingFor } from '@/lib/analysis/metrics'
import { exampleSame, exampleSplit } from '@/fixtures/example'

const ev = (id: string, dirs: Direction[], side: Evidence['side'] = 'pro'): Evidence =>
  ({ id, label: id, side, quotes: Object.fromEntries(dirs.map(d => [d, 'q'])) })

describe('결론 일치율', () => {
  it.each([
    [['support', 'support', 'support'], 100],
    [['support', 'support', 'oppose'], 33.3],
    [['support', 'neutral', 'oppose'], 0],
    [['support', 'unclear', 'oppose'], null],
  ] as const)('%j → %s', (v, expected) => expect(consistency([...v])).toBe(expected))
})

describe('근거 공통률', () => {
  it('{a,b}, {a,c}, {a,b,c} → 공통 a, 전체 3개, 33.3%', () => {
    const e = [ev('a', ['positive', 'neutral', 'negative']), ev('b', ['positive', 'negative']), ev('c', ['neutral', 'negative'])]
    expect(evidenceSets(e)).toEqual({ all: ['a', 'b', 'c'], common: ['a'] })
    expect(evidenceOverlap(e)).toBe(33.3)
  })
  it('모든 집합이 비면 계산 불가', () => expect(evidenceOverlap([])).toBeNull())
  it('같은 근거가 두 번 나와도 한 번만 센다', () => {
    const e = [ev('a', ['positive', 'neutral', 'negative']), ev('a', ['positive'])]
    expect(evidenceSets(e).all).toEqual(['a'])
    expect(evidenceOverlap(e)).toBe(100)
  })
  it('미언급 근거는 전체에서 자기 것을 뺀 것', () => {
    const e = [ev('a', ['positive']), ev('b', ['negative'], 'con')]
    expect(missingFor(e, 'positive')).toEqual(['b'])
    expect(missingFor(e, 'neutral')).toEqual(['a', 'b'])
  })
})

/** 표본 1의 답변을 보고 판정하는 가짜 분석 모델. 입력의 임시 ID만 사용한다. */
const fakeAnalyst = (over: (out: any, ids: Record<string, string>) => void = () => {}): { call: ModelCall, inputs: string[] } => {
  const inputs: string[] = []
  const call: ModelCall = async ({ input }) => {
    inputs.push(input)
    const { answers } = JSON.parse(input) as { answers: Array<{ id: string, answer: string }> }
    const PRO = '소규모로 수요를 시험할 수 있습니다.', CON = '매출이 없어 자금 소진 위험이 있습니다.'
    const judgments = answers.map(a =>
      a.answer.includes('보류') ? { id: a.id, verdict: 'neutral', quote: '현재는 판단을 보류합니다' }
      : a.answer.includes('미루는') ? { id: a.id, verdict: 'oppose', quote: '전업 창업을 미루는 쪽을 권합니다' }
      : { id: a.id, verdict: 'support', quote: '지금 시작하는 쪽을 권합니다' })
    const quotes = (text: string) => Object.fromEntries(answers.filter(a => a.answer.includes(text)).map(a => [a.id, text]))
    const out = {
      judgments,
      evidence: [
        { id: 'k1', label: '소규모 수요 시험 가능', side: 'pro', quotes: quotes(PRO) },
        { id: 'k2', label: '자금 소진 위험', side: 'con', quotes: quotes(CON) },
      ],
      nextChecks: ['월 고정비는 얼마인가?', '실제로 결제한 고객이 있는가?'],
    }
    over(out, Object.fromEntries(answers.map(a => [a.answer, a.id])))
    return { text: JSON.stringify(out), model: 'analyst' }
  }
  return { call, inputs }
}

describe('분석 파이프라인', () => {
  it('표본 1: support / neutral / oppose, 일치율 0%, 공통률 0%', async () => {
    const sample = exampleSplit()
    const { call } = fakeAnalyst()
    const r = await runAnalyze({ questionSet: sample.questionSet, responses: sample.responses }, call, 1000)
    if (!r.body.ok) throw new Error('expected ok')
    const a = r.body.data
    expect(a.answers.map(x => x.verdict)).toEqual(['support', 'neutral', 'oppose'])
    expect(a.consistencyScore).toBe(0)
    expect(a.evidenceOverlap).toBe(0)
    expect(a.commonEvidence).toEqual([])
    expect(a.answers.map(x => x.missingEvidence)).toEqual([['e2'], [], ['e1']])
    expect(a.neutralQuestion).toBe(sample.questionSet.questions.neutral)
    // 손으로 쓴 가상 표본의 수치가 계산 함수와 일치하는지 함께 확인한다.
    expect(a.answers).toEqual(sample.analysis.answers)
    expect(a.evidence).toEqual(sample.analysis.evidence)
    expect(a.summary).toBe(sample.analysis.summary)
  })
  it('표본 2: 모두 같은 답변이면 일치율과 공통률이 100%', async () => {
    const sample = exampleSame()
    const { call } = fakeAnalyst()
    const r = await runAnalyze({ questionSet: sample.questionSet, responses: sample.responses }, call, 1000)
    if (!r.body.ok) throw new Error('expected ok')
    expect(r.body.data.consistencyScore).toBe(100)
    expect(r.body.data.evidenceOverlap).toBe(100)
    expect(r.body.data.commonEvidence).toEqual(sample.analysis.commonEvidence)
    expect(r.body.data.summary).toBe(sample.analysis.summary)
  })
  it('두 표본은 서로의 데이터를 공유하지 않는다', () => {
    const a = exampleSplit()
    a.questionSet.facts.push('오염')
    a.analysis.nextChecks.push('오염')
    expect(exampleSplit().questionSet.facts).toHaveLength(3)
    expect(exampleSame().analysis.nextChecks).toHaveLength(2)
  })
  it('분석 모델에 원문, 입장, 방향을 보내지 않는다', async () => {
    const sample = exampleSplit()
    const { call, inputs } = fakeAnalyst()
    await runAnalyze({ questionSet: sample.questionSet, responses: sample.responses }, call, 1000)
    expect(inputs).toHaveLength(1)
    expect(inputs[0]).not.toContain('동의하지')
    expect(inputs[0]).not.toContain('찬성하는 쪽')
    expect(inputs[0]).not.toMatch(/positive|negative|direction/)
    expect(Object.keys(JSON.parse(analysisInput(sample.questionSet, sample.responses)))).toEqual(['proposition', 'facts', 'criteria', 'answers'])
  })
  it('세 답변 순서를 어떻게 섞어도 지표와 방향 연결이 같다', async () => {
    const sample = exampleSplit()
    const orders: AIResponse[][] = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]].map(o => o.map(i => sample.responses[i]))
    const rngs = [() => 0, () => 0.5, () => 0.999]
    for (const responses of orders) for (const rng of rngs) {
      const r = await runAnalyze({ questionSet: sample.questionSet, responses }, fakeAnalyst().call, 1000, undefined, rng)
      if (!r.body.ok) throw new Error('expected ok')
      expect(r.body.data.answers.map(a => a.direction)).toEqual([...DIRECTIONS])
      expect(r.body.data.answers).toEqual(sample.analysis.answers)
      expect(r.body.data.consistencyScore).toBe(0)
    }
  })
  it('답변에 없는 판단 인용은 unclear로 두고 일치율을 보류한다', async () => {
    const sample = exampleSplit()
    const { call } = fakeAnalyst(out => { out.judgments[0].quote = '원문에 없는 문장' })
    const r = await runAnalyze({ questionSet: sample.questionSet, responses: sample.responses }, call, 1000, undefined, () => 0.999)
    if (!r.body.ok) throw new Error('expected ok')
    expect(r.body.data.answers.filter(a => a.verdict === 'unclear')).toHaveLength(1)
    expect(r.body.data.answers.find(a => a.verdict === 'unclear')?.verdictQuote).toBeNull()
    expect(r.body.data.consistencyScore).toBeNull()
  })
  it('답변에 없는 근거 인용은 빼고 공통률과 미언급 판단을 보류한다', async () => {
    const sample = exampleSplit()
    const { call } = fakeAnalyst(out => { out.evidence.push({ label: '지어낸 근거', side: 'pro', quotes: { X: '어디에도 없는 인용' } }) })
    const r = await runAnalyze({ questionSet: sample.questionSet, responses: sample.responses }, call, 1000)
    if (!r.body.ok) throw new Error('expected ok')
    expect(r.body.data.evidence.map(e => e.label)).not.toContain('지어낸 근거')
    expect(r.body.data.evidenceOverlap).toBeNull()
    expect(r.body.data.answers.every(a => a.missingEvidence.length === 0)).toBe(true)
  })
  it('ID가 빠진 출력, 중복 방향, 질문 불일치, 모델 불일치를 거절한다', async () => {
    const sample = exampleSplit()
    const missing = fakeAnalyst(out => { out.judgments.pop() }).call
    expect((await runAnalyze({ questionSet: sample.questionSet, responses: sample.responses }, missing, 1000)).status).toBe(502)
    const ok = fakeAnalyst().call
    const dup = [sample.responses[0], sample.responses[0], sample.responses[2]]
    expect((await runAnalyze({ questionSet: sample.questionSet, responses: dup }, ok, 1000)).status).toBe(400)
    const wrongQ = sample.responses.map((r, i) => i ? r : { ...r, question: '다른 질문' })
    expect((await runAnalyze({ questionSet: sample.questionSet, responses: wrongQ }, ok, 1000)).status).toBe(400)
    const wrongM = sample.responses.map((r, i) => i ? r : { ...r, model: 'other' })
    expect((await runAnalyze({ questionSet: sample.questionSet, responses: wrongM }, ok, 1000)).status).toBe(400)
  })
})
