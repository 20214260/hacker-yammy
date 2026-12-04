'use client'

import { useEffect, useRef } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Download, RotateCcw } from 'lucide-react'
import { AnalysisDashboard } from '@/components/analysis/AnalysisDashboard'
import { BlindCards } from '@/components/mirror/BlindCards'
import { FactReview } from '@/components/mirror/FactReview'
import { ModeBadge } from '@/components/mirror/ModeBadge'
import { QuestionInput } from '@/components/mirror/QuestionInput'
import { RecoveryPanel } from '@/components/mirror/RecoveryPanel'
import { RevealPanel } from '@/components/mirror/RevealPanel'
import { exampleSplit } from '@/fixtures/example'
import { downloadRecorded } from '@/lib/client/replay'
import { useMirror } from '@/lib/client/useMirror'

const BEAMS = [
  { left: '8%', d: '17s', delay: '0s', o: 0.35 },
  { left: '27%', d: '23s', delay: '-9s', o: 0.5 },
  { left: '49%', d: '19s', delay: '-4s', o: 0.3 },
  { left: '68%', d: '26s', delay: '-15s', o: 0.45 },
  { left: '88%', d: '21s', delay: '-11s', o: 0.35 },
]

const typing = (target: EventTarget | null) => {
  const el = target as HTMLElement | null
  return Boolean(el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable))
}

export default function Page() {
  const m = useMirror()
  const { state } = m
  const { phase } = state
  const report = useRef<HTMLDivElement>(null)

  // 입력창 밖에서 R을 누르면 공개한다. 자동 공개는 없다.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.isComposing || typing(e.target)) return
      if (e.key === 'r' || e.key === 'R' || e.key === 'ㄱ') m.reveal()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [m])

  useEffect(() => {
    if (phase === 'report') report.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    if (phase === 'idle' || phase === 'blind') window.scrollTo({ top: 0 })
  }, [phase])

  const stage = phase === 'answering' || phase === 'blind' || phase === 'revealed' || phase === 'report'
  const revealed = phase === 'revealed' || phase === 'report'

  return (
    <>
      <div className="backdrop" aria-hidden="true">
        {BEAMS.map(b => (
          <span key={b.left} className="beam"
            style={{ left: b.left, ['--d' as string]: b.d, ['--delay' as string]: b.delay, ['--o' as string]: b.o }} />
        ))}
      </div>

      <header className="sticky top-0 z-30 border-b border-line bg-bg/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1264px] items-center justify-between gap-4 px-5 md:px-8">
          <button type="button" onClick={m.reset} className="flex items-center gap-3 text-left" aria-label="MIRROR TEST 처음으로">
            <span className="flex h-7 items-center gap-[3px]" aria-hidden="true">
              <span className="h-5 w-[5px] rounded-sm bg-ink" />
              <span className="h-7 w-px bg-lime" />
              <span className="h-5 w-[5px] rounded-sm bg-ink/35" />
            </span>
            <span className="hidden font-mono text-sm font-bold tracking-[0.18em] sm:inline">MIRROR TEST</span>
          </button>
          <div className="flex items-center gap-3">
            <ModeBadge mode={state.mode} createdAt={state.createdAt} />
            {phase !== 'idle' && phase !== 'generating' && (
              <button type="button" className="btn btn-ghost !min-h-9 !text-sm" onClick={m.reset}>
                <RotateCcw size={14} aria-hidden="true" /> <span className="whitespace-nowrap">새 실험</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1264px] px-5 pt-6 pb-24 md:px-8">
        <AnimatePresence mode="wait" initial={false}>
          {(phase === 'idle' || phase === 'generating') && (
            <motion.div key="idle" exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.18 }}>
              <QuestionInput value={state.input} busy={phase === 'generating'} error={state.error}
                onChange={m.setInput} onSubmit={() => void m.submit()} onLoad={m.load} />
            </motion.div>
          )}

          {phase === 'review' && state.questionSet && (
            <motion.div key="review" exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.18 }}>
              <FactReview questionSet={state.questionSet} onEdit={m.editOriginal} onConfirm={m.confirm} />
            </motion.div>
          )}

          {stage && state.questionSet && (
            <motion.div key="stage" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
              <BlindCards runKey={state.runId ?? 'run'} questionSet={state.questionSet} order={state.order}
                responses={state.responses} loading={phase === 'answering'} revealed={revealed}
                analysis={state.analysis} analysisStatus={state.analysisStatus}
                pick={state.pick} onPick={m.pickCard} />

              {phase === 'answering'
                ? <p className="mt-9 flex items-center justify-center gap-3" role="status">
                    <span className="spinner" aria-hidden="true" />
                    <span className="shimmer text-[20px] font-medium">같은 질문을 입장만 바꿔 세 번 묻고 있어요</span>
                  </p>
                : <RevealPanel phase={phase} order={state.order} pick={state.pick}
                    analysis={state.analysis} analysisStatus={state.analysisStatus} analysisError={state.analysisError}
                    onReveal={m.reveal} onReport={m.showReport} onRetryAnalysis={m.retryAnalysis} />}

              {phase === 'report' && m.result && (
                <motion.div ref={report} className="scroll-mt-20 pt-12"
                  initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4, ease: [0.2, 0.8, 0.2, 1] }}>
                  <AnalysisDashboard result={m.result} />
                  <div className="mt-6 flex flex-wrap justify-end gap-3">
                    {state.mode === 'live' && (
                      <button type="button" className="btn btn-ghost" onClick={() => m.result && downloadRecorded(m.result)}>
                        <Download size={16} aria-hidden="true" /> 재생본 저장
                      </button>
                    )}
                    <button type="button" className="btn btn-ghost" onClick={m.reset}>
                      <RotateCcw size={16} aria-hidden="true" /> 새 실험
                    </button>
                  </div>
                </motion.div>
              )}
            </motion.div>
          )}

          {phase === 'recovery' && (
            <motion.div key="recovery" exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
              <RecoveryPanel error={state.error} responses={state.responses} failedDirections={state.failedDirections}
                onRetry={m.retryResponses} onExample={() => m.load(exampleSplit())} onReset={m.reset} />
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </>
  )
}
