import { Stack } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { ErrorBoundary } from '@/src/components/ErrorBoundary'

export default function RootLayout() {
	return (
		<ErrorBoundary>
			<Stack screenOptions={{ headerShown: false }} />
			<StatusBar hidden />
		</ErrorBoundary>
	)
}
