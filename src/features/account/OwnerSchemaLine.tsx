import { TriangleAlert } from 'lucide-react';
import { useEffect, useState } from 'react';
import { accountRpc } from './auth';
import { missingMigrations } from './schemaCheck';

/** One line at the top of the owner page when the live database lacks a migration (Phase 23, Task D1). */
export function OwnerSchemaLine() {
  const [missing, setMissing] = useState<{ from: string; to: string } | null>(null);
  useEffect(() => {
    let live = true;
    void missingMigrations((fn, args) => accountRpc(fn, args)).then((found) => {
      if (live) setMissing(found);
    });
    return () => {
      live = false;
    };
  }, []);
  if (!missing) return null;
  return (
    <p className="flex gap-2 text-sm" data-vlo-schema-check="">
      <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-accent-text" />
      {missing.from === missing.to
        ? `The live database lacks migration ${missing.from}.`
        : `The live database lacks migration ${missing.from} or ${missing.to}.`}{' '}
      Run the migrations from supabase/migrations in the Supabase SQL Editor, in order, from the first one
      that the database lacks. Parts of Vlo that need them do not work until then.
    </p>
  );
}
