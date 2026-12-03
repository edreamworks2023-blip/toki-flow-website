# Token Monitor

Token Monitor is a local-first usage dashboard for DeepSeek, MiniMax, and additional AI models.

> Keep an eye on your tokens.

## Website

The production website is a framework-free static application in `site/`.

- Public website: https://token-monitor-2cs.pages.dev/
- Private analytics: https://token-monitor-2cs.pages.dev/admin/
- Public downloads: https://github.com/edreamworks2023-blip/token-monitor-releases/releases/tag/v1.6.0
- Windows release: https://github.com/edreamworks2023-blip/token-monitor-releases/releases/download/v1.6.0/Token-Monitor-1.6.0-win-x64.exe
- macOS Intel release: https://github.com/edreamworks2023-blip/token-monitor-releases/releases/download/v1.6.0/Token-Lens-1.6.0-mac-x64.dmg

```powershell
python -m http.server 4173 --directory site
```

Open `http://127.0.0.1:4173/`.

## Release configuration

Edit `site/release.js` after publishing new Windows or macOS installers to the public release repository.

See `site/README.md` for deployment configuration details.

## Deployment

The site runs on Cloudflare Pages and uses Pages Functions with D1 for first-party analytics.

```powershell
npx wrangler pages deploy site --project-name token-monitor --branch main
```
