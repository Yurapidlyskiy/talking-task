import { useEffect, useState, type ReactNode } from 'react'
import { StyleSheet, Text, View, Linking, TouchableOpacity } from 'react-native'
import { Audio } from 'expo-av'

interface PermissionGateProps {
	children: ReactNode
}

export function PermissionGate({ children }: PermissionGateProps) {
	const [status, setStatus] = useState<'loading' | 'granted' | 'denied'>(
		'loading',
	)

	useEffect(() => {
		;(async () => {
			const { status: current } = await Audio.getPermissionsAsync()
			if (current === 'granted') {
				setStatus('granted')
				return
			}
			const { status: result } = await Audio.requestPermissionsAsync()
			setStatus(result === 'granted' ? 'granted' : 'denied')
		})()
	}, [])

	if (status === 'loading') return null

	if (status === 'granted') return <>{children}</>

	return (
		<View style={styles.container}>
			<Text style={styles.title}>Microphone access denied</Text>
			<Text style={styles.subtitle}>
				Open Settings and enable microphone access to use this app.
			</Text>
			<TouchableOpacity
				style={styles.button}
				onPress={() => Linking.openSettings()}
			>
				<Text style={styles.buttonText}>Open Settings</Text>
			</TouchableOpacity>
		</View>
	)
}

const styles = StyleSheet.create({
	container: {
		flex: 1,
		backgroundColor: '#1a1a2e',
		alignItems: 'center',
		justifyContent: 'center',
		padding: 32,
	},
	title: {
		color: '#fff',
		fontSize: 20,
		fontWeight: '700',
		marginBottom: 12,
		textAlign: 'center',
	},
	subtitle: {
		color: '#888',
		fontSize: 15,
		textAlign: 'center',
		lineHeight: 22,
		marginBottom: 32,
	},
	button: {
		backgroundColor: '#4ecca3',
		paddingHorizontal: 32,
		paddingVertical: 14,
		borderRadius: 12,
	},
	buttonText: {
		color: '#1a1a2e',
		fontSize: 16,
		fontWeight: '700',
	},
})
