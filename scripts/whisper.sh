#!/bin/sh
# Starts Whisper on this Mac for the app's voice hearing (WHISPER_URL defaults to http://127.0.0.1:8178).
# Needs: brew install whisper-cpp ffmpeg, and the model file below.
MODEL="${WHISPER_MODEL:-$HOME/models/whisper/ggml-large-v3-turbo-q5_0.bin}"
if [ ! -f "$MODEL" ]; then
  echo "Whisper model not found at $MODEL. Set WHISPER_MODEL to its path." >&2
  exit 1
fi
exec whisper-server --host 127.0.0.1 --port "${WHISPER_PORT:-8178}" --convert -l en -m "$MODEL"
