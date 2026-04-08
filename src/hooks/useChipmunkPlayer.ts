import { useRef, useCallback } from 'react'
import { Audio } from 'expo-av'
import { CHIPMUNK_PLAYBACK_RATE } from '../constants/audio'
import { log } from '../utils/logger'

export function useChipmunkPlayer() {
	const soundRef = useRef<Audio.Sound | null>(null)

	const play = useCallback(
		async (recording: Audio.Recording, onFinished: () => void) => {
			await Audio.setAudioModeAsync({
				allowsRecordingIOS: false,
				playsInSilentModeIOS: true,
				staysActiveInBackground: false,
				playThroughEarpieceAndroid: false,
			})

			log('[Audio] Playing chipmunk at rate', CHIPMUNK_PLAYBACK_RATE)

			const { sound } = await recording.createNewLoadedSoundAsync(
				{
					rate: CHIPMUNK_PLAYBACK_RATE,
					shouldCorrectPitch: false,
					volume: 1.0,
				},
				status => {
					if (!status.isLoaded) return
					if (status.didJustFinish) {
						log('[Audio] Playback finished → IDLE')
						onFinished()
					}
				},
			)

			soundRef.current = sound
			await sound.playAsync()
			return sound
		},
		[],
	)

	const cleanup = useCallback(async () => {
		const s = soundRef.current
		if (s) {
			soundRef.current = null
			try {
				await s.unloadAsync()
			} catch {}
		}
	}, [])

	return { soundRef, play, cleanup }
}
