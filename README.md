# Toki Flow

A local-first AI usage workspace for models, AI agents, projects, model rankings, and desktop pets.

> 把 AI 用量，看清楚。

## Website

The production website is a framework-free static application in `site/`.

- Public website: https://toki-flow.pages.dev/
- Private analytics: https://toki-flow.pages.dev/admin/
- Windows release: https://github.com/edreamworks2023-blip/toki-flow-website/releases/tag/v1.6.33

```powershell
python -m http.server 4173 --directory site
```

Open `http://127.0.0.1:4173/`.

## Release configuration

Edit `site/release.js` after publishing a new Windows installer to GitHub Releases.

See `site/README.md` for deployment configuration details.

## Deployment

The site runs on Cloudflare Pages and uses Pages Functions with D1 for first-party analytics.

```powershell
npx wrangler pages deploy site --project-name toki-flow --branch main
```
