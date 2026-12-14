-- Les membres peuvent choisir de rendre leurs listes de lecture visibles sur leur profil.
alter table public.user_reading_lists
  add column if not exists is_public boolean not null default false;

drop policy if exists "Public reading lists are viewable" on public.user_reading_lists;
create policy "Public reading lists are viewable"
  on public.user_reading_lists for select to anon, authenticated
  using (is_public = true or (select auth.uid()) = user_id);

drop policy if exists "Users view items in their own reading lists" on public.user_reading_list_items;
create policy "Users and visitors view public reading list items"
  on public.user_reading_list_items for select to anon, authenticated
  using (exists (
    select 1 from public.user_reading_lists l
    where l.id = list_id and (l.is_public = true or l.user_id = (select auth.uid()))
  ));
