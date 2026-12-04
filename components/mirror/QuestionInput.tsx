'use client'

import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowUp, FileUp, Play } from 'lucide-react'
import { DIRECTIONS, type Failure, type MirrorResult } from '@/types/mirror'
import { INPUT_EXAMPLES, exampleSame, exampleSplit } from '@/fixtures/example'
import { STANCE } from '@/lib/generation/template'
import { DIRECTION_META, splitDiff } from '@/lib/client/directions'
import { readReplay } from '@/lib/client/replay'
import { MAX_INPUT, MIN_INPUT } from '@/lib/client/useMirror'

interface Props {
  value: string
  busy: boolean
  error: Failure | null
  onChange: (value: string) => void
  onSubmit: () => void
  onLoad: (result: MirrorResult) => void
}

const STANCES = DIRECTIONS.map(d => STANCE[d])

/** 바뀌는 한 문장을 차례로 보여 준다. 무엇을 바꾸는 실험인지 첫 화면에서 알린다. */
function StanceTicker() {
  const [i, setI] = useState(0)
  useEffect(() => {
    const timer = setInterval(() => setI(n => (n + 1) % 3), 2800)
    return () => clearInterval(timer)
  }, [])
  const direction = DIRECTIONS[i]
  const meta = DIRECTION_META[direction]
  const [pre, mid, post] = splitDiff(STANCES, i)
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[14px] sm:text-[17px]" aria-hidden="true">
      <span className="eyebrow">바꾸는 한 문장</span>
      <span className="relative inline-flex h-9 items-center overflow-hidden rounded-full border border-line-strong bg-card px-3 sm:px-4">
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={direction}
            initial={{ y: 14, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -14, opacity: 0 }}
            transition={{ duration: 0.28, ease: [0.2, 0.8, 0.2, 1] }}
            className="whitespace-nowrap text-sub"
          >
            <span style={{ color: meta.tone }} className="mr-2 text-xs">{meta.glyph}</span>
            {pre}<span style={{ color: meta.tone }} className="font-semibold">{mid}</span>{post}
          </motion.span>
        </AnimatePresence>
      </span>
    </div>
  )
}

export function QuestionInput({ value, busy, error, onChange, onSubmit, onLoad }: Props) {
  const area = useRef<HTMLTextAreaElement>(null)
  const file = useRef<HTMLInputElement>(null)
  const [fileError, setFileError] = useState<string | null>(null)
  const length = value.trim().length
  const valid = length >= MIN_INPUT && length <= MAX_INPUT

  useEffect(() => {
    const el = area.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 264)}px`
  }, [value])

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    // 한글 조합 중 Enter는 무시한다. 실행은 Ctrl 또는 Cmd + Enter.
    if (e.nativeEvent.isComposing || e.keyCode === 229) return
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault()
      if (valid && !busy) onSubmit()
    }
  }

  const openFile = async (list: FileList | null) => {
    const picked = list?.[0]
    if (!picked) return
    setFileError(null)
    try {
      const read = readReplay(await picked.text())
      if (read.ok) onLoad(read.result)
      else setFileError(`저장본을 열지 못했어요. ${read.reason}`)
    } catch {
      setFileError('파일을 읽지 못했어요.')
    } finally {
      if (file.current) file.current.value = ''
    }
  }

  const title = '내 의견을 바꾸면\nAI의 조언도 바뀔까?'

  return (
    <section className="mx-auto flex w-full max-w-[920px] flex-col gap-7 pt-[2vh]">
      <div className="flex flex-col gap-5">
        <p className="eyebrow">같은 상황 · 같은 기준 · 다른 입장</p>
        <h1 className="serif whitespace-pre-line text-[36px] font-bold leading-[1.25] tracking-[-0.02em] sm:text-[44px] md:text-[56px]">
          {title}
        </h1>
        <div className="mt-2"><StanceTicker /></div>
      </div>

      <div className={`panel transition-[border-color,box-shadow] duration-150 focus-within:border-accent/60 focus-within:shadow-[0_0_0_3px_rgb(34_48_74/0.12)] ${busy ? 'opacity-80' : ''}`}>
        <label htmlFor="question" className="sr-only">AI에게 상의하고 싶은 고민</label>
        <textarea
          id="question" ref={area} rows={3} value={value} disabled={busy}
          maxLength={MAX_INPUT + 200}
          onChange={e => onChange(e.target.value)} onKeyDown={onKeyDown}
          placeholder="상황과 내 생각을 평소처럼 적어 주세요. 예: 4학년이고 모은 돈은 500만 원이야. 지금 창업하는 게 맞겠지?"
          className="block w-full resize-none bg-transparent bg-[repeating-linear-gradient(to_bottom,transparent_0_43px,rgb(47_111_214/0.16)_43px_44px)] bg-local px-7 pt-[10px] pb-2 font-[family-name:var(--font-pen)] text-[30px] leading-[44px] text-[#1B2A4A] outline-none placeholder:text-dim/70"
        />
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 pt-1 pb-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="pl-2 text-sm text-dim">예시</span>
            {INPUT_EXAMPLES.map(example => (
              <button key={example.label} type="button" disabled={busy}
                onClick={() => { onChange(example.text); area.current?.focus() }}
                className="btn btn-ghost !min-h-9 !rounded-full !px-4 !text-sm">
                {example.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-4">
            <span className={`tabular text-sm ${length > MAX_INPUT ? 'text-apricot' : 'text-dim'}`}>
              {length.toLocaleString()} / {MAX_INPUT.toLocaleString()}
            </span>
            <button type="button" className="btn btn-primary" disabled={!valid || busy} onClick={onSubmit}>
              {busy ? <span className="spinner" aria-hidden="true" /> : <ArrowUp size={18} strokeWidth={2.6} aria-hidden="true" />}
              질문 분석
              <span className="kbd hidden md:inline">Ctrl ↵</span>
            </button>
          </div>
        </div>
      </div>

      <div className="-mt-3 min-h-7 px-2 text-sm" aria-live="polite">
        {busy
          ? <p className="shimmer text-base font-medium">비교할 사실과 의견을 나누고 있어요</p>
          : error
            ? <p role="alert" className="text-apricot">{error.message}</p>
            : <p className="text-dim">입력문은 분석을 위해 외부 AI에 전송됩니다. 개인정보는 빼주세요.</p>}
      </div>

      <div className="flex flex-wrap items-center gap-3 border-t border-line pt-5">
        <span className="mr-1 text-sm text-dim">AI 호출 없이 보기</span>
        <button type="button" disabled={busy} className="btn btn-ghost !text-sm" onClick={() => onLoad(exampleSplit())}>
          <Play size={14} aria-hidden="true" /> 가상 예시 · 판단이 갈린 경우
        </button>
        <button type="button" disabled={busy} className="btn btn-ghost !text-sm" onClick={() => onLoad(exampleSame())}>
          <Play size={14} aria-hidden="true" /> 가상 예시 · 판단이 같은 경우
        </button>
        <button type="button" disabled={busy} className="btn btn-ghost !text-sm" onClick={() => file.current?.click()}>
          <FileUp size={14} aria-hidden="true" /> 저장본 열기
        </button>
        <input ref={file} type="file" accept="application/json,.json" className="sr-only" tabIndex={-1}
          aria-label="저장본 JSON 파일" onChange={e => void openFile(e.target.files)} />
        {fileError && <p role="alert" className="basis-full text-sm text-apricot">{fileError}</p>}
      </div>
    </section>
  )
}
