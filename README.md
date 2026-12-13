# HoloLab

Immersive 3D learning platform (web). Current focus: **Earth Watch**, a live 3D globe with satellites, flights and earthquakes, plus the exploded-view satellite inspector.

## Stack
Node 22, Vite 8, React 19, three.js, react-three-fiber v9 (needs React 19), drei, TypeScript.

## Develop
```
npm ci
npm run dev        # local dev server
npm run lint && npm run typecheck && npm test && npm run build
```

## Deploy (Cloudflare Pages, free)
1. Cloudflare dashboard > Workers & Pages > Create > Pages > Connect to Git > pick this repo.
2. Build command `npm run build`, output directory `dist`, env var `NODE_VERSION=22`.

## Accuracy log
_Filled in by the accuracy-check item._
