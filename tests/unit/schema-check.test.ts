import { describe, expect, it } from 'vitest';
import { missingMigrations, NEEDED } from '@/features/account/schemaCheck';
import { ShareError } from '@/features/share/rpc';

/** A fake call: the functions in `gone` give the PostgREST answer for a function that does not exist. */
const callWithout =
  (...gone: string[]) =>
  (fn: string) =>
    gone.includes(fn)
      ? Promise.reject(
          new ShareError(
            'server',
            undefined,
            `Could not find the function public.${fn}(p_x) in the schema cache`,
          ),
        )
      : Promise.reject(new ShareError('server', undefined, 'invalid input syntax for type integer: "x"'));

describe('the database check of the owner page (Phase 23, Task D1)', () => {
  it('finds nothing when each function exists, also when its input is bad', async () => {
    expect(await missingMigrations(callWithout())).toBeNull();
  });

  it('names the migration whose function is missing', async () => {
    expect(await missingMigrations(callWithout('owner_returns'))).toEqual({ from: '0024', to: '0024' });
  });

  it('names the range when a migration with no function of its own can be the missing one', async () => {
    expect(await missingMigrations(callWithout('vlo_hit', 'owner_returns'))).toEqual({
      from: '0022',
      to: '0023',
    });
  });

  it('gives the first missing migration, as the owner runs them in order', async () => {
    const all = NEEDED.map((check) => check.fn);
    expect(await missingMigrations(callWithout(...all))).toEqual({ from: '0018', to: '0018' });
  });

  it('a network error or an answer gives no line', async () => {
    expect(await missingMigrations(() => Promise.reject(new ShareError('offline')))).toBeNull();
    expect(await missingMigrations(() => Promise.resolve([]))).toBeNull();
  });

  it('gives each check a value that the database cannot read, so no function body runs', () => {
    for (const check of NEEDED)
      expect(
        Object.values(check.args).some((value) => value === 'x'),
        check.fn,
      ).toBe(check.fn !== 'vlo_photo_bytes');
  });
});
