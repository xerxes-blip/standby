# Putting STANDBY online (needed for the "access link")

The app is a static site (`npm run build` → `dist/`, hash routing, relative paths), so any static host works.
Checked on the box, 2 Dec 2026: **no hosting CLI is installed or signed in** (no vercel, netlify, wrangler or surge, and `gh` is not
logged in). Nothing was signed into or deployed.

| Option | Account needed? | Notes |
|---|---|---|
| **Netlify Drop** (app.netlify.com/drop), or `netlify deploy --allow-anonymous` | Not to upload, but **D's account is needed to keep it** | Anonymous drops are password-protected and deleted after 1 hour unless claimed. Fine for a quick check, **not** for the submission link. D signs up (free) and claims it, or drops while logged in. |
| **Vercel** (import from GitHub, or `vercel deploy`) | Yes, D's (free Hobby) | Best long-term. Set the `VITE_TAPEOUT_*` env vars in Project Settings → Environment Variables, then redeploy. |
| **Netlify** (logged in) | Yes, D's (free) | Drag `dist/` while logged in, or connect the repo. Env vars go under Site settings → Environment. |
| **Cloudflare Pages** | Yes, D's (free) | Upload `dist/` directly in the dashboard. |
| **GitHub Pages** | Yes, D's GitHub | Push the repo and publish `dist/` with an Actions workflow. Works as-is thanks to relative paths and hash routing. |
| **X Layer DeWEB** (TapeOut container + HashPort / SiteRegistry) | D's wallet | Strongest "ecosystem" story (the site itself lives on X Layer), but it costs a container (0.08 OKB ≈ $7) plus upload gas, and the gateway/naming is still in preview. Optional, after the main submission works. |

Recommended: **Vercel or Netlify on D's free account** for the form's live URL, with the env vars set after the tape-out.
Build-time env vars are baked into the bundle, so change them → rebuild → redeploy.
