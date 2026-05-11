# @launchdarkly/setup

A terminal-native wizard that connects any project to LaunchDarkly in a single command — no browser required after authentication.

```bash
npx @launchdarkly/setup
```

It detects your framework, installs the right SDK, injects initialization code into your entry point, creates a sample feature flag, and confirms the SDK is connected — all without leaving the terminal.

---

## Why this exists

84% of new LaunchDarkly accounts reach the SDK setup page. ~10% successfully connect an SDK. The gap is context-switching friction: open the web UI, read instructions, copy a snippet, find the right file, paste it, run the app, switch back to verify. At any step the tab gets closed.

This wizard eliminates those context switches. It works like `create-next-app`, `prisma init`, or `stripe projects` — detect, install, inject, confirm.

---

## What it does

The wizard walks through seven steps in sequence:

1. **Authenticate** — reads `LD_API_TOKEN` env var, or prompts for an API token and optionally saves it to `~/.config/launchdarkly/credentials`
2. **Select project & environment** — lists your existing LD projects/environments, or creates new ones; retrieves the SDK key
3. **Detect your stack** — inspects the working directory for framework fingerprints (see [Supported stacks](#supported-stacks))
4. **Install the SDK** — runs the appropriate package manager command with your confirmation
5. **Inject init code** — inserts SDK initialization into your entry point file, shows a diff preview, and asks for confirmation before writing
6. **Create a feature flag** — creates a boolean flag in your project with a name and key you choose
7. **Verify connection** — asks how to run your app (uses a local `claude` CLI to suggest the command if available), prompts you to start it, then polls for a live SDK connection

---

## Flow diagram

```
npx @launchdarkly/setup
         │
         ▼
┌─────────────────────┐
│  1. Authenticate    │  LD_API_TOKEN env var, or interactive prompt
│                     │  → saved to ~/.config/launchdarkly/credentials
└────────┬────────────┘
         │
         ▼
┌─────────────────────┐
│  2. Project &       │  Select existing project + environment
│     Environment     │  — or create new ones
│                     │  → SDK key retrieved
└────────┬────────────┘
         │
         ▼
┌─────────────────────┐     ┌─────────────────────────┐
│  3. Detect stack    │────▶│ Auto-detected?  No       │
│                     │     │ → Manual SDK picker       │
│  React / Next.js /  │     │   or skip (docs link)    │
│  Node / Python /    │     └──────────────┬──────────┘
│  Go / Java          │                    │
└────────┬────────────┘                    │
         │ Yes                             │
         ▼                                 ▼
┌─────────────────────────────────────────────────────┐
│  4. Install SDK                                     │
│     npm install / pip install / go get / etc.       │
│     (with confirmation; Java shows snippet only)    │
└────────┬────────────────────────────────────────────┘
         │
         ▼
┌─────────────────────────────────────────────────────┐
│  5. Inject init code                                │
│     • Finds entry point (or asks you to specify)    │
│     • Shows colored diff preview                    │
│     • Writes on confirmation                        │
│     • Updates .env.example with placeholder         │
└────────┬────────────────────────────────────────────┘
         │
         ▼
┌─────────────────────────────────────────────────────┐
│  6. Create feature flag                             │
│     Boolean flag, name + key you choose             │
│     Shows eval snippet for your SDK                 │
└────────┬────────────────────────────────────────────┘
         │
         ▼
┌─────────────────────────────────────────────────────┐
│  7. Verify SDK connection                           │
│     • LLM detects run command (or you enter it)     │
│     • You start your app in another terminal        │
│     • Wizard polls every 3s (2 min timeout)         │
└────────┬────────────────────────────────────────────┘
         │
         ▼
  ✓ SDK connected!
  Flag dashboard: https://app.launchdarkly.com/...
```

---

## Supported stacks

| Detected by                           | Framework | SDK installed                                   |
| ------------------------------------- | --------- | ----------------------------------------------- |
| `package.json` + `next` dep           | Next.js   | `@launchdarkly/node-server-sdk`                 |
| `package.json` + `react` dep          | React     | `@launchdarkly/react-client-sdk`                |
| `package.json` (other)                | Node.js   | `@launchdarkly/node-server-sdk`                 |
| `requirements.txt` / `pyproject.toml` | Python    | `launchdarkly-server-sdk`                       |
| `go.mod`                              | Go        | `github.com/launchdarkly/go-server-sdk/v7`      |
| `pom.xml` / `build.gradle`            | Java      | `com.launchdarkly:launchdarkly-java-server-sdk` |

Detection priority: Python → Go → Java → Node ecosystem. Non-JS files take precedence over `package.json`.

Projects that don't match any fingerprint get a manual SDK picker and a link to https://docs.launchdarkly.com/sdk.

---

## Authentication

The wizard checks for a token in this order:

1. `LD_API_TOKEN` environment variable
2. `~/.config/launchdarkly/credentials` (saved from a previous run)
3. Interactive prompt (offers to save on success)

You need a token with **Admin** or **Writer** permissions. Create one at:
https://app.launchdarkly.com/settings/authorization

```bash
# Skip the prompt entirely
export LD_API_TOKEN=api-...
npx @launchdarkly/setup
```

---

## Development

### Prerequisites

- Node.js >= 18
- npm

### Setup

```bash
git clone https://github.com/launchdarkly/moonshots-xxiii-quickstart-wizard
cd moonshots-xxiii-quickstart-wizard
npm install
```

### Run locally (no build step)

```bash
npm run dev
```

Uses `tsx` to execute `bin.ts` directly. Changes to source files are picked up immediately on the next run.

### Build

```bash
npm run build        # compile TypeScript → dist/ via tsup, chmod +x dist/bin.js
npm run build:watch  # rebuild on file changes
npm run clean        # delete dist/
```

Run the compiled output directly:

```bash
node dist/bin.js
```

### Test

```bash
npm test             # vitest single run (shows pass/fail summary)
npm run test:watch   # re-runs on file save (interactive)
```

Tests cover:

| File                                | What's tested                                                                                            |
| ----------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `src/__tests__/detect.test.ts`      | Framework detection for all stacks, entry point discovery, package manager detection, detection priority |
| `src/__tests__/sdks.test.ts`        | SDK lookups, package names, install commands, init/eval snippet content                                  |
| `src/__tests__/api.test.ts`         | `LDApiClient` response mapping, error handling, request body shape, auth header                          |
| `src/__tests__/credentials.test.ts` | Token store/load/clear, env var precedence, persistence across module reloads                            |

### Lint & format

```bash
npm run lint         # ESLint — report errors and warnings
npm run lint:fix     # ESLint — auto-fix what it can
npm run format       # Prettier — reformat all files in place
npm run format:check # Prettier — check formatting without writing (used in CI)
npm run typecheck    # tsc --noEmit — type errors only, no output files
```

### All checks at once

```bash
npm run typecheck && npm run lint && npm run format:check && npm test
```

---

## Project structure

```
bin.ts                          # Binary entry point (shebang injected by tsup)
src/
  index.ts                      # Wizard orchestrator — calls steps in order
  api.ts                        # LDApiClient wrapping native fetch
  detect.ts                     # Framework detection from filesystem fingerprints
  sdks.ts                       # SDK definitions: packages, install cmds, code snippets
  credentials.ts                # Token persistence (~/.config/launchdarkly/credentials.json)
  steps/
    authenticate.ts             # Step 1 — API token auth
    select-project.ts           # Step 2 — project + environment selection/creation
    install-sdk.ts              # Step 4 — package install via execa
    inject-sdk.ts               # Step 5 — code injection with diff preview
    create-flag.ts              # Step 6 — boolean flag creation
    detect-run-cmd.ts           # Step 7a — LLM-assisted run command detection
    verify-connection.ts        # Step 7b — poll for live SDK connection
  __tests__/
    detect.test.ts
    sdks.test.ts
    api.test.ts
    credentials.test.ts
```

---

## Publishing

### Prerequisites

- An npm account that is a member of the **`@launchdarkly`** npm organization
- npm 2FA configured (required for publishing to the `@launchdarkly` scope)

### Steps

```bash
npm login                # authenticate with npm registry
npm pack --dry-run       # verify only dist/, package.json, README.md are included
npm publish              # runs npm run build automatically via prepublishOnly, then publishes
```

The package is pre-configured as a public scoped package (`"publishConfig": { "access": "public" }`), so no extra flags are needed.

### How `npx @launchdarkly/setup` works

When a user runs `npx @launchdarkly/setup`:

1. npm downloads the `@launchdarkly/setup` package
2. npm finds the `bin` entry: `"setup": "./dist/bin.js"`
3. `dist/bin.js` is executed directly — no install step needed for the end user

### Versioning

Follow semver. Use the npm version commands to bump and tag automatically:

```bash
npm version patch   # bug fix:     0.1.0 → 0.1.1
npm version minor   # new feature: 0.1.0 → 0.2.0
npm version major   # breaking:    0.1.0 → 1.0.0
npm publish         # build + publish (prepublishOnly handles the build)
```

---

## TODOs & known limitations

### Blocking for a production release

- [ ] **Verify `/internal/usage/sdk-active` endpoint** — the SDK connection polling step uses this internal LD endpoint. Confirm the exact path, query parameters, and auth requirements with the LD API team before release. It may need to be replaced with a public endpoint or a different detection strategy.
- [ ] **`@launchdarkly` npm org access** — coordinate with DevRel or the platform team to get publishing rights to the `@launchdarkly` npm org. Alternatively, publish under `@launchdarkly-labs/setup` for an initial release and rename later.
- [ ] **Discoverability** — the command needs to be surfaced somewhere users will actually see it (LD SDK setup page, docs quickstart pages, welcome email). The tool has no value if nobody knows to run it. Coordinate with DevRel/Docs before launch.

### v1 scope gaps

- [ ] **Java entry point detection** — `src/detect.ts` returns an empty `entryPoints` array for Java projects. Needs a recursive search for files containing `public static void main`.
- [ ] **Unsupported SDKs** — Ruby, .NET, iOS, Android, PHP, Rust, and others fall back to a manual docs link. Track unsupported-stack rates after launch to prioritize v2 additions.
- [ ] **React env var naming** — the React SDK uses `REACT_APP_LD_CLIENT_SIDE_ID` which is Create React App convention. Vite projects use `VITE_` prefix and Next.js uses `NEXT_PUBLIC_`. The inject step should detect which convention applies.
- [ ] **Next.js client-side SDK** — the wizard installs the server SDK for Next.js. Projects using the App Router with client components may want `@launchdarkly/react-client-sdk` instead. Consider detecting App Router vs Pages Router.

### UX improvements

- [ ] **LLM run-command detection** — currently shells out to a local `claude` CLI. This requires the user to have Claude Code installed. Consider using a lightweight heuristic fallback (inspect `package.json` scripts, `Makefile`, `Procfile`) before reaching for the LLM.
- [ ] **File injection for complex projects** — the entry point injector prepends to the file. For some frameworks this is wrong (e.g. Next.js `_app.tsx` needs the provider wrapping JSX, not a top-level import). Consider framework-specific injection strategies.
- [ ] **Windows support** — `chmod +x` in the build script and shell-style `2>/dev/null` in `detect-run-cmd.ts` are Unix-only. Test and fix for Windows/PowerShell users.
- [ ] **Connection verification timeout UX** — the 2-minute polling timeout drops to a plain warning. Consider providing a `--no-verify` flag for users who want to skip this step entirely.

### Infrastructure

- [ ] **CI pipeline** — add a GitHub Actions workflow that runs `typecheck`, `lint`, `format:check`, and `test` on every PR.
- [ ] **Automated publishing** — wire `npm publish` into the CI pipeline triggered by a version tag (`v*`), so releases don't require manual steps.
- [ ] **Telemetry / instrumentation** — the PRD calls for tracking wizard completion rate by step, framework detection accuracy, and time-to-connect. None of this is implemented yet. Needs a decision on the telemetry backend and opt-out mechanism before launch.
