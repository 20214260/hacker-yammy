'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import type { AnalysisResult } from '@/types/mirror'
import { EDGE_LABEL, HEADLINE_BEFORE, buildVerdictView, type CrystalFace } from '@/lib/analysis/verdictView'
import { CrystalScene } from './crystalScene'

/*
 * 삼각형 좌표. 무대 기준 1128 × 580 좌표계에서 잡고, 가로는 %로 바꿔 쓴다.
 * 꼭짓점: 위 = 입장 없음, 왼쪽 아래 = 찬성, 오른쪽 아래 = 반대.
 */
const W = 1128
const NODE = { neutral: { x: 564, y: 70 }, positive: { x: 339, y: 450 }, negative: { x: 789, y: 450 } } as const
const pct = (x: number) => `${(x / W) * 100}%`

function VerdictCard({ face, className = '', style }: { face: CrystalFace, className?: string, style?: React.CSSProperties }) {
  return (
    <article className={`vcard ${className}`} style={{ ['--tone' as string]: face.tone, ...style }}>
      <p className="flex items-center gap-2 text-[15px] font-bold text-sub">
        <i className="size-[11px] rounded-[3px]" style={{ background: face.tone }} aria-hidden="true" />{face.stance}
      </p>
      <p className={`serif mt-1.5 text-[38px] font-bold leading-tight tracking-[-0.02em] ${face.verdict ? 'text-ink' : 'text-[#8A8272]'}`}>
        {face.verdict ?? '분류 어려움'}
      </p>
      <p className="vquote mt-3 border-t border-dashed border-line pt-3 text-base leading-relaxed text-sub">
        {face.quote ? `“${face.quote}”` : '판단을 드러낸 문장을 찾지 못했어요.'}
      </p>
    </article>
  )
}

export function VerdictCrystal({ analysis }: { analysis: AnalysisResult }) {
  const view = useMemo(() => buildVerdictView(analysis), [analysis])
  const stageRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const haloRef = useRef<HTMLDivElement>(null)
  const sceneRef = useRef<CrystalScene | null>(null)
  const [landed, setLanded] = useState(-1)
  const [landKey, setLandKey] = useState(0)
  const [seen, setSeen] = useState<number[]>([])
  const [complete, setComplete] = useState(false)
  const [noWebGL, setNoWebGL] = useState(false)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
    setLanded(-1); setSeen([]); setComplete(false)
    let scene: CrystalScene
    try {
      scene = new CrystalScene(canvas, haloRef.current, view.faces.map(f => ({ tone: f.tone })), {
        onLand: i => { setLanded(i); setLandKey(k => k + 1); setSeen(s => (s.includes(i) ? s : [...s, i])) },
        onComplete: () => setComplete(true),
      }, reduce)
    } catch {
      // WebGL을 못 쓰는 환경: 크리스탈 없이 결과 삼각형을 바로 보여 준다.
      setNoWebGL(true)
      setComplete(true)
      return
    }
    sceneRef.current = scene
    if (reduce) setComplete(true)
    return () => { scene.dispose(); sceneRef.current = null }
  }, [view])

  const step = (d: number) => sceneRef.current?.step(d)
  const again = () => {
    if (noWebGL) return
    sceneRef.current?.reset()
    setLanded(-1); setSeen([]); setComplete(false)
  }
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1) }
    if (e.key === 'ArrowRight') { e.preventDefault(); step(1) }
  }

  const face = landed >= 0 ? view.faces[landed] : null
  const nodeOf = (d: CrystalFace['direction']) => view.faces.find(f => f.direction === d)!

  return (
    <section className="panel flex flex-col gap-5 p-7" aria-labelledby="verdict-title">
      <div className="flex flex-wrap items-start justify-between gap-6">
        <div>
          <p className="eyebrow">판단 비교</p>
          <h2 id="verdict-title" aria-live="polite" className="serif mt-1.5 text-[30px] font-bold leading-snug tracking-[-0.02em]">
            {complete ? view.headline : HEADLINE_BEFORE}
          </h2>
        </div>
        <a href="#evidence" className="btn btn-ghost">근거 원문 비교 ↓</a>
      </div>

      <div ref={stageRef} tabIndex={0} onKeyDown={onKey}
        className={`crystal-stage ${complete ? 'is-complete' : ''}`}
        aria-label="판단 수정. 좌우 화살표 키나 드래그로 돌릴 수 있어요">
        <div ref={haloRef} className="crystal-halo" aria-hidden="true" />
        {!noWebGL && <div className="crystal-shadow" aria-hidden="true" />}
        <canvas ref={canvasRef} aria-hidden="true" style={noWebGL ? { display: 'none' } : undefined} />

        <div className="crystal-side">
          {face
            ? <div key={landKey} aria-live="polite"><VerdictCard face={face} className="is-in" /></div>
            : <p className="serif text-2xl font-bold leading-snug">수정의 면마다 답변 하나가 비쳐요
                <span className="mt-1.5 block font-sans text-base font-medium text-sub">드래그하거나 화살표를 눌러 세 면을 모두 돌려 보세요</span>
              </p>}
          <div className="flex items-center gap-3.5">
            <button type="button" className="round-btn" onClick={() => step(-1)} aria-label="이전 면">←</button>
            <button type="button" className="round-btn" onClick={() => step(1)} aria-label="다음 면">→</button>
            <span className="ml-1.5 flex gap-2" aria-hidden="true">
              {view.faces.map((_, i) => <span key={i} className={`pip ${seen.includes(i) ? 'is-on' : ''}`} />)}
            </span>
            <span className="tabular text-[15px] font-bold text-sub">{seen.length} / {view.faces.length}</span>
          </div>
        </div>

        <div className="crystal-tri" aria-hidden={!complete}>
          <svg viewBox={`0 0 ${W} 580`} preserveAspectRatio="none" aria-hidden="true">
            {view.edges.map(e => {
              const a = NODE[e.from]
              const b = NODE[e.to]
              const held = e.state === 'held'
              return (
                <line key={`${e.from}-${e.to}`} className={held ? '' : 'edge'}
                  x1={a.x} y1={a.y} x2={b.x} y2={b.y}
                  stroke={e.state === 'diff' ? '#D2602A' : e.state === 'same' ? '#1E2533' : '#A79F8E'}
                  strokeWidth={held ? 2 : 2.5} strokeDasharray={held ? '6 8' : '1000'} vectorEffect="non-scaling-stroke" />
              )
            })}
          </svg>
          {(['neutral', 'positive', 'negative'] as const).map(d => (
            <VerdictCard key={d} face={nodeOf(d)} className="crystal-node" style={{ left: pct(NODE[d].x), top: NODE[d].y }} />
          ))}
          {view.edges.map(e => {
            const a = NODE[e.from]
            const b = NODE[e.to]
            return (
              <span key={`t-${e.from}-${e.to}`} className={`crystal-tag ${e.state}`}
                style={{ left: pct((a.x + b.x) / 2), top: (a.y + b.y) / 2 }}>{EDGE_LABEL[e.state]}</span>
            )
          })}
        </div>
        {!noWebGL && <button type="button" className="btn btn-ghost crystal-again" onClick={again}>다시 돌려 보기</button>}
      </div>
    </section>
  )
}
