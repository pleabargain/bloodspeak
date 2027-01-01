# Speak & Shine

Speak & Shine is a small WebAssembly app for Toastmasters contest evaluation. It uses the judging criteria from the Toastmasters International Judge's Guide and Ballot for four contests:

- International Speech Contest
- Evaluation Contest
- Table Topics Contest
- Humorous Speech Contest

You enter the speaker and the evaluator. You set the points for each criterion and add comments. The app builds a plain-text evaluation. You can copy the text, share it on WhatsApp, or share it by email. A font size control (A- / A+) changes the text size. The draft is saved in the browser on the device.

## How it works

- `speak_and_shine.blood` holds the criteria, the band labels, the score totals, and the report builder. It compiles to `web/contest.wasm`.
- `web/` is the front end: HTML, CSS, and JavaScript. The page calls the WebAssembly module with `b_request`.
- The rules run in the WebAssembly module. The page only shows the form and the result.

## Build

```sh
blood check
blood test --engine vm
blood lint
blood build speak_and_shine.root -o web/contest.wasm --cdylib --target wasm32-unknown-unknown
```

The WebAssembly build needs a Clang with the `wasm32` target and `wasm-ld`. Set `BLOOD_CC` and `BLOOD_WASM_LD` if they are not on `PATH`.

## Run locally

```sh
python3 -m http.server 3000 --directory web
```

Then open `http://localhost:3000`.

## Hosting

GitHub Pages serves the `web/` folder through `.github/workflows/pages.yml`. The workflow installs Blood and Clang, builds `web/contest.wasm` from `speak_and_shine.blood`, and deploys the folder.
