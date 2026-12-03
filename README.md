# Token Monitor

Token Monitor is a local-first usage dashboard for DeepSeek, MiniMax, and additional AI models.

> Keep an eye on your tokens.

## Website

The production website is a framework-free static application in `site/`.

- Public website: https://token-monitor-2cs.pages.dev/
- Private analytics: https://token-monitor-2cs.pages.dev/admin/
- Windows release: https://github.com/edreamworks2023-blip/token-monitor-website/releases/tag/v1.6.0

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
npx wrangler pages deploy site --project-name token-monitor --branch main
```
