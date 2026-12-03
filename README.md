# Token Monitor

Token Monitor is a local-first usage dashboard for DeepSeek, MiniMax, and additional AI models.

> Keep an eye on your tokens.

## Website

The production website is a framework-free static application in `site/`.

```powershell
python -m http.server 4173 --directory site
```

Open `http://127.0.0.1:4173/`.

## Release configuration

Edit `site/release.js` after publishing a new Windows installer to GitHub Releases.

See `site/README.md` for deployment configuration details.
