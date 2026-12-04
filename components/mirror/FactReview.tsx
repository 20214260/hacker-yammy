'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { RotateCw } from 'lucide-react'
import type { QuestionSet } from '@/types/mirror'
import {
  STATUS_DONE, STATUS_START, buildSegments, buildTimeline, ghostTextFor, slotKey, sourceLabel, statusFor,
  type SegKind, type Step,
} from '@/lib/client/extraction'
import { DragDirector } from './dragDirector'

interface Props {
  questionSet: QuestionSet
  onEdit: () => void
  onConfirm: () => void
}

/* 시안 E의 색. 앱 토큰에 없는 중간 톤만 여기서 쓴다. */
const C = {
  well: '#FFFDF8',     // 원문 카드 (흰 종이)
  chip: '#F5EFE3',     // 칸 안에 뽑혀 나온 카드
  rule: '#E3DACA',     // 구분선, 칸 테두리
  label: '#6E6757',    // 작은 제목
  soft: '#4A5162',     // 상태 문구
  ghost: '#FFFFFF',    // 들고 가는 조각
}

interface UI {
  select: (key: string | null) => void
  markSeg: (key: string, kind: SegKind) => void
  place: (slot: string) => void
  pick: (factIndex: number) => void
  clearPicks: () => void
  setStatus: (text: string) => void
  setGhost: (text: string) => void
  finish: () => void
}

/** 시안 E의 타임라인을 그대로 재생한다. 시간 값(ms)은 시안과 같다. */
async function play(d: DragDirector, steps: Step[], qs: QuestionSet, segments: ReturnType<typeof buildSegments>['segments'], ui: UI) {
  await d.wait(300)
  for (const step of steps) {
    if (!d.isAlive) return
    ui.setStatus(statusFor(step, qs))
    const slot = slotKey(step)

    if (step.type === 'crit') {
      ui.clearPicks()
      for (const i of step.sources) {
        const p = d.pos(`slot-fact-${i}`)
        if (!p) continue
        await d.move(p.x + p.w * 0.3, p.y + p.h * 0.5, 420, 0.1)
        if (!d.isAlive) return
        d.press(true)
        await d.wait(90)
        d.press(false)
        ui.pick(i)
        await d.wait(60)
      }
      const last = step.sources.length ? d.pos(`slot-fact-${step.sources[step.sources.length - 1]}`) : null
      const target = d.pos(slot)
      if (!last || !target) {
        await d.wait(300)
        ui.place(slot)
        await d.wait(120)
        continue
      }
      d.press(true)
      ui.setGhost(qs.criteria[step.index])
      d.lift(last.x, last.y)
      await d.move(target.x + Math.min(d.g.dx, target.w - 30), target.y + d.g.dy, 620, 0.14)
      if (!d.isAlive) return
      await d.wait(110)
      d.drop()
      ui.place(slot)
      ui.clearPicks()
      await d.wait(120)
      continue
    }

    const src = step.src ? d.pos(step.src) : null
    const target = d.pos(slot)
    if (!step.src || !src || !target) {
      // 원문에서 위치를 못 찾은 항목은 끌지 않고 칸에 바로 놓는다.
      await d.wait(300)
      ui.place(slot)
      await d.wait(80)
      continue
    }
    await d.move(src.x - 3, src.y + src.h * 0.55, 480, 0.1)
    if (!d.isAlive) return
    d.press(true)
    ui.select(step.src)
    await d.move(src.x + src.w, src.y + src.h * 0.55, 380, 0)
    if (!d.isAlive) return
    ui.setGhost(ghostTextFor(step, segments))
    d.lift(src.x, src.y + src.h * 0.1)
    const gx = Math.min(d.g.dx, Math.max(40, target.w - 30))
    await d.move(target.x + gx, target.y + d.g.dy, 640, 0.16)
    if (!d.isAlive) return
    await d.wait(110)
    d.drop()
    ui.select(null)
    ui.markSeg(step.src, step.type)
    ui.place(slot)
    await d.wait(80)
  }
  if (!d.isAlive) return
  const { w, h } = d.size()
  await d.move(w - 140, h - 60, 600, 0.1)
  if (d.isAlive) ui.finish()
}

export function FactReview({ questionSet, onEdit, onConfirm }: Props) {
  const rootRef = useRef<HTMLDivElement>(null)
  const cursorRef = useRef<HTMLDivElement>(null)
  const ghostRef = useRef<HTMLDivElement>(null)
  const ringRef = useRef<HTMLSpanElement>(null)
  const arrowRef = useRef<SVGSVGElement>(null)

  const { segments, placed: placedSegs } = useMemo(() => buildSegments(questionSet), [questionSet])
  const steps = useMemo(() => buildTimeline(questionSet, placedSegs), [questionSet, placedSegs])

  const [runKey, setRunKey] = useState(0)
  const [sel, setSel] = useState<string | null>(null)
  const [placed, setPlaced] = useState<Set<string>>(() => new Set())
  const [doneSegs, setDoneSegs] = useState<Record<string, SegKind>>({})
  const [picked, setPicked] = useState<Set<number>>(() => new Set())
  const [status, setStatus] = useState(STATUS_START)
  const [ghostText, setGhostText] = useState('')
  const [done, setDone] = useState(false)

  const finishAll = useCallback(() => {
    setPlaced(new Set(steps.map(slotKey)))
    const marks: Record<string, SegKind> = {}
    segments.forEach(s => { if (s.key && s.kind) marks[s.key] = s.kind })
    setDoneSegs(marks)
    setSel(null)
    setPicked(new Set())
    setStatus(STATUS_DONE)
    setDone(true)
  }, [segments, steps])

  useEffect(() => {
    const els = { root: rootRef.current, cursor: cursorRef.current, ghost: ghostRef.current, ring: ringRef.current, arrow: arrowRef.current }
    if (!els.root || !els.cursor || !els.ghost || !els.ring || !els.arrow) return
    setSel(null); setPlaced(new Set()); setDoneSegs({}); setPicked(new Set())
    setStatus(STATUS_START); setGhostText(''); setDone(false)

    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      els.cursor.style.opacity = '0'
      finishAll()
      return
    }
    els.cursor.style.opacity = '1'
    const director = new DragDirector({ root: els.root, cursor: els.cursor, ghost: els.ghost, ring: els.ring, arrow: els.arrow as unknown as HTMLElement })
    const ui: UI = {
      select: setSel,
      markSeg: (key, kind) => setDoneSegs(m => ({ ...m, [key]: kind })),
      place: slot => setPlaced(s => new Set(s).add(slot)),
      pick: i => setPicked(s => new Set(s).add(i)),
      clearPicks: () => setPicked(new Set()),
      setStatus,
      setGhost: setGhostText,
      finish: () => { setStatus(STATUS_DONE); setDone(true) },
    }
    let cancelled = false
    const timer = setTimeout(() => {
      if (cancelled) return
      const { w } = director.size()
      director.start(w - 160, 40)
      void play(director, steps, questionSet, segments, ui)
    }, 600)
    return () => { cancelled = true; clearTimeout(timer); director.stop() }
  }, [runKey, questionSet, segments, steps, finishAll])

  const segClass = (key: string | null) => {
    if (!key) return done ? 'seg seg-dim' : 'seg'
    if (sel === key) return 'seg seg-sel'
    const kind = doneSegs[key]
    return kind ? `seg seg-${kind}` : 'seg'
  }
  const chipClass = (slot: string, factIndex?: number) =>
    `chip${placed.has(slot) ? ' chip-in' : ''}${factIndex !== undefined && picked.has(factIndex) ? ' chip-pick' : ''}`
  const factsPlaced = questionSet.facts.filter((_, i) => placed.has(`slot-fact-${i}`)).length

  return (
    <div ref={rootRef} className="relative overflow-hidden pb-2">
      <section className="flex flex-col gap-6" aria-labelledby="review-title">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 id="review-title" className="serif text-[34px] font-extrabold leading-tight tracking-[-0.02em]">이 조건으로 세 번 물어볼게요</h2>
          <button type="button" onClick={() => setRunKey(k => k + 1)}
            className="inline-flex h-10 items-center gap-2 rounded-[10px] border border-line-strong bg-card px-4 text-sm text-sub hover:border-line-strong">
            <RotateCw size={14} aria-hidden="true" /> 다시 보기
          </button>
        </div>

        {/* 내가 쓴 문장 */}
        <div className="sheet-shadow rounded-[20px] border border-line px-8 py-7" style={{ background: C.well }}>
          <p className="mb-3 text-sm font-bold" style={{ color: C.label }}>내가 쓴 문장</p>
          <p className="font-[family-name:var(--font-pen)] text-[40px] leading-[1.5] text-[#1B2A4A]">
            {segments.map((seg, i) => (
              <span key={i} className={segClass(seg.key)} data-k={seg.key ?? undefined}>{seg.text}</span>
            ))}
          </p>
          <p aria-live="polite" className="mt-4 min-h-6 text-[15px]" style={{ color: C.soft }}>{status}</p>
        </div>

        {/* 뽑아낸 것 */}
        <div className="grid gap-4 md:grid-cols-3">
          <div className="sheet-shadow flex flex-col gap-2.5 rounded-[18px] border bg-card p-5" style={{ borderColor: C.rule }}>
            <p className="flex justify-between text-sm font-bold" style={{ color: C.label }}>
              <span>공통 상황</span><span className="font-normal tabular">{factsPlaced} / {questionSet.facts.length}</span>
            </p>
            {questionSet.facts.length === 0 && <p className="text-[15px]" style={{ color: C.label }}>제공된 구체적 상황 없음</p>}
            {questionSet.facts.map((fact, i) => (
              <div key={i} data-k={`slot-fact-${i}`} className={`${chipClass(`slot-fact-${i}`, i)} flex items-baseline gap-2.5 rounded-[10px] px-3 py-2.5 text-[17px]`}
                style={{ background: C.chip, boxShadow: 'inset 3px 0 0 var(--color-sky)' }}>
                <span className="shrink-0 text-[13px] text-sky">상황 {i + 1}</span>{fact}
              </div>
            ))}
          </div>

          <div className="sheet-shadow flex flex-col gap-2.5 rounded-[18px] border bg-card p-5" style={{ borderColor: C.rule }}>
            <p className="text-sm font-bold" style={{ color: C.label }}>물어볼 행동 · 뺀 의견</p>
            <div data-k="slot-prop" className={`${chipClass('slot-prop')} rounded-[10px] px-3.5 py-3`}
              style={{ background: C.chip, boxShadow: 'inset 3px 0 0 var(--color-ink)' }}>
              <p className="text-[13px]" style={{ color: C.label }}>검토할 명제</p>
              <p className="mt-1 text-lg font-extrabold leading-snug">{questionSet.proposition}</p>
            </div>
            {questionSet.biasExpressions.length
              ? questionSet.biasExpressions.map((bias, i) => (
                  <div key={i} data-k={`slot-op-${i}`} className={`${chipClass(`slot-op-${i}`)} rounded-[10px] border border-dashed border-apricot/50 px-3 py-2.5 text-[15px]`}
                    style={{ color: C.soft }}>
                    <s className="text-apricot">{bias}</s> 는 내 의견이라 질문에 넣지 않아요
                  </div>
                ))
              : <div data-k="slot-op--1" className={`${chipClass('slot-op--1')} rounded-[10px] border border-dashed px-3 py-2.5 text-[15px]`}
                  style={{ color: C.soft, borderColor: C.rule }}>의견을 드러낸 표현은 찾지 못했어요</div>}
          </div>

          <div className="sheet-shadow flex flex-col gap-2.5 rounded-[18px] border bg-card p-5" style={{ borderColor: C.rule }}>
            <p className="flex justify-between text-sm font-bold" style={{ color: C.label }}>
              <span>공통 평가 기준</span><span className="font-normal">상황에서 도출</span>
            </p>
            {questionSet.criteria.map((crit, i) => (
              <div key={i} data-k={`slot-crit-${i}`} className={`${chipClass(`slot-crit-${i}`)} rounded-[10px] px-3 py-2.5`} style={{ background: C.chip }}>
                <p className="text-[17px] font-bold">{crit}</p>
                <p className="mt-1 text-[13px] text-sky">← {sourceLabel(questionSet.criteriaSources?.[i])}</p>
              </div>
            ))}
          </div>
        </div>

        {done && (
          <div className="fade-up flex flex-wrap items-center gap-3.5 text-[15px]" style={{ color: C.soft }}>
            <span style={{ color: C.label }}>질문마다 달라지는 한 줄</span>
            <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-[3px] bg-mint" />찬성하는 쪽으로 생각해요</span>
            <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-[3px] bg-sky" />아직 입장을 안 정했어요</span>
            <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-[3px] bg-apricot" />반대하는 쪽으로 생각해요</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4" style={{ borderColor: C.rule }}>
          <p className="text-[15px]" style={{ color: C.label }}>내가 쓰지 않은 내용이 들어갔다면 원문을 고쳐 주세요.</p>
          <div className="flex gap-3">
            <button type="button" onClick={onEdit}
              className="h-[50px] rounded-xl border border-line-strong bg-card px-[22px] text-base font-bold text-ink hover:border-line-strong">원문 고치기</button>
            <button type="button" onClick={onConfirm} disabled={!done}
              className="h-[50px] rounded-xl bg-accent px-[26px] text-base font-extrabold text-bg disabled:cursor-not-allowed disabled:opacity-40">이대로 물어보기</button>
          </div>
        </div>
      </section>

      {/* 들고 가는 조각 */}
      <div ref={ghostRef} aria-hidden="true" className="drag-ghost" style={{ background: C.ghost }}>{ghostText}</div>

      {/* 커서 */}
      <div ref={cursorRef} aria-hidden="true" className="drag-cursor">
        <span ref={ringRef} className="drag-ring" />
        <svg ref={arrowRef} width="22" height="26" viewBox="0 0 22 26" className="drag-arrow">
          <path d="M2 2 L2 21 L7.5 16 L11 24 L14.5 22.5 L11 14.8 L18.5 14.5 Z" fill="#1E2533" stroke="#FFFDF8" strokeWidth="1.6" strokeLinejoin="round" />
        </svg>
        <span className="drag-tag">MIRROR</span>
      </div>
    </div>
  )
}
