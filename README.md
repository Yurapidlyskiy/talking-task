# Talking Task

A Talking Tom-style React Native app. The character listens to your voice, records it, and plays it back with a chipmunk pitch shift — all hands-free, no buttons.

## How it works

1. App opens, character waits in idle state
2. User starts speaking — recording begins automatically when ambient noise threshold is exceeded
3. User stops speaking — after ~1 s of silence the recording is played back at a higher pitch
4. Playback finishes — character returns to idle and waits again

## Architecture decisions

**FSM-driven state machine.** The app uses a strict 3-state finite state machine (`IDLE` → `LISTENING` → `TALKING` → `IDLE`) with guarded transitions and an exhaustive switch. This prevents invalid state combinations and makes the flow predictable.

**Adaptive VAD (Voice Activity Detection).** Instead of a fixed dB threshold (which differs wildly between iOS and Android), the app calibrates against ambient noise for the first ~2 seconds, then sets the threshold dynamically as `ambient + offset`. This makes it reliable in both quiet rooms and noisy environments.

**Split audio hooks.** The audio engine is decomposed into `useRecorder`, `useVAD`, and `useChipmunkPlayer` — each with a single responsibility. `useAudioEngine` orchestrates them. This keeps each piece testable and under 60 lines.

**expo-av for recording & playback.** Chosen because it provides metering data during recording (needed for VAD) and pitch-shifted playback via the `rate` parameter — all without native module ejection. No external servers or services are used.

**Rive for character animation.** The character's visual state is synced to the FSM via boolean inputs (`Hear`, `Talk`) on the Rive state machine, giving immediate visual feedback without manual animation code.

**Permission gating.** Microphone permission is requested via the native system dialog on first launch. If denied, a minimal fallback screen offers a link to Settings.

## Run locally

```bash
npm install
npx expo run:ios      # iOS physical device
npx expo run:android  # Android physical device
```

## Build APK

```bash
cd android
./gradlew assembleRelease
# APK: android/app/build/outputs/apk/release/app-release.apk
```

## Tech stack

- **Expo SDK 54** + expo-router (file-based routing)
- **expo-av** — recording with metering, pitch-shifted playback
- **rive-react-native** — character animation
- **React Native 0.81** — iOS & Android
