-- The leaderboard is opt-in and ranks writing days (ADR 0021). Run it after migration 0021.
--
-- 1. A new profile starts off the board. The writer turns it on with "Show me on the leaderboard". A writer
--    who is on the board now stays on it, so no row changes.
-- 2. The board ranks the writers by the days of the period with words, then by their words. A new column
--    `days` gives the count. The `words` column and the period 'day' stay, so older app versions still work.
--
-- The return type changes, so the function goes and comes back with its grant.

alter table public.profiles alter column on_leaderboard set default false;

drop function public.leaderboard(text, date, text[]);

-- As in migration 0021, with the days of each writer. A day counts when the writer added words on it.
create function public.leaderboard(p_period text, p_today date default null, p_have text[] default null)
returns table (place int, name text, photo text, photo_id text, days int, words int, me boolean)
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
  with daily as (
    select p.user_id, p.day, least(max(p.words), 25000) as words
    from app_pings p
    where p.user_id is not null and p.day between v_from and v_today
    group by 1, 2
  ),
  totals as (
    select d.user_id, count(*) filter (where d.words > 0)::int as days, sum(d.words)::int as words
    from daily d group by 1 having sum(d.words) > 0
  ),
  ranked as (
    select t.user_id, t.days, t.words, pr.name, pr.called, pr.pen_name, pr.photo,
      rank() over (order by t.days desc, t.words desc)::int as place,
      row_number() over (order by t.days desc, t.words desc, pr.updated_at) as n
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
    s.days,
    s.words,
    s.user_id = v_uid
  from shown s
  order by s.n;
end $$;

revoke all on function public.leaderboard from public, anon, authenticated;
grant execute on function public.leaderboard to authenticated;
