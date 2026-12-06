# Chikankari Discovery · Web AR Prototype

Interactive Web AR prototype combining Lucknow Chikankari textile heritage learning with 3D head-pose gesture controls, audio-narrated explanations, and live upper-chest virtual try-on.

## Run Locally

No build step or `npm install` is required. Start any static HTTP server from this directory:

```bash
python3 -m http.server 8000
```

Open **http://localhost:8000** in Chrome, Edge, or Safari (camera access works on `localhost` and HTTPS).

### Testing on Mobile Over Local Network
Mobile browsers require HTTPS for `getUserMedia` on non-localhost origins. Expose port `8000` over HTTPS with a tunnel (e.g. `cloudflared tunnel --url http://localhost:8000` or `ngrok http 8000`).

## Updating Quiz Content & Narration Audio

1. **Questions & Captions**: Edit `QUIZ_DATA` in `src/quizData.js` (`question`, `optionA`, `optionB`, `correctSide`, `culturalNote`, and `audioSrc`).
2. **Narration Audio Clips**: Replace `assets/audio/q1.m4a` through `assets/audio/q5.m4a` with updated `.m4a` / `.mp3` voiceover recordings, or regenerate on macOS using Indian-English TTS:
   ```bash
   say -v Rishi -r 168 -o /tmp/q1.aiff "Your updated explanation text."
   afconvert -f m4af -d aac /tmp/q1.aiff assets/audio/q1.m4a
   ```
3. **Default Embroidery Motif**: Replace `assets/default-motif.jpg` (or upload any PNG/JPG at runtime using **Upload Motif**).

## Redeploying (GitHub & Vercel)

- Push updates to `main`:
  ```bash
  git add .
  git commit -m "Update Chikankari Discovery"
  git push origin main
  ```
- If Vercel is connected to this GitHub repository, pushing to `main` automatically triggers a fresh production deployment. You can also deploy manually with `npx vercel --prod`.

## Module Architecture (Lens Studio 5.x Port-Ready)

| File | Responsibility |
| :--- | :--- |
| `src/quizData.js` | `QUIZ_DATA`, audio asset paths, and `STITCH_GUIDES` |
| `src/gestureEngine.js` | `GestureEngine`: 3D matrix Roll/Pitch extraction, One-Euro smoothing, sticky-latch hysteresis, pitch nod + adaptive blink confirmation |
| `src/audioNarrator.js` | `AudioNarrator`: Pre-recorded M4A playback, autoplay unlock, replay/mute controls, and `speechSynthesis` fallback |
| `src/chestTryOnController.js` | `ChestTryOnController`: Pose shoulder/hip tracking (`11`/`12`/`23`/`24`), safe-area bounds clamping, drag/pinch/scale/rotate overrides, edge-aware black-BG removal |
| `src/snapCaptureService.js` | `SnapCaptureService`: `1080×1920` compositing, optional heritage stamp, PNG download / Web Share |
| `src/app.js` | App state machine (`INTRO → ONBOARDING → QUIZ → FEEDBACK → TRYON → REVIEW`), MediaPipe `GPU → CPU` fallback |
