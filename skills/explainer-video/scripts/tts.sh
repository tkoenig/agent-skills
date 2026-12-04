#!/bin/zsh
# Generate narration clips for an explainer video with local Qwen3-TTS (mlx-audio).
# Usage: tts.sh <workdir> [--voice <name> | --preset <speaker>] [--lang English|German] [--redo N,N]
# Reads <workdir>/narration.json (array of strings, one per scene).
# Writes <workdir>/audio/cNN.wav, audio/narration.wav and durs.json.
# Existing clips are kept, so the script can be restarted; --redo regenerates listed clips.
set -euo pipefail

workdir=${1:?usage: tts.sh <workdir> [--voice name | --preset speaker] [--lang English] [--redo 1,4]}
shift
voice="" preset="Ryan" lang="English" redo=""
while (( $# )); do
  case $1 in
    --voice) voice=$2; shift 2 ;;
    --preset) preset=$2; shift 2 ;;
    --lang) lang=$2; shift 2 ;;
    --redo) redo=$2; shift 2 ;;
    *) echo "unknown option: $1" >&2; exit 2 ;;
  esac
done

voices_dir="$HOME/Library/Application Support/local-tts/voices"
cd "$workdir"
mkdir -p audio
count=$(python3 -c "import json;print(len(json.load(open('narration.json'))))")

for (( i=0; i<count; i++ )); do
  n=$(printf %02d $i)
  if [[ ",$redo," == *",$i,"* ]]; then /usr/bin/trash "audio/c$n.wav" 2>/dev/null || true; fi
  [[ -f audio/c$n.wav ]] && { echo "CLIP $n kept"; continue; }
  line=$(python3 -c "import json,sys;print(json.load(open('narration.json'))[int(sys.argv[1])])" $i)
  if [[ -n $voice ]]; then
    ref="$voices_dir/$voice"
    [[ -f $ref/ref.wav && -f $ref/ref.txt ]] || { echo "missing voice reference: $ref" >&2; exit 1; }
    mlx_audio.tts.generate --model mlx-community/Qwen3-TTS-12Hz-1.7B-Base-bf16 --lang_code "$lang" \
      --ref_audio "$ref/ref.wav" --ref_text "$(cat "$ref/ref.txt")" \
      --text "$line" --output_path audio --file_prefix c$n --audio_format wav --join_audio
  else
    mlx_audio.tts.generate --model mlx-community/Qwen3-TTS-12Hz-1.7B-CustomVoice-bf16 --lang_code "$lang" \
      --voice "$preset" --instruct "Clear, calm, friendly explainer narration" \
      --text "$line" --output_path audio --file_prefix c$n --audio_format wav --join_audio
  fi
  echo "CLIP $n done"
done

# Pad each clip (0.15 s lead-in, 1 s tail), normalise loudness, and join.
python3 - "$count" <<'PY'
import json, subprocess, sys
count = int(sys.argv[1])
durs = []
for i in range(count):
    src = f"audio/c{i:02d}.wav"
    length = float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", src]))
    durs.append(round(length + 1.15, 3))
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", src, "-af", "adelay=150|150,apad,loudnorm=I=-16:TP=-1.5",
                    "-t", str(durs[-1]), "-ar", "48000", "-ac", "2", f"audio/p{i:02d}.wav"], check=True)
json.dump(durs, open("durs.json", "w"))
open("audio/list.txt", "w").write("".join(f"file 'p{i:02d}.wav'\n" for i in range(count)))
print(f"narration {sum(durs):.1f}s")
PY
ffmpeg -y -loglevel error -f concat -safe 0 -i audio/list.txt -c:a pcm_s16le audio/narration.wav
echo AUDIO_DONE
