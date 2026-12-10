-- Требует схему и миграции 001–004.
begin;

-- Базовые permissive-политики складываются через OR с правилами модерации.
drop policy if exists posts_select_all on public.posts;
drop policy if exists posts_insert_own on public.posts;
drop policy if exists posts_update_own on public.posts;
drop policy if exists posts_write_owner on public.posts;
create policy posts_write_owner on public.posts for insert to authenticated
  with check (author_id = auth.uid() and not approved and not is_demo);

drop policy if exists routes_read on public.routes;

drop policy if exists comments_select_all on public.comments;
drop policy if exists comments_select_visible_post on public.comments;
create policy comments_select_visible_post on public.comments for select
  using (exists (select 1 from public.posts where posts.id = comments.post_id));

drop policy if exists post_likes_select_all on public.post_likes;
drop policy if exists post_likes_select_visible_post on public.post_likes;
create policy post_likes_select_visible_post on public.post_likes for select
  using (exists (select 1 from public.posts where posts.id = post_likes.post_id));

drop policy if exists places_insert_authenticated on public.places;
create policy places_insert_authenticated on public.places for insert to authenticated
  with check (created_by = auth.uid() and source = 'community' and not featured);

drop policy if exists places_update_own on public.places;
create policy places_update_own on public.places for update to authenticated
  using (created_by = auth.uid() and source = 'community' and not featured)
  with check (created_by = auth.uid() and source = 'community' and not featured);

-- Публикуемые поля профиля. Почта остаётся в API Auth у владельца сессии.
revoke select, insert, update on public.profiles from public, anon, authenticated;
grant select (id, username, name, bio, city, avatar_url, avatar_color, interests, created_at, updated_at)
  on public.profiles to anon, authenticated;
grant update (name, username, bio, city, avatar_url, avatar_color, interests)
  on public.profiles to authenticated;

commit;
