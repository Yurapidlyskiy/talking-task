import { useEffect, useRef, useCallback } from 'react'
import { Audio } from 'expo-av'
import { AppState as RNAppState } from 'react-native'
import type { AppState } from './useAppStateMachine'
import {
	VAD_THRESHOLD_DB,
	SILENCE_TIMEOUT_MS,
	METERING_INTERVAL_MS,
	CHIPMUNK_PLAYBACK_RATE,
} from '../constants/audio'

const RECORDING_OPTIONS: Audio.RecordingOptions = {
	isMeteringEnabled: true,
	android: {
		...Audio.RecordingOptionsPresets.HIGH_QUALITY.android,
		extension: '.m4a',
		outputFormat: Audio.AndroidOutputFormat.MPEG_4,
		audioEncoder: Audio.AndroidAudioEncoder.AAC,
		sampleRate: 44100,
		numberOfChannels: 1,
		bitRate: 128000,
	},
	ios: {
		...Audio.RecordingOptionsPresets.HIGH_QUALITY.ios,
	},
	web: {},
}

interface AudioEngineCallbacks {
	onVoiceDetected: () => void
	onSilenceTimeout: () => void
	onPlaybackFinished: () => void
}

async function safeStopRecording(recording: Audio.Recording | null) {
	if (!recording) return
	try {
		const s = await recording.getStatusAsync()
		if (s.isRecording) await recording.stopAndUnloadAsync()
	} catch (e) {
		console.warn('[Audio] safeStopRecording error:', e)
	}
}

export function useAudioEngine(
	state: AppState,
	callbacks: AudioEngineCallbacks,
) {
	const recordingRef = useRef<Audio.Recording | null>(null)
	const soundRef = useRef<Audio.Sound | null>(null)
	const stateRef = useRef(state)
	const callbacksRef = useRef(callbacks)

	stateRef.current = state
	callbacksRef.current = callbacks

	useEffect(() => {
		if (state !== 'IDLE') return
		console.log('[Audio] Entering IDLE — starting metering')

		let cancelled = false
		let rec: Audio.Recording | null = null
		let timer: ReturnType<typeof setInterval> | null = null

		;(async () => {
			await safeStopRecording(recordingRef.current)
			recordingRef.current = null
			if (soundRef.current) {
				try {
					await soundRef.current.unloadAsync()
				} catch {}
				soundRef.current = null
			}

			if (cancelled) return
			await Audio.setAudioModeAsync({
				allowsRecordingIOS: true,
				playsInSilentModeIOS: true,
			})

			rec = new Audio.Recording()
			await rec.prepareToRecordAsync(RECORDING_OPTIONS)
			await rec.startAsync()
			if (cancelled) {
				await safeStopRecording(rec)
				return
			}

			console.log('[Audio] IDLE metering started')
			let meteringMissCount = 0

			timer = setInterval(async () => {
				if (cancelled) return
				try {
					const s = await rec!.getStatusAsync()
					if (!s.isRecording) return

					if (s.metering !== undefined) {
						if (Math.random() < 0.1)
							console.log('[Audio] metering:', s.metering.toFixed(1))
						if (s.metering > VAD_THRESHOLD_DB) {
							console.log('[Audio] Voice detected! dB:', s.metering.toFixed(1))
							callbacksRef.current.onVoiceDetected()
						}
					} else {
						meteringMissCount++
						if (meteringMissCount === 10) {
							console.log(
								'[Audio] Metering unavailable on this device — using duration fallback',
							)
						}
						if (meteringMissCount >= 10 && s.durationMillis > 500) {
							console.log('[Audio] Fallback: voice detected via duration')
							callbacksRef.current.onVoiceDetected()
						}
					}
				} catch {}
			}, METERING_INTERVAL_MS)
		})().catch(err => console.warn('[Audio] IDLE error:', err))

		return () => {
			cancelled = true
			if (timer) clearInterval(timer)
			if (rec) recordingRef.current = rec
		}
	}, [state])

	useEffect(() => {
		if (state !== 'LISTENING') return
		console.log('[Audio] Entering LISTENING')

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
				console.log('[Audio] LISTENING: no recording from IDLE, creating new')
				await Audio.setAudioModeAsync({
					allowsRecordingIOS: true,
					playsInSilentModeIOS: true,
				})
				const rec = new Audio.Recording()
				await rec.prepareToRecordAsync(RECORDING_OPTIONS)
				await rec.startAsync()
				if (cancelled) {
					await safeStopRecording(rec)
					return
				}
				recordingRef.current = rec
			}

			console.log('[Audio] LISTENING: metering with silence detection')

			timer = setInterval(async () => {
				if (cancelled || !recordingRef.current) return
				try {
					const s = await recordingRef.current.getStatusAsync()
					if (!s.isRecording || s.metering === undefined) return

					if (s.metering > VAD_THRESHOLD_DB) {
						clearSilence()
					} else {
						if (!silenceTimer) {
							console.log(
								'[Audio] Silence started, waiting',
								SILENCE_TIMEOUT_MS,
								'ms',
							)
							silenceTimer = setTimeout(() => {
								if (!cancelled && stateRef.current === 'LISTENING') {
									console.log('[Audio] Silence timeout → TALKING')
									callbacksRef.current.onSilenceTimeout()
								}
							}, SILENCE_TIMEOUT_MS)
						}
					}
				} catch {}
			}, METERING_INTERVAL_MS)
		})().catch(err => console.warn('[Audio] LISTENING error:', err))

		return () => {
			cancelled = true
			if (timer) clearInterval(timer)
			clearSilence()
		}
	}, [state])

	useEffect(() => {
		if (state !== 'TALKING') return
		console.log('[Audio] Entering TALKING')

		let cancelled = false

		;(async () => {
			const rec = recordingRef.current
			recordingRef.current = null

			if (!rec) {
				console.warn('[Audio] TALKING: no recording to play back')
				callbacksRef.current.onPlaybackFinished()
				return
			}

			try {
				await rec.stopAndUnloadAsync()
			} catch {}

			await Audio.setAudioModeAsync({
				allowsRecordingIOS: false,
				playsInSilentModeIOS: true,
			})
			if (cancelled) return

			console.log('[Audio] Playing chipmunk at rate', CHIPMUNK_PLAYBACK_RATE)

			const { sound } = await rec.createNewLoadedSoundAsync(
				{
					rate: CHIPMUNK_PLAYBACK_RATE,
					shouldCorrectPitch: false,
					volume: 1.0,
				},
				status => {
					if (!status.isLoaded) return
					if (status.didJustFinish) {
						console.log('[Audio] Playback finished → IDLE')
						callbacksRef.current.onPlaybackFinished()
					}
				},
			)

			if (cancelled) {
				await sound.unloadAsync()
				return
			}
			soundRef.current = sound
			await sound.playAsync()
		})().catch(err => {
			console.warn('[Audio] TALKING error:', err)
			if (!cancelled) callbacksRef.current.onPlaybackFinished()
		})

		return () => {
			cancelled = true
			const s = soundRef.current
			if (s) {
				soundRef.current = null
				s.unloadAsync().catch(() => {})
			}
		}
	}, [state])

	const cleanup = useCallback(async () => {
		await safeStopRecording(recordingRef.current)
		recordingRef.current = null
		if (soundRef.current) {
			try {
				await soundRef.current.unloadAsync()
			} catch {}
			soundRef.current = null
		}
	}, [])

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
