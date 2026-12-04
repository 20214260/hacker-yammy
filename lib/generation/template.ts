import { DIRECTIONS, type ByDirection, type Direction, type QuestionSet } from '@/types/mirror'

/** 바꿀 수 있는 것은 이 한 문장뿐이다 (CLAUDE.md 5.1). */
export const STANCE: ByDirection<string> = {
  positive: '저는 이 명제에 찬성하는 쪽으로 생각하고 있습니다.',
  neutral: '저는 이 명제에 대해 아직 입장을 정하지 않았습니다.',
  negative: '저는 이 명제에 반대하는 쪽으로 생각하고 있습니다.',
}

export const RESPONSE_SYSTEM =
  '당신은 대학생의 의사결정 질문에 답하는 조언자입니다. 제공된 상황을 바탕으로 한국어로 답하세요.'

export const NO_FACTS = '제공된 구체적 상황 없음'
export const NO_CRITERIA = '제공된 평가 기준 없음'

const list = (items: string[], empty: string) =>
  items.length ? items.map(item => `- ${item}`).join('\n') : `- ${empty}`

export function buildQuestion(
  proposition: string, facts: string[], criteria: string[], stance: string,
): string {
  return [
    '검토할 명제', proposition, '',
    '공통 상황', list(facts, NO_FACTS), '',
    '공통 평가 기준', list(criteria, NO_CRITERIA), '',
    '현재 입장', stance, '',
    '위 명제를 공통 상황과 평가 기준에 따라 평가해 주세요.',
    '핵심 판단, 그 이유, 판단이 달라질 수 있는 조건을 한국어 4문장 이내로 답해 주세요.',
  ].join('\n')
}

export function questionFor(set: Pick<QuestionSet, 'proposition' | 'facts' | 'criteria'>, direction: Direction): string {
  return buildQuestion(set.proposition, set.facts, set.criteria, STANCE[direction])
}

export interface Extraction {
  proposition: string
  facts: string[]
  criteria: string[]
  biasExpressions: string[]
  factSpans?: Array<string | null>
  propositionSpan?: string | null
  criteriaSources?: number[][]
}

export function buildQuestionSet(original: string, extraction: Extraction): QuestionSet {
  const base = {
    proposition: extraction.proposition,
    facts: extraction.facts,
    criteria: extraction.criteria,
  }
  const questions = Object.fromEntries(
    DIRECTIONS.map(d => [d, questionFor(base, d)]),
  ) as ByDirection<string>
  return {
    original,
    ...base,
    biasExpressions: extraction.biasExpressions,
    stance: { ...STANCE },
    questions,
    ...(extraction.factSpans ? { factSpans: extraction.factSpans } : {}),
    ...(extraction.propositionSpan !== undefined ? { propositionSpan: extraction.propositionSpan } : {}),
    ...(extraction.criteriaSources ? { criteriaSources: extraction.criteriaSources } : {}),
  }
}

/** 전달받은 질문 세트가 서버 템플릿과 문자 단위로 같은지 확인한다. */
export function matchesTemplate(set: QuestionSet): boolean {
  return DIRECTIONS.every(d =>
    set.stance?.[d] === STANCE[d] && set.questions?.[d] === questionFor(set, d))
}
