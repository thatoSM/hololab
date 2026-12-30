# HoloLab: notes for Claude

- Stack is locked: Node 22, Vite 8, React 19, @react-three/fiber v9 (v8 is for React 18; do not downgrade), three.js, TypeScript strict.
- Free services only. Never add paid APIs. No cameras, no tracking of individuals.
- One PR per roadmap item; merge only when CI (lint, typecheck, test, build) is green.
- Verify API endpoints and rate limits against current docs before coding against them.
- Data accuracy is a feature: every live object carries its data age and an estimated error.
- User is based in Sebokeng, South Africa (about -26.59, 27.84).
- Deploy target: Cloudflare Workers with static assets (see wrangler.toml, worker/index.ts, README).
