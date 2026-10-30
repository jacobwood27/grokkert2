# Machine scouting — 2026-09-28

- Apple M2 (8 CPU cores, 10 GPU cores, Metal 4), 8 GB RAM, macOS 26.6.2
- Disk: ~20 GB free of 460 (96% used) -> stream frames straight into ffmpeg; never dump full-res PNG sequences
- ffmpeg 8.1 (Homebrew): libx264, h264_videotoolbox, aac, tmix, loudnorm, ebur128, afir, showspectrumpic. NO drawtext -> captions/titles drawn in-engine
- Node 23.7, npm; Python 3.11 with numpy, scipy, PIL, cv2, librosa, soundfile, torch 2.1.2 (+torchaudio), openai-whisper, numba, google-genai 1.8, pycairo
- Not installed: uv, faster-whisper, pyloudnorm, pedalboard, kokoro, edge-tts, sox, fluidsynth, skimage
- Apps: Blender.app (not on PATH), GarageBand.app, Google Chrome, Microsoft Edge
- Playwright: playwright-core 1.63 in tools/; cached browsers are build 1228, so pass CHROMIUM_PATH:
  ~/Library/Caches/ms-playwright/chromium_headless_shell-1228/chrome-headless-shell-mac-arm64/chrome-headless-shell
- Headless WebGL2: "ANGLE Metal Renderer: Apple M2"; EXT_color_buffer_float + OES_texture_float_linear; MAX_TEXTURE_SIZE 16384
  - GPU passes are cheap; canvas.toDataURL('image/jpeg') at 1080p ~600 ms -> use raw readPixels + binary transport instead
- Keys present (names only): FAL_KEY, ELEVENLABS_API_KEY, GEMINI_API_KEY
  - ElevenLabs: TTS ok (fake voice -> voice_not_found), SFX ok, STT (scribe) ok, voices list ok; user_read missing (can't see plan/credits)
  - Gemini: gemini-3.8-flash-tts, gemini-3.8-flash-lite-tts, lyria-3.5, lyria-3-pro-preview, lyria-3-clip-preview, gemini-3-pro-image, gemini-3.1-flash-image, veo-3.1*
  - fal pricing (2026-09-28): nano-banana-2 $0.08/img, nano-banana-pro $0.15/img, seedream v5 pro $0.0675, lyria-3.5 $0.10/gen, lyria3 $0.04, stable-audio-3 medium $0.048
