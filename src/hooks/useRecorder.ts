import { useRef, useCallback } from 'react'
import { Audio } from 'expo-av'
import { warn } from '../utils/logger'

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

export async function safeStopRecording(recording: Audio.Recording | null) {
	if (!recording) return
	try {
		const s = await recording.getStatusAsync()
		if (s.isRecording) await recording.stopAndUnloadAsync()
	} catch (e) {
		warn('[Audio] safeStopRecording error:', e)
	}
}

export function useRecorder() {
	const recordingRef = useRef<Audio.Recording | null>(null)

	const startRecording = useCallback(async () => {
		await Audio.setAudioModeAsync({
			allowsRecordingIOS: true,
			playsInSilentModeIOS: true,
		})
		const rec = new Audio.Recording()
		await rec.prepareToRecordAsync(RECORDING_OPTIONS)
		await rec.startAsync()
		recordingRef.current = rec
		return rec
	}, [])

	const stopRecording = useCallback(async () => {
		const rec = recordingRef.current
		recordingRef.current = null
		if (rec) {
			try {
				await rec.stopAndUnloadAsync()
			} catch {}
		}
		return rec
	}, [])

	const cleanupRecording = useCallback(async () => {
		await safeStopRecording(recordingRef.current)
		recordingRef.current = null
	}, [])

	return { recordingRef, startRecording, stopRecording, cleanupRecording }
}
