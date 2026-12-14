import { base64ToPcm16, floatToPcm16, pcm16ToBase64 } from './pcm'

export type GuideStatus = 'idle' | 'connecting' | 'listening' | 'speaking' | 'error'

export interface LiveHandlers {
  onAudio: (pcm: Int16Array) => void
  onInterrupted: () => void
  onCaption: (text: string) => void
  onTurnComplete: () => void
  onClose: (reason: string) => void
}

const WS_BASE = 'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage'

/** Ask our own server for a one-use token. The API key never reaches the browser. */
export async function fetchToken(): Promise<{ token: string; model: string; version: string }> {
  const res = await fetch('/api/live-token', { method: 'POST' })
  if (res.status === 503) throw new Error('The guide is not set up on this site yet.')
  if (res.status === 429) throw new Error('The free quota is used up for now. Try again later.')
  if (!res.ok) throw new Error('Could not start the guide (' + res.status + ').')
  return res.json()
}

export class LiveSession {
  private ws: WebSocket | null = null
  private ready = false

  constructor(private h: LiveHandlers) {}

  async connect(): Promise<void> {
    const { token, model, version } = await fetchToken()
    const url = `${WS_BASE}.${version}.GenerativeService.BidiGenerateContentConstrained?access_token=${encodeURIComponent(token)}`
    await new Promise<void>((resolve, reject) => {
      const ws = new WebSocket(url)
      this.ws = ws
      ws.onopen = () => ws.send(JSON.stringify({ setup: { model: `models/${model}` } }))
      ws.onerror = () => reject(new Error('Connection to the guide failed.'))
      ws.onclose = (e) => {
        if (!this.ready) reject(new Error('Guide closed the connection' + (e.reason ? ': ' + e.reason : '.')))
        else this.h.onClose(e.reason || 'closed')
        this.ready = false
      }
      ws.onmessage = async (ev) => {
        const text = typeof ev.data === 'string' ? ev.data : await (ev.data as Blob).text()
        let msg: ServerMessage
        try { msg = JSON.parse(text) } catch { return }
        if (msg.setupComplete) { this.ready = true; resolve(); return }
        this.handle(msg)
      }
    })
  }

  private handle(msg: ServerMessage) {
    const sc = msg.serverContent
    if (!sc) return
    if (sc.interrupted) this.h.onInterrupted()
    for (const p of sc.modelTurn?.parts ?? []) {
      if (p.inlineData?.data) this.h.onAudio(base64ToPcm16(p.inlineData.data))
    }
    if (sc.outputTranscription?.text) this.h.onCaption(sc.outputTranscription.text)
    if (sc.turnComplete) this.h.onTurnComplete()
  }

  sendAudio(f: Float32Array) {
    this.send({ realtimeInput: { audio: { data: pcm16ToBase64(floatToPcm16(f)), mimeType: 'audio/pcm;rate=16000' } } })
  }

  sendText(text: string) {
    this.send({ realtimeInput: { text } })
  }

  private send(o: unknown) {
    if (this.ws?.readyState === WebSocket.OPEN && this.ready) this.ws.send(JSON.stringify(o))
  }

  close() {
    this.ready = false
    this.ws?.close()
    this.ws = null
  }
}

interface ServerMessage {
  setupComplete?: unknown
  serverContent?: {
    interrupted?: boolean
    turnComplete?: boolean
    modelTurn?: { parts?: { inlineData?: { data?: string } }[] }
    outputTranscription?: { text?: string }
  }
}
