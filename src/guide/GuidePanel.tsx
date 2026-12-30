import { useCallback, useEffect, useRef, useState } from 'react'
import { GuideAvatar, useHasGlb } from './GuideAvatar'
import { guideLabel } from './label'
import { LiveSession, type GuideStatus } from './liveClient'
import { PcmPlayer } from './player'
import { isNetworkError, isOffline, OFFLINE_MESSAGE } from './offline'
import { Problem } from '../Problem'
import './guide.css'

const STATUS_TEXT: Record<GuideStatus | 'offline', string> = {
  idle: 'Ready',
  connecting: 'Connecting…',
  listening: 'Listening',
  speaking: 'Speaking',
  error: 'Problem',
  offline: 'Offline',
}

export function GuidePanel() {
  const [open, setOpen] = useState(false)
  const [status, setStatus] = useState<GuideStatus | 'offline'>('idle')
  const [caption, setCaption] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [micOn, setMicOn] = useState(false)
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null)
  const [text, setText] = useState('')
  const session = useRef<LiveSession | null>(null)
  const player = useRef<PcmPlayer | null>(null)
  const mic = useRef<{ ctx: AudioContext; stream: MediaStream } | null>(null)
  const newTurn = useRef(true)
  const hasGlb = useHasGlb()

  const end = useCallback(() => {
    session.current?.close()
    session.current = null
    player.current?.close()
    player.current = null
    mic.current?.stream.getTracks().forEach((t) => t.stop())
    void mic.current?.ctx.close()
    mic.current = null
    setAnalyser(null)
    setMicOn(false)
    setStatus('idle')
    setOpen(false)
  }, [])

  useEffect(() => end, [end])

  // If the network drops mid-session, stop and show the offline message instead of a silent failure.
  const goOffline = useCallback(() => {
    session.current?.close()
    session.current = null
    player.current?.close()
    player.current = null
    mic.current?.stream.getTracks().forEach((t) => t.stop())
    void mic.current?.ctx.close()
    mic.current = null
    setAnalyser(null)
    setMicOn(false)
    setCaption('')
    setError(null)
    setStatus('offline')
  }, [])

  useEffect(() => {
    window.addEventListener('offline', goOffline)
    return () => window.removeEventListener('offline', goOffline)
  }, [goOffline])

  const startMic = async (s: LiveSession) => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } })
      const ctx = new AudioContext({ sampleRate: 16000 })
      await ctx.audioWorklet.addModule('/guide/mic-worklet.js')
      const node = new AudioWorkletNode(ctx, 'mic-processor')
      node.port.onmessage = (e: MessageEvent<Float32Array>) => s.sendAudio(e.data)
      ctx.createMediaStreamSource(stream).connect(node)
      mic.current = { ctx, stream }
      setMicOn(true)
    } catch {
      setError('Microphone unavailable. You can type to the guide instead.')
    }
  }

  const start = async () => {
    setOpen(true)
    setError(null)
    setCaption('')
    if (isOffline()) { goOffline(); return }
    setStatus('connecting')
    const p = new PcmPlayer()
    player.current = p
    setAnalyser(p.analyser)
    const s = new LiveSession({
      onAudio: (pcm) => { p.push(pcm); setStatus('speaking') },
      onInterrupted: () => { p.stop(); newTurn.current = true; setStatus('listening') },
      onCaption: (t) => {
        setCaption((c) => (newTurn.current ? t : c + t))
        newTurn.current = false
      },
      onTurnComplete: () => { newTurn.current = true; setStatus('listening') },
      onClose: () => { setStatus('idle') },
    })
    session.current = s
    try {
      await s.connect()
      setStatus('listening')
      await startMic(s)
    } catch (e) {
      if (isNetworkError(e) || isOffline()) { goOffline(); return }
      setError(e instanceof Error ? e.message : 'Could not start the guide.')
      setStatus('error')
    }
  }

  const send = (e: React.FormEvent) => {
    e.preventDefault()
    if (!text.trim()) return
    newTurn.current = true
    session.current?.sendText(text.trim())
    setText('')
  }

  return (
    <>
      {!open && <button className="guide-fab" onClick={() => void start()}>Guide</button>}
      {open && (
        <div className="hud guide-panel" role="dialog" aria-label="HoloLab Guide">
          <div className="guide-face"><GuideAvatar analyser={analyser} hasGlb={hasGlb} /></div>
          <div className="guide-status">{STATUS_TEXT[status]}{micOn ? ' · mic on' : ''}</div>
          <div className="guide-caption" aria-live="polite">{caption || '…'}</div>
          {status === 'offline' && (
            <div className="guide-error" role="status">
              {OFFLINE_MESSAGE}
              <button className="btn" onClick={() => void start()}>Try again</button>
            </div>
          )}
          {error && (error.startsWith('Microphone') ? <div className="guide-error" role="alert">{error}</div> : <Problem what="Guide" detail={error} />)}
          <form onSubmit={send} className="guide-type">
            <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Or type a question" aria-label="Type to the guide" disabled={status === 'connecting' || status === 'error' || status === 'offline'} />
            <button className="btn" type="submit" disabled={status === 'connecting' || status === 'error' || status === 'offline'}>Send</button>
          </form>
          <button className="btn" onClick={end}>End</button>
          <p className="hint">{guideLabel(hasGlb)}</p>
          <p className="hint">Your voice goes to Google&apos;s Gemini Live. Nothing is saved by HoloLab.</p>
        </div>
      )}
    </>
  )
}
