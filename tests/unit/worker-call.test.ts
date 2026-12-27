import { afterEach, describe, expect, it, vi } from 'vitest';
import { answerCalls } from '@/lib/workerCall';

interface Scope {
  onmessage: ((event: { data: { id: number; request: string } }) => void) | null;
  postMessage: (reply: unknown) => void;
}

afterEach(() => vi.unstubAllGlobals());

describe('answerCalls', () => {
  it('answers each call in turn, and a failed call does not stop the next', async () => {
    const replies: unknown[] = [];
    const scope: Scope = { onmessage: null, postMessage: (reply) => replies.push(reply) };
    vi.stubGlobal('self', scope);
    const log: string[] = [];
    const ends: Record<string, () => void> = {};
    answerCalls<{ request: string; result: string }>(async (request) => {
      log.push(`start ${request}`);
      await new Promise<void>((resolve) => (ends[request] = resolve));
      log.push(`end ${request}`);
      if (request === 'a') throw new Error('fails');
      return request;
    });

    scope.onmessage?.({ data: { id: 1, request: 'a' } });
    scope.onmessage?.({ data: { id: 2, request: 'b' } });
    await vi.waitFor(() => {
      expect(ends.a).toBeDefined();
    });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(log).toEqual(['start a']);

    ends.a?.();
    await vi.waitFor(() => {
      expect(ends.b).toBeDefined();
    });
    ends.b?.();
    await vi.waitFor(() => {
      expect(replies).toHaveLength(2);
    });
    expect(log).toEqual(['start a', 'end a', 'start b', 'end b']);
    expect(replies).toEqual([
      { id: 1, error: true },
      { id: 2, result: 'b' },
    ]);
  });
});
