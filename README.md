<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/77eed6d8-480a-4821-a286-87a47a1533c8

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`

## AI Complexity Critic

The server exposes `POST /api/compile-and-critic` and uses Gemini 2.5 Flash to review a submitted solution's algorithmic complexity against the selected challenge target. The API key is read by the server only; it is never sent to the browser. The game invokes the critic after sandbox tests pass and reports the complexity, efficiency score, and feedback in the terminal. An `Inefficient` audit blocks deployment; if the critic is unavailable, the terminal reports that condition and retains sandbox-only verification.

The critic analyzes source code as text and does not execute model-generated code. Configure `GEMINI_API_KEY` in `.env.local` or the server environment to enable it.

## Contributors

<a href="https://github.com/mahdiislam456-del/runtime-survivor-/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=mahdiislam456-del/runtime-survivor-" />
</a>

