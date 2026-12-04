---
name: explainer-video
description: Make short narrated explainer videos on macOS from a GitHub issue, PR, document or notes. Local Qwen3-TTS narration (preset voice or the user's cloned voice, English or German), HTML scenes rendered with headless Chrome and ffmpeg. Use when asked for an explainer, walkthrough or narrated summary video.
compatibility: macOS on Apple silicon with Google Chrome, ffmpeg, Node, Python 3 and mlx-audio (mise pypi:mlx-audio). Models download from Hugging Face on first use (~4.5 GB each).
---

# Explainer video

The `/explainer` prompt owns the content rules (length, scenes, language). This skill owns the mechanics.

## Rules

- Run TTS, model downloads and renders as `process` background jobs, never in the foreground. Watch for `CLIP 00 done`, `AUDIO_DONE` and `RENDER_DONE`.
- Check sizes before downloading a model; tell the user what will download.
- Work in a new directory such as `/tmp/explainer-<slug>/`. Keep everything there until the user says where it goes.
- Open results with `qlmanage -p <file>` (as a background process), not `open`.
- Never upload or post a video unless asked. For GitHub, load the `github` skill and use `gh issue|pr comment --attach`.
- Voice references are personal data. They live in `~/Library/Application Support/local-tts/voices/<name>/` (`ref.wav`, `ref.txt`) and never go into a repository or upload.

## Steps

1. **Script.** Write `<workdir>/narration.json`: a JSON array of strings, one per scene. Spell out what TTS reads badly: issue numbers as words ("eight forty-seven"), and names that the model mispronounces (`imgix` → "image-ix").
2. **Scenes.** Copy `assets/scenes.html` to `<workdir>/scenes.html`. Write one `<section class="scene">` per narration string, in the same order. Slide text is shorter than the narration. Use `data-at` to reveal items as they are spoken.
3. **Narration.** Start in the background:
   - Preset voice: `scripts/tts.sh <workdir> --preset Ryan`
   - Cloned voice: `scripts/tts.sh <workdir> --voice tom-en`
   - German: add `--lang German`.
   Clips already present are kept. Regenerate specific clips with `--redo 1,4`.
4. **Check clips.** Transcribe the clips with `transcribe_file` (in parallel through `codemode`) and compare them with the script. Speech-to-text also makes errors: report the differences that change the meaning (numbers, "can" vs "can't", missing words) and let the user listen, rather than regenerating on every mismatch.
5. **Stills.** `node scripts/render.mjs <workdir> --stills`, then read `stills/sheet.png`. Fix overflow and overlap before the full render.
6. **Render.** `node scripts/render.mjs <workdir>` in the background. Output: `<workdir>/explainer.mp4`. Check it with `ffprobe` (1920×1080, audio stream, expected duration), then open it with `qlmanage -p`.

## Voices

- Preset voices (CustomVoice model): `Ryan` works well for English narration.
- Cloned voice (Base model): needs a 15–30 s reference clip with its exact transcript.
  - Record: `ffmpeg -f avfoundation -i ":<microphone name>" -t 30 -ac 1 -ar 24000 ref-raw.wav` (list microphones with `ffmpeg -f avfoundation -list_devices true -i ""`). The user runs this in their own terminal.
  - Trim leading and trailing silence (`silencedetect`), transcribe with `transcribe_file`, and correct the transcript to the words actually spoken.
  - For German narration, record a German reference (`<name>-de`). A cloned English reference also works across languages but keeps an English accent.
- The scripts use the `bf16` models. 8-bit variants are about half the size if disk or download time matters.
