import { Platform } from 'react-native'

export const VAD_THRESHOLD_OFFSET_DB = Platform.OS === 'android' ? 15 : 10

export const CALIBRATION_SAMPLES = 20

export const SILENCE_TIMEOUT_MS = 1000

export const METERING_INTERVAL_MS = 100

export const CHIPMUNK_PLAYBACK_RATE = 1.6
