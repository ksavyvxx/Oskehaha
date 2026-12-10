-- Oskemen Culture · Роли, RLS и Storage для фотографий мест.
-- Выполняется после schema.sql. Администраторов назначает оператор БД.
alter table public.profiles
  add column if not exists is_fixed boolean not null default false;

alter table public.posts
  add column if not exists approved boolean not null default false;

-- =============================================================
-- 2 · RLS: роль admin — единственная, кто правит модерируемым контентом
-- Таблицы: places / events / routes / posts(+comments) / profiles
--   Требуется колонка role в public.profiles (см. schema.sql).
-- =============================================================

-- Включаем RLS, если ещё не включён
alter table public.places  enable row level security;
alter table public.events  enable row level security;
alter table public.routes  enable row level security;
alter table public.posts   enable row level security;
alter table public.profiles enable row level security;

-- Вспомогательная функция: текущий пользователь — админ?
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

-- Чтение: всем (каталог публичный), запись/удаление: только admin
drop policy if exists "places_read" on public.places;
create policy "places_read" on public.places for select using (true);
drop policy if exists "places_write_admin" on public.places;
create policy "places_write_admin" on public.places for all
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "events_read" on public.events;
create policy "events_read" on public.events for select using (true);
drop policy if exists "events_write_admin" on public.events;
create policy "events_write_admin" on public.events for all
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "routes_read" on public.routes;
create policy "routes_read" on public.routes for select using (true);
drop policy if exists "routes_write_admin" on public.routes;
create policy "routes_write_admin" on public.routes for all
  using (public.is_admin()) with check (public.is_admin());

-- Посты: владелец видит свои, публичные — все; модерация только у admin
drop policy if exists "posts_read" on public.posts;
create policy "posts_read" on public.posts for select
  using (approved or author_id = auth.uid() or public.is_admin());
drop policy if exists "posts_write_owner" on public.posts;
create policy "posts_write_owner" on public.posts for insert with check (author_id = auth.uid());
drop policy if exists "posts_moderate_admin" on public.posts;
create policy "posts_moderate_admin" on public.posts for update
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists "posts_delete_admin" on public.posts;
create policy "posts_delete_admin" on public.posts for delete
  using (public.is_admin() or author_id = auth.uid());

-- Профили: свой профиль редактирую я; чужие — только чтение; роль меняет admin
drop policy if exists "profiles_read" on public.profiles;
create policy "profiles_read" on public.profiles for select using (true);
drop policy if exists "profiles_update_self" on public.profiles;
create policy "profiles_update_self" on public.profiles for update
  using (id = auth.uid()) with check (id = auth.uid());

-- Запрет самоповышения роли обычными пользователями
create or replace function public.guard_role_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if old.role is distinct from new.role and not public.is_admin() then
    new.role = old.role;
  end if;
  if old.is_fixed is true and new.is_fixed is not true then
    new.is_fixed = true;
  end if;
  return new;
end $$;

drop trigger if exists profiles_guard on public.profiles;
create trigger profiles_guard
  before update on public.profiles
  for each row execute function public.guard_role_change();
drop policy if exists "profiles_moderate_admin" on public.profiles;
create policy "profiles_moderate_admin" on public.profiles for update
  using (public.is_admin()) with check (public.is_admin());

-- =============================================================
-- 3 · Storage: бакет guide-images (публичное чтение, запись — admin)
-- =============================================================
insert into storage.buckets (id, name, public)
values ('guide-images', 'guide-images', true)
on conflict (id) do nothing;

drop policy if exists "guide_images_read" on storage.objects;
create policy "guide_images_read" on storage.objects for select
  using (bucket_id = 'guide-images');

drop policy if exists "guide_images_write_admin" on storage.objects;
create policy "guide_images_write_admin" on storage.objects for insert
  with check (bucket_id = 'guide-images' and public.is_admin());

drop policy if exists "guide_images_update_admin" on storage.objects;
create policy "guide_images_update_admin" on storage.objects for update
  using (bucket_id = 'guide-images' and public.is_admin());

drop policy if exists "guide_images_delete_admin" on storage.objects;
create policy "guide_images_delete_admin" on storage.objects for delete
  using (bucket_id = 'guide-images' and public.is_admin());
