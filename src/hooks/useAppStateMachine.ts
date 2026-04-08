import { useReducer, useCallback } from 'react'

export const AppStates = {
	IDLE: 'IDLE',
	LISTENING: 'LISTENING',
	TALKING: 'TALKING',
} as const

export type AppState = (typeof AppStates)[keyof typeof AppStates]

export type AppEvent =
	| { type: 'VOICE_DETECTED' }
	| { type: 'SILENCE_TIMEOUT' }
	| { type: 'PLAYBACK_FINISHED' }
	| { type: 'FORCE_IDLE' }

function assertNever(x: never): never {
	throw new Error(`Unexpected state: ${x}`)
}

function reducer(state: AppState, event: AppEvent): AppState {
	switch (state) {
		case AppStates.IDLE:
			return event.type === 'VOICE_DETECTED' ? AppStates.LISTENING : state
		case AppStates.LISTENING:
			if (event.type === 'SILENCE_TIMEOUT') return AppStates.TALKING
			if (event.type === 'FORCE_IDLE') return AppStates.IDLE
			return state
		case AppStates.TALKING:
			if (event.type === 'PLAYBACK_FINISHED') return AppStates.IDLE
			if (event.type === 'FORCE_IDLE') return AppStates.IDLE
			return state
		default:
			return assertNever(state)
	}
}

export function useAppStateMachine() {
	const [state, dispatch] = useReducer(reducer, 'IDLE')

	const voiceDetected = useCallback(
		() => dispatch({ type: 'VOICE_DETECTED' }),
		[],
	)
	const silenceTimeout = useCallback(
		() => dispatch({ type: 'SILENCE_TIMEOUT' }),
		[],
	)
	const playbackFinished = useCallback(
		() => dispatch({ type: 'PLAYBACK_FINISHED' }),
		[],
	)
	const forceIdle = useCallback(() => dispatch({ type: 'FORCE_IDLE' }), [])

	return { state, voiceDetected, silenceTimeout, playbackFinished, forceIdle }
}
