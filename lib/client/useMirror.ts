'use client'

import { useCallback, useMemo, useRef, useState } from 'react'
import { DIRECTIONS, type AIResponse, type AnalysisResult, type Direction, type Failure, type MirrorResult, type Mode, type QuestionSet } from '@/types/mirror'
import { postJson } from './api'
import { responseProblem, shuffle } from './replay'

export type Phase = 'idle' | 'generating' | 'review' | 'answering' | 'blind' | 'revealed' | 'report' | 'recovery'
export type AnalysisStatus = 'idle' | 'pending' | 'done' | 'error'

export const MIN_INPUT = 10
export const MAX_INPUT = 1200

export interface MirrorState {
  phase: Phase
  mode: Mode
  runId: string | null
  createdAt: string | null
  input: string
  questionSet: QuestionSet | null
  responses: AIResponse[]
  /** 카드 A/B/C에 놓인 방향. 실행을 시작할 때 한 번만 섞는다. */
  order: Direction[]
  analysis: AnalysisResult | null
  analysisStatus: AnalysisStatus
  analysisError: Failure | null
  error: Failure | null
  failedDirections: Direction[]
  pick: number | null
}

const initial: MirrorState = {
  phase: 'idle', mode: 'live', runId: null, createdAt: null, input: '',
  questionSet: null, responses: [], order: [], analysis: null,
  analysisStatus: 'idle', analysisError: null, error: null, failedDirections: [], pick: null,
}

const cleared = { questionSet: null, responses: [], order: [], analysis: null, analysisStatus: 'idle' as const,
  analysisError: null, error: null, failedDirections: [], pick: null, runId: null, createdAt: null }

const newId = () => (globalThis.crypto?.randomUUID?.() ?? `run-${Date.now()}-${Math.random().toString(36).slice(2)}`)

const byDirection = (list: AIResponse[]) =>
  DIRECTIONS.flatMap(d => list.filter(r => r.direction === d).slice(0, 1))

export function useMirror() {
  const [state, setState] = useState<MirrorState>(initial)
  const stateRef = useRef(state)
  stateRef.current = state
  /** 실행을 바꿀 때마다 올라가는 번호. 늦게 도착한 이전 응답을 버리는 데 쓴다. */
  const token = useRef(0)
  const abort = useRef<AbortController | null>(null)
  const busy = useRef(false)

  const patch = useCallback((next: Partial<MirrorState>) => setState(s => ({ ...s, ...next })), [])

  const begin = useCallback(() => {
    abort.current?.abort()
    abort.current = new AbortController()
    busy.current = false
    return { id: ++token.current, signal: abort.current.signal }
  }, [])

  const setInput = useCallback((input: string) => patch({ input, error: null }), [patch])

  const analyze = useCallback(async (questionSet: QuestionSet, responses: AIResponse[]) => {
    const id = token.current
    const signal = abort.current?.signal
    patch({ analysisStatus: 'pending', analysisError: null })
    try {
      const result = await postJson<AnalysisResult>('/api/analyze', { questionSet, responses }, signal)
      if (id !== token.current) return
      if (result.ok) patch({ analysis: result.data, analysisStatus: 'done' })
      else patch({ analysisStatus: 'error', analysisError: result.error })
    } catch { /* 새 실행으로 취소됨 */ }
  }, [patch])

  const request = useCallback(async (questionSet: QuestionSet, directions: Direction[], kept: AIResponse[]) => {
    if (busy.current) return
    busy.current = true
    const id = token.current
    const signal = abort.current?.signal
    patch({ phase: 'answering', error: null, failedDirections: [] })
    try {
      const result = await postJson<AIResponse[]>('/api/responses', { questionSet, directions }, signal)
      if (id !== token.current) return
      const fresh = result.ok ? result.data : (result.partial ?? [])
      // 순서나 인덱스가 아니라 direction 키로 합친다.
      const merged = byDirection([...kept.filter(k => !fresh.some(f => f.direction === k.direction)), ...fresh])
      const missing = DIRECTIONS.filter(d => !merged.some(r => r.direction === d))
      if (missing.length) {
        const error: Failure = result.ok
          ? { code: 'PARTIAL', message: '일부 답변을 받지 못했어요.', retryable: true }
          : result.error
        patch({ phase: 'recovery', responses: merged, failedDirections: missing, error })
        return
      }
      const problem = responseProblem(questionSet, merged)
      if (problem) {
        patch({ phase: 'recovery', responses: [], failedDirections: [...DIRECTIONS],
          error: { code: 'INVALID_OUTPUT', message: `${problem} 세 답변을 새로 요청해 주세요.`, retryable: true } })
        return
      }
      patch({ phase: 'blind', responses: merged })
      void analyze(questionSet, merged)
    } catch { /* 새 실행으로 취소됨 */ } finally {
      if (id === token.current) busy.current = false
    }
  }, [analyze, patch])

  const submit = useCallback(async () => {
    const s = stateRef.current
    if (s.phase !== 'idle') return
    const length = s.input.trim().length
    if (length < MIN_INPUT || length > MAX_INPUT) {
      patch({ error: { code: 'INVALID_INPUT', retryable: false,
        message: `고민을 ${MIN_INPUT}자 이상 ${MAX_INPUT.toLocaleString()}자 이하로 적어 주세요.` } })
      return
    }
    const { id, signal } = begin()
    setState(prev => ({ ...prev, ...cleared, phase: 'generating', mode: 'live' }))
    try {
      const result = await postJson<QuestionSet>('/api/generate', { original: s.input }, signal)
      if (id !== token.current) return
      if (result.ok) patch({ phase: 'review', questionSet: result.data })
      else patch({ phase: 'idle', error: result.error })
    } catch { /* 취소됨 */ }
  }, [begin, patch])

  /** review에서 원문을 고치러 돌아간다. 이전 응답, 분석, 순서를 모두 지운다. */
  const editOriginal = useCallback(() => {
    begin()
    setState(prev => ({ ...prev, ...cleared, phase: 'idle', mode: 'live' }))
  }, [begin])

  const confirm = useCallback(() => {
    const s = stateRef.current
    if (s.phase !== 'review' || !s.questionSet) return
    patch({ runId: newId(), createdAt: new Date().toISOString(), order: shuffle(DIRECTIONS), responses: [] })
    void request(s.questionSet, [...DIRECTIONS], [])
  }, [patch, request])

  const retryResponses = useCallback(() => {
    const s = stateRef.current
    if (s.phase !== 'recovery' || !s.questionSet) return
    const missing = s.failedDirections.length ? s.failedDirections : [...DIRECTIONS]
    void request(s.questionSet, missing, s.responses)
  }, [request])

  const retryAnalysis = useCallback(() => {
    const s = stateRef.current
    if (!s.questionSet || s.responses.length !== 3 || s.analysisStatus === 'pending') return
    void analyze(s.questionSet, s.responses)
  }, [analyze])

  const reveal = useCallback(() => {
    if (stateRef.current.phase === 'blind') patch({ phase: 'revealed' })
  }, [patch])

  const showReport = useCallback(() => {
    const s = stateRef.current
    if (s.phase === 'revealed' && s.analysisStatus === 'done') patch({ phase: 'report' })
  }, [patch])

  const pickCard = useCallback((index: number) => {
    const s = stateRef.current
    if (s.phase === 'blind') patch({ pick: s.pick === index ? null : index })
  }, [patch])

  /** 저장본이나 가상 예시를 연다. API를 호출하지 않는다. */
  const load = useCallback((result: MirrorResult) => {
    begin()
    setState(prev => ({
      ...prev, ...cleared,
      phase: 'blind', mode: result.mode, runId: result.runId, createdAt: result.createdAt,
      questionSet: result.questionSet, responses: byDirection(result.responses),
      order: shuffle(DIRECTIONS), analysis: result.analysis, analysisStatus: 'done',
    }))
  }, [begin])

  const reset = useCallback(() => {
    begin()
    setState(initial)
  }, [begin])

  const result = useMemo<MirrorResult | null>(() => {
    const s = state
    if (!s.questionSet || !s.analysis || s.responses.length !== 3 || !s.runId || !s.createdAt) return null
    return { schemaVersion: 1, mode: s.mode, runId: s.runId, createdAt: s.createdAt,
      questionSet: s.questionSet, responses: s.responses, analysis: s.analysis }
  }, [state])

  return { state, result, setInput, submit, editOriginal, confirm, retryResponses, retryAnalysis,
    reveal, showReport, pickCard, load, reset }
}
