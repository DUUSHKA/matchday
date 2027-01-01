# Deploying Matchday

For running it on your own Windows PC, follow [setup.md](setup.md). This page covers the other options.

## One origin or two

By default the Express server serves both the API and the built app from `dist/`, so there is one address and no CORS to configure. To host the frontend elsewhere, build it with `VITE_API_URL` set to the server's address, and set `FRONTEND_URL` on the server to the frontend's address.

## Self-hosting with a permanent link

`cloudflared tunnel --url http://localhost:3001` gives a temporary public link. For a fixed address, create a named tunnel in the Cloudflare dashboard (this needs a domain) and point it at port 3001. Your PC must stay on.

## Cloud hosting

- **Database:** any hosted PostgreSQL. Run `server/schema.sql` once. It is safe to run again after an update.
- **Server:** any Node 22.9+ host. Deploy the whole repository, not just `server/`, because the server imports `../shared/engine.mjs` and serves `../dist`.
  - Build: `npm install && npm run build && cd server && npm install`
  - Start: `cd server && npm start`
  - Set `DATABASE_URL` and `JWT_SECRET`. Most hosts set `PORT` for you.

The server refuses to start if `JWT_SECRET` is missing, too short, or still the example value.

Read "Known limits" in the [README](README.md) before sharing it beyond people you know.

## Project layout

```
shared/engine.mjs        odds and settlement math, used by the app, server and tests
shared/engine.test.mjs   engine tests
src/                     React app (App.jsx, state.js, backend.js, ui/)
server/server.mjs        Express API
server/schema.sql        PostgreSQL tables and upgrades
server/server.test.mjs   tests against a real server and database
server/preview-awards.mjs  read-only preview of this season's awards
```
