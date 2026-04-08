import { useReducer, useCallback } from 'react'

export type AppState = 'IDLE' | 'LISTENING' | 'TALKING'

export type AppEvent =
	| { type: 'VOICE_DETECTED' }
	| { type: 'SILENCE_TIMEOUT' }
	| { type: 'PLAYBACK_FINISHED' }
	| { type: 'FORCE_IDLE' }

const TRANSITIONS: Record<
	AppState,
	Partial<Record<AppEvent['type'], AppState>>
> = {
	IDLE: { VOICE_DETECTED: 'LISTENING' },
	LISTENING: { SILENCE_TIMEOUT: 'TALKING', FORCE_IDLE: 'IDLE' },
	TALKING: { PLAYBACK_FINISHED: 'IDLE', FORCE_IDLE: 'IDLE' },
}

function reducer(state: AppState, event: AppEvent): AppState {
	return TRANSITIONS[state]?.[event.type] ?? state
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
