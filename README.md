# Matchday

A play-money betting app for a Sunday league. Friends create a match, the app prices every player and team market from their own stats, and everyone bets virtual points. No real money is involved anywhere.

It was built for one real group of friends. By August 2026 that league had about two dozen accounts and more than 370 bets across 7 matches.

| Build a parlay | Settled bets | Run matches | Leaderboard |
|---|---|---|---|
| ![Bet slip with a three-leg parlay](docs/images/bet-slip.png) | ![Settled bets shown as won and lost tickets](docs/images/my-bets.png) | ![Match list with organizer controls](docs/images/matches.png) | ![Season leaderboard](docs/images/leaderboard.png) |

*Screenshots use made-up players and accounts.*

## What it does

- **Odds from your own league's stats:** goals, assists, shots, tackles, saves, first scorer, match result and more, for soccer and basketball
- **Bets:** singles, parlays, custom over/under lines, "either player" bets, and one boosted pick per match
- **Running a league:** organizers settle matches, correct results, remove no-shows, post news that shifts a player's odds, and start new seasons
- **The social side:** leaderboards, private groups, point gifts, season awards and voting

## How it works

```mermaid
flowchart LR
  A[React app] -- "bet: selection id + stake" --> B[Express API]
  B -- "reprice and validate" --> E[Shared odds engine]
  B -- "transaction" --> D[(PostgreSQL)]
  A -- "preview odds" --> E
  D -- "state, polled every 5 s" --> A
```

The odds engine is one file, [`shared/engine.mjs`](shared/engine.mjs), used by the browser, the server and the tests, so there is no second copy of the math to drift.

### Pricing

1. **Talent:** a player's real totals are blended with a typical rate for their position, so someone with one game doesn't get extreme odds.
2. **Form:** that is mixed with a recent-form average that weights the latest games most.
3. **Probability:** the resulting rate goes into a Poisson model, for example P(scores) = 1 − e^−λ.
4. **Odds:** fair decimal odds from the probability, with no house margin by default.

Parlay legs that tend to happen together ("2+ goals" and "scores a header") pay less than their odds multiplied. Combinations that are impossible, or where one leg already includes the other, are rejected.

### Keeping balances right

- **The server sets the price.** Clients send a selection and a stake. Any odds they send are ignored.
- **Money moves in transactions.** A bet deducts only if the balance covers it, and the database also refuses negative balances.
- **A match settles once.** The match row is locked during settlement, and a second attempt gets a 409. Bets placed during settlement wait for it, then are refused.
- **Results can be corrected.** Amending a match settles every bet again, moves only the difference, and adjusts player stats to match.

## Run it

You need Node 22.9+ and PostgreSQL.

```bash
npm install
npm run build
cd server
npm install
createdb -U postgres matchday
psql -U postgres -d matchday -f schema.sql
cp .env.example .env     # set DATABASE_URL and a long random JWT_SECRET
npm start                # http://localhost:3001
```

Create an account in the app, then make yourself an organizer:

```bash
psql -U postgres -d matchday -c "UPDATE users SET is_organizer = true WHERE username_lc = 'yourname';"
```

[setup.md](setup.md) is a step-by-step Windows guide that includes sharing the app through a tunnel. [DEPLOY.md](DEPLOY.md) covers cloud hosting.

## Tests

| Command | What it covers |
|---|---|
| `npm test` | 111 checks on odds and settlement math |
| `npm run smoke` | Logs in, places a bet and clicks through every tab in a simulated browser |
| `npm run test:server` (in `server/`) | 137 checks against a real server and database: balances, double settlement, refunds, permissions |

The server tests erase the database they run on, so they refuse to start unless the connection string contains `test`. Setup is at the top of [`server/server.test.mjs`](server/server.test.mjs).

## Backups

`backup.ps1` saves the database to `backups/` and keeps the latest 30. `restore.ps1` loads one back. Both read the login from `server/.env`. Backups contain real accounts, so git ignores that folder.

## Known limits

- **Built for a group that trusts each other.** There is no rate limiting, login tokens don't expire, and passwords can be as short as four characters. Any signed-in user can create matches and edit saved teams.
- **The odds haven't been checked against results.** The model is simple, seven matches is a small sample, and the correlation strength used for parlays is an assumption.
- **Updates are polled** every five seconds rather than pushed.
