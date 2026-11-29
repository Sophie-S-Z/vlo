-- Fixes from the security review of 2026-11-29 (ADR 0018). Run it after migration 0020.
--
-- 1. The feedback guard keys an internet address by the last entry of X-Forwarded-For. The client writes
--    the first entry, so a spammer could change it on each message. The Supabase edge adds the true address
--    at the end.
-- 2. A deleted account also loses its feedback and its daily counts, so no row of the writer stays.
-- 3. owner_log records each change that the owner makes to an account or a block.
-- 4. A profile photo must be a JPEG or a WebP file, by its first bytes, as the data URL says.
-- 5. The leaderboard counts at most 25,000 words for a writer on one day, so a forged count cannot take the
--    first place. The owner page still shows the full counts.

------------------------------------------------------------------------------------------------------------
-- 1. The key of the internet address
------------------------------------------------------------------------------------------------------------

create or replace function public.vlo_sender_key() returns text
language plpgsql stable set search_path = public, pg_temp as $$
declare
  v_list text := coalesce(nullif(current_setting('request.headers', true), ''), '{}')::json->>'x-forwarded-for';
  v_ip text := btrim(regexp_replace(coalesce(v_list, ''), '^.*,', ''));
begin
  return case when v_ip = '' then null else md5('vlo-feedback:' || v_ip) end;
end $$;

------------------------------------------------------------------------------------------------------------
-- 3. The record of the owner's changes. The owner reads it in the SQL editor. It keeps ids only, never an
--    email or a name, so a deleted account leaves no personal data in it.
------------------------------------------------------------------------------------------------------------

create table public.owner_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  owner uuid not null,
  action text not null,
  target uuid,
  detail jsonb not null default '{}'
);
create index owner_log_at on public.owner_log (at);
alter table public.owner_log enable row level security;
-- No policies: the anon and authenticated roles cannot read or write the table directly.

create or replace function public.vlo_owner_log(p_action text, p_target uuid, p_detail jsonb default '{}')
returns void language sql security definer set search_path = public, pg_temp as $$
  insert into owner_log (owner, action, target, detail) values (auth.uid(), p_action, p_target, p_detail);
$$;

------------------------------------------------------------------------------------------------------------
-- 2. The rows of a deleted account
------------------------------------------------------------------------------------------------------------

-- Deletes the feedback and the daily counts of an account. The tables that point at the account delete
-- its sign-ins, profile, vault and settings with it.
create or replace function public.vlo_forget_account(p_id uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  delete from app_feedback where user_id = p_id;
  delete from app_pings where user_id = p_id;
end $$;

-- As in migration 0008, and the account's feedback and daily counts go too.
create or replace function public.delete_my_account() returns boolean
language plpgsql security definer set search_path = public, auth, pg_temp as $$
declare v_uid uuid := vlo_account();
begin
  delete from sync_spaces where id in (select v.space_id from sync_vaults v where v.user_id = v_uid);
  perform vlo_forget_account(v_uid);
  delete from auth.users where id = v_uid;
  return found;
end $$;

-- As in migration 0016, with the rows of migration 0021 and a record in owner_log.
create or replace function public.owner_delete_account(p_id uuid) returns boolean
language plpgsql security definer set search_path = public, auth, pg_temp as $$
begin
  perform vlo_owner();
  if p_id = auth.uid() then raise exception 'own account'; end if;
  delete from sync_spaces where id in (select v.space_id from sync_vaults v where v.user_id = p_id);
  perform vlo_forget_account(p_id);
  delete from auth.users where id = p_id;
  if found then perform vlo_owner_log('delete account', p_id); end if;
  return found;
end $$;

-- As in migration 0016, with a record in owner_log.
create or replace function public.owner_add_account(p_email text, p_name text default '') returns uuid
language plpgsql security definer set search_path = public, auth, pg_temp as $$
declare
  v_email text := vlo_check_email(p_email);
  v_name text := vlo_check_text(p_name, 80, false, 'name');
  v_id uuid := gen_random_uuid();
  v_data jsonb := jsonb_build_object('sub', v_id::text, 'email', v_email, 'email_verified', true,
    'phone_verified', false);
begin
  perform vlo_owner();
  if exists (select 1 from auth.users u where lower(u.email) = v_email) then raise exception 'email taken'; end if;
  -- Supabase Auth reads the token columns as text, so they get '' and not null.
  insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at, raw_app_meta_data,
    raw_user_meta_data, created_at, updated_at, confirmation_token, recovery_token, email_change_token_new,
    email_change)
  values ('00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated', v_email, now(),
    '{"provider":"email","providers":["email"]}', v_data, now(), now(), '', '', '', '');
  insert into auth.identities (provider_id, user_id, identity_data, provider, created_at, updated_at)
  values (v_id::text, v_id, v_data, 'email', now(), now());
  if v_name <> '' then insert into profiles (user_id, name) values (v_id, v_name); end if;
  perform vlo_owner_log('add account', v_id);
  return v_id;
end $$;

-- As in migration 0016, with a record in owner_log of the parts that changed.
create or replace function public.owner_edit_account(p_id uuid, p_email text, p_name text) returns boolean
language plpgsql security definer set search_path = public, auth, pg_temp as $$
declare
  v_email text := vlo_check_email(p_email);
  v_name text := vlo_check_text(p_name, 80, false, 'name');
  v_old text;
  v_old_name text;
begin
  perform vlo_owner();
  select lower(u.email) into v_old from auth.users u where u.id = p_id;
  if not found then return false; end if;
  select p.name into v_old_name from profiles p where p.user_id = p_id;
  if v_email is distinct from v_old then
    if not exists (select 1 from auth.identities i where i.user_id = p_id and i.provider = 'email') then
      raise exception 'email locked';
    end if;
    if exists (select 1 from auth.users u where lower(u.email) = v_email) then raise exception 'email taken'; end if;
    update auth.users
      set email = v_email, email_change = '', email_change_token_new = '', email_change_token_current = '',
        raw_user_meta_data = coalesce(raw_user_meta_data, '{}') || jsonb_build_object('email', v_email),
        updated_at = now()
      where id = p_id;
    update auth.identities
      set identity_data = identity_data || jsonb_build_object('email', v_email), updated_at = now()
      where user_id = p_id and provider = 'email';
  end if;
  if v_name <> '' then
    insert into profiles (user_id, name) values (p_id, v_name)
    on conflict (user_id) do update set name = excluded.name, updated_at = now();
  elsif v_old_name is not null then
    raise exception 'bad name';
  end if;
  perform vlo_owner_log('edit account', p_id, jsonb_build_object(
    'email', v_email is distinct from v_old,
    'name', v_name <> '' and v_name is distinct from v_old_name));
  return true;
end $$;

-- As in migration 0012, with a record in owner_log.
create or replace function public.owner_block_sender(p_id uuid, p_blocked boolean)
returns boolean
language plpgsql security definer set search_path = public, pg_temp as $$
declare f app_feedback;
begin
  perform vlo_owner();
  select * into f from app_feedback where id = p_id;
  if not found then return false; end if;
  delete from app_feedback_blocks b
  where b.install = f.install or b.user_id = f.user_id or b.sender_key = f.sender_key;
  if p_blocked then
    insert into app_feedback_blocks (install, user_id, sender_key) values (f.install, f.user_id, f.sender_key);
  end if;
  perform vlo_owner_log(case when p_blocked then 'block sender' else 'unblock sender' end, f.user_id,
    jsonb_build_object('feedback', p_id));
  return true;
end $$;

------------------------------------------------------------------------------------------------------------
-- 4. The profile photo, checked by its first bytes
------------------------------------------------------------------------------------------------------------

-- True when the base64 of a data URL starts with the bytes of its kind: FF D8 FF for a JPEG, and RIFF and
-- WEBP for a WebP. The first 16 characters hold 12 bytes.
create or replace function public.vlo_photo_bytes(p_photo text) returns boolean
language plpgsql immutable set search_path = public, pg_temp as $$
declare
  v_kind text := substring(p_photo from '^data:image/(jpeg|webp);base64,');
  v_head bytea;
begin
  if v_kind is null then return false; end if;
  v_head := decode(substr(p_photo, length('data:image/;base64,') + length(v_kind) + 1, 16), 'base64');
  return case v_kind
    when 'jpeg' then substring(v_head from 1 for 3) = '\xffd8ff'::bytea
    else substring(v_head from 1 for 4) = 'RIFF'::bytea and substring(v_head from 9 for 4) = 'WEBP'::bytea
  end;
exception when others then
  return false;
end $$;

-- As in migration 0011, and the photo must be a JPEG or a WebP file.
create or replace function public.profile_put(
  p_name text, p_called text, p_pen_name text, p_bio text, p_photo text
) returns timestamptz
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid uuid := vlo_account();
  v_name text := vlo_check_text(p_name, 80, false, 'name');
  v_at timestamptz := now();
begin
  if v_name = '' then raise exception 'bad name'; end if;
  if p_photo is not null and (length(p_photo) > 60000
     or p_photo !~ '^data:image/(jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$' or not vlo_photo_bytes(p_photo)) then
    raise exception 'bad photo';
  end if;
  insert into profiles (user_id, name, called, pen_name, bio, photo, updated_at)
  values (v_uid, v_name, vlo_check_text(p_called, 40, false, 'called'),
    vlo_check_text(p_pen_name, 80, false, 'pen name'), vlo_check_text(p_bio, 1000, true, 'bio'), p_photo, v_at)
  on conflict (user_id) do update
    set name = excluded.name, called = excluded.called, pen_name = excluded.pen_name, bio = excluded.bio,
      photo = excluded.photo, updated_at = excluded.updated_at;
  return v_at;
end $$;

------------------------------------------------------------------------------------------------------------
-- 5. The leaderboard counts at most 25,000 words for a writer on a day. The rest is as in migration 0020.
------------------------------------------------------------------------------------------------------------

create or replace function public.leaderboard(p_period text, p_today date default null, p_have text[] default null)
returns table (place int, name text, photo text, photo_id text, words int, me boolean)
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_uid uuid := vlo_account();
  v_today date := vlo_check_day(p_today);
  v_from date := case p_period
    when 'day' then v_today
    when 'week' then date_trunc('week', v_today)::date
    when 'month' then date_trunc('month', v_today)::date
    when 'year' then date_trunc('year', v_today)::date
  end;
begin
  if v_from is null then raise exception 'bad period'; end if;
  -- At most one id for each row of a board.
  if cardinality(p_have) > 51 then raise exception 'bad photos'; end if;
  return query
  with days as (
    select p.user_id, p.day, least(max(p.words), 25000) as words
    from app_pings p
    where p.user_id is not null and p.day between v_from and v_today
    group by 1, 2
  ),
  totals as (
    select d.user_id, sum(d.words)::int as words from days d group by 1 having sum(d.words) > 0
  ),
  ranked as (
    select t.user_id, t.words, pr.name, pr.called, pr.pen_name, pr.photo,
      rank() over (order by t.words desc)::int as place,
      row_number() over (order by t.words desc, pr.updated_at) as n
    from totals t join profiles pr on pr.user_id = t.user_id and pr.on_leaderboard
  ),
  shown as (
    select r.*, case when r.n <= 10 or r.user_id = v_uid then r.photo end as face from ranked r
    where r.n <= 50 or r.user_id = v_uid
  )
  select s.place,
    coalesce(nullif(s.pen_name, ''), nullif(s.called, ''), split_part(s.name, ' ', 1)),
    case when md5(s.face) = any(coalesce(p_have, '{}')) then null else s.face end,
    md5(s.face),
    s.words,
    s.user_id = v_uid
  from shown s
  order by s.n;
end $$;

-- Supabase gives new functions to anon and authenticated by default. Only the functions above call the
-- helpers. create or replace keeps the grants of the other functions.
revoke all on function public.vlo_owner_log, public.vlo_forget_account, public.vlo_photo_bytes
  from public, anon, authenticated;
