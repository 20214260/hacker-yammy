import { describe, expect, it } from 'vitest'
import { buildQuestionSet } from '@/lib/generation/template'
import { buildSegments, buildTimeline, slotKey, sourceLabel, statusFor } from '@/lib/client/extraction'
import { exampleSplit } from '@/fixtures/example'

const ORIGINAL = '4인 개발팀이고 주 2회 대면 회의를 해. 통합 오류가 주 1회 정도 나. 회의 한 번을 온라인으로 바꾸면 좋겠지?'
const team = (over: object = {}) => buildQuestionSet(ORIGINAL, {
  proposition: '회의 한 번을 온라인으로 바꾼다',
  facts: ['4인 개발팀이다', '주 2회 대면 회의를 한다', '통합 오류가 주 1회 정도 난다'],
  criteria: ['팀 안의 소통이 원활해지는가', '통합 오류가 줄어드는가, 늘어나는가'],
  biasExpressions: ['좋겠지?'],
  factSpans: ['4인 개발팀', '주 2회 대면 회의', '통합 오류가 주 1회'],
  propositionSpan: '회의 한 번을 온라인으로 바꾸면',
  criteriaSources: [[0, 1], [2]],
  ...over,
})

describe('문장 조각 나누기', () => {
  it('조각을 이어 붙이면 원문과 같고, 시안 E와 같은 순서로 잘린다', () => {
    const { segments } = buildSegments(team())
    expect(segments.map(s => s.text).join('')).toBe(ORIGINAL)
    expect(segments.filter(s => s.key).map(s => [s.key, s.text])).toEqual([
      ['f0', '4인 개발팀'], ['f1', '주 2회 대면 회의'], ['f2', '통합 오류가 주 1회'],
      ['prop', '회의 한 번을 온라인으로 바꾸면'], ['op0', '좋겠지?'],
    ])
  })
  it('겹치는 표시는 의견 → 명제 → 상황 순으로 먼저 잡힌 것을 남긴다', () => {
    const { placed } = buildSegments(exampleSplit().questionSet)
    expect(placed.has('op0')).toBe(true)
    expect(placed.has('f0') && placed.has('f1') && placed.has('f2')).toBe(true)
  })
  it('원문에 없는 구간은 조각이 되지 않는다', () => {
    const { segments, placed } = buildSegments(team({ factSpans: ['없는 말', null, '통합 오류가 주 1회'] }))
    expect(placed.has('f0') || placed.has('f1')).toBe(false)
    expect(segments.map(s => s.text).join('')).toBe(ORIGINAL)
  })
  it('스팬 필드가 없는 예전 저장본도 원문 한 조각으로 그린다', () => {
    const qs = team(); delete qs.factSpans; delete qs.propositionSpan; delete qs.criteriaSources
    qs.biasExpressions = []
    expect(buildSegments(qs).segments).toEqual([{ text: ORIGINAL, key: null, kind: null }])
  })
})

describe('연출 순서', () => {
  it('상황 → 의견 → 명제 → 기준 순서이고 기준은 근거 상황을 가진다', () => {
    const qs = team()
    const steps = buildTimeline(qs, buildSegments(qs).placed)
    expect(steps.map(slotKey)).toEqual(['slot-fact-0', 'slot-fact-1', 'slot-fact-2', 'slot-op-0', 'slot-prop', 'slot-crit-0', 'slot-crit-1'])
    expect(steps[5]).toEqual({ type: 'crit', index: 0, sources: [0, 1] })
  })
  it('의견 표현이 없으면 안내 칸 하나를 넣고, 범위 밖 근거 번호는 버린다', () => {
    const qs = team({ biasExpressions: [], criteriaSources: [[0, 9], []] })
    const steps = buildTimeline(qs, buildSegments(qs).placed)
    expect(steps.find(s => s.type === 'op')).toEqual({ type: 'op', index: -1, src: null })
    expect(steps.filter(s => s.type === 'crit').map(s => s.type === 'crit' && s.sources)).toEqual([[0], []])
  })
  it('상태 문구와 출처 표시', () => {
    const qs = team()
    expect(statusFor({ type: 'fact', index: 0, src: 'f0' }, qs)).toBe('상황을 뽑는 중 · 4인 개발팀')
    expect(statusFor({ type: 'op', index: 0, src: 'op0' }, qs)).toBe('“좋겠지?”는 내 의견이라 따로 빼요')
    expect(statusFor({ type: 'crit', index: 0, sources: [0, 1] }, qs)).toBe('상황 1 · 2에서 평가 기준을 만드는 중')
    expect(sourceLabel([0, 1])).toBe('상황 1 · 2에서')
    expect(sourceLabel([])).toBe('일반 기준')
  })
})
