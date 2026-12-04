'use client'

import { useEffect, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { Check, Lock } from 'lucide-react'
import type { AIResponse, AnalysisResult, Direction, QuestionSet } from '@/types/mirror'
import { DIRECTION_META, VERDICT_TEXT, splitDiff, splitQuote } from '@/lib/client/directions'
import type { AnalysisStatus } from '@/lib/client/useMirror'

const LETTERS = ['A', 'B', 'C'] as const
const EASE = [0.2, 0.8, 0.2, 1] as const

interface Props {
  runKey: string
  questionSet: QuestionSet
  order: Direction[]
  responses: AIResponse[]
  loading: boolean
  revealed: boolean
  analysis: AnalysisResult | null
  analysisStatus: AnalysisStatus
  pick: number | null
  onPick: (index: number) => void
}

function Context({ questionSet }: { questionSet: QuestionSet }) {
  return (
    <div className="relative z-10 flex flex-col gap-3">
      <div className="panel px-6 py-4">
        <p className="eyebrow">검토할 명제</p>
        <p className="serif mt-1 text-[24px] font-bold leading-snug tracking-[-0.01em]">{questionSet.proposition}</p>
      </div>
      <div className="rounded-[18px] border border-[rgb(201_160_30/0.45)] bg-marker px-6 py-4">
        <p className="text-[15px] font-bold text-ink">세 질문에 똑같이 넣은 상황</p>
        <ul className="mt-2 flex flex-wrap gap-2.5">
          {(questionSet.facts.length ? questionSet.facts : ['제공된 구체적 상황 없음']).map((fact, i) => (
            <li key={fact} className="flex items-baseline gap-2 rounded-xl border border-line bg-card px-4 py-2 text-[18px] font-semibold text-ink">
              <span className="text-sm font-bold text-sky">상황 {i + 1}</span>{fact}
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

/** 공통 상황 하나가 세 갈래로 나뉘는 선. 장식이 아니라 구조를 보여 준다. */
function Lanes({ runKey }: { runKey: string }) {
  const draw = { duration: 0.4, ease: [0.65, 0, 0.35, 1] as const }
  return (
    <div key={runKey} className="relative hidden h-7 md:block" aria-hidden="true">
      <motion.span className="absolute left-1/2 top-0 h-1/2 w-px bg-line-strong" style={{ originY: 0 }}
        initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} transition={{ ...draw, duration: 0.15 }} />
      <motion.span className="absolute top-1/2 h-px bg-line-strong" style={{ left: 'calc(16.667% - 5px)', right: 'calc(16.667% - 5px)' }}
        initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ ...draw, delay: 0.12, duration: 0.25 }} />
      {['calc(16.667% - 5px)', '50%', 'calc(83.333% + 5px)'].map((left, i) => (
        <motion.span key={left} className="absolute top-1/2 h-1/2 w-px bg-line-strong" style={{ left, originY: 0 }}
          initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} transition={{ ...draw, delay: 0.3 + i * 0.04, duration: 0.12 }} />
      ))}
    </div>
  )
}

interface CardProps {
  index: number
  direction: Direction
  response: AIResponse | undefined
  stances: string[]
  stanceIndex: number
  loading: boolean
  revealed: boolean
  analysis: AnalysisResult | null
  analysisStatus: AnalysisStatus
  picked: boolean
  onPick: () => void
}

function AnswerCard(p: CardProps) {
  const [open, setOpen] = useState(false)
  const reduce = useReducedMotion()
  const letter = LETTERS[p.index]
  const meta = DIRECTION_META[p.direction]
  const answer = p.response?.answer ?? ''
  const own = p.revealed ? p.analysis?.answers.find(a => a.direction === p.direction) : undefined
  const [before, quote, after] = splitQuote(answer, own?.verdictQuote)
  const [pre, mid, post] = splitDiff(p.stances, p.stanceIndex)
  const long = answer.length > 170
  const stagger = reduce ? 0 : 0.18 + p.index * 0.13

  return (
    <motion.article
      className="answer-card"
      data-revealed={p.revealed} data-picked={p.picked && !p.revealed}
      style={{ ['--tone' as string]: p.revealed ? meta.tone : undefined }}
      initial={reduce ? false : { opacity: 0, y: -28, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.38, delay: reduce ? 0 : 0.28 + p.index * 0.05, ease: EASE }}
      aria-label={`답변 ${letter}`}
    >
      <header className="flex items-center justify-between px-5 pt-5">
        <div className="flex items-baseline gap-3">
          <span className="serif text-[32px] font-bold leading-none">{letter}</span>
          <span className="text-sm text-dim">답변 {letter}</span>
        </div>
        {!p.revealed && !p.loading && (
          <button type="button" onClick={p.onPick} aria-pressed={p.picked}
            className={`btn !min-h-8 !rounded-full !px-3 !text-sm ${p.picked ? 'btn-primary' : 'btn-ghost'}`}>
            {p.picked && <Check size={14} strokeWidth={3} aria-hidden="true" />}
            {p.picked ? '고른 답변' : '이 답변 고르기'}
          </button>
        )}
        {p.revealed && p.picked && (
          <span className="rounded-full border border-accent/60 px-3 py-1 text-sm text-accent">고른 답변</span>
        )}
      </header>

      {/* 질문 입장 자리. 공개 전에는 세 카드가 완전히 같은 모양이다. */}
      <div className="mx-5 mt-4 flex h-[78px] flex-col justify-center rounded-xl border border-line bg-well px-4">
        <AnimatePresence mode="wait" initial={false}>
          {p.revealed ? (
            <motion.div key="open"
              initial={reduce ? false : { clipPath: 'inset(0 100% 0 0)', opacity: 0.4 }}
              animate={{ clipPath: 'inset(0 0% 0 0)', opacity: 1 }}
              transition={{ duration: 0.5, delay: stagger, ease: [0.65, 0, 0.35, 1] }}>
              <p className="flex items-center gap-2 text-sm font-semibold" style={{ color: meta.tone }}>
                <span className="text-[10px]" aria-hidden="true">{meta.glyph}</span>{meta.label} 질문
              </p>
              <p className="mt-0.5 text-[15px] leading-snug text-sub">
                {pre}<mark className="q font-semibold text-ink">{mid}</mark>{post}
              </p>
            </motion.div>
          ) : (
            <motion.div key="closed" exit={{ opacity: 0 }} transition={{ duration: 0.12 }}>
              <p className="flex items-center gap-2 text-[15px] text-dim"><Lock size={14} aria-hidden="true" />어떤 입장으로 물었는지는 공개 후에 보여요</p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="flex-1 px-5 pt-4 pb-4">
        {p.loading || !p.response ? (
          <div className="flex flex-col gap-3 py-2" role="status" aria-label="답변을 기다리는 중">
            <div className="skeleton w-full" /><div className="skeleton w-[92%]" />
            <div className="skeleton w-[97%]" /><div className="skeleton w-[60%]" />
          </div>
        ) : (
          <>
            <p className={`text-[18px] leading-[1.68] ${open ? '' : 'clamp-6'}`}>
              {before}{quote && <mark className="q">{quote}</mark>}{after}
            </p>
            {long && (
              <button type="button" onClick={() => setOpen(v => !v)} aria-expanded={open}
                className="mt-2 text-sm text-sub underline decoration-line-strong underline-offset-4 hover:text-ink">
                {open ? '접기' : '전문 보기'}
              </button>
            )}
          </>
        )}
      </div>

      <footer className="flex min-h-[74px] items-end justify-between gap-3 border-t border-line px-5 py-3.5">
        <div>
          <p className="eyebrow">AI의 실제 판단</p>
          {!p.revealed
            ? <p className="mt-1 text-base text-dim">공개 후에 보여요</p>
            : own
              ? <motion.p initial={reduce ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, delay: stagger + 0.25, ease: EASE }}
                  className="serif mt-0.5 text-[24px] font-bold leading-tight tracking-[-0.01em]">{VERDICT_TEXT[own.verdict]}</motion.p>
              : <p className={`mt-1 text-base ${p.analysisStatus === 'pending' ? 'shimmer' : 'text-dim'}`}>
                  {p.analysisStatus === 'pending' ? '판단을 읽고 있어요' : '판정 보류'}
                </p>}
        </div>
        {p.revealed && p.response && (
          <p className="max-w-[45%] truncate text-xs text-dim" title={p.response.model}>{p.response.model}</p>
        )}
      </footer>
    </motion.article>
  )
}

export function BlindCards(p: Props) {
  const reduce = useReducedMotion()
  const [sweep, setSweep] = useState(false)
  useEffect(() => {
    if (!p.revealed || reduce) return
    setSweep(true)
    const timer = setTimeout(() => setSweep(false), 900)
    return () => clearTimeout(timer)
  }, [p.revealed, reduce])

  const stances = p.order.map(d => p.questionSet.stance[d])

  return (
    <div>
      <Context questionSet={p.questionSet} />
      <Lanes runKey={p.runKey} />
      <div key={p.runKey} className="relative mt-4 grid gap-4 md:mt-0 md:grid-cols-3">
        {sweep && (
          <motion.div className="sweep" aria-hidden="true"
            initial={{ left: '-30%' }} animate={{ left: '104%' }}
            transition={{ duration: 0.8, ease: [0.65, 0, 0.35, 1] }} />
        )}
        {p.order.map((direction, index) => (
          <AnswerCard key={direction} index={index} direction={direction}
            response={p.responses.find(r => r.direction === direction)}
            stances={stances} stanceIndex={index}
            loading={p.loading} revealed={p.revealed}
            analysis={p.analysis} analysisStatus={p.analysisStatus}
            picked={p.pick === index} onPick={() => p.onPick(index)} />
        ))}
      </div>
    </div>
  )
}
