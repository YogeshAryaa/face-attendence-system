# Deploy the frontend to Vercel

This repository contains the Vite frontend. The backend is deployed separately to Render.

## Vercel project settings

Import this repository in Vercel and use:

- Framework preset: **Vite**
- Root directory: `.`
- Build command: `npm run build`
- Output directory: `dist`
- Install command: `npm install`

Add this environment variable for **Production**, **Preview**, and **Development** as needed:

```text
VITE_API_URL=https://YOUR-RENDER-SERVICE.onrender.com/api
VITE_MODELS_URL=/models
```

Replace the example Render host with the actual backend URL. `VITE_` variables are included in the browser bundle, so never put secrets in them. Redeploy after changing them.

`vercel.json` sends client-side routes such as `/login` back to the SPA entry point. The face recognition model files are served from `public/models` and are included in the deployment.
