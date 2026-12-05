# Fieldnote

Fieldnote is a guided diagnostic frontend for water purifiers, computer
hardware, and vehicles. It sends each conversation to the LangGraph backend
using a unique session ID so checkpointed conversation memory is isolated.

## Run locally

```sh
npm install
npm run dev
```

By default, the app calls the backend at `http://127.0.0.1:8000`. To use another
backend, set `VITE_API_BASE_URL` before starting or building the app. See
[`.env.example`](./.env.example).

## Deploy to Vercel

Import this repository into Vercel as a Vite project. Vercel detects the
standard Vite build settings (`npm run build`, output directory `dist`).

Add `VITE_API_BASE_URL` in the Vercel project's environment variables and set
it to the public HTTPS origin of the deployed FastAPI backend, for example
`https://api.example.com`. Set it for each Vercel environment you use and
redeploy after changing it. The backend must allow requests from the deployed
frontend origin.

Do not put backend API keys or other secrets in `VITE_*` variables; Vite embeds
those values in the public frontend bundle.

## Diagnostic sessions

A new UUID is generated in the browser each time the app loads. The same UUID
is sent as the backend's `uuid` field for every turn in that session, which
keeps LangGraph checkpoint memory separate between page loads and users. Use
**New session** in the header to generate another UUID and clear the current
conversation. The button is disabled while a response is streaming.

Unique IDs prevent users from sharing a LangGraph thread, but the backend
currently uses `InMemorySaver`: checkpoints are process-local and are lost when
that backend process restarts. If the backend is scaled across multiple
instances, use a shared persistent checkpointer so requests for one thread
reach the same conversation history.

## Checks

```sh
npm run lint
npm run build
```
