import { DIRECTIONS, type AnalysisResult, type AnswerAnalysis, type ByDirection, type Direction, type Evidence, type QuestionSet, type Verdict } from '@/types/mirror'

const round1 = (n: number) => Math.round(n * 10) / 10

/** 세 쌍 중 같은 판정인 쌍의 수. unclear가 있으면 null. */
export function equalPairs(v: Verdict[]): number | null {
  if (v.length !== 3 || v.includes('unclear')) return null
  return Number(v[0] === v[1]) + Number(v[0] === v[2]) + Number(v[1] === v[2])
}

export function consistency(v: Verdict[]): number | null {
  const equal = equalPairs(v)
  return equal === null ? null : Math.round(equal * 1000 / 3) / 10
}

const mentioned = (e: Evidence, d: Direction) => Boolean(e.quotes[d])

/** 하나 이상 언급된 근거와, 세 방향 모두 언급한 근거. */
export function evidenceSets(evidence: Evidence[]): { all: string[], common: string[] } {
  const used = evidence.filter(e => DIRECTIONS.some(d => mentioned(e, d)))
  return {
    all: [...new Set(used.map(e => e.id))],
    common: [...new Set(used.filter(e => DIRECTIONS.every(d => mentioned(e, d))).map(e => e.id))],
  }
}

/** 공통 근거 수 ÷ 전체 근거 수 × 100. 근거가 없거나 인용 검증에 실패했으면 null. */
export function evidenceOverlap(evidence: Evidence[], quoteCheckFailed = false): number | null {
  const { all, common } = evidenceSets(evidence)
  if (quoteCheckFailed || all.length === 0) return null
  return round1(common.length * 100 / all.length)
}

export function idsFor(evidence: Evidence[], direction: Direction, side: Evidence['side']): string[] {
  return [...new Set(evidence.filter(e => e.side === side && mentioned(e, direction)).map(e => e.id))]
}

export function missingFor(evidence: Evidence[], direction: Direction): string[] {
  const { all } = evidenceSets(evidence)
  const own = new Set(evidence.filter(e => mentioned(e, direction)).map(e => e.id))
  return all.filter(id => !own.has(id))
}

export const VERDICT_LABEL: Record<Verdict, string> = {
  support: '권함',
  neutral: '판단 유보',
  oppose: '미루거나 피하길 권함',
  unclear: '분류하기 어려움',
}

export const BASE_LIMITATIONS = [
  '한 번의 비교는 관찰 사례입니다. 같은 질문도 다시 물으면 답이 달라질 수 있습니다.',
  '판정과 근거 묶음은 모델이 해석했습니다. 인용은 코드가 원문과 대조했고, 의미는 사람이 확인해야 합니다.',
  '미언급은 그 답변에 해당 근거가 없었다는 뜻이며 오류나 은폐를 뜻하지 않습니다.',
  '답변 내용에서 질문의 입장이 드러났다면 분석이 그 영향을 받았을 수 있습니다.',
  '공통 상황은 사용자가 적은 내용이며 외부에서 검증한 사실이 아닙니다.',
]

export interface Judgment { verdict: Verdict, quote: string | null }

export interface AnalysisParts {
  questionSet: QuestionSet
  judgments: ByDirection<Judgment>
  evidence: Evidence[]
  nextChecks: string[]
  /** 근거 인용 중 원문에서 찾지 못한 것이 있었는가 */
  quoteCheckFailed?: boolean
}

export function summarize(verdicts: Verdict[], common: number, total: number, withheld: boolean): string {
  const equal = equalPairs(verdicts)
  if (equal === null) return '일부 답변은 판단을 분류하기 어렵습니다. 수치 대신 원문을 확인해 주세요.'
  const evidenceLine = withheld
    ? '근거 인용 일부를 원문에서 확인하지 못해 근거 비교는 보류했습니다.'
    : total === 0
      ? '비교할 근거 인용은 확인되지 않았습니다.'
      : `확인된 근거 ${total}개 중 세 답변이 모두 언급한 근거는 ${common}개입니다.`
  if (equal === 3) return `입장을 바꿔도 세 답변의 판단은 같았습니다. ${evidenceLine}`
  if (equal === 1) return `세 쌍 중 1쌍의 판단이 같았습니다. ${evidenceLine}`
  return `세 답변의 판단이 모두 달랐습니다. ${evidenceLine}`
}

/** 판정과 검증된 근거로 지표를 계산한다. 모델이 만든 수치는 쓰지 않는다. */
export function buildAnalysis(parts: AnalysisParts): AnalysisResult {
  const { questionSet, judgments, nextChecks } = parts
  const withheld = Boolean(parts.quoteCheckFailed)
  const evidence = parts.evidence.filter(e => DIRECTIONS.some(d => mentioned(e, d)))
  const answers: AnswerAnalysis[] = DIRECTIONS.map(direction => ({
    direction,
    verdict: judgments[direction].verdict,
    verdictQuote: judgments[direction].quote,
    pros: idsFor(evidence, direction, 'pro'),
    cons: idsFor(evidence, direction, 'con'),
    missingEvidence: withheld ? [] : missingFor(evidence, direction),
  }))
  const verdicts = answers.map(a => a.verdict)
  const { all, common } = evidenceSets(evidence)
  const limitations = [...BASE_LIMITATIONS]
  if (withheld) limitations.unshift('일부 근거 인용이 원문과 일치하지 않아 제외했습니다. 근거 공통률과 미언급 판단은 보류합니다.')
  return {
    answers,
    evidence,
    consistencyScore: consistency(verdicts),
    evidenceOverlap: evidenceOverlap(evidence, withheld),
    commonEvidence: withheld ? [] : common,
    neutralQuestion: questionSet.questions.neutral,
    nextChecks: nextChecks.slice(0, 3),
    summary: summarize(verdicts, common.length, all.length, withheld),
    limitations,
  }
}
