import { returnShare, type OwnerWeek } from './owner';
import { dayText, n, TableBox } from './ownerCharts';

/*
 * Do writers come back? (Phase 21, Task 6, migration 0024.) One row for each week of new devices, newest
 * first, from the daily counts only. A share stays "Not yet" until its days have passed for each device.
 */

const MEASURES = [
  { key: 'wrote', label: 'Wrote on the first day' },
  { key: 'day1', label: 'Back on day 1' },
  { key: 'day7', label: 'Back on day 7' },
  { key: 'day30', label: 'Back on day 30' },
] as const;

/** A share of the week's new devices, with the count under it. */
function Share({ count, fresh }: { count: number | null; fresh: number }) {
  if (count === null) return <td className="py-2 pr-4 align-top text-muted">{returnShare(count, fresh)}</td>;
  return (
    <td className="py-2 pr-4 align-top">
      <span className="block font-semibold">{returnShare(count, fresh)}</span>
      <span className="block text-xs text-muted">
        {n(count)} of {n(fresh)}
      </span>
    </td>
  );
}

export function Returns({ weeks }: { weeks: OwnerWeek[] }) {
  return (
    <section aria-labelledby="owner-returns" className="grid content-start gap-3">
      <h2 id="owner-returns" className="font-display text-2xl font-semibold">
        Do writers come back?
      </h2>
      <TableBox name={{ labelledBy: 'owner-returns' }}>
        <table aria-labelledby="owner-returns" className="w-full min-w-[40rem] text-sm">
          <thead>
            <tr className="text-left text-muted">
              <th className="py-2 pr-4 font-medium">Week from</th>
              <th className="py-2 pr-4 font-medium">New devices</th>
              {MEASURES.map((x) => (
                <th key={x.key} className="py-2 pr-4 font-medium">
                  {x.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="tabular-nums">
            {weeks.map((w) => (
              <tr key={w.week} className="border-t border-rule">
                <th scope="row" className="py-2 pr-4 text-left align-top font-medium whitespace-nowrap">
                  {dayText(w.week)}
                </th>
                <td className="py-2 pr-4 align-top font-semibold">{n(w.new)}</td>
                {w.new === 0 ? (
                  <td colSpan={MEASURES.length} className="py-2 pr-4 align-top text-muted">
                    No new devices
                  </td>
                ) : (
                  MEASURES.map((x) => <Share key={x.key} count={w[x.key]} fresh={w.new} />)
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </TableBox>
      <p className="text-sm text-muted">
        A row holds the devices that sent their first daily count in that week. Day 1 is the next day. Day 7
        is days 7 to 13, and day 30 is days 30 to 36. A share shows &quot;Not yet&quot; until its days have
        passed for each device of the week.
      </p>
    </section>
  );
}
