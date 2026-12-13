-- 灰星终端认证与角色表 RLS 策略。
-- 先在 Supabase SQL Editor 中备份 users/characters，再审查现有数据后执行。

create or replace function public.is_grey_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.users
    where auth_user_id = auth.uid()
      and role = 'admin'
  );
$$;

revoke all on function public.is_grey_admin() from public;
grant execute on function public.is_grey_admin() to authenticated;

alter table public.users enable row level security;
alter table public.characters enable row level security;

drop policy if exists "users_select_own" on public.users;
create policy "users_select_own"
on public.users
for select
to authenticated
using (auth_user_id = auth.uid());

drop policy if exists "users_select_admin" on public.users;
create policy "users_select_admin"
on public.users
for select
to authenticated
using (public.is_grey_admin());

drop policy if exists "users_insert_self" on public.users;
create policy "users_insert_self"
on public.users
for insert
to authenticated
with check (
  auth_user_id = auth.uid()
  and id = auth.uid()
  and role = 'player'
);

drop policy if exists "users_update_self_username" on public.users;
create policy "users_update_self_username"
on public.users
for update
to authenticated
using (auth_user_id = auth.uid())
with check (
  auth_user_id = auth.uid()
  and id = auth.uid()
  and role = 'player'
);

revoke update (id, auth_user_id, role) on public.users from authenticated;
grant update (username) on public.users to authenticated;

drop policy if exists "characters_select_approved" on public.characters;
create policy "characters_select_approved"
on public.characters
for select
to anon, authenticated
using (status = 'approved');

drop policy if exists "characters_select_owner" on public.characters;
create policy "characters_select_owner"
on public.characters
for select
to authenticated
using (owner_id = auth.uid());

drop policy if exists "characters_insert_owner" on public.characters;
create policy "characters_insert_owner"
on public.characters
for insert
to authenticated
with check (
  owner_id = auth.uid()
  and status in ('draft', 'pending')
);

drop policy if exists "characters_update_owner" on public.characters;
create policy "characters_update_owner"
on public.characters
for update
to authenticated
using (
  owner_id = auth.uid()
  and status in ('draft', 'pending')
)
with check (
  owner_id = auth.uid()
  and status in ('draft', 'pending')
);

drop policy if exists "characters_delete_owner" on public.characters;
create policy "characters_delete_owner"
on public.characters
for delete
to authenticated
using (
  owner_id = auth.uid()
  and status in ('draft', 'pending')
);

drop policy if exists "characters_admin_update" on public.characters;
create policy "characters_admin_update"
on public.characters
for update
to authenticated
using (public.is_grey_admin())
with check (public.is_grey_admin());

drop policy if exists "characters_admin_delete" on public.characters;
create policy "characters_admin_delete"
on public.characters
for delete
to authenticated
using (public.is_grey_admin());
