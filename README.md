# Roblox Account Manager

A local desktop application for managing multiple Roblox accounts. Built with **Electron + React + TypeScript**.

> **Personal local use only.** No cloud servers, no external databases. All data stored locally and encrypted.

## Features

- **Account Management** — Add, remove, rename accounts with avatar display
- **Bulk Import** — Paste `username:password:cookie` lines to add multiple accounts at once
- **Session Management** — Securely store Roblox session cookies (encrypted via DPAPI)
- **Multi-Instance Launcher** — Launch multiple Roblox instances with different accounts
- **Process Detection** — Detect and manage running Roblox processes
- **Modern Dark UI** — Tailwind-powered sidebar layout with session status indicators
- **Plugin System** — Extensible architecture (placeholder)
- **FPS Unlocker** — Integration placeholder
- **Private Server Auto-Join** — Placeholder

## Tech Stack

| Layer    | Technology                     |
| -------- | ------------------------------ |
| Frontend | React, TailwindCSS, Lucide    |
| Backend  | Node.js, Electron IPC          |
| Storage  | SQLite (better-sqlite3)        |
| Security | Electron safeStorage (DPAPI)   |
| Build    | Vite, electron-builder         |

## Getting Started

```bash
# Install dependencies
npm install

# Run in development mode
npm run dev

# Build for production
npm run electron:build
```

## Folder Structure

```
├── electron/               # Electron main process
│   ├── main.ts             # App entry, window creation
│   ├── preload.ts          # Context bridge API
│   ├── ipc/                # IPC handler registration
│   │   ├── accountHandlers.ts
│   │   ├── launcherHandlers.ts
│   │   └── settingsHandlers.ts
│   ├── services/           # Business logic
│   │   ├── accountManager.ts
│   │   ├── sessionManager.ts
│   │   ├── robloxLauncher.ts
│   │   └── encryptedStorage.ts
│   └── utils/
│       ├── crypto.ts       # DPAPI / AES-256-GCM encryption
│       ├── logger.ts       # Safe logging (redacts secrets)
│       └── constants.ts
├── src/                    # React renderer
│   ├── main.tsx
│   ├── App.tsx
│   ├── index.css
│   ├── components/
│   │   ├── Layout.tsx
│   │   ├── TitleBar.tsx
│   │   ├── Sidebar.tsx
│   │   ├── AccountCard.tsx
│   │   ├── SessionStatus.tsx
│   │   ├── AddAccountModal.tsx
│   │   └── LaunchButton.tsx
│   ├── pages/
│   │   ├── Dashboard.tsx
│   │   ├── AccountDetails.tsx
│   │   └── Settings.tsx
│   ├── hooks/
│   │   ├── useAccounts.ts
│   │   └── useRobloxLauncher.ts
│   ├── types/
│   │   └── index.ts
│   └── utils/
│       └── ipc.ts
├── package.json
├── tsconfig.json
├── tsconfig.electron.json
├── vite.config.ts
├── tailwind.config.js
└── postcss.config.js
```

## Security

- Session cookies encrypted with **Windows DPAPI** via `safeStorage` (fallback: AES-256-GCM)
- **No passwords stored** — only session cookies provided by the user
- **No cookie dumping** — user must manually authenticate and paste cookies
- Logger **redacts** `.ROBLOSECURITY` tokens from all output
- Context isolation and sandbox enabled in Electron

## How It Works

1. **Add an account** with a friendly alias
2. **Log into Roblox** in your browser manually
3. **Copy your `.ROBLOSECURITY` cookie** from browser dev tools
4. **Paste the cookie** into the account's session input
5. **Launch Roblox** for that account — the app handles auth

For bulk imports, open the Add Account dialog and paste one account per line using `username:password:cookie`. The password field is accepted for compatibility but is not stored.

## License

For personal use only.
