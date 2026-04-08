import { useRef, useMemo } from 'react'
import { StyleSheet, View, Text } from 'react-native'
import Rive, { Fit, type RiveRef } from 'rive-react-native'
import { PermissionGate } from '@/src/components/PermissionGate'
import { useAppStateMachine } from '@/src/hooks/useAppStateMachine'
import { useAudioEngine } from '@/src/hooks/useAudioEngine'
import { useRiveSync, STATE_MACHINE_NAME } from '@/src/hooks/useRiveSync'

const STATE_COLORS: Record<string, string> = {
	IDLE: '#4ecca3',
	LISTENING: '#e84545',
	TALKING: '#f9ed69',
}

function TalkingContent() {
	const riveRef = useRef<RiveRef>(null)
	const { state, voiceDetected, silenceTimeout, playbackFinished } =
		useAppStateMachine()

	const callbacks = useMemo(
		() => ({
			onVoiceDetected: voiceDetected,
			onSilenceTimeout: silenceTimeout,
			onPlaybackFinished: playbackFinished,
		}),
		[voiceDetected, silenceTimeout, playbackFinished],
	)

	useAudioEngine(state, callbacks)
	const { onRiveStateChanged } = useRiveSync(riveRef, state)

	return (
		<View style={styles.container}>
			<View style={styles.characterArea}>
				<Rive
					ref={riveRef}
					resourceName='character'
					stateMachineName={STATE_MACHINE_NAME}
					autoplay
					style={styles.rive}
					fit={Fit.Contain}
					onStateChanged={onRiveStateChanged}
				/>
			</View>
			<View style={styles.stateIndicator}>
				<View style={[styles.dot, { backgroundColor: STATE_COLORS[state] }]} />
				<Text style={[styles.stateText, { color: STATE_COLORS[state] }]}>
					{state === 'IDLE' && 'Speak to begin...'}
					{state === 'LISTENING' && 'Listening...'}
					{state === 'TALKING' && 'Playing!'}
				</Text>
			</View>
		</View>
	)
}

export default function TalkingScreen() {
	return (
		<PermissionGate>
			<TalkingContent />
		</PermissionGate>
	)
}

const styles = StyleSheet.create({
	container: {
		flex: 1,
		backgroundColor: '#1a1a2e',
	},
	characterArea: {
		flex: 1,
		alignItems: 'center',
		justifyContent: 'center',
	},
	rive: {
		width: 350,
		height: 350,
	},
	stateIndicator: {
		flexDirection: 'row',
		alignItems: 'center',
		justifyContent: 'center',
		paddingBottom: 60,
		gap: 8,
	},
	dot: {
		width: 10,
		height: 10,
		borderRadius: 5,
	},
	stateText: {
		fontSize: 18,
		fontWeight: '600',
	},
})
