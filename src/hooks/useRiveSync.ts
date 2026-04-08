import { useEffect, useCallback } from 'react'
import type { RiveRef } from 'rive-react-native'
import type { AppState } from './useAppStateMachine'
import { log } from '../utils/logger'

export const STATE_MACHINE_NAME = 'State Machine 1'

const INPUTS = {
	hear: 'Hear',
	talk: 'Talk',
} as const

export function useRiveSync(
	riveRef: React.RefObject<RiveRef | null>,
	state: AppState,
) {
	useEffect(() => {
		const rive = riveRef.current
		if (!rive) return

		switch (state) {
			case 'IDLE':
				rive.setInputState(STATE_MACHINE_NAME, INPUTS.hear, false)
				rive.setInputState(STATE_MACHINE_NAME, INPUTS.talk, false)
				break
			case 'LISTENING':
				rive.setInputState(STATE_MACHINE_NAME, INPUTS.hear, true)
				rive.setInputState(STATE_MACHINE_NAME, INPUTS.talk, false)
				break
			case 'TALKING':
				rive.setInputState(STATE_MACHINE_NAME, INPUTS.hear, false)
				rive.setInputState(STATE_MACHINE_NAME, INPUTS.talk, true)
				break
		}
	}, [state, riveRef])

	const onRiveStateChanged = useCallback(
		(stateMachineName: string, stateName: string) => {
			log(`[Rive] State changed: ${stateMachineName} → ${stateName}`)
		},
		[],
	)

	return { onRiveStateChanged, stateMachineName: STATE_MACHINE_NAME }
}
