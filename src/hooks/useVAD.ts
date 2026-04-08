import { useRef } from 'react'
import {
	VAD_THRESHOLD_OFFSET_DB,
	CALIBRATION_SAMPLES,
} from '../constants/audio'
import { log, warn } from '../utils/logger'

export function useVAD() {
	const thresholdRef = useRef<number | null>(null)
	const samplesRef = useRef<number[]>([])
	const meteringMissRef = useRef(0)

	const reset = () => {
		samplesRef.current = []
		meteringMissRef.current = 0
	}

	const processMetering = (
		metering: number | undefined,
		durationMillis: number,
	): 'calibrating' | 'voice' | 'silence' | 'fallback' => {
		if (metering !== undefined) {
			if (thresholdRef.current === null) {
				samplesRef.current.push(metering)
				if (samplesRef.current.length >= CALIBRATION_SAMPLES) {
					const ambient =
						samplesRef.current.reduce((a, b) => a + b, 0) /
						samplesRef.current.length
					thresholdRef.current = ambient + VAD_THRESHOLD_OFFSET_DB
					log(
						'[Audio] Calibrated — ambient:',
						ambient.toFixed(1),
						'threshold:',
						thresholdRef.current.toFixed(1),
					)
				}
				return 'calibrating'
			}
			return metering > thresholdRef.current ? 'voice' : 'silence'
		}

		meteringMissRef.current++
		if (meteringMissRef.current === 10) {
			warn('[Audio] Metering unavailable — using duration fallback')
		}
		if (meteringMissRef.current >= 10 && durationMillis > 500) {
			return 'fallback'
		}
		return 'silence'
	}

	const isAboveThreshold = (metering: number): boolean => {
		return thresholdRef.current !== null && metering > thresholdRef.current
	}

	return { thresholdRef, reset, processMetering, isAboveThreshold }
}
