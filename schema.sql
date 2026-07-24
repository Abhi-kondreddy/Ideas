-- Creator OS — database schema (PostgreSQL, e.g. Neon)
-- Run this once in your database's SQL editor.

-- gen_random_uuid() lives in pgcrypto on some providers.
create extension if not exists pgcrypto;

-- One row per user account.
create table if not exists accounts (
  id uuid primary key default gen_random_uuid(),
  email text unique not null,
  password_hash text not null,
  reset_token_hash text,
  reset_expires timestamptz,
  password_changed_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

-- Existing databases: add the column if the table predates it.
alter table accounts add column if not exists password_changed_at timestamptz not null default now();

-- Fixed-window rate limiting for auth endpoints (login/signup/reset).
create table if not exists auth_attempts (
  key text primary key,
  count int not null default 0,
  window_start timestamptz not null default now()
);

-- The full app state for each account, stored as JSON. Every detail the app
-- tracks (pillars, content, calendar, trips, integrations, settings, etc.) is
-- saved here under profile_name = 'default'.
create table if not exists user_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  profile_name text not null,
  state_json jsonb not null,
  state_hash text,
  updated_at timestamptz not null default now()
);

create unique index if not exists ux_user_profiles_user_profile
  on user_profiles(user_id, profile_name);
