# NEXUS AI for Windows 10/11

Already set up? Double-click **Nexus.cmd** to start the desktop app. Run setup again if dependencies change.

## 1. Check prerequisites

Install any missing software, then open a new Command Prompt (CMD).

- [Python 3.11, 64-bit](https://www.python.org/downloads/release/python-3119/) with Python on PATH
- [Node.js](https://nodejs.org/) 22.12+ or 24 with npm
- [Ollama for Windows](https://ollama.com/download/windows)
- [Microsoft Edge WebView2 Evergreen Runtime](https://developer.microsoft.com/en-us/microsoft-edge/webview2/) for desktop mode

## 2. Open the project in CMD

Replace the example folder if you installed NEXUS elsewhere.

~~~cmd
cd /d "E:\NEXUS AI"
python --version
node --version
npm --version
ollama --version
~~~

If CMD cannot find npm or Ollama, try the default installation folders for this session and repeat the version checks.

~~~cmd
set "PATH=%PATH%;%APPDATA%\npm;%LOCALAPPDATA%\Programs\Ollama;C:\Program Files\nodejs"
~~~

## 3. Check Ollama

Open Ollama from the Start menu, then run the following command.

~~~cmd
ollama list
~~~

If qwen2.5:1.5b is already listed, the model is installed. If missing, the setup script will try to download it.

## 4. Install dependencies and build the app

Keep your internet connection active and run the setup script from the project folder.

~~~cmd
setup.cmd
~~~

This creates .venv if needed, installs Python and npm dependencies, builds the frontend and runs the model pull when Ollama is on PATH. Check the output for errors before continuing.

## 5. Test the model

~~~cmd
ollama run qwen2.5:1.5b
~~~

Type a short greeting. Once you receive a reply, enter /bye to return to CMD.

## 6. Launch NEXUS

~~~cmd
Nexus.cmd
~~~

The launcher uses the project's Python environment. In Settings, select **qwen2.5:1.5b** under **Ollama model**. Send a message on the Assistant page to verify chat.

For browser mode, close the desktop app and run the following command. Leave CMD open and visit [NEXUS in Edge](http://127.0.0.1:8765). This mode can help if WebView2 blocks microphone access or downloads.

~~~cmd
Nexus.cmd --browser
~~~

## Troubleshooting

- **Ollama offline** ? Run `ollama list`. If it cannot connect, open Ollama from Start or run `"%LOCALAPPDATA%\Programs\Ollama\ollama.exe" serve` in a separate CMD window. Leave that window open.
- **Port 11434 already in use** ? Check `ollama list` before starting another server. If the list works, use the existing server. If access is denied, check the NEXUS console for the connection error.
- **Missing model** ? Run `ollama pull qwen2.5:1.5b` and check `ollama list` again.
- **Missing Python module** ? Run `.venv\Scripts\python.exe -m pip install -r requirements.txt`, then launch with `Nexus.cmd`.
- **Blank screen** ? Run `npm install` followed by `npm run build`, then restart NEXUS.

## Features and privacy

Choose an installed local tag in Settings. The assistant sends up to twelve prior messages plus your prompt to Ollama. Model context limits apply. Avoid cloud model tags for private conversations. No subscription is required.

Live **Web** search is enabled by default in the composer (globe button) and Settings. It uses free, no-key public sources (official website resolution via domain/Wikidata/DuckDuckGo, Wikipedia in English/Hindi/Kannada, DuckDuckGo Instant Answer, Google News RSS, and Open-Meteo for weather) to ground answers with clickable source links under each reply. Typing `open <website>` or `go to <website>` resolves and opens its official page in your browser, and clicking any source pill opens it directly. Toggle **Web** off anytime for offline-only chat.

Real-time monitoring features include:
- **Live AI activity trace** — shows step-by-step lookup stages, elapsed timer, and tokens/sec for every reply.
- **Hands-free Live Voice Mode** — click **Live** in the header for continuous listen → think → speak conversation with voice activity detection and **Interrupt** (barge-in).
- **PC Monitor dashboard** — open **Monitor** in the sidebar for live CPU/RAM/disk/network sparkline charts, battery/uptime status, threshold alerts, top processes, and one-click **Ask AI about PC**.
- **Screen & Camera Vision** — inside **Monitor**, enable Screen Capture or Camera preview with manual or timed capture (5s/10s/30s). For image understanding, choose **Google Gemini API** (enter your own key in **Settings**, stored only in browser local storage) or install a local Ollama vision model (e.g. `llava` or `gemma3:4b`).
- **Multiple AI providers & model installer** — in **Settings**, install additional local Ollama models (`qwen2.5:3b`, `llama3.2:3b`, `gemma3:4b`, `moondream`, `deepseek-r1:1.5b`, or any custom tag) with one click, or switch between **Google Gemini**, **Groq**, **OpenAI**, and **OpenRouter**.
- **AI Themes** — switch between 25 themes (including **Nexus Cyan**, **Gemini Nebula**, **Emerald Matrix**, **Solar Amber**, **Crimson Pulse**, **Arctic Frost**, **Synthwave Neon**, **Royal Lavender**, **Sunset Coral**, **Deep Cobalt**, **Cyber Lime**, **Obsidian Mono**, **Deep Ocean**, **Mint Breeze**, **Royal Gold**, **Ruby Red**, **Midnight Indigo**, **Warm Peach**, **Electric Aqua**, **Ultra Violet**, **Bronze Copper**, **Forest Sage**, **Sky Horizon**, **Cherry Blossom**, and **Steel Slate**, each with Dark & Light modes) from **Settings** or the palette button in the top bar.
- **Local accounts & login** — create a local username/password account on first launch (passwords hashed with PBKDF2 in SQLite, session stored in an HTTP-only cookie) to keep conversations separated per user, and sign out anytime from the sidebar footer.

Click the mic to start and click again to send. Square cancels. Whisper periodically reprocesses the recording for previews, so slower CPUs may lag. Sessions run up to about 45 seconds. Optional wake listening runs on the Assistant page and restarts after silence. Turn it off before private conversations. Wake detection is experimental and can trigger erroneously. English wake phrase recognition works best with English or automatic recognition. Set NEXUS_WHISPER to a multilingual model size such as small for improved accuracy. Install compatible Windows SAPI voices for speech output. Hindi and Kannada quality depends on all three models and installed voices.

First use of speech and indexing requires Internet access to download models. MiniLM retrieval works best in English. PDF OCR and Word tables are unsupported. Upload files below 24 MB. Chat text and extracted chunks are stored unencrypted in `data/`. Removing an index leaves chat history intact. Preferences and optional cloud API keys are in browser `localStorage`. Only use on a trusted PC and never expose the loopback server to the network.

Desktop actions are limited to the displayed apps and manual screenshots. Type or speak “open Notepad” or another displayed app name. Model output cannot trigger desktop actions.

## System Architecture

NEXUS AI runs as a local desktop or browser application backed by a single-process Flask API on `127.0.0.1:8765`:

![NEXUS AI System Architecture & Flow](docs/architecture.png)

```mermaid
flowchart LR
    UI["React 19 + Tailwind UI (src.jsx, style.css)"] -->|HTTP + SSE + X-Nexus: 1| API["Flask Backend (app.py on 127.0.0.1:8765)"]
    Shell["Desktop Window (pywebview / Edge WebView2) or Browser"] --> UI

    API --> Auth["Auth & Storage (SQLite nexus.db, data/.secret)"]
    API --> RAG["Document RAG (PyMuPDF, python-docx, FastEmbed, FAISS)"]
    API --> Voice["Voice I/O (faster-whisper STT, pyttsx3 SAPI TTS)"]
    API --> Mon["System & Vision (psutil telemetry, pyautogui + Pillow JPEG)"]
    API --> Web["Parallel Web Lookup (Wikipedia, Wikidata P856, DDG, News, Weather)"]
    API --> LLM["AI Providers (Ollama :11434 or Gemini / Groq / OpenAI / OpenRouter)"]
```

### Layers & Files

- **Launcher & Dev Proxy**: [Nexus.cmd](Nexus.cmd) starts `.venv\Scripts\python.exe app.py` (desktop WebView2 window or `--browser` mode). [vite.config.mjs](vite.config.mjs) builds `src.jsx` into `dist/` and proxies `/api` to `127.0.0.1:8765` during `npm run dev`.
- **Frontend (`src.jsx`, `style.css`, `index.html`)**:
  - React 19 SPA with `AppBoundary` error boundary and `Root` authentication gate (`LoginPage` / `App`).
  - **Assistant**: streaming Markdown chat, instant Google-style overview card, live `ActivityTrace` stages/metrics, clickable `Official`/web source chips, and **Live Voice Mode** (VAD + barge-in).
  - **Monitor**: 2s `psutil` polling with SVG sparklines, process table, alerts, and explicit **Screen / Camera** frame capture.
  - **Settings / Library / Desktop**: 25 themes (Dark & Light + dynamic canvas `Orb`), Ollama model installer, cloud provider/key preferences in `localStorage`, document upload, and Windows app launcher.
- **Backend (`app.py`)**:
  - **Security**: `TRUSTED_HOSTS=["127.0.0.1"]`, `X-Nexus: 1` + same-origin check, strict CSP headers, PBKDF2 password hashing, HTTP-only session cookie, and per-user `Chat` isolation.
  - **Endpoints**: `/api/auth/*` (me, register, login, logout), `/api/chats*` & `/api/chat/<key>` (SSE streaming), `/api/models*` (list & pull), `/api/docs*` (FAISS index), `/api/monitor` & `/api/system`, `/api/screen*`, `/api/voice`, `/api/official`, `/api/open`, and `/api/open_url`.
- **Data Directory (`data/`)**: Stores `nexus.db` (users and per-user chats), `.secret` (Flask session key), and `*.npz` document chunk/vector indexes.

## How NEXUS AI Works

1. **Startup & Login**: Launching [Nexus.cmd](Nexus.cmd) starts Ollama if needed and serves the React app (`dist/`) from Flask on `127.0.0.1:8765` inside an Edge WebView2 desktop window (or `--browser`). The frontend checks `GET /api/auth/me` and shows the **Sign in / Create account** screen until a valid HTTP-only session cookie is active.
2. **Intent & Context Enrichment**: When you send a message (or speak in **Live** mode):
   - Local commands like `open Notepad` launch approved Windows apps via `/api/open`.
   - Navigation phrases (`open <website>`, `go to <website>`, `visit <website>`) resolve the official domain via `/api/official` and open it in your browser via `/api/open_url`.
   - If **Web** is enabled, `web_lookup_stream()` runs parallel lookups (Official Site, Wikipedia, DuckDuckGo Instant Answer, Google News RSS, and Open-Meteo weather) with a `3.2s` cap and 120s cache, streaming `step`, `sources`, and an instant Google-style `overview` card before generation begins.
   - If **Library** (paperclip) is enabled, FAISS searches indexed PDF/DOCX chunks (`all-MiniLM-L6-v2`).
   - If the question asks about PC health (or comes from **Monitor**), live `psutil` telemetry is attached; if a **Screen / Camera** frame is active, the JPEG frame is attached.
3. **Streaming AI Synthesis**: The backend sends the compact prompt + recent history to your chosen provider—local **Ollama** (`127.0.0.1:11434`, `num_ctx=2048`, `keep_alive=10m`) or cloud (**Gemini**, **Groq**, **OpenAI**, **OpenRouter** via `X-Api-Key`)—and streams tokens over SSE (`text/event-stream`), followed by `metrics` (`elapsed_ms`, `tok_per_sec`) and persistence in `nexus.db`.
4. **Live Voice & Monitoring**: In **Live** mode, the browser records mic audio with `AudioContext` level detection (VAD), transcribes via `faster-whisper` (`/api/transcribe`), speaks replies via Windows SAPI (`pyttsx3`), and supports instant **Interrupt** (barge-in). The **Monitor** tab polls `/api/monitor` every 2s for CPU/RAM/disk/network sparklines, battery, alerts, and top processes.

### End-to-End Flow Diagram

```mermaid
flowchart TD
    Start(["User Prompt / Voice / Screen"]) --> Auth{"Authenticated Session?"}
    Auth -->|No| Login["Login / Create Account (/api/auth/*)"]
    Login --> Start
    Auth -->|Yes| Cmd{"Desktop App or Website Command?"}
    Cmd -->|App| Launch["Launch Windows App (/api/open)"]
    Cmd -->|Website| Official["Resolve Official Site & Open (/api/official -> /api/open_url)"]
    Cmd -->|Chat Query| Enrich["Parallel Context Enrichment"]

    Enrich --> Web["Web Lookup (3.2s cap, 120s cache: Wikipedia, Wikidata, DDG, News, Weather)"]
    Enrich --> RAG["Library RAG (FAISS + FastEmbed)"]
    Enrich --> Tele["PC Telemetry (psutil snapshot)"]
    Enrich --> Vis["Vision Frame (Screen / Camera JPEG)"]

    Web --> Card["Stream SSE: step, sources, overview"]
    Web & RAG & Tele & Vis --> Prompt["Build Google-Style Overview Prompt"]
    Prompt --> Provider{"Selected Provider"}
    Provider -->|Local| Ollama["Ollama :11434"]
    Provider -->|Cloud| Cloud["Gemini / Groq / OpenAI / OpenRouter"]
    Ollama & Cloud --> Stream["Stream SSE tokens + metrics -> Save to SQLite"]
    Stream --> Speak{"Audio / Live Mode?"}
    Speak -->|Yes| TTS["Windows SAPI TTS (/api/voice) -> Loop back to Listen"]
    Speak -->|No| Done(["Done"])
```

## Tools & Tech Stack

| Layer | Tool / Library | Purpose |
| :--- | :--- | :--- |
| **Desktop Shell** | `pywebview` (Edge WebView2) | Native Windows desktop window wrapping `127.0.0.1:8765` |
| **Frontend UI** | React 19, Vite 7, Tailwind CSS 4 | Single-page UI, 25 Dark/Light themes, SVG sparklines, canvas `Orb` |
| **UI Components** | `lucide-react`, `react-markdown` | Icons and safe Markdown rendering |
| **Backend API** | Python 3.11, Flask 3.1+, Werkzeug | REST + SSE streaming server, CORS/Origin/CSP guard, PBKDF2 auth |
| **Database** | SQLite + SQLAlchemy 2+ | Local persistence for `users` and per-user `chats` (`data/nexus.db`) |
| **Local LLM** | Ollama (`127.0.0.1:11434`) | Offline chat, vision (`gemma3:4b`, `moondream`), and `/api/models/pull` |
| **Cloud LLMs** | Gemini, Groq, OpenAI, OpenRouter | Optional cloud chat & vision via user-supplied API keys (`localStorage`) |
| **Document RAG** | `fastembed`, `faiss-cpu`, `pymupdf`, `python-docx` | Local PDF/DOCX text extraction, MiniLM embeddings, vector search |
| **Voice I/O** | `faster-whisper`, `pyttsx3`, `pywin32` | Offline speech-to-text (STT) and Windows SAPI text-to-speech (TTS) |
| **PC & Vision Monitor** | `psutil`, `pyautogui`, `Pillow`, `requests` | Live CPU/RAM/disk/network/battery telemetry and JPEG screen capture |
| **Live Web Sources** | Wikipedia, Wikidata (`P856`), DuckDuckGo IA, Google News RSS, Open-Meteo | Free, no-key live facts, official websites, news headlines, and weather |

## Development

After frontend edits run npm run build and restart. Run .venv\\Scripts\\python.exe test_nexus.py for isolated API tests with a simulated Ollama stream.
