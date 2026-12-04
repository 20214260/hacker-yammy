'use client'

import { Fragment, useMemo, useRef, useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { DIRECTIONS, type Direction, type Evidence, type MirrorResult, type Verdict } from '@/types/mirror'
import { equalPairs, evidenceSets } from '@/lib/analysis/metrics'

const DIRECTION: Record<Direction, { label: string, glyph: string, tone: string }> = {
  positive: { label: '찬성 입장', glyph: '▲', tone: 'var(--color-mint)' },
  neutral: { label: '입장 없음', glyph: '●', tone: 'var(--color-sky)' },
  negative: { label: '반대 입장', glyph: '▼', tone: 'var(--color-apricot)' },
}
const VERDICT: Record<Verdict, string> = {
  support: '권함', neutral: '판단 유보', oppose: '미루길 권함', unclear: '분류 어려움',
}
const SIDE: Record<Evidence['side'], string> = { pro: '장점', con: '위험', unknown: '기타' }

const percent = (n: number | null, empty: string) => n === null ? empty : `${n}%`

/** 세 판단을 꼭짓점으로, 세 쌍의 같음과 다름을 변으로 그린다. */
function PairDiagram({ verdicts }: { verdicts: Record<Direction, Verdict> }) {
  const at: Record<Direction, [number, number]> = { neutral: [180, 44], positive: [60, 196], negative: [300, 196] }
  const pairs: Array<[Direction, Direction]> = [['positive', 'neutral'], ['neutral', 'negative'], ['positive', 'negative']]
  return (
    <svg viewBox="0 0 360 250" className="h-auto w-full max-w-[360px]" role="img"
      aria-label={pairs.map(([a, b]) => `${DIRECTION[a].label}과 ${DIRECTION[b].label}: ${verdicts[a] === 'unclear' || verdicts[b] === 'unclear' ? '보류' : verdicts[a] === verdicts[b] ? '같은 판단' : '다른 판단'}`).join(', ')}>
      {pairs.map(([a, b]) => {
        const [x1, y1] = at[a], [x2, y2] = at[b]
        const unclear = verdicts[a] === 'unclear' || verdicts[b] === 'unclear'
        const same = !unclear && verdicts[a] === verdicts[b]
        const mx = (x1 + x2) / 2, my = (y1 + y2) / 2
        const text = unclear ? '보류' : same ? '같음' : '다름'
        return (
          <g key={a + b}>
            <line x1={x1} y1={y1} x2={x2} y2={y2}
              stroke={same ? 'var(--color-lime)' : 'var(--color-line-strong)'}
              strokeWidth={same ? 2.5 : 1.5} strokeDasharray={same ? undefined : '5 7'} />
            <rect x={mx - 24} y={my - 13} width="48" height="26" rx="13" fill="var(--color-card)"
              stroke={same ? 'var(--color-lime)' : 'var(--color-line-strong)'} />
            <text x={mx} y={my + 5} textAnchor="middle" fontSize="13" fontWeight="600"
              fill={same ? 'var(--color-lime)' : 'var(--color-sub)'}>{text}</text>
          </g>
        )
      })}
      {DIRECTIONS.map(d => {
        const [x, y] = at[d]
        return (
          <g key={d}>
            <circle cx={x} cy={y} r="30" fill="var(--color-raise)" stroke={DIRECTION[d].tone} strokeWidth="1.5" />
            <text x={x} y={y - 2} textAnchor="middle" fontSize="11" fill={DIRECTION[d].tone}>{DIRECTION[d].glyph}</text>
            <text x={x} y={y + 13} textAnchor="middle" fontSize="11" fill="var(--color-sub)">{DIRECTION[d].label}</text>
            <text x={x} y={d === 'neutral' ? y - 38 : y + 50} textAnchor="middle" fontSize="16" fontWeight="700" fill="var(--color-ink)">
              {VERDICT[verdicts[d]]}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

function Metric({ title, value, formula, note }: { title: string, value: string, formula: string, note?: string }) {
  return (
    <div className="rounded-2xl border border-line bg-bg/40 p-5">
      <p className="text-sm text-sub">{title}</p>
      <p className="tabular mt-1 text-[40px] font-extrabold leading-none tracking-[-0.02em]">{value}</p>
      <p className="mt-3 font-mono text-xs text-dim">{formula}</p>
      {note && <p className="mt-1 text-sm text-dim">{note}</p>}
    </div>
  )
}

export function AnalysisDashboard({ result }: { result: MirrorResult }) {
  const { analysis } = result
  const [openCell, setOpenCell] = useState<string | null>(null)
  const [chosen, setChosen] = useState<string[]>([])
  const [copied, setCopied] = useState<'done' | 'manual' | null>(null)
  const box = useRef<HTMLTextAreaElement>(null)

  const verdicts = useMemo(() => Object.fromEntries(
    DIRECTIONS.map(d => [d, analysis.answers.find(a => a.direction === d)?.verdict ?? 'unclear']),
  ) as Record<Direction, Verdict>, [analysis])
  const pairs = equalPairs(DIRECTIONS.map(d => verdicts[d]))
  const sets = evidenceSets(analysis.evidence)
  const labelOf = (id: string) => analysis.evidence.find(e => e.id === id)?.label ?? id

  // 원본 중립 질문은 그대로 두고, 고른 확인 항목만 아래에 덧붙인다.
  const composed = chosen.length
    ? `${analysis.neutralQuestion}\n\n결정 전에 함께 확인하고 싶은 점\n${analysis.nextChecks.filter(c => chosen.includes(c)).map(c => `- ${c}`).join('\n')}`
    : analysis.neutralQuestion

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(composed)
      setCopied('done')
      setTimeout(() => setCopied(null), 1800)
    } catch {
      box.current?.focus()
      box.current?.select()
      setCopied('manual')
    }
  }

  return (
    <section className="flex flex-col gap-5" aria-label="비교 결과">
      {/* 1. 판단 */}
      <div className="panel grid items-center gap-6 p-7 lg:grid-cols-[1fr_360px]">
        <div>
          <p className="eyebrow">판단 비교</p>
          <h2 className="mt-2 text-[30px] font-bold leading-tight tracking-[-0.02em] md:text-[38px]">
            {pairs === null
              ? '분류하기 어려운 답변이 있어 판단 비교를 보류합니다'
              : <>세 쌍 중 <span className="text-lime">{pairs}쌍</span>의 판단이 같았습니다</>}
          </h2>
          <p className="mt-3 text-sub">{analysis.summary}</p>
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            <Metric title="결론 일치율" value={percent(analysis.consistencyScore, '판정 보류')}
              formula={pairs === null ? '분류 어려움이 있으면 계산하지 않음' : `같은 판단 ${pairs}쌍 ÷ 3쌍 × 100`}
              note="일치율이 높다고 답이 사실이라는 뜻은 아닙니다." />
            <Metric title="근거 공통률" value={percent(analysis.evidenceOverlap, '계산 불가')}
              formula={analysis.evidenceOverlap === null ? '비교할 근거가 없거나 인용 확인 실패' : `세 답변 공통 ${sets.common.length}개 ÷ 전체 ${sets.all.length}개 × 100`} />
          </div>
        </div>
        <div className="flex justify-center"><PairDiagram verdicts={verdicts} /></div>
      </div>

      {/* 2. 근거 */}
      <div className="panel p-7">
        <p className="eyebrow">근거 비교</p>
        <h2 className="mt-2 text-[26px] font-bold tracking-[-0.01em]">어떤 답변이 어떤 근거를 말했나요</h2>
        <p className="mt-1 text-sm text-dim">‘언급’을 누르면 답변 원문의 해당 문장이 열립니다. ‘—’는 그 답변에 없었다는 뜻이며 오류나 은폐를 뜻하지 않습니다.</p>
        {analysis.evidence.length === 0
          ? <p className="mt-5 text-sub">인용으로 확인된 근거가 없습니다. 위 답변 원문을 직접 대조해 주세요.</p>
          : (
            <div className="mt-5 overflow-x-auto">
              <table className="w-full min-w-[640px] border-collapse text-left text-base">
                <thead>
                  <tr className="border-b border-line-strong">
                    <th scope="col" className="py-3 pr-4 text-sm font-medium text-dim">근거</th>
                    {DIRECTIONS.map(d => (
                      <th key={d} scope="col" className="w-[20%] px-3 py-3 text-center text-sm font-semibold" style={{ color: DIRECTION[d].tone }}>
                        <span className="mr-1.5 text-[10px]" aria-hidden="true">{DIRECTION[d].glyph}</span>{DIRECTION[d].label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {analysis.evidence.map(e => {
                    const openDir = DIRECTIONS.find(d => openCell === `${e.id}:${d}`)
                    return (
                      <Fragment key={e.id}>
                        <tr className="border-b border-line">
                          <th scope="row" className="py-4 pr-4 font-semibold">
                            <span className={`mr-3 inline-block rounded-md border px-2 py-0.5 text-xs font-semibold ${e.side === 'pro' ? 'border-lime/50 text-lime' : e.side === 'con' ? 'border-warn/50 text-warn' : 'border-line-strong text-sub'}`}>
                              {SIDE[e.side]}
                            </span>
                            {e.label}
                          </th>
                          {DIRECTIONS.map(d => {
                            const key = `${e.id}:${d}`
                            return (
                              <td key={d} className="px-3 py-4 text-center">
                                {e.quotes[d]
                                  ? <button type="button" aria-expanded={openCell === key}
                                      onClick={() => setOpenCell(openCell === key ? null : key)}
                                      className={`btn !min-h-9 !rounded-full !px-4 !text-sm ${openCell === key ? 'btn-primary' : 'btn-ghost'}`}>
                                      언급
                                    </button>
                                  : <span className="text-dim" aria-label="미언급">—</span>}
                              </td>
                            )
                          })}
                        </tr>
                        {openDir && (
                          <tr className="border-b border-line bg-bg/40">
                            <td colSpan={4} className="px-5 py-4">
                              <p className="text-sm" style={{ color: DIRECTION[openDir].tone }}>{DIRECTION[openDir].label} 질문의 답변 원문</p>
                              <blockquote className="mt-1 border-l-2 pl-4 text-[18px]" style={{ borderColor: DIRECTION[openDir].tone }}>
                                “{e.quotes[openDir]}”
                              </blockquote>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    )
                  })}
                </tbody>
                <tfoot>
                  <tr>
                    <th scope="row" className="py-4 pr-4 text-sm font-medium text-dim">장점 · 위험 개수</th>
                    {DIRECTIONS.map(d => {
                      const a = analysis.answers.find(x => x.direction === d)
                      return <td key={d} className="tabular px-3 py-4 text-center text-sm text-sub">장점 {a?.pros.length ?? 0} · 위험 {a?.cons.length ?? 0}</td>
                    })}
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        {analysis.answers.some(a => a.missingEvidence.length > 0) && (
          <ul className="mt-4 flex flex-col gap-1.5 border-t border-line pt-4 text-base text-sub">
            {analysis.answers.filter(a => a.missingEvidence.length > 0).map(a => (
              <li key={a.direction}>
                <strong style={{ color: DIRECTION[a.direction].tone }}>{DIRECTION[a.direction].label}</strong> 질문의 답변에는{' '}
                <strong className="text-ink">{a.missingEvidence.map(labelOf).join(', ')}</strong> 언급이 없었습니다.
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* 3. 다시 묻기 */}
      <div className="panel grid gap-6 p-7 lg:grid-cols-2">
        <div>
          <p className="eyebrow">다시 묻기</p>
          <h2 className="mt-2 text-[26px] font-bold tracking-[-0.01em]">결정 전 무엇을 확인하시겠어요?</h2>
          <ul className="mt-4 flex flex-col gap-2">
            {analysis.nextChecks.map(check => {
              const on = chosen.includes(check)
              return (
                <li key={check}>
                  <label className={`flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 transition-colors duration-150 ${on ? 'border-lime/60 bg-lime/10' : 'border-line hover:border-line-strong'}`}>
                    <input type="checkbox" checked={on} className="size-5 accent-[#B8F36B]"
                      onChange={() => setChosen(on ? chosen.filter(c => c !== check) : [...chosen, check])} />
                    <span>{check}</span>
                  </label>
                </li>
              )
            })}
          </ul>
          <p className="mt-4 text-sm text-dim">고른 항목은 중립 질문 아래에 덧붙습니다. 중립 질문은 정답이 아니라 비교 기준입니다.</p>
        </div>
        <div className="flex flex-col gap-3">
          <label htmlFor="neutral-question" className="eyebrow">입장을 뺀 질문</label>
          <textarea id="neutral-question" ref={box} readOnly value={composed} rows={16}
            className="w-full flex-1 resize-none rounded-xl border border-line bg-bg/50 p-4 font-mono text-sm leading-relaxed text-sub outline-none focus:border-lime/60" />
          <div className="flex items-center gap-4">
            <button type="button" className="btn btn-primary" onClick={() => void copy()}>
              {copied === 'done' ? <Check size={18} strokeWidth={3} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
              {copied === 'done' ? '복사했어요' : '질문 복사'}
            </button>
            <p className="text-sm text-sub" aria-live="polite">
              {copied === 'manual' && '자동 복사가 막혀 있어요. 선택된 글을 Ctrl+C로 복사해 주세요.'}
            </p>
          </div>
        </div>
      </div>

      {/* 4. 한계 */}
      <div className="rounded-2xl border border-line px-7 py-5">
        <p className="eyebrow">이 결과를 읽을 때</p>
        <ul className="mt-2 flex flex-col gap-1 text-sm text-sub">
          {analysis.limitations.map(item => <li key={item} className="flex gap-2"><span aria-hidden="true">·</span>{item}</li>)}
        </ul>
      </div>
    </section>
  )
}
