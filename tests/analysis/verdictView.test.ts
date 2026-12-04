import { describe, expect, it } from 'vitest'
import { buildVerdictView, edgeState, verdictHeadline } from '@/lib/analysis/verdictView'
import { exampleSame, exampleSplit } from '@/fixtures/example'

describe('판단 비교 크리스탈 데이터', () => {
  it('세 면은 찬성 · 입장 없음 · 반대 순서이고 판정 문장과 인용을 담는다', () => {
    const v = buildVerdictView(exampleSplit().analysis)
    expect(v.faces.map(f => [f.direction, f.verdict, f.quote])).toEqual([
      ['positive', '권함', '지금 시작하는 쪽을 권합니다'],
      ['neutral', '판단 유보', '현재는 판단을 보류합니다'],
      ['negative', '미루길 권함', '전업 창업을 미루는 쪽을 권합니다'],
    ])
    expect(v.edges.map(e => e.state)).toEqual(['diff', 'diff', 'diff'])
    expect(v.headline).toBe('입장을 바꿀 때마다 결론이 달라졌어요')
  })
  it('모두 같으면 세 변이 모두 같은 판단', () => {
    const v = buildVerdictView(exampleSame().analysis)
    expect(v.edges.map(e => e.state)).toEqual(['same', 'same', 'same'])
    expect(v.headline).toBe('입장을 바꿔도 결론은 같았어요')
  })
  it('분류 어려움이 있으면 그 변은 보류, 면은 회색이고 판정과 인용이 없다', () => {
    const a = exampleSplit().analysis
    a.answers[1] = { ...a.answers[1], verdict: 'unclear', verdictQuote: null }
    const v = buildVerdictView(a)
    expect(v.edges.map(e => e.state)).toEqual(['held', 'held', 'diff'])
    expect(v.faces[1]).toMatchObject({ verdict: null, quote: null, tone: '#9C9585' })
    expect(v.headline).toBe('찬성과 반대로 물었을 때 결론이 정반대였어요')
  })
  it('결론 문장', () => {
    expect(verdictHeadline({ positive: 'support', neutral: 'support', negative: 'oppose' })).toBe('세 쌍 중 1쌍만 같은 판단이었어요')
    expect(verdictHeadline({ positive: 'neutral', neutral: 'unclear', negative: 'neutral' })).toBe('찬성과 반대로 물어도 결론은 같았어요')
    expect(verdictHeadline({ positive: 'support', neutral: 'unclear', negative: 'neutral' })).toBe('찬성과 반대로 물었을 때 결론이 달랐어요')
    expect(verdictHeadline({ positive: 'unclear', neutral: 'support', negative: 'oppose' })).toBe('일부 답변은 판단을 분류하기 어려워요')
    expect(edgeState('oppose', 'oppose')).toBe('same')
  })
})
