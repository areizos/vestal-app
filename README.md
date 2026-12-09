# Asistente Vestal

Phone app (PWA) for Vestal Cambrils, by [pleko](https://pleko.es). Copied from `pleko-app` as its own deployment, served at https://vestal.pleko.es.

- Vanilla HTML/CSS/JS, no build step. This repo holds **no secrets**: login, AI and push run in n8n, which checks the session token before anything else.
- Guest ID data is never saved on the phone (`safeCard()` in `app.js`).
- Test data only until the security review is done.

## Updates (auto-update)
Before every deploy run `python3 tools/bump-build.py`. It raises the build number in
version.json, app.js (APP_BUILD), sw.js, the ?v= links in index.html and the small
"vNN" label in the menu. Installed copies (including the iPhone home-screen app) see
the new number when opened or brought to the front and reload by themselves once
nobody is typing or waiting for an answer.
