import { useEffect, useRef, useCallback } from 'react'
import { AppState as RNAppState } from 'react-native'
import type { AppState } from './useAppStateMachine'
import { SILENCE_TIMEOUT_MS, METERING_INTERVAL_MS } from '../constants/audio'
import { log, warn } from '../utils/logger'
import { useRecorder, safeStopRecording } from './useRecorder'
import { useVAD } from './useVAD'
import { useChipmunkPlayer } from './useChipmunkPlayer'

interface AudioEngineCallbacks {
	onVoiceDetected: () => void
	onSilenceTimeout: () => void
	onPlaybackFinished: () => void
}

export function useAudioEngine(
	state: AppState,
	callbacks: AudioEngineCallbacks,
) {
	const { recordingRef, startRecording, cleanupRecording } = useRecorder()
	const { play: playChipmunk, cleanup: cleanupPlayer } = useChipmunkPlayer()
	const vad = useVAD()
	const stateRef = useRef(state)
	const callbacksRef = useRef(callbacks)

	stateRef.current = state
	callbacksRef.current = callbacks

	useEffect(() => {
		if (state !== 'IDLE') return
		log('[Audio] Entering IDLE — starting metering')

		let cancelled = false
		let timer: ReturnType<typeof setInterval> | null = null

		;(async () => {
			await cleanupRecording()
			await cleanupPlayer()
			if (cancelled) return

			vad.reset()
			const rec = await startRecording()
			if (cancelled) {
				await safeStopRecording(rec)
				return
			}

			log('[Audio] IDLE metering started — calibrating ambient noise')

			timer = setInterval(async () => {
				if (cancelled) return
				try {
					const s = await rec.getStatusAsync()
					if (!s.isRecording) return

					const result = vad.processMetering(s.metering, s.durationMillis)
					if (result === 'voice' || result === 'fallback') {
						log('[Audio] Voice detected!', result)
						callbacksRef.current.onVoiceDetected()
					}
				} catch {}
			}, METERING_INTERVAL_MS)
		})().catch(err => warn('[Audio] IDLE error:', err))

		return () => {
			cancelled = true
			if (timer) clearInterval(timer)
		}
	}, [state])

	useEffect(() => {
		if (state !== 'LISTENING') return
		log('[Audio] Entering LISTENING')

		let cancelled = false
		let timer: ReturnType<typeof setInterval> | null = null
		let silenceTimer: ReturnType<typeof setTimeout> | null = null

		const clearSilence = () => {
			if (silenceTimer) {
				clearTimeout(silenceTimer)
				silenceTimer = null
			}
		}

		;(async () => {
			if (!recordingRef.current) {
				log('[Audio] LISTENING: no recording from IDLE, creating new')
				await startRecording()
				if (cancelled) {
					await cleanupRecording()
					return
				}
			}

			log('[Audio] LISTENING: metering with silence detection')

			timer = setInterval(async () => {
				if (cancelled || !recordingRef.current) return
				try {
					const s = await recordingRef.current.getStatusAsync()
					if (!s.isRecording || s.metering === undefined) return

					if (vad.isAboveThreshold(s.metering)) {
						clearSilence()
					} else {
						if (!silenceTimer) {
							log('[Audio] Silence started, waiting', SILENCE_TIMEOUT_MS, 'ms')
							silenceTimer = setTimeout(() => {
								if (!cancelled && stateRef.current === 'LISTENING') {
									log('[Audio] Silence timeout → TALKING')
									callbacksRef.current.onSilenceTimeout()
								}
							}, SILENCE_TIMEOUT_MS)
						}
					}
				} catch {}
			}, METERING_INTERVAL_MS)
		})().catch(err => warn('[Audio] LISTENING error:', err))

		return () => {
			cancelled = true
			if (timer) clearInterval(timer)
			clearSilence()
		}
	}, [state])

	useEffect(() => {
		if (state !== 'TALKING') return
		log('[Audio] Entering TALKING')

		let cancelled = false

		;(async () => {
			const rec = recordingRef.current
			recordingRef.current = null

			if (!rec) {
				warn('[Audio] TALKING: no recording to play back')
				callbacksRef.current.onPlaybackFinished()
				return
			}

			try {
				await rec.stopAndUnloadAsync()
			} catch {}

			if (cancelled) return

			await playChipmunk(rec, () => {
				callbacksRef.current.onPlaybackFinished()
			})
		})().catch(err => {
			warn('[Audio] TALKING error:', err)
			if (!cancelled) callbacksRef.current.onPlaybackFinished()
		})

		return () => {
			cancelled = true
			cleanupPlayer()
		}
	}, [state])

	const cleanup = useCallback(async () => {
		await cleanupRecording()
		await cleanupPlayer()
	}, [cleanupRecording, cleanupPlayer])

	useEffect(() => {
		const sub = RNAppState.addEventListener('change', s => {
			if (s !== 'active') cleanup()
		})
		return () => {
			sub.remove()
			cleanup()
		}
	}, [cleanup])

	return { cleanup }
}
