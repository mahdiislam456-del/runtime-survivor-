# Runtime Survivor: The Sandboxed Algorithmic Gladiator Arena

Runtime Survivor is an interactive algorithm-learning game where players optimize code to meet algorithmic complexity targets, pass test cases, and defeat threats in a simulated arena. The repository includes the existing React/TypeScript browser application and a standalone Python/PySide6 desktop edition, alongside an Express server and optional Gemini-powered complexity critic.

## Authors and project information

- **Authors:** Mahdi Islam Chowdhury and Syed Arfat Mahi
- **Student IDs:** 241-115-150 and 241-115-140
- **Institution:** Metropolitan University
- **Department:** Computer Science and Engineering (CSE)
- **Year:** Third-year students
- **Project:** Third-Year CSE Project
- **Submission date:** November 2026

## Project overview

Players solve algorithm challenges by editing a solution in the in-game editor. The server runs submitted code against challenge test cases, and successful submissions can be assessed by an AI complexity critic before deployment in the arena.

### Key features

- Standalone Python desktop edition with a four-direction arena, six Python challenges, Minimax Auto-Pilot, EMP projectiles, and optional webcam gaze/blink controls.
- Six progressively challenging algorithm waves, with straight-line enemy movement and a Minimax Auto-Pilot for dodging.
- The arena keeps each enemy in its current lane and moves it horizontally. Python A* remains available as a route service and Wave 5 challenge; Wave 6 includes the Minimax challenge.
- Auto-Pilot uses a bounded Python Minimax lookahead to choose each next move against the closest threats.
- Enemy counts scale to two on Wave 2 and three on Wave 3 onward. Crossing the red line triggers the existing wave-specific duplication or reinforcement behavior; enemies continue straight without changing lanes.
- Wave 5 starts with two bosses and Wave 6 with three. Each boss crossing the red line creates another enemy continuously. Wave 5 enemies are large, while Wave 6 enemies are slightly larger. Their speed is reduced by 25% and still increases by 0.15× per active minute.
- Move the robot into an enemy's lane and click the arena or double-blink in Eye Control to fire an EMP projectile; a miss still consumes ammo. Each enemy shrinks with each hit and is destroyed after five hits, then a replacement appears even if it did not cross the red line; existing red-line duplication behavior remains unchanged. The shot counter starts at 200; a successful patch deployment reloads it and hits enemies at any position. Four-directional Auto-Pilot has a ten-minute allowance per wave and resets when a new wave is selected.
- Interactive HTML canvas arena with four-directional player movement, a red-line boundary, and live game status.
- A language picker with Python, JavaScript, C++, Java, C#, C, Rust, Go, Swift, Kotlin, TypeScript, PHP, Ruby, SQL, R, MATLAB, Scala, Haskell, Lua, Perl, Elixir, Clojure, Dart, F#, Julia, Assembly, Erlang, Groovy, Fortran, COBOL, Objective-C, Zig, and Nim.
- Sandbox execution for Python, JavaScript, C++, C, Java, TypeScript, Fortran, NASM x64 Assembly, Go, Rust, PHP, and Lua. The remaining languages are selectable in the editor but need their runtimes and language-specific adapters configured before execution.
- Server-side test execution and multi-size benchmarks.
- Optional Gemini 2.5 Flash complexity review, with feedback in the game terminal.
- Score tracking with an invisible per-challenge solve timer: solving faster earns a larger bonus, which decreases linearly to zero after five minutes. Difficulty settings and local survivor rankings.

### Collaborative contribution overview

The project is a collaborative effort by both listed authors. It includes the game interface and canvas arena, challenge and test-case content, the Express API and child-process execution flow, and the optional Gemini complexity-critic integration.

## Technology

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS
- **Backend:** Node.js, Express, TypeScript, and Python for pathfinding and Minimax decisions
- **Desktop edition:** Python 3.12+, PySide6, OpenCV, and MediaPipe
- **AI review:** Google GenAI SDK with Gemini 2.5 Flash (optional)
- **Code execution:** Python, Node.js, and a C++ compiler for the currently supported submission languages

## Getting started

### Run the Python desktop edition

Python 3.12 is recommended. From the repository root, install the desktop dependencies and start the app:

```powershell
python -m pip install -r python_app\requirements.txt
python python_app\main.py
```

Use the Eye Control toggle to start local webcam processing; the Face Landmarker model is downloaded and cached the first time it is enabled. Webcam frames are processed locally. The desktop edition runs Python challenge submissions as local child processes with a timeout, not in a security sandbox; only run code you trust.

For the same React frontend shown in the browser, use the Node.js setup below. The PySide6 desktop app is an optional native alternative and has a different interface.

### Requirements

- Node.js and npm
- Python 3 to run Python submissions
- Node.js to run JavaScript submissions
- GCC/G++ to run C and C++ submissions
- JDK 17+ to run Java submissions
- Fortran (`gfortran`) to run Fortran submissions
- NASM and GCC to run NASM x64 assembly submissions
- Go to run Go submissions
- Rust with the GNU toolchain and GCC available for linking
- PHP CLI to run PHP submissions
- Lua to run Lua submissions
- A Gemini API key to enable the optional complexity critic

The local runners use `CC`, `CXX`, `JAVAC`, `JAVA`, `FC`, `NASM`, `GO`, `RUSTC`, `PHP`, and `LUA` environment variables when set; otherwise they look for the matching compiler or runtime on `PATH`. On Windows, the server also checks standard Go, Rustup, PHP Winget, and Lua installation locations. TypeScript is transpiled server-side with the project's esbuild dependency. SQL, MATLAB, and Objective-C need separate execution models or platform-specific runtimes and are not enabled by these local adapters.

### Install and run

```bash
npm install
npm run dev
```

The development server serves the application and API on `127.0.0.1:3000` by default. To use browser-trusted HTTPS for local development, install [mkcert](https://github.com/FiloSottile/mkcert), then run these PowerShell commands from the project directory:

```powershell
mkcert -install
New-Item -ItemType Directory -Force local-certs
mkcert -key-file local-certs/localhost-key.pem -cert-file local-certs/localhost.pem localhost 127.0.0.1 ::1
$env:HTTPS_CERT_FILE = (Resolve-Path local-certs/localhost.pem).Path
$env:HTTPS_KEY_FILE = (Resolve-Path local-certs/localhost-key.pem).Path
npm run dev
```

Open `https://localhost:3000`. mkcert installs a local development CA in your Windows user trust store; only use it on a machine you control. The `local-certs/` directory is ignored by Git. Set both `HTTPS_CERT_FILE` and `HTTPS_KEY_FILE` to enable TLS; setting only one causes startup to fail. The server binds to loopback by default. Set `HOST` explicitly only if you need to expose it to another device, and use a certificate valid for that host.

Set `GEMINI_API_KEY` in a `.env.local` file or in the server environment to enable AI reviews. The key stays on the server and is not included in frontend code. Without it, code execution remains available, but the AI critic is disabled. Languages marked editor-only in the picker can be used to write code, but tests and benchmarks are not enabled for them yet. Install the compiler/interpreter listed above and ensure it is available on `PATH` to run the supported compiled languages.

### Build and type-check

```bash
npm run build
npm run lint
python -m unittest discover -s python
```

## API overview

- `GET /api/tasks` — list available challenges.
- `GET /api/task/:taskId` — retrieve a challenge.
- `POST /api/arena/path` — calculate batched arena routes with the Python A* implementation.
- `POST /api/arena/autopilot` — choose an Auto-Pilot move using Python Minimax threat lookahead.
- `POST /api/compile` — run a submission against challenge tests.
- `POST /api/benchmark` — compare execution times at different input sizes.
- `POST /api/compile-and-critic` — request an AI complexity review.

The complexity critic evaluates source code as text; it does not execute the model or prove complexity formally. HTTPS protects data in transit but does not sandbox submitted code. Code execution uses child processes and timeouts, and should not be treated as a hardened security boundary for running untrusted submissions or exposing the server to an untrusted network.

## Contributors

<a href="https://github.com/mahdiislam456-del/runtime-survivor-/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=mahdiislam456-del/runtime-survivor-" />
</a>
