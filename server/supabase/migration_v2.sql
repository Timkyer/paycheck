-- ============================================================
-- Nina Database Schema — v2 (additive extensions)
-- ------------------------------------------------------------
-- Run this AFTER migration.sql has already been applied.
-- This migration is safe to run multiple times — every
-- statement is idempotent (uses IF NOT EXISTS / DO blocks).
--
-- What this adds:
--   1. Richer application statuses (reviewing, ready_to_send,
--      sending, failed, archived) — keeps draft/ready/sent for
--      backward compatibility.
--   2. documents.application_id + version + job_id + updated_at
--      + pdf_ref so generated docs can be versioned and linked.
--   3. email_drafts table with full lifecycle tracking.
-- ============================================================

-- 1. Widen applications.status check constraint
do $$
begin
  -- Drop old check constraint if it exists
  if exists (
    select 1 from pg_constraint
    where conname = 'applications_status_check'
  ) then
    alter table applications drop constraint applications_status_check;
  end if;

  -- Add new, richer constraint
  alter table applications
    add constraint applications_status_check
    check (status in (
      'draft',
      'reviewing',
      'ready_to_send',
      'sending',
      'sent',
      'failed',
      'archived',
      -- keep legacy values so existing rows still pass
      'ready'
    ));
end $$;

-- 2. Extend applications with lifecycle metadata
alter table applications
  add column if not exists selected_strategy text,
  add column if not exists notes_text text,
  add column if not exists email_draft_id uuid;

-- 3. Extend documents with application linkage + versioning
alter table documents
  add column if not exists application_id uuid references applications(id) on delete set null,
  add column if not exists job_id uuid references jobs(id) on delete set null,
  add column if not exists version integer default 1,
  add column if not exists pdf_ref text,
  add column if not exists updated_at timestamptz default now();

-- Widen document.type check to support new doc types
do $$
begin
  if exists (
    select 1 from pg_constraint
    where conname = 'documents_type_check'
  ) then
    alter table documents drop constraint documents_type_check;
  end if;

  alter table documents
    add constraint documents_type_check
    check (type in (
      'cv',
      'cover_letter',
      'interview_prep',
      'strategy',
      'summary',
      'follow_up',
      'questions'
    ));
end $$;

create index if not exists idx_documents_application on documents(application_id);
create index if not exists idx_documents_user_type on documents(user_id, type);

-- 4. Email drafts — preview-first, explicit-confirm send lifecycle
create table if not exists email_drafts (
  id uuid primary key default gen_random_uuid(),
  application_id uuid references applications(id) on delete cascade,
  user_id uuid references users(id) on delete cascade not null,
  recipient text not null,
  sender text,
  subject text not null,
  body text not null,
  attachments jsonb default '[]'::jsonb,
  status text default 'draft_prepared' check (status in (
    'draft_prepared',
    'ready_to_send',
    'sending',
    'sent',
    'failed'
  )),
  readiness jsonb default '{"hasRecipient":false,"hasSubject":false,"hasBody":false,"hasAttachments":false}'::jsonb,
  error_message text,
  sent_at timestamptz,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create index if not exists idx_email_drafts_application on email_drafts(application_id);
create index if not exists idx_email_drafts_user on email_drafts(user_id);
create index if not exists idx_email_drafts_status on email_drafts(status);

-- updated_at trigger for new tables (if the function exists from v1)
do $$
begin
  if exists (
    select 1 from pg_proc where proname = 'update_updated_at'
  ) then
    if not exists (
      select 1 from pg_trigger where tgname = 'email_drafts_updated'
    ) then
      create trigger email_drafts_updated
        before update on email_drafts
        for each row execute function update_updated_at();
    end if;
    if not exists (
      select 1 from pg_trigger where tgname = 'documents_updated'
    ) then
      create trigger documents_updated
        before update on documents
        for each row execute function update_updated_at();
    end if;
  end if;
end $$;

-- ============================================================
-- End v2 migration
-- ============================================================
