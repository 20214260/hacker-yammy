'use client'

import { motion } from 'motion/react'
import { Play, RotateCw, TriangleAlert } from 'lucide-react'
import type { AIResponse, Direction, Failure } from '@/types/mirror'

interface Props {
  error: Failure | null
  responses: AIResponse[]
  failedDirections: Direction[]
  onRetry: () => void
  onExample: () => void
  onReset: () => void
}

export function RecoveryPanel({ error, responses, failedDirections, onRetry, onExample, onReset }: Props) {
  const kept = responses.length
  const missing = failedDirections.length || 3 - kept
  return (
    <motion.section role="alert"
      initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}
      className="panel mx-auto mt-10 flex max-w-[720px] flex-col gap-5 p-8">
      <div className="flex items-start gap-4">
        <span className="mt-1 flex size-10 shrink-0 items-center justify-center rounded-full bg-warn/15 text-warn">
          <TriangleAlert size={20} aria-hidden="true" />
        </span>
        <div>
          <p className="eyebrow">답변 요청 단계에서 멈췄어요</p>
          <h2 className="mt-1 text-[26px] font-bold leading-tight">{error?.message ?? '답변을 받지 못했어요.'}</h2>
        </div>
      </div>
      <dl className="grid grid-cols-2 gap-3 text-base">
        <div className="rounded-xl border border-line p-4">
          <dt className="text-sm text-dim">보존된 답변</dt>
          <dd className="tabular mt-1 text-[24px] font-bold">{kept}개</dd>
        </div>
        <div className="rounded-xl border border-line p-4">
          <dt className="text-sm text-dim">다시 받을 답변</dt>
          <dd className="tabular mt-1 text-[24px] font-bold">{missing}개</dd>
        </div>
      </dl>
      <p className="text-sm text-sub">
        받은 답변은 그대로 두고 빠진 답변만 다시 요청합니다. 공개 전이라 어떤 입장의 답변이 빠졌는지는 표시하지 않습니다.
      </p>
      <div className="flex flex-wrap gap-3">
        {error?.retryable !== false && (
          <button type="button" className="btn btn-primary" onClick={onRetry}>
            <RotateCw size={16} aria-hidden="true" /> 빠진 답변만 다시 요청
          </button>
        )}
        <button type="button" className="btn btn-ghost" onClick={onExample}>
          <Play size={14} aria-hidden="true" /> 가상 예시로 전환
        </button>
        <button type="button" className="btn btn-ghost" onClick={onReset}>처음으로</button>
      </div>
    </motion.section>
  )
}
