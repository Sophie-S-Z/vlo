import { ShareError, type RpcName } from '@/features/share/rpc';

/*
 * The database check of the owner page (Phase 23, Task D1). The owner runs each migration by hand, so the
 * live database can lack one that the app needs. Each check calls a function that its migration adds. A
 * function that does not exist gives the PostgREST error PGRST202. Any other answer, an error too, means
 * that the function exists. Each check but the one of 0021 sends a value that the database cannot read as
 * its type, so no function body runs and the check writes nothing. vlo_photo_bytes only reads its text.
 */

interface Check {
  migration: string;
  /** The first migration that can be missing when this check fails, for a migration with no function of its own. */
  from?: string;
  fn: RpcName;
  args: Record<string, unknown>;
}

export const NEEDED: readonly Check[] = [
  { migration: '0018', fn: 'sync_check', args: { p_space: 'x', p_token: '' } },
  { migration: '0019', fn: 'vlo_b64_length', args: { p_bytes: 'x' } },
  // The p_have input is new in 0020. An older leaderboard does not take it.
  { migration: '0020', fn: 'leaderboard', args: { p_period: 'week', p_today: 'x', p_have: [] } },
  { migration: '0021', fn: 'vlo_photo_bytes', args: { p_photo: '' } },
  // 0022 changes the leaderboard only, and the owner runs it before 0023.
  { migration: '0023', from: '0022', fn: 'vlo_hit', args: { p_kind: '', p_each: 'x', p_all: 'x' } },
  { migration: '0024', fn: 'owner_returns', args: { p_weeks: 'x' } },
];

const MISSING = 'Could not find the function';

/**
 * The first migrations that the live database lacks, or null when it has them all or the check cannot tell.
 * `from` and `to` are the same, except for a check that covers a migration with no function of its own.
 */
export async function missingMigrations(
  call: (fn: RpcName, args: Record<string, unknown>) => Promise<unknown>,
): Promise<{ from: string; to: string } | null> {
  for (const check of NEEDED) {
    const missing = await call(check.fn, check.args).then(
      () => false,
      (error: unknown) => error instanceof ShareError && error.reason.includes(MISSING),
    );
    if (missing) return { from: check.from ?? check.migration, to: check.migration };
  }
  return null;
}
