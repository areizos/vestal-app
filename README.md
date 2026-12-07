# Asistente Vestal

Phone app (PWA) for Vestal Cambrils, by [pleko](https://pleko.es). Copied from `pleko-app` as its own deployment, served at https://vestal.pleko.es.

- Vanilla HTML/CSS/JS, no build step. This repo holds **no secrets**: login, AI and push run in n8n, which checks the session token before anything else.
- Guest ID data is never saved on the phone (`safeCard()` in `app.js`).
- Test data only until the security review is done.
