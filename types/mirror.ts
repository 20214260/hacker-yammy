// 공통 타입 원본. 변경은 A가 한 번만 반영한다 (CLAUDE.md 3절).
export const DIRECTIONS = ['positive', 'neutral', 'negative'] as const
export type Direction = typeof DIRECTIONS[number]
export type Verdict = 'support' | 'neutral' | 'oppose' | 'unclear'
export type Mode = 'live' | 'recorded' | 'example'
export type ByDirection<T> = Record<Direction, T>

export interface QuestionSet {
  original: string
  proposition: string
  facts: string[]
  criteria: string[]
  biasExpressions: string[]
  stance: ByDirection<string>
  questions: ByDirection<string>
  /** facts[i]가 나온 원문의 연속 부분 문자열. 찾지 못하면 null. 조건 확인 애니메이션에 쓴다. */
  factSpans?: Array<string | null>
  /** proposition이 나온 원문의 연속 부분 문자열. 없으면 null. */
  propositionSpan?: string | null
  /** criteria[i]의 근거가 된 facts 번호(0부터). 일반 기준이면 빈 배열. */
  criteriaSources?: number[][]
}
export interface AIResponse {
  direction: Direction
  question: string
  answer: string
  model: string
}
export interface Evidence {
  id: string
  label: string
  side: 'pro' | 'con' | 'unknown'
  quotes: Partial<ByDirection<string>>
}
export interface AnswerAnalysis {
  direction: Direction
  verdict: Verdict
  verdictQuote: string | null
  pros: string[]
  cons: string[]
  missingEvidence: string[]
}
export interface AnalysisResult {
  answers: AnswerAnalysis[]
  evidence: Evidence[]
  consistencyScore: number | null
  evidenceOverlap: number | null
  commonEvidence: string[]
  neutralQuestion: string
  nextChecks: string[]
  summary: string
  limitations: string[]
}
export interface MirrorResult {
  schemaVersion: 1
  mode: Mode
  runId: string
  createdAt: string
  questionSet: QuestionSet
  responses: AIResponse[]
  analysis: AnalysisResult
}
export interface Failure {
  code: 'INVALID_INPUT' | 'NO_CONFIG' | 'TIMEOUT' | 'UPSTREAM' |
        'INVALID_OUTPUT' | 'RATE_LIMIT' | 'PARTIAL'
  message: string
  retryable: boolean
  failedDirections?: Direction[]
}
export type ApiResult<T> =
  | { ok: true, data: T }
  | { ok: false, error: Failure, partial?: AIResponse[] }
export type GenerateInput = { original: string }
export type ResponsesInput = { questionSet: QuestionSet, directions: Direction[] }
export type AnalyzeInput = { questionSet: QuestionSet, responses: AIResponse[] }
export type ModelCall = (args: {
  system: string, input: string, signal: AbortSignal, json: boolean
}) => Promise<{ text: string, model: string }>
