import { renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { recentItemIds } from '@/features/editor/places';
import { useContinue } from '@/features/library/useContinue';
import { db } from '@/lib/db';

function place(at: number) {
  return { anchor: null, head: null, from: 1, to: 1, at };
}

beforeEach(async () => {
  localStorage.clear();
  await db.delete();
  await db.open();
});

afterEach(() => {
  localStorage.clear();
});

test('recentItemIds gives the items with a place, the most recent first', () => {
  localStorage.setItem('vlo:places', JSON.stringify({ a: place(1), b: place(3), c: place(2) }));
  expect(recentItemIds()).toEqual(['b', 'c', 'a']);
});

test('recentItemIds gives nothing for a damaged value', () => {
  localStorage.setItem('vlo:places', '{not json');
  expect(recentItemIds()).toEqual([]);
});

test('useContinue skips a place whose item is not in this library', async () => {
  const now = Date.now();
  await db.projects.add({ id: 'p1', title: 'The lighthouse' } as never);
  await db.items.add({ id: 'i1', projectId: 'p1', title: 'Scene 4' } as never);
  localStorage.setItem('vlo:places', JSON.stringify({ gone: place(now), i1: place(now - 1) }));
  const { result } = renderHook(() => useContinue());
  await waitFor(() => {
    expect(result.current?.item.title).toBe('Scene 4');
  });
  expect(result.current?.project.title).toBe('The lighthouse');
});

test('useContinue is null with no place', async () => {
  const { result } = renderHook(() => useContinue());
  await waitFor(() => {
    expect(result.current).toBeNull();
  });
});
