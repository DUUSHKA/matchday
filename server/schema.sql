-- Matchday backend schema (PostgreSQL)
-- Balances and bets are integrity-critical: all money moves happen inside
-- transactions in server.mjs, and the DB enforces non-negative balances.

CREATE TABLE IF NOT EXISTS users (
  id            TEXT PRIMARY KEY,
  username      TEXT UNIQUE NOT NULL,
  username_lc   TEXT UNIQUE NOT NULL,           -- lower-cased, for case-insensitive login
  password_hash TEXT NOT NULL,                  -- bcrypt; never store plaintext
  balance       INTEGER NOT NULL DEFAULT 1000 CHECK (balance >= 0),
  last_bonus    DATE,                           -- daily +100 claim date
  boost_claimed TEXT,                           -- ISO week of last super-boost claim
  is_organizer  BOOLEAN NOT NULL DEFAULT FALSE, -- only organizers may settle
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS players (
  id            TEXT PRIMARY KEY,
  name          TEXT NOT NULL,
  sport         TEXT NOT NULL,                  -- 'soccer' | 'basketball'
  position      TEXT NOT NULL,
  games_played  REAL NOT NULL DEFAULT 0,
  stats         JSONB NOT NULL,                 -- { market: { totalEvents, lambdaRecent } }
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS matches (
  id            TEXT PRIMARY KEY,
  name          TEXT NOT NULL,
  sport         TEXT NOT NULL,
  mode          TEXT NOT NULL,                  -- unknownOpponent | knownOpponent | twoTeams | practice
  status        TEXT NOT NULL DEFAULT 'open',   -- open | locked | settled
  ranked        BOOLEAN NOT NULL DEFAULT TRUE,
  lock_at       TIMESTAMPTZ,                    -- auto-lock (kickoff) time
  data          JSONB NOT NULL,                 -- full match object from engine.buildMatch (selections, lambdas, lineups, teamXg…)
  settled_at    TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- seasons: the row with ended_at IS NULL is the current season
CREATE TABLE IF NOT EXISTS seasons (
  number        INTEGER PRIMARY KEY,
  started_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  ended_at      TIMESTAMPTZ,
  standings     JSONB
);
INSERT INTO seasons (number) VALUES (1) ON CONFLICT (number) DO NOTHING;

CREATE TABLE IF NOT EXISTS bets (
  id            TEXT PRIMARY KEY,
  user_id       TEXT NOT NULL REFERENCES users(id),
  match_id      TEXT NOT NULL REFERENCES matches(id),
  legs          JSONB NOT NULL,                 -- [{ sel: <snapshot>, oddsAtPlacement }]
  stake         INTEGER NOT NULL CHECK (stake > 0),
  status        TEXT NOT NULL DEFAULT 'pending', -- pending | won | lost | void
  payout        INTEGER NOT NULL DEFAULT 0,
  is_boost      BOOLEAN NOT NULL DEFAULT FALSE,
  placed_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS bets_match_idx ON bets(match_id);
-- which season each bet belongs to (for per-season stats). Existing rows are
-- backfilled to the current open season so all-time stays complete.
ALTER TABLE bets ADD COLUMN IF NOT EXISTS season INTEGER;
UPDATE bets SET season = COALESCE(
  (SELECT number FROM seasons WHERE ended_at IS NULL ORDER BY number DESC LIMIT 1), 1
) WHERE season IS NULL;
CREATE INDEX IF NOT EXISTS bets_season_idx ON bets(season);

-- raw per-season player stat archive (snapshotted at each rollover, before the
-- career-softening). Lets the Squad tab show goals/assists/etc. season by season.
CREATE TABLE IF NOT EXISTS player_seasons (
  player_id     TEXT NOT NULL,
  season        INTEGER NOT NULL,
  name          TEXT NOT NULL,
  sport         TEXT NOT NULL,
  position      TEXT,
  games_played  REAL NOT NULL DEFAULT 0,
  stats         JSONB NOT NULL DEFAULT '{}',
  PRIMARY KEY (player_id, season)
);
-- promo / featured-parlay boosts (payout multiplier + provenance)
ALTER TABLE bets ADD COLUMN IF NOT EXISTS boost_mult REAL NOT NULL DEFAULT 1;
ALTER TABLE bets ADD COLUMN IF NOT EXISTS is_promo BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE bets ADD COLUMN IF NOT EXISTS featured_id TEXT;
-- one promo boost per user per match; one take per user per featured parlay
CREATE UNIQUE INDEX IF NOT EXISTS bets_promo_once ON bets(user_id, match_id) WHERE is_promo;
CREATE UNIQUE INDEX IF NOT EXISTS bets_featured_once ON bets(user_id, featured_id) WHERE featured_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS bets_user_idx  ON bets(user_id);

-- The old weekly-boost table is replaced by per-match boosts (baked into each
-- match) + boost_claims. Drop the stale table; its FK to matches blocked deletes.
DROP TABLE IF EXISTS boosts;

-- single-row tunable config (k, alpha, w, margin, lineMode, standardMatchMinutes)
CREATE TABLE IF NOT EXISTS config (
  id            INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  data          JSONB NOT NULL
);

-- saved teams (reusable rosters for two-team matches)
CREATE TABLE IF NOT EXISTS teams (
  id            TEXT PRIMARY KEY,
  name          TEXT NOT NULL,
  sport         TEXT NOT NULL,
  player_ids    JSONB NOT NULL DEFAULT '[]',
  record        JSONB NOT NULL DEFAULT '{"games":0,"wins":0,"draws":0,"losses":0,"gf":0,"ga":0}'
);
-- add the record column if upgrading an existing install
ALTER TABLE teams ADD COLUMN IF NOT EXISTS record JSONB NOT NULL DEFAULT '{"games":0,"wins":0,"draws":0,"losses":0,"gf":0,"ga":0}';

-- optional link from a player to the account that plays as them, so a person's
-- playing awards and betting awards live together. Set by an organizer.
ALTER TABLE players ADD COLUMN IF NOT EXISTS user_id TEXT;

-- season awards, FROZEN at rollover. Deliberately a snapshot: amending or
-- deleting an old game must never quietly take someone's trophy away.
CREATE TABLE IF NOT EXISTS trophies (
  id          TEXT PRIMARY KEY,
  season      INTEGER NOT NULL,
  award       TEXT NOT NULL,
  label       TEXT NOT NULL,
  detail      TEXT,
  value       REAL,
  player_id   TEXT,
  user_id     TEXT,
  name        TEXT NOT NULL,
  started_at  TIMESTAMPTZ,
  awarded_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS trophies_user_idx ON trophies(user_id);
CREATE INDEX IF NOT EXISTS trophies_player_idx ON trophies(player_id);

-- how a trophy was decided: "stats" (algorithm) or "vote" (the league voted)
ALTER TABLE trophies ADD COLUMN IF NOT EXISTS source TEXT NOT NULL DEFAULT 'stats';

-- which season a game belongs to, so season awards and the per-season stat
-- archive can be built from that season's games only.
ALTER TABLE matches ADD COLUMN IF NOT EXISTS season INTEGER;

-- an optional name for a season, e.g. "Parlay Monsters 2026"
ALTER TABLE seasons ADD COLUMN IF NOT EXISTS label TEXT;
-- Give every untagged game the season it was actually PLAYED in, by matching
-- when it was settled against each season's date range. Games created by a
-- server build that predated season tagging land in the right season instead of
-- all piling into the current one. Falls back to the open season for anything
-- that can't be dated (e.g. never settled).
UPDATE matches m SET season = COALESCE(
  (SELECT s.number FROM seasons s
    WHERE m.settled_at IS NOT NULL
      AND m.settled_at >= s.started_at
      AND (s.ended_at IS NULL OR m.settled_at < s.ended_at)
    ORDER BY s.number DESC LIMIT 1),
  (SELECT number FROM seasons WHERE ended_at IS NULL ORDER BY number DESC LIMIT 1),
  1
) WHERE m.season IS NULL;
CREATE INDEX IF NOT EXISTS matches_season_idx ON matches(season);

-- end-of-season voting. One round per season; one vote per person per award.
CREATE TABLE IF NOT EXISTS vote_rounds (
  season     INTEGER PRIMARY KEY,
  status     TEXT NOT NULL DEFAULT 'open',
  opened_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  closed_at  TIMESTAMPTZ
);
-- when the ballot shuts. The round closes itself once this passes.
ALTER TABLE vote_rounds ADD COLUMN IF NOT EXISTS closes_at TIMESTAMPTZ;
-- Team of the Year is a rarer, bigger award: the organizer switches it on for
-- the rounds where they want it, and it covers everything played so far.
ALTER TABLE vote_rounds ADD COLUMN IF NOT EXISTS include_toty BOOLEAN NOT NULL DEFAULT FALSE;

-- who has already watched the awards ceremony for a season, so the big night
-- plays once per person no matter which device they open.
CREATE TABLE IF NOT EXISTS ceremony_seen (
  user_id  TEXT NOT NULL,
  season   INTEGER NOT NULL,
  seen_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, season)
);
CREATE TABLE IF NOT EXISTS votes (
  season     INTEGER NOT NULL,
  award      TEXT NOT NULL,
  voter_id   TEXT NOT NULL,
  player_id  TEXT NOT NULL,
  cast_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (season, award, voter_id)
);
-- some awards (Best Fan) are about the people, not the players
ALTER TABLE votes ALTER COLUMN player_id DROP NOT NULL;
ALTER TABLE votes ADD COLUMN IF NOT EXISTS user_target TEXT;

-- how much a news story is currently moving a player's numbers (percent)
ALTER TABLE players ADD COLUMN IF NOT EXISTS news_effect REAL NOT NULL DEFAULT 0;

-- league news. Organizers post stories ("Sam rolled his ankle"), optionally
-- attached to a player with a percentage that shifts their odds until cleared.
CREATE TABLE IF NOT EXISTS news (
  id          TEXT PRIMARY KEY,
  headline    TEXT NOT NULL,
  body        TEXT,
  player_id   TEXT,
  effect      REAL NOT NULL DEFAULT 0,
  active      BOOLEAN NOT NULL DEFAULT TRUE,
  author_id   TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS news_created_idx ON news(created_at DESC);
-- a story's odds effect applies to the NEXT game only. Once a match is built
-- with it, the story is spent: it stays readable forever, but stops moving
-- prices. applied_match_id records which game it shaped.
ALTER TABLE news ADD COLUMN IF NOT EXISTS applied_match_id TEXT;

-- who has read what, so we can badge unread stories on login
CREATE TABLE IF NOT EXISTS news_reads (
  user_id  TEXT NOT NULL,
  news_id  TEXT NOT NULL,
  read_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, news_id)
);

-- man of the match, voted by the league once a game is settled
CREATE TABLE IF NOT EXISTS match_votes (
  match_id   TEXT NOT NULL,
  voter_id   TEXT NOT NULL,
  player_id  TEXT NOT NULL,
  cast_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (match_id, voter_id)
);
CREATE INDEX IF NOT EXISTS match_votes_match_idx ON match_votes(match_id);

-- point gifts between players. Logged so the league can always see who sent
-- what to whom (a silent transfer would quietly distort the profit standings).
CREATE TABLE IF NOT EXISTS transfers (
  id          TEXT PRIMARY KEY,
  from_user   TEXT NOT NULL,
  to_user     TEXT NOT NULL,
  amount      INTEGER NOT NULL CHECK (amount > 0),
  note        TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS transfers_to_idx ON transfers(to_user);

-- private mini-leaderboard groups (head-to-head or small circles)
CREATE TABLE IF NOT EXISTS groups (
  id            TEXT PRIMARY KEY,
  name          TEXT NOT NULL,
  owner_id      TEXT NOT NULL,
  member_ids    JSONB NOT NULL DEFAULT '[]',
  invited_ids   JSONB NOT NULL DEFAULT '[]'
);

-- one Super Boost claim per user per match
CREATE TABLE IF NOT EXISTS boost_claims (
  user_id       TEXT NOT NULL,
  match_id      TEXT NOT NULL,
  PRIMARY KEY (user_id, match_id)
);
