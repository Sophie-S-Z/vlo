-- Do writers come back? (Phase 21, Task 6). Run it after migration 0021.
--
-- owner_returns gives the owner page one row for each week of new devices: how many devices sent their
-- first daily count in the week, how many of them added words on that first day, and how many came back.
-- It reads only the rows of app_pings that the daily count already sends. No new data leaves a device.
--
-- A device comes back on day 1 when it sends a count on the next day, on day 7 when it sends one on days 7
-- to 13, and on day 30 when it sends one on days 30 to 36. A value stays null until its last day has
-- passed for the newest device of the week, so a device that started today does not count as "not back".

-- The weeks start on Monday. p_today is the owner's local day, as for owner_daily. Newest week first.
create function public.owner_returns(p_weeks int, p_today date default null)
returns table (week date, new int, wrote int, day1 int, day7 int, day30 int)
language plpgsql stable security definer set search_path = public, pg_temp as $$
#variable_conflict use_column
declare
  v_today date := vlo_check_day(p_today);
  v_from date;
begin
  perform vlo_owner();
  if p_weeks is null or p_weeks < 1 or p_weeks > 52 then raise exception 'bad weeks'; end if;
  v_from := date_trunc('week', v_today)::date - 7 * (p_weeks - 1);
  return query
  with f as (
    select a.install, min(a.day) as first from app_pings a group by a.install
    having min(a.day) between v_from and v_today
  ),
  c as (
    select date_trunc('week', f.first)::date as week, f.first,
      exists (select 1 from app_pings p where p.install = f.install and p.day = f.first and p.words > 0)
        as wrote,
      exists (select 1 from app_pings p where p.install = f.install and p.day = f.first + 1) as d1,
      exists (select 1 from app_pings p where p.install = f.install and p.day between f.first + 7 and f.first + 13)
        as d7,
      exists (select 1 from app_pings p where p.install = f.install and p.day between f.first + 30 and f.first + 36)
        as d30
    from f
  ),
  w as (
    -- A week with no new device is complete at its Sunday.
    select s.week::date as week, count(c.first)::int as new, (count(*) filter (where c.wrote))::int as wrote,
      (count(*) filter (where c.d1))::int as d1, (count(*) filter (where c.d7))::int as d7,
      (count(*) filter (where c.d30))::int as d30, coalesce(max(c.first), s.week::date + 6) as newest
    from generate_series(v_from, date_trunc('week', v_today)::date, interval '7 days') as s (week)
    left join c on c.week = s.week::date
    group by s.week
  )
  select w.week, w.new, w.wrote,
    case when v_today > w.newest + 1 then w.d1 end,
    case when v_today > w.newest + 13 then w.d7 end,
    case when v_today > w.newest + 36 then w.d30 end
  from w
  order by w.week desc;
end $$;

-- Supabase gives new functions to anon and authenticated by default. Only a signed-in account may call
-- it, and vlo_owner() refuses every account but the owner's.
revoke all on function public.owner_returns from public, anon, authenticated;
grant execute on function public.owner_returns to authenticated;
