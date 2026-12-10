begin;

-- Параметр p_voter оставлен для клиентов предыдущей версии. Владелец голоса
-- определяется только по сессии. Гости могут просматривать план по ссылке.
alter table public.shared_evenings
  add column if not exists created_by uuid references auth.users on delete set null,
  add column if not exists created_at timestamptz not null default now();

create index if not exists shared_evenings_creator_created_idx
  on public.shared_evenings (created_by, created_at);

create or replace function public.create_shared_evening(p_title text)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  creator uuid := auth.uid();
  evening_id uuid;
begin
  if creator is null then raise exception 'Sign-in required' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended(creator::text, 711));
  if (select count(*) from public.shared_evenings
      where created_by = creator and created_at >= now() - interval '24 hours') >= 10
  then raise exception 'Daily evening limit reached'; end if;
  insert into public.shared_evenings (title, created_by)
    values (btrim(p_title), creator) returning id into evening_id;
  return evening_id;
end;
$$;

create or replace function public.read_shared_evening(p_evening uuid, p_voter uuid)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'id', e.id,
    'title', e.title,
    'expiresAt', e.expires_at,
    'places', coalesce((
      select jsonb_agg(rows.data order by rows.votes desc, rows.added_at, rows.place_id)
      from (
        select p.place_id, p.added_at, count(v.voter_id) as votes,
          jsonb_build_object('id', p.place_id, 'name', p.name, 'address', p.address,
            'votes', count(v.voter_id), 'voted', coalesce(bool_or(v.voter_id = auth.uid()), false)) as data
        from public.shared_evening_places p
        left join public.shared_evening_votes v using (evening_id, place_id)
        where p.evening_id = e.id
        group by p.evening_id, p.place_id
      ) rows
    ), '[]'::jsonb)
  )
  from public.shared_evenings e
  where e.id = p_evening and e.expires_at > now();
$$;

create or replace function public.vote_shared_evening_place(p_evening uuid, p_place text, p_voter uuid, p_vote boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  voter uuid := auth.uid();
begin
  if voter is null then raise exception 'Sign-in required' using errcode = '42501'; end if;
  if not exists (select 1 from public.shared_evenings where id = p_evening and expires_at > now())
  then raise exception 'Evening unavailable'; end if;

  if p_vote then
    insert into public.shared_evening_votes (evening_id, place_id, voter_id)
      values (p_evening, p_place, voter) on conflict do nothing;
  else
    delete from public.shared_evening_votes
      where evening_id = p_evening and place_id = p_place and voter_id = voter;
  end if;
end;
$$;

revoke execute on function public.create_shared_evening(text),
  public.add_shared_evening_place(uuid, text, text, text),
  public.vote_shared_evening_place(uuid, text, uuid, boolean) from public, anon;

-- Таблица пока зарезервирована для серверной панели настроек.
alter table public.site_settings enable row level security;
revoke all on public.site_settings from public, anon, authenticated;

-- Форматы совпадают с поддерживаемыми в редакторе каталога.
update storage.buckets
set file_size_limit = 8388608,
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']
where id = 'guide-images';

commit;
