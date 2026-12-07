# Voice reading: Claude turns what you say into lines (T-072)

Approved by the user on 2026-12-08 (approach A). Requirements: FR-01 (the text shows as it is heard), FR-02 (AI with a rules fallback), FR-03 (names matched to items), FR-09 (menu import). Browser support: NFR-11.

## Why
The user says voice is inaccurate. Two steps are weak:
1. **Hearing:** the browser's speech recognition stops at the first pause and mishears local names ("kopi", "Hainanese").
2. **Understanding:**
   - Counts are sent to Claude without asking it to correct misheard names.
   - Menu voice uses fixed word rules only.

The Claude API takes text and images, not audio. The Claude app does voice by turning speech into text first, then letting Claude read it. We do the same.

## Approaches
- **A. Browser speech recognition, then Claude corrects the text against the user's own names (chosen).** No new account; less than 1 cent per reading.
- **B. A paid speech-to-text service with a vocabulary list, then Claude.** Most accurate, but needs a new account and key, and the audio goes to another company. Deferred: the hearing step is kept separate so B can replace it later.
- **C. Speech-to-text on the device or our server (Whisper).** Slow on phones and heavy to run. Rejected.

## Design
1. **Listening (both screens).**
   - Tap the mic to start; it keeps listening until you tap **Stop**. The browser restarts the recognizer if it ends by itself.
   - The words appear live under the mic.
   - If the microphone is refused, a message says so and points to typing or pasting.
2. **Counting.**
   - The words go to Claude (`claude-opus-5-5`, effort `low`, structured JSON output).
   - Claude gets every stock item's name, unit and other names.
   - It must:
     - use a known name exactly when the words plausibly mean it, including mishearings ("copy powder" means Kopi Powder);
     - turn spoken numbers into numbers;
     - drop filler words, and keep only the last value when the speaker corrects themselves ("two, sorry, three cartons" gives 3);
     - return the words it based each line on (`heard`).
   - In the list, a corrected line shows `heard "copy powder"`.
   - If there is no key or Claude fails, the existing rules parser is used.
3. **Menu (Say it, and also Paste text).**
   - The same reading, but Claude returns dishes and their ingredients (amount and measure: g, kg, ml, L, each, unit).
   - Ingredient names use the known stock names when they match; dish names use the known menu names when they match.
   - If there is no key or Claude fails, the existing `parseMenuText` rules are used.
4. **Cost and caching.** Each reading is saved (`ai_readings`), so the same words are never paid for twice. This matches how catering PDFs are handled.
5. **Out of scope:**
   - a paid speech-to-text service (B);
   - recording the audio for playback;
   - changes to the review screens.

## Continuous testing (standing requirement)
- **Automated Hooks:** a hook should run every time the AI saves a change (PostToolUse on Write/Edit).
- **Continuous Testing:** that hook runs the build, the test suite and the type checker.
- **Autonomous Correction:** when a test fails, the AI sees the output straight away and fixes its own mistake, so the user always comes back to a passing state.

This project has no such hook configured yet, so the requirement is still outstanding. Until it is set up, every task runs the gate by hand: typecheck, lint, test, build.

## Addendum (2026-12-08): hearing with Whisper on the Mac

Approved by the user ("continue") after a phone test: the browser recognizer heard "Hainanese chicken rice" as "I need chicken rice". A local test on the Mac with whisper.cpp `large-v3-turbo` (q5_0) gave "Haiannese Chicken Rice", with "Kopi Powder" and "Teh Peng" correct when the names were given as hints. It took about 5 s for 8 s of speech.

1. **Recording.**
   - While listening, the phone also records the audio (`MediaRecorder`).
   - The browser recognizer still runs alongside, only to show live words.
   - If the two can't share the microphone, the preview is dropped but the recording carries on.
   - If recording isn't possible, listening works as before, with the recognizer only.
2. **Hearing.**
   - On Stop, the recording goes to the server (as a data URL, the same way PDFs go).
   - The server sends it to `whisper-server` at `WHISPER_URL` (default `http://127.0.0.1:8178`; an empty value turns Whisper off), with a hint: the stock names, their other names, the menu names and the catering names, up to 800 characters.
   - Silence markers such as `[BLANK_AUDIO]` are removed.
3. **Fallback.** If Whisper isn't running, fails or hears nothing, the recognizer's words are used.
4. **Swappable.** The hearing step is a `Transcriber` function, so a paid service can replace it by changing one setting.
5. **Running it.** `bun run whisper` starts `whisper-server` with the model from `WHISPER_MODEL` (default `~/models/whisper/ggml-large-v3-turbo-q5_0.bin`) and `--convert`, which uses ffmpeg for phone audio formats.
6. **Tests.** The e2e server sets `WHISPER_URL=""`, so tests never depend on Whisper.
