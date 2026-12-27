-- Caps for each internet address (Phase 21 Task 5). Before, share links, comments, sprint rooms and new
-- sync spaces had one cap in an hour for the whole project. One sender could use all of it and stop every
-- other writer. Now each address has its own cap in an hour, and a wider cap for all addresses stays.
--
--                     one address   all addresses   before (all)
--   share links            40            600             120
--   share comments        100          3,000             600
--   sprint rooms           10            300              60
--   new sync spaces        30            100              20
--
-- The key of an address is the md5 key of vlo_sender_key() (migration 0021), never the address. A request
-- with no address (not through PostgREST) gets the empty key, so all such requests share one cap. The daily
-- clean-up deletes the rows after one day. The error text stays 'server busy', so the app does not change.
-- Run it after migration 0021.

create table public.anon_hits (
  key text not null,
  kind text not null,
  at timestamptz not null default now()
);
create index anon_hits_kind_key_at on public.anon_hits (kind, key, at);
alter table public.anon_hits enable row level security;
-- No policies: the anon and authenticated roles cannot read or write the table directly.

-- Counts one call of p_kind for the address of the request. Past p_each calls from this address in the last
-- hour, or p_all calls from all addresses, it refuses the call. A call that fails later rolls back its row.
create or replace function public.vlo_hit(p_kind text, p_each int, p_all int) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_key text := coalesce(vlo_sender_key(), '');
begin
  -- Calls from one address wait in line here, so calls at the same time cannot all pass one count.
  perform pg_advisory_xact_lock(hashtext('vlo_hit:' || p_kind || ':' || v_key));
  if (select count(*) from anon_hits where kind = p_kind and at > now() - interval '1 hour') >= p_all
     or (select count(*) from anon_hits
         where kind = p_kind and key = v_key and at > now() - interval '1 hour') >= p_each then
    raise exception 'server busy';
  end if;
  insert into anon_hits (key, kind) values (v_key, p_kind);
end $$;

-- Share links (migration 0019). Only the cap changes.
create or replace function public.create_share(p_payload text, p_iv text, p_owner_token text, p_days int)
returns uuid language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare v_id uuid;
begin
  if length(p_payload) > 2800000 then raise exception 'payload too large'; end if;
  if p_days not in (1, 7, 14, 30) then raise exception 'bad expiry'; end if;
  -- A 12-byte IV in base64 is 16 characters. A 32-byte owner token in base64url is 43.
  if p_iv is null or p_iv !~ '^[A-Za-z0-9+/]{16}$' then raise exception 'bad iv'; end if;
  if p_owner_token is null or p_owner_token !~ '^[A-Za-z0-9_-]{43}$' then raise exception 'bad owner token'; end if;
  if p_payload is null or length(p_payload) = 0 then raise exception 'bad payload'; end if;
  -- At most 40 new links in an hour from one address, and 600 from all.
  perform vlo_hit('share', 40, 600);
  -- At most 300 MB of sealed text and images in all, in base64 characters, and room in the database.
  if (select coalesce(sum(vlo_b64_length(octet_length(payload))), 0) from shares)
     + (select coalesce(sum(vlo_b64_length(octet_length(payload))), 0) from share_images)
     + length(p_payload) > 300000000
     or sync_server_full(length(p_payload)) then
    raise exception 'server full';
  end if;
  insert into shares (owner_token_hash, payload, iv, expires_at)
  values (encode(extensions.digest(p_owner_token, 'sha256'), 'hex'), decode(p_payload, 'base64'), p_iv,
    now() + make_interval(days => p_days))
  returning id into v_id;
  return v_id;
end $$;

-- Share comments (migration 0004). Only the cap changes.
create or replace function public.add_comment(p_share_id uuid, p_payload text, p_iv text)
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare v_id uuid;
begin
  if length(p_payload) > 20000 then raise exception 'comment too large'; end if;
  if p_payload is null or length(p_payload) = 0 then raise exception 'bad payload'; end if;
  if p_iv is null or p_iv !~ '^[A-Za-z0-9+/]{16}$' then raise exception 'bad iv'; end if;
  if not exists (select 1 from shares where id = p_share_id and not revoked and expires_at > now()) then
    raise exception 'share unavailable';
  end if;
  if (select count(*) from share_comments where share_id = p_share_id) >= 500 then
    raise exception 'comment limit reached';
  end if;
  -- At most 100 new comments in an hour from one address, and 3,000 from all.
  perform vlo_hit('comment', 100, 3000);
  insert into share_comments (share_id, payload, iv) values (p_share_id, p_payload, p_iv) returning id into v_id;
  return v_id;
end $$;

-- Sync spaces (migration 0005). Only the cap changes.
create or replace function public.create_sync_space(p_token text)
returns uuid language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare v_id uuid;
begin
  if p_token is null or p_token !~ '^[A-Za-z0-9_-]{43}$' then raise exception 'bad token'; end if;
  -- At most 30 new spaces in an hour from one address, and 100 from all.
  perform vlo_hit('space', 30, 100);
  insert into sync_spaces (token_hash) values (encode(extensions.digest(p_token, 'sha256'), 'hex'))
  returning id into v_id;
  return v_id;
end $$;

-- Sprint rooms (migration 0006). Only the cap changes.
create or replace function public.room_create()
returns text language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare
  v_letters constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  v_bytes bytea;
  v_code text;
begin
  -- At most 10 new rooms in an hour from one address, and 300 from all.
  perform vlo_hit('room', 10, 300);
  loop
    v_bytes := extensions.gen_random_bytes(6);
    v_code := '';
    for i in 0..5 loop
      v_code := v_code || substr(v_letters, get_byte(v_bytes, i) % 24 + 1, 1);
    end loop;
    exit when not exists (select 1 from sprint_rooms where code = v_code);
  end loop;
  insert into sprint_rooms (code) values (v_code);
  return v_code;
end $$;

-- The daily clean-up deletes the rows that are older than one day.
create or replace function public.cleanup_hits() returns int
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_count int;
begin
  delete from anon_hits where at < now() - interval '1 day';
  get diagnostics v_count = row_count;
  return v_count;
end $$;

do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('vlo-cleanup-hits', '57 3 * * *', 'select public.cleanup_hits()');
  end if;
end $$;

-- Supabase gives new functions to anon and authenticated by default. Only the functions above call
-- vlo_hit, and only the database owner and pg_cron run the clean-up. create or replace keeps the grants
-- of the other functions.
revoke all on function public.vlo_hit, public.cleanup_hits from public, anon, authenticated;
