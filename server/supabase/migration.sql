-- Nina Database Schema
-- Run this in Supabase SQL Editor

-- Users
create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  email text unique not null,
  first_name text,
  last_name text,
  created_at timestamptz default now()
);

-- Profiles
create table if not exists profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id) on delete cascade unique not null,
  name text,
  age text,
  location text,
  background text[],
  likes text[],
  dislikes text[],
  work_style text[],
  constraints text[],
  goal text[],
  energy_sources text[],
  stress_triggers text[],
  contradictions text[],
  decision_type text,
  profile_build_percent integer default 0,
  career_fit_percent integer default 0,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- Conversations
create table if not exists conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id) on delete cascade not null,
  title text default 'Neues Gespräch',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- Messages
create table if not exists messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid references conversations(id) on delete cascade not null,
  role text not null check (role in ('user', 'assistant', 'system')),
  content text not null,
  created_at timestamptz default now()
);

-- Jobs
create table if not exists jobs (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  company text,
  location text,
  description text,
  salary text,
  url text,
  source text,
  created_at timestamptz default now()
);

-- Job Matches
create table if not exists job_matches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id) on delete cascade not null,
  job_id uuid references jobs(id) on delete cascade not null,
  fit_score integer default 0,
  why text,
  strengths text[],
  risks text[],
  created_at timestamptz default now()
);

-- Applications
create table if not exists applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id) on delete cascade not null,
  job_id uuid references jobs(id) on delete set null,
  status text default 'draft' check (status in ('draft', 'ready', 'sent')),
  cv text,
  cover_letter text,
  interview_prep text,
  strategy text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- Documents
create table if not exists documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id) on delete cascade not null,
  type text not null check (type in ('cv', 'cover_letter', 'interview_prep', 'strategy')),
  content text not null,
  created_at timestamptz default now()
);

-- Indexes
create index if not exists idx_profiles_user on profiles(user_id);
create index if not exists idx_conversations_user on conversations(user_id);
create index if not exists idx_messages_conversation on messages(conversation_id);
create index if not exists idx_messages_created on messages(created_at);
create index if not exists idx_job_matches_user on job_matches(user_id);
create index if not exists idx_applications_user on applications(user_id);

-- Updated_at trigger
create or replace function update_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create trigger profiles_updated before update on profiles for each row execute function update_updated_at();
create trigger conversations_updated before update on conversations for each row execute function update_updated_at();
create trigger applications_updated before update on applications for each row execute function update_updated_at();
