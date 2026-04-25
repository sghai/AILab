Project: URL Manager
```
src/
├── lib/
│   ├── db.ts          — SQLite connection + table init (singleton-safe for hot reload)
│   └── types.ts       — shared TypeScript types + category constants
├── app/
│   ├── globals.css    — all styles (same dark theme)
│   ├── layout.tsx     — root layout
│   ├── page.tsx       — entry point
│   └── api/urls/
│       ├── route.ts         — GET all, POST create
│       └── [id]/route.ts    — PUT update, DELETE
└── components/
    └── UrlManager.tsx — single client component (UI + state)
```
To Run:
```
cd url-manager
npm install
npm run dev        # → http://localhost:3000
```
