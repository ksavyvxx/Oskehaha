-- Обращения приватны. Дата проверки публична, без автора и текста обращения.
begin;

create table if not exists public.content_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references auth.users(id) on delete cascade,
  target_kind text not null check (target_kind in ('place', 'event')),
  target_id text not null check (target_id ~ '^[a-zA-Z0-9_-]{1,120}$'),
  target_name text not null check (char_length(btrim(target_name)) between 1 and 200),
  reason text not null check (reason in ('address', 'closed', 'schedule', 'other')),
  details text not null check (char_length(details) <= 600),
  status text not null default 'pending' check (status in ('pending', 'resolved', 'dismissed')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);

create unique index if not exists content_reports_pending_target
  on public.content_reports (reporter_id, target_kind, target_id) where status = 'pending';
create index if not exists content_reports_reporter_created
  on public.content_reports (reporter_id, created_at desc);

create table if not exists public.content_checks (
  target_kind text not null check (target_kind in ('place', 'event')),
  target_id text not null check (target_id ~ '^[a-zA-Z0-9_-]{1,120}$'),
  verified_at timestamptz not null,
  primary key (target_kind, target_id)
);

alter table public.content_reports enable row level security;
alter table public.content_checks enable row level security;
revoke all on public.content_reports, public.content_checks from public, anon, authenticated;
grant select on public.content_reports to authenticated;
grant select on public.content_checks to anon, authenticated;

drop policy if exists content_reports_moderator_read on public.content_reports;
create policy content_reports_moderator_read on public.content_reports for select to authenticated
  using ((select public.is_admin()));

drop policy if exists content_checks_public_read on public.content_checks;
create policy content_checks_public_read on public.content_checks for select using (true);

create or replace function public.submit_content_report(
  p_kind text, p_id text, p_name text, p_reason text, p_details text
) returns text language plpgsql security definer set search_path = '' as $$
declare
  reporter uuid := auth.uid();
begin
  if reporter is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(reporter::text, 6));
  if exists (
    select 1 from public.content_reports
    where reporter_id = reporter and target_kind = p_kind and target_id = p_id and status = 'pending'
  ) then
    return 'duplicate';
  end if;

  if (select count(*) from public.content_reports
      where reporter_id = reporter and created_at > now() - interval '24 hours') >= 10 then
    return 'limit';
  end if;

  insert into public.content_reports (reporter_id, target_kind, target_id, target_name, reason, details)
    values (reporter, p_kind, p_id, btrim(p_name), p_reason, btrim(p_details));
  return 'saved';
end
$$;

create or replace function public.review_content_report(p_report uuid, p_decision text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  reviewed public.content_reports%rowtype;
begin
  if not public.is_admin() then
    raise exception 'Report moderation access denied' using errcode = '42501';
  end if;
  if p_decision is null or p_decision not in ('resolved', 'dismissed') then
    raise exception 'Invalid report decision' using errcode = '22023';
  end if;

  update public.content_reports set status = p_decision, reviewed_at = now()
    where id = p_report and status = 'pending'
    returning * into reviewed;
  if not found then
    raise exception 'Report already reviewed' using errcode = '22023';
  end if;

  if p_decision = 'resolved' then
    insert into public.content_checks (target_kind, target_id, verified_at)
      values (reviewed.target_kind, reviewed.target_id, reviewed.reviewed_at)
      on conflict (target_kind, target_id) do update
        set verified_at = greatest(public.content_checks.verified_at, excluded.verified_at);
  end if;
end
$$;

revoke all on function public.submit_content_report(text, text, text, text, text) from public, anon;
revoke all on function public.review_content_report(uuid, text) from public, anon;
grant execute on function public.submit_content_report(text, text, text, text, text) to authenticated;
grant execute on function public.review_content_report(uuid, text) to authenticated;

commit;
