# Matchday — Windows self-hosting guide

Run the whole thing on your PC and give your friends one public link. The server
serves both the app and the database API on a single origin, so you only need
**one tunnel**. Everything persists in PostgreSQL on your disk — close the browser,
reboot, it's all still there.

Plan: install 3 tools → set up the database → build the app → start the server →
open a tunnel → share the link.

Total time: ~30–45 min the first time. Use **PowerShell** for every command.

---

## 1. Install the three tools

```powershell
winget install OpenJS.NodeJS.LTS
winget install PostgreSQL.PostgreSQL
winget install Cloudflare.cloudflared
```

Close and reopen PowerShell afterward so the new commands are on your PATH.
During the PostgreSQL install, **remember the password** you set for the `postgres`
user — you'll need it below. Verify:

```powershell
node --version      # must be v22.9 or newer
psql --version      # if "not recognized", reopen PowerShell or add C:\Program Files\PostgreSQL\<ver>\bin to PATH
cloudflared --version
```

## 2. Put the project somewhere

Put the `matchday` folder at `C:\matchday` (so you have `C:\matchday\package.json`
and `C:\matchday\server\`). Then:

```powershell
cd C:\matchday
```

## 3. Set up the database

Create the database and load the schema (you'll be prompted for the postgres password each time):

```powershell
psql -U postgres -c "CREATE DATABASE matchday;"
psql -U postgres -d matchday -f server\schema.sql
```

## 4. Configure the server

```powershell
cd C:\matchday\server
Copy-Item .env.example .env
notepad .env
```

In Notepad, set these (replace `YOURPASSWORD` with your postgres password) and save:

```
DATABASE_URL=postgres://postgres:YOURPASSWORD@localhost:5432/matchday
JWT_SECRET=paste-a-long-random-string-here
PORT=3001
```

If the password contains symbols such as `@`, `:` or `/`, write them URL-encoded (`@` is `%40`).

(Leave `FRONTEND_URL` unset — single-origin needs no CORS.)

## 5. Build the app

```powershell
cd C:\matchday
npm install
npm run build
```

The server finds the finished build in `dist\` by itself, so there is nothing to copy.

## 6. Start the server

```powershell
cd C:\matchday\server
npm install
npm start
```

You should see `Matchday API on :3001`. Leave this window open. Test it locally by
visiting **http://localhost:3001** in your browser — you should see the login screen.
(Run `npm test` once in this folder to confirm the odds engine passes.)

## 7. Open the tunnel (new PowerShell window)

```powershell
cloudflared tunnel --url http://localhost:3001
```

It prints a line like `https://random-words.trycloudflare.com`. **That's the link
you share with your friends.** They open it on their phones, create an account, and
play. Keep this window open too.

> The quick tunnel URL changes every time you restart it. For a permanent link on
> your own domain, set up a *named* tunnel (needs a free Cloudflare account + a domain) —
> see `DEPLOY.md`. For a casual league, restarting and resharing the link is fine.

## 8. Make yourself the organizer

So only you can settle matches and start new seasons:

```powershell
psql -U postgres -d matchday -c "UPDATE users SET is_organizer=true WHERE username_lc='YOURUSERNAME';"
```

(Run this after you've created your account in step 7. Use your lower-cased username.)

---

## Day-to-day

- **To run it again later:** open two PowerShell windows — `cd C:\matchday\server; npm start`
  in one, `cloudflared tunnel --url http://localhost:3001` in the other. Reshare the link.
- **After you change players/odds in the code:** rebuild (step 5), then restart the server.
- **Your PC must stay on and awake** for the link to work (turn off sleep in Windows power settings).
- **Backups:** your whole league lives in Postgres. Back it up anytime with
  `.\backup.ps1`, and load one back with `.\restore.ps1`. Both read the login from `server\.env`.

## Quick troubleshooting

- *`psql` not recognized* → reopen PowerShell, or add `C:\Program Files\PostgreSQL\<version>\bin` to your PATH.
- *Login screen loads but accounts don't save* → the app can't reach the server. Open it at the server's address (port 3001), and check the server window for errors.
- *Server won't start, database error* → check the password and database name in `server\.env`.
- *Friends can't load the link* → make sure both the server window and the cloudflared window are still running.
