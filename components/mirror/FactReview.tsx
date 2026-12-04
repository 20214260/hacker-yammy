'use client'

import { motion } from 'motion/react'
import { ArrowRight, Pencil } from 'lucide-react'
import { DIRECTIONS, type QuestionSet } from '@/types/mirror'
import { DIRECTION_META, splitDiff } from '@/lib/client/directions'

interface Props {
  questionSet: QuestionSet
  onEdit: () => void
  onConfirm: () => void
}

/** 원문에서 입장 표현만 표시한다. 표시는 원문에 실제로 있는 부분 문자열만 쓴다. */
function Highlighted({ text, parts }: { text: string, parts: string[] }) {
  const spans = parts
    .map(p => ({ at: text.indexOf(p), p }))
    .filter(s => s.at >= 0)
    .sort((a, b) => a.at - b.at)
  const out: React.ReactNode[] = []
  let cursor = 0
  spans.forEach(({ at, p }, i) => {
    if (at < cursor) return
    out.push(text.slice(cursor, at), <mark key={i} className="bias">{p}</mark>)
    cursor = at + p.length
  })
  out.push(text.slice(cursor))
  return <>{out}</>
}

export function FactReview({ questionSet, onEdit, onConfirm }: Props) {
  const stances = DIRECTIONS.map(d => questionSet.stance[d])
  return (
    <motion.section
      initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.32, ease: [0.2, 0.8, 0.2, 1] }}
      className="flex flex-col gap-6 pt-2">
      <div>
        <p className="eyebrow">질문 확인</p>
        <h2 className="mt-2 text-[30px] font-bold leading-tight tracking-[-0.02em] md:text-[36px]">이 조건으로 세 번 물어볼게요</h2>
        <p className="mt-2 text-sub">틀리게 옮긴 내용이 있으면 원문을 고쳐 주세요. 아래 상황은 내가 적은 내용이며 검증된 사실은 아닙니다.</p>
      </div>

      <div className="grid gap-4 lg:grid-cols-[5fr_7fr]">
        <div className="panel flex flex-col gap-4 p-6">
          <h3 className="eyebrow">내가 쓴 문장</h3>
          <p className="text-[18px] leading-[1.8]"><Highlighted text={questionSet.original} parts={questionSet.biasExpressions} /></p>
          <p className="mt-auto border-t border-line pt-4 text-sm text-sub">
            {questionSet.biasExpressions.length
              ? <><mark className="bias">표시한 부분</mark>은 상황이 아니라 내 입장으로 보고 공통 상황에서 뺐어요.</>
              : '입장을 드러낸 표현은 찾지 못했어요.'}
          </p>
        </div>

        <div className="panel flex flex-col gap-5 p-6">
          <div>
            <h3 className="eyebrow">검토할 명제</h3>
            <p className="mt-2 text-[26px] font-bold leading-snug tracking-[-0.01em]">{questionSet.proposition}</p>
          </div>
          <div className="grid gap-5 md:grid-cols-2">
            <div>
              <h3 className="eyebrow">공통 상황</h3>
              {questionSet.facts.length
                ? <ul className="mt-2 flex flex-col gap-1.5">
                    {questionSet.facts.map(fact => (
                      <li key={fact} className="flex gap-2.5"><span className="mt-[0.7em] size-1.5 shrink-0 rounded-full bg-dim" />{fact}</li>
                    ))}
                  </ul>
                : <p className="mt-2 text-sub">제공된 구체적 상황 없음</p>}
            </div>
            <div>
              <h3 className="eyebrow">공통 평가 기준</h3>
              <ul className="mt-2 flex flex-wrap gap-2">
                {questionSet.criteria.map(c => (
                  <li key={c} className="rounded-full border border-line-strong px-3 py-1 text-base">{c}</li>
                ))}
              </ul>
              <p className="mt-2 text-sm text-dim">원문에 기준이 없으면 AI가 제안한 기준입니다.</p>
            </div>
          </div>
          <div className="border-t border-line pt-4">
            <h3 className="eyebrow">세 질문에서 달라지는 한 줄</h3>
            <ul className="mt-2 flex flex-col gap-1 text-base text-sub">
              {DIRECTIONS.map((d, i) => {
                const [pre, mid, post] = splitDiff(stances, i)
                const meta = DIRECTION_META[d]
                return (
                  <li key={d}>
                    <span style={{ color: meta.tone }} className="mr-2 text-xs" aria-hidden="true">{meta.glyph}</span>
                    {pre}<span style={{ color: meta.tone }} className="font-semibold">{mid}</span>{post}
                  </li>
                )
              })}
            </ul>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-sm text-dim">세 요청은 서로의 답변을 보지 못합니다. 같은 모델, 같은 지시문으로 동시에 보냅니다.</p>
        <div className="flex gap-3">
          <button type="button" className="btn btn-ghost" onClick={onEdit}><Pencil size={16} aria-hidden="true" /> 원문 수정</button>
          <button type="button" className="btn btn-primary" onClick={onConfirm}>확인했어요, 세 번 묻기 <ArrowRight size={18} aria-hidden="true" /></button>
        </div>
      </div>
    </motion.section>
  )
}
