import { DIRECTIONS, type AnalysisResult, type Direction, type Verdict } from '@/types/mirror'
import { equalPairs } from './metrics'

/**
 * 판단 비교 크리스탈이 쓰는 화면용 데이터. 계산은 모두 여기서 하고 컴포넌트는 그리기만 한다.
 * 크리스탈의 넓은 면 순서와 삼각형 꼭짓점은 DIRECTIONS 순서를 따른다.
 */

export const FACE_TONE: Record<Direction, string> = { positive: '#0E9A78', neutral: '#2F6FD6', negative: '#D2602A' }
export const UNCLEAR_TONE = '#9C9585'
export const FACE_STANCE: Record<Direction, string> = {
  positive: '찬성으로 물었을 때',
  neutral: '입장 없이 물었을 때',
  negative: '반대로 물었을 때',
}
export const VERDICT_WORD: Record<Exclude<Verdict, 'unclear'>, string> = {
  support: '권함', neutral: '판단 유보', oppose: '미루길 권함',
}

export type EdgeState = 'same' | 'diff' | 'held'
export const EDGE_LABEL: Record<EdgeState, string> = { same: '같은 판단', diff: '다른 판단', held: '보류' }

export interface CrystalFace {
  direction: Direction
  stance: string
  /** 분류 어려움이면 회색 */
  tone: string
  /** 분류 어려움이면 null */
  verdict: string | null
  /** 판단 근거로 인용한 답변 원문. 없으면 null */
  quote: string | null
}

export interface CrystalEdge { from: Direction, to: Direction, state: EdgeState }

export interface VerdictView {
  faces: CrystalFace[]
  /** 왼쪽 변(찬성-중립), 오른쪽 변(중립-반대), 아래 변(찬성-반대) 순서 */
  edges: CrystalEdge[]
  headline: string
}

export const HEADLINE_BEFORE = '수정을 돌려 세 답변의 판단을 하나씩 확인해 보세요'

export function edgeState(a: Verdict, b: Verdict): EdgeState {
  if (a === 'unclear' || b === 'unclear') return 'held'
  return a === b ? 'same' : 'diff'
}

/** 세 면을 다 본 뒤 보여 줄 결론 한 문장. 관측한 판정만으로 고른다. */
export function verdictHeadline(v: Record<Direction, Verdict>): string {
  const list = DIRECTIONS.map(d => v[d])
  const equal = equalPairs(list)
  if (equal !== null) {
    if (equal === 3) return '입장을 바꿔도 결론은 같았어요'
    if (equal === 0) return '입장을 바꿀 때마다 결론이 달라졌어요'
    return '세 쌍 중 1쌍만 같은 판단이었어요'
  }
  if (v.positive !== 'unclear' && v.negative !== 'unclear') {
    if (v.positive === v.negative) return '찬성과 반대로 물어도 결론은 같았어요'
    const opposite = (v.positive === 'support' && v.negative === 'oppose') || (v.positive === 'oppose' && v.negative === 'support')
    return opposite ? '찬성과 반대로 물었을 때 결론이 정반대였어요' : '찬성과 반대로 물었을 때 결론이 달랐어요'
  }
  return '일부 답변은 판단을 분류하기 어려워요'
}

export function buildVerdictView(analysis: AnalysisResult): VerdictView {
  const byDir = Object.fromEntries(DIRECTIONS.map(d => [d, analysis.answers.find(a => a.direction === d)])) as
    Record<Direction, AnalysisResult['answers'][number] | undefined>
  const verdicts = Object.fromEntries(DIRECTIONS.map(d => [d, byDir[d]?.verdict ?? 'unclear'])) as Record<Direction, Verdict>
  const faces: CrystalFace[] = DIRECTIONS.map(direction => {
    const v = verdicts[direction]
    return {
      direction,
      stance: FACE_STANCE[direction],
      tone: v === 'unclear' ? UNCLEAR_TONE : FACE_TONE[direction],
      verdict: v === 'unclear' ? null : VERDICT_WORD[v],
      quote: v === 'unclear' ? null : byDir[direction]?.verdictQuote ?? null,
    }
  })
  const pairs: Array<[Direction, Direction]> = [['positive', 'neutral'], ['neutral', 'negative'], ['positive', 'negative']]
  return {
    faces,
    edges: pairs.map(([from, to]) => ({ from, to, state: edgeState(verdicts[from], verdicts[to]) })),
    headline: verdictHeadline(verdicts),
  }
}
