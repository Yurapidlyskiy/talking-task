import { Component, type ReactNode } from 'react'
import { StyleSheet, Text, View, TouchableOpacity } from 'react-native'
import { warn } from '../utils/logger'

interface Props {
	children: ReactNode
}

interface State {
	hasError: boolean
	error: Error | null
}

export class ErrorBoundary extends Component<Props, State> {
	state: State = { hasError: false, error: null }

	static getDerivedStateFromError(error: Error): State {
		return { hasError: true, error }
	}

	componentDidCatch(error: Error) {
		warn('[ErrorBoundary]', error)
	}

	private handleReset = () => {
		this.setState({ hasError: false, error: null })
	}

	render() {
		if (this.state.hasError) {
			return (
				<View style={styles.container}>
					<Text style={styles.emoji}>😿</Text>
					<Text style={styles.title}>Something went wrong</Text>
					<Text style={styles.detail}>
						{this.state.error?.message ?? 'Unknown error'}
					</Text>
					<TouchableOpacity style={styles.button} onPress={this.handleReset}>
						<Text style={styles.buttonText}>Try Again</Text>
					</TouchableOpacity>
				</View>
			)
		}
		return this.props.children
	}
}

const styles = StyleSheet.create({
	container: {
		flex: 1,
		backgroundColor: '#1a1a2e',
		alignItems: 'center',
		justifyContent: 'center',
		padding: 32,
	},
	emoji: { fontSize: 64, marginBottom: 16 },
	title: {
		color: '#fff',
		fontSize: 20,
		fontWeight: '700',
		marginBottom: 8,
	},
	detail: {
		color: '#888',
		fontSize: 14,
		textAlign: 'center',
		marginBottom: 24,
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
