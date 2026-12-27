-- =====================================================================
-- Draft replies for approval. A daily Claude scheduled task writes a
-- suggested reply into draft_subject/draft_reply for new Contact/Join/
-- Fundraiser/Fitness messages and new registrations. Nothing is sent
-- automatically: an admin approves (or edits or discards) each draft in
-- admin.html, which opens their email app with the reply ready to send.
-- Only admins can read or change these columns (the tables are admin-only
-- or owner-only already). Safe to re-run.
-- =====================================================================
alter table public.site_messages add column if not exists draft_subject text check (length(draft_subject) <= 200);
alter table public.site_messages add column if not exists draft_reply   text check (length(draft_reply) <= 6000);
alter table public.site_messages add column if not exists draft_at      timestamptz;
alter table public.site_messages add column if not exists replied_at    timestamptz;
alter table public.registrations add column if not exists draft_subject text check (length(draft_subject) <= 200);
alter table public.registrations add column if not exists draft_reply   text check (length(draft_reply) <= 6000);
alter table public.registrations add column if not exists draft_at      timestamptz;
alter table public.registrations add column if not exists replied_at    timestamptz;

-- people who registered can't see or set the admin-only draft fields on their own row
create or replace function private.registrations_guard_drafts() returns trigger
language plpgsql security definer set search_path = private, public as $$
begin
  if private.is_admin() or auth.uid() is null then return new; end if;
  if tg_op = 'INSERT' then new.draft_subject := null; new.draft_reply := null; new.draft_at := null; new.replied_at := null;
  else new.draft_subject := old.draft_subject; new.draft_reply := old.draft_reply; new.draft_at := old.draft_at; new.replied_at := old.replied_at; end if;
  return new;
end $$;
drop trigger if exists t_registrations_guard_drafts on public.registrations;
create trigger t_registrations_guard_drafts before insert or update on public.registrations for each row execute function private.registrations_guard_drafts();
