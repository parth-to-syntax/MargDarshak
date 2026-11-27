import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Flame, Mic, RadioTower, Shield, Stethoscope, TrafficCone } from 'lucide-react'
import { API_BASE_URL } from '../config.js'

const CHANNELS = [
  { id: 'traffic', name: 'Traffic Operations Dispatch', color: '#ea580c', icon: RadioTower, placeholder: 'e.g. "Collision near CH Road, road block reported"' },
]

async function fetchWithTimeout(url, options = {}, timeoutMs = 18000) {
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const response = await fetch(url, { ...options, signal: controller.signal, credentials: 'include' })
    return response
  } finally {
    clearTimeout(timeoutId)
  }
}

export default function Radio() {
  const [activeChannelId, setActiveChannelId] = useState(null)
  const [isRecording, setIsRecording] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [transcriptText, setTranscriptText] = useState('')
  const [communicationLog, setCommunicationLog] = useState([])
  const [errorMessage, setErrorMessage] = useState('')

  const mediaRecorderRef = useRef(null)
  const mediaStreamRef = useRef(null)
  const chunksRef = useRef([])
  const pointerHeldRef = useRef(false)
  const activeChannelRef = useRef(null)

  const currentChannel = useMemo(
    () => CHANNELS.find((channel) => channel.id === activeChannelId) || null,
    [activeChannelId]
  )

  const extractedInsights = useMemo(() => {
    const text = transcriptText.trim()
    const normalized = text.toLowerCase()

    const severity = /major|severe|critical|multi-vehicle|pileup|fire/.test(normalized)
      ? 'High'
      : /slowdown|minor|stalled/.test(normalized)
      ? 'Medium'
      : 'Low'

    const locationMatch = text.match(/(?:at|near|on)\s+([A-Za-z0-9\-\s]{3,40})/i)
    const location = locationMatch?.[1]?.trim() || 'Location pending confirmation'

    const incidentType = /fire/.test(normalized)
      ? 'Fire Incident'
      : /ambulance|injur|medical|ems/.test(normalized)
      ? 'Medical Emergency'
      : /crash|accident|collision/.test(normalized)
      ? 'Road Accident'
      : /jam|congestion|traffic/.test(normalized)
      ? 'Traffic Congestion'
      : 'Incident Under Review'

    const suggestedAction = severity === 'High'
      ? 'Activate diversion plan and dispatch nearest response units.'
      : severity === 'Medium'
      ? 'Issue lane advisory and monitor signal timing adjustments.'
      : 'Log event and continue observation from command center.'

    return { incidentType, location, severity, suggestedAction }
  }, [transcriptText])

  const stopAllTracks = useCallback(() => {
    if (!mediaStreamRef.current) return
    for (const track of mediaStreamRef.current.getTracks()) {
      track.stop()
    }
    mediaStreamRef.current = null
  }, [])

  const submitAudio = useCallback(async (channel, blob) => {
    setIsSubmitting(true)
    setErrorMessage('')

    try {
      const form = new FormData()
      form.append('audio', blob, `dispatch_${channel.id}.webm`)
      form.append('channel', channel.id)

      const response = await fetchWithTimeout(
        `${API_BASE_URL}/incident/voice-audio`,
        { method: 'POST', body: form },
        25000
      )

      const data = await response.json()
      if (!response.ok) {
        const detail = data?.detail
        const message = typeof detail === 'string'
          ? detail
          : detail?.message || 'Audio incident registration failed'
        throw new Error(message)
      }

      const transcript = (data?.transcript || '').trim()
      if (transcript) setTranscriptText(transcript)

      const logEntry = {
        id: Date.now(),
        time: new Date().toLocaleTimeString(),
        channel: channel.name,
        summary: transcript || 'Audio processed, incident registered.',
        status: data?.error ? 'ERROR' : 'REPORTED',
        incidentId: data?.id || null,
      }
      setCommunicationLog((previous) => [logEntry, ...previous])
    } catch (error) {
      setErrorMessage(error?.name === 'AbortError' ? 'Audio request timed out. Backend may be down.' : (error.message || 'Audio processing failed'))
      setCommunicationLog((previous) => [
        {
          id: Date.now(),
          time: new Date().toLocaleTimeString(),
          channel: channel.name,
          summary: 'Audio capture failed to register incident.',
          status: 'ERROR',
          incidentId: null,
        },
        ...previous,
      ])
    } finally {
      setIsSubmitting(false)
      setIsRecording(false)
      setActiveChannelId(null)
    }
  }, [])

  const stopPushToTalk = useCallback(() => {
    pointerHeldRef.current = false
    const recorder = mediaRecorderRef.current
    if (recorder && recorder.state !== 'inactive') {
      recorder.stop()
    }
  }, [])

  const startPushToTalk = useCallback(async (channel) => {
    if (isSubmitting || isRecording) return
    pointerHeldRef.current = true
    activeChannelRef.current = channel
    setErrorMessage('')
    setTranscriptText('')

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      mediaStreamRef.current = stream

      const recorder = new MediaRecorder(stream, { mimeType: 'audio/webm' })
      mediaRecorderRef.current = recorder
      chunksRef.current = []

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data)
        }
      }

      recorder.onstop = async () => {
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' })
        mediaRecorderRef.current = null
        stopAllTracks()
        if (blob.size < 256) {
          setIsRecording(false)
          setActiveChannelId(null)
          activeChannelRef.current = null
          setErrorMessage('Audio too short. Hold mic button a bit longer.')
          return
        }
        await submitAudio(channel, blob)
        activeChannelRef.current = null
      }

      recorder.start(200)
      setActiveChannelId(channel.id)
      setIsRecording(true)
    } catch (error) {
      setIsRecording(false)
      setActiveChannelId(null)
      activeChannelRef.current = null
      stopAllTracks()
      setErrorMessage('Microphone access denied or unavailable.')
    }
  }, [isRecording, isSubmitting, stopAllTracks, submitAudio])

  useEffect(() => {
    if (!isRecording) return undefined

    const release = () => {
      if (pointerHeldRef.current) stopPushToTalk()
    }

    window.addEventListener('pointerup', release)
    window.addEventListener('mouseup', release)
    window.addEventListener('touchend', release)
    window.addEventListener('blur', release)

    return () => {
      window.removeEventListener('pointerup', release)
      window.removeEventListener('mouseup', release)
      window.removeEventListener('touchend', release)
      window.removeEventListener('blur', release)
    }
  }, [isRecording, stopPushToTalk])

  useEffect(() => {
    return () => {
      const recorder = mediaRecorderRef.current
      if (recorder && recorder.state !== 'inactive') recorder.stop()
      stopAllTracks()
    }
  }, [stopAllTracks])

  const handlePointerDown = (event, channel) => {
    event.preventDefault()
    if (event.currentTarget.setPointerCapture) {
      event.currentTarget.setPointerCapture(event.pointerId)
    }
    void startPushToTalk(channel)
  }

  const handlePointerUp = (event, channel) => {
    event.preventDefault()
    if (event.currentTarget.releasePointerCapture && event.currentTarget.hasPointerCapture?.(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
    stopPushToTalk()
  }

  const getChannelStatus = (channelId) => {
    if (isRecording && activeChannelId === channelId) return 'Listening'
    if (isSubmitting && activeChannelId === channelId) return 'Active'
    return 'Idle'
  }

  const renderWaveform = (channel) => {
    if (!(isRecording && activeChannelId === channel.id)) return null
    return (
      <div className="mt-4 flex h-8 items-end justify-center gap-1">
        {[10, 18, 13, 24, 15, 20].map((height, index) => (
          <span
            key={`${channel.id}-${height}-${index}`}
            className="w-1.5 rounded-full bg-current/75 animate-pulse"
            style={{ height: `${height}px`, animationDelay: `${index * 120}ms` }}
          />
        ))}
      </div>
    )
  }

  return (
    <div className="ai-page">
      <main className="mx-auto grid w-full max-w-6xl grid-cols-1 gap-5 px-5 py-6 lg:grid-cols-[0.88fr_1.32fr] lg:items-start">
        <section className="space-y-4">
          <header>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[#29383c] bg-[#11191d] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#68e6c1]">
              <RadioTower className="h-3 w-3" />
              Ground Radio Simulation
            </div>
            <h1 className="mt-2.5 text-lg font-semibold tracking-tight text-[#edf5f2]">
              Voice Command Hub
            </h1>
            <p className="mt-1 text-xs leading-relaxed text-[#849792]">
              Hold the channel mic to capture audio and register an incident directly from speech.
            </p>
          </header>

          {errorMessage && (
            <div className="rounded-xl border border-red-500/30 bg-red-950/30 px-3.5 py-2.5 text-xs font-medium text-red-300">
              {errorMessage}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4">
            {CHANNELS.map((channel) => {
              const Icon = channel.icon
              const status = getChannelStatus(channel.id)
              const isChannelListening = isRecording && activeChannelId === channel.id
              const isActive = status === 'Listening' || status === 'Active'

              return (
                <article
                  key={channel.id}
                  className="rounded-2xl border border-[#29383c] bg-[#11191d] p-5 shadow-lg transition-all duration-200 hover:border-[#34474a]"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
                        style={{ backgroundColor: `${channel.color}20`, color: channel.color }}
                      >
                        <Icon className="h-4 w-4" />
                      </span>
                      <div>
                        <h2 className="text-sm font-semibold text-[#e8f1ee]">{channel.name}</h2>
                        <p className="mt-0.5 text-xs text-[#849792]">
                          Press and hold to transmit incident details.
                        </p>
                      </div>
                    </div>
                    <span
                      className={`inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                        isActive
                          ? 'animate-pulse bg-orange-500/20 text-orange-300 border border-orange-500/40'
                          : 'border border-[#29383c] bg-[#151f23] text-[#91a49e]'
                      }`}
                    >
                      {isActive ? status : 'Idle'}
                    </span>
                  </div>

                  <div className="mt-6 flex flex-col items-center justify-center rounded-xl border border-[#223034] bg-[#0e1518] py-6">
                    <button
                      type="button"
                      onPointerDown={(event) => handlePointerDown(event, channel)}
                      onPointerUp={(event) => handlePointerUp(event, channel)}
                      onPointerCancel={(event) => handlePointerUp(event, channel)}
                      className="relative inline-flex h-14 w-14 items-center justify-center rounded-full text-[#0c1114] shadow-md transition-transform duration-150 active:scale-95"
                      style={{
                        backgroundColor: isChannelListening ? '#ef4444' : '#68e6c1',
                        color: isChannelListening ? '#ffffff' : '#0c1114',
                        boxShadow: isChannelListening
                          ? '0 0 0 8px rgba(239,68,68,0.18), 0 0 24px rgba(239,68,68,0.35)'
                          : '0 0 20px rgba(104,230,193,0.2)',
                      }}
                    >
                      {isChannelListening && (
                        <span
                          className="absolute inset-0 rounded-full animate-ping"
                          style={{ backgroundColor: '#ef444455' }}
                        />
                      )}
                      <Mic className="relative z-10 h-5 w-5" />
                    </button>
                    {renderWaveform(channel)}
                    <p className="mt-2.5 text-xs font-medium text-[#91a49e]">
                      {isChannelListening ? 'Listening...' : 'Push to Talk'}
                    </p>
                  </div>
                </article>
              )
            })}
          </div>
        </section>

        <section className="space-y-4">
          <article className="rounded-2xl border border-[#29383c] bg-[#11191d] p-5 shadow-lg">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#edf5f2]">Live Transcription</h2>
              {isSubmitting && (
                <span className="text-[11px] font-medium text-[#68e6c1]">Processing...</span>
              )}
            </div>

            <div
              className="rounded-xl border border-[#29383c] bg-[#0e1518] px-3.5 py-3 text-xs leading-relaxed"
              style={{ borderLeft: `3px solid ${currentChannel?.color || '#68e6c1'}` }}
            >
              {transcriptText ? (
                <span className="text-[#e8f1ee]">{transcriptText}</span>
              ) : (
                <span className="text-[#849792]">
                  {currentChannel
                    ? `Awaiting transmission: ${currentChannel.placeholder}`
                    : 'Awaiting voice input from active channel...'}
                </span>
              )}
            </div>

            <div className="mt-3.5 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <div className="rounded-xl border border-[#29383c] bg-[#141e22] p-3">
                <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#849792]">
                  Location
                </p>
                <p className="mt-1 text-xs font-medium leading-snug text-[#e8f1ee]">
                  {extractedInsights.location}
                </p>
              </div>
              <div className="rounded-xl border border-[#29383c] bg-[#141e22] p-3">
                <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#849792]">
                  Incident Type
                </p>
                <p className="mt-1 text-xs font-medium leading-snug text-[#e8f1ee]">
                  {extractedInsights.incidentType}
                </p>
              </div>
              <div className="rounded-xl border border-[#29383c] bg-[#141e22] p-3">
                <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#849792]">
                  Severity
                </p>
                <p className="mt-1 text-xs font-medium leading-snug text-[#e8f1ee]">
                  {extractedInsights.severity}
                </p>
              </div>
            </div>
          </article>

          <article className="rounded-2xl border border-[#29383c] bg-[#11191d] p-5 shadow-lg">
            <h3 className="text-sm font-semibold text-[#edf5f2]">AI Extracted Insights</h3>
            <ul className="mt-2.5 space-y-1.5 text-xs leading-relaxed text-[#b0c0bc]">
              <li>
                • {extractedInsights.incidentType} detected{' '}
                {extractedInsights.location !== 'Location pending confirmation'
                  ? `near ${extractedInsights.location}`
                  : ''}
              </li>
              <li>• Severity: {extractedInsights.severity}</li>
              <li>• Suggested: {extractedInsights.suggestedAction}</li>
            </ul>
          </article>

          <article className="rounded-2xl border border-[#29383c] bg-[#11191d] p-5 shadow-lg">
            <h3 className="text-sm font-semibold text-[#edf5f2]">Communication Log</h3>
            <div className="mt-3 space-y-3">
              {communicationLog.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#29383c] bg-[#0e1518] px-3.5 py-3 text-xs leading-relaxed text-[#849792]">
                  Incoming radio summaries will appear here as a live timeline.
                </div>
              ) : (
                communicationLog.map((entry) => (
                  <div key={entry.id} className="relative border-l-2 border-[#29383c] pl-4">
                    <span className="absolute -left-[5px] top-1.5 h-2 w-2 rounded-full bg-[#68e6c1]" />
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#849792]">
                      <span className="font-mono">{entry.time}</span>
                      <span className="rounded-full bg-[#151f23] px-2 py-0.5 text-[10px] font-semibold text-[#b0c0bc]">
                        {entry.channel}
                      </span>
                      <span className={entry.status === 'ERROR' ? 'text-red-400' : 'text-[#68e6c1]'}>
                        {entry.status}
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[#dce8e4]">{entry.summary}</p>
                    {entry.incidentId && (
                      <p className="mt-1 text-[11px] font-semibold text-orange-400">
                        Incident: {entry.incidentId}
                      </p>
                    )}
                  </div>
                ))
              )}
            </div>
          </article>
        </section>
      </main>
    </div>
  )
}
