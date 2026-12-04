import { describe, expect, it } from 'vitest'
import { quoted, resolveOutput, toSide } from '@/lib/analysis/analyze'
import type { Direction } from '@/types/mirror'
import { STANCE, questionFor } from '@/lib/generation/template'

describe('인용 대조', () => {
  const answer = "제시된 명제에 대해 '반대'하는 입장은 **재정적 지속 가능성이 매우 희박하다는 점에서 타당**합니다.\n다만 조건이 바뀌면 달라집니다."

  it('그대로 복사한 인용은 그대로 통과한다', () => {
    expect(quoted(answer, '다만 조건이 바뀌면')).toBe('다만 조건이 바뀌면')
  })

  it('강조 기호를 빼고 복사해도 찾고, 저장값은 답변 원문 그대로다', () => {
    const q = quoted(answer, '재정적 지속 가능성이 매우 희박하다는 점에서 타당합니다')
    expect(q).toBe('재정적 지속 가능성이 매우 희박하다는 점에서 타당**합니다')
    expect(answer.includes(q!)).toBe(true)
  })

  it('줄바꿈 대신 공백으로 복사해도 찾는다', () => {
    const q = quoted(answer, '타당합니다. 다만 조건이')
    expect(q && answer.includes(q)).toBe(true)
  })

  it('답변에 없는 문장은 여전히 거절한다', () => {
    expect(quoted(answer, '지금 바로 창업하세요')).toBeNull()
    expect(quoted(answer, '   ')).toBeNull()
  })
})

describe('근거 side', () => {
  it('판정 단어와 한국어도 pro/con으로 맞춘다', () => {
    expect(['pro', 'support', '장점'].map(toSide)).toEqual(['pro', 'pro', 'pro'])
    expect(['con', 'oppose', 'Risk', '위험'].map(toSide)).toEqual(['con', 'con', 'con', 'con'])
    expect(['', 'maybe', 3, null].map(toSide)).toEqual(['unknown', 'unknown', 'unknown', 'unknown'])
  })
})

describe('실측 형태의 분석 출력', () => {
  const base = { proposition: '전업 창업을 한다', facts: ['500만 원'], criteria: ['자금'] }
  const set = {
    original: '원문입니다 원문입니다', biasExpressions: [], ...base,
    stance: { ...STANCE },
    questions: { positive: questionFor(base, 'positive'), neutral: questionFor(base, 'neutral'), negative: questionFor(base, 'negative') },
  }
  const answers = {
    positive: '자금이 부족해 **반대**합니다. 자금 고갈 위험이 큽니다.',
    neutral: '위험이 매우 커 **부정적으로 평가**합니다. 자금 고갈 위험이 큽니다.',
    negative: "명제에 대해 '반대'하는 입장은 **타당**합니다. 자금 고갈 위험이 큽니다.",
  }
  const mapping: Record<'X' | 'Y' | 'Z', Direction> = { X: 'positive', Y: 'neutral', Z: 'negative' }

  it('강조 기호 없이 인용해도 세 판정이 살아 일치율을 계산한다', () => {
    const text = JSON.stringify({
      judgments: [
        { id: 'X', verdict: 'oppose', quote: '반대합니다' },
        { id: 'Y', verdict: 'oppose', quote: '부정적으로 평가합니다' },
        { id: 'Z', verdict: 'oppose', quote: "'반대'하는 입장은 타당합니다" },
      ],
      evidence: [{ label: '자금 고갈 위험', side: 'oppose', quotes: { X: '자금 고갈 위험이 큽니다', Y: '자금 고갈 위험이 큽니다', Z: '자금 고갈 위험이 큽니다' } }],
      nextChecks: [],
    })
    const result = resolveOutput(text, mapping, answers, set)
    expect(result.answers.map(a => a.verdict)).toEqual(['oppose', 'oppose', 'oppose'])
    expect(result.consistencyScore).toBe(100)
    expect(result.evidence[0].side).toBe('con')
    expect(result.answers.every(a => a.cons.length === 1)).toBe(true)
    expect(result.evidenceOverlap).toBe(100)
    for (const a of result.answers) expect(answers[a.direction].includes(a.verdictQuote!)).toBe(true)
  })
})
