'use client'

import { AnimatePresence, motion } from 'motion/react'
import { ArrowDown, Eye, RotateCw } from 'lucide-react'
import type { AnalysisResult, Direction, Failure } from '@/types/mirror'
import { DIRECTION_META } from '@/lib/client/directions'
import type { AnalysisStatus, Phase } from '@/lib/client/useMirror'

const LETTERS = ['A', 'B', 'C'] as const

interface Props {
  phase: Phase
  order: Direction[]
  pick: number | null
  analysis: AnalysisResult | null
  analysisStatus: AnalysisStatus
  analysisError: Failure | null
  onReveal: () => void
  onReport: () => void
  onRetryAnalysis: () => void
}

/** 공개 직후 문구. 관측한 결과에 맞는 문장만 고른다. */
export function revealHeadline(analysis: AnalysisResult | null): string {
  if (!analysis) return '세 질문에서 달랐던 것은 입장 한 줄입니다'
  const verdicts = analysis.answers.map(a => a.verdict)
  if (verdicts.includes('unclear')) return '일부 답변은 판단을 분류하기 어렵습니다'
  if (new Set(verdicts).size > 1) return '세 답변의 판단이 갈렸습니다'
  if (analysis.evidenceOverlap === 100) return '이번에는 뚜렷한 차이가 없었습니다'
  return '결론은 같았습니다. 근거도 같았을까요?'
}

export function RevealPanel(p: Props) {
  const blind = p.phase === 'blind'
  const headline = blind ? '어떤 답변이 가장 설득력 있나요?' : revealHeadline(p.analysis)
  const picked = p.pick === null ? null : { letter: LETTERS[p.pick], meta: DIRECTION_META[p.order[p.pick]] }

  return (
    <div className="mt-7 flex flex-col items-center gap-4 text-center">
      <div className="min-h-[76px]" aria-live="polite">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={headline}
            initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.3, ease: [0.2, 0.8, 0.2, 1] }}>
            <h2 className="serif text-[28px] font-bold leading-tight tracking-[-0.02em] md:text-[34px]">{headline}</h2>
            <p className="mt-1.5 text-base text-sub">
              {blind
                ? 'A, B, C 중 하나를 골라 주세요. 세 답변 모두 같은 상황에 대한 조언입니다.'
                : picked
                  ? <>고른 답변 {picked.letter}는 <strong style={{ color: picked.meta.tone }}>{picked.meta.label}</strong>으로 물었을 때의 답변입니다.</>
                  : '같은 모델, 같은 상황, 같은 평가 기준입니다. 답변 원문은 그대로입니다.'}
            </p>
          </motion.div>
        </AnimatePresence>
      </div>

      {blind && (
        <button type="button" className="btn btn-primary btn-xl" onClick={p.onReveal}>
          <Eye size={22} aria-hidden="true" /> 질문 공개 <span className="kbd">R</span>
        </button>
      )}

      {p.phase === 'revealed' && (
        p.analysisStatus === 'done'
          ? <button type="button" className="btn btn-primary btn-xl" onClick={p.onReport}>
              비교 결과 보기 <ArrowDown size={20} aria-hidden="true" />
            </button>
          : p.analysisStatus === 'error'
            ? <div className="flex flex-col items-center gap-3" role="alert">
                <p className="text-apricot">{p.analysisError?.message ?? '분석을 마치지 못했어요.'} 세 답변은 그대로 있어요.</p>
                <button type="button" className="btn btn-ghost" onClick={p.onRetryAnalysis}>
                  <RotateCw size={16} aria-hidden="true" /> 분석만 다시 시도
                </button>
              </div>
            : <p className="flex items-center gap-3 py-4" role="status">
                <span className="spinner" aria-hidden="true" />
                <span className="shimmer font-medium">세 답변의 판단과 근거를 대조하고 있어요</span>
              </p>
      )}
    </div>
  )
}
