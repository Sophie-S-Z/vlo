import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

/* Code review fix (spec section 10): a model load that ends after Pen mode or a cancel frees its model. */

const created: {
  unload: ReturnType<typeof vi.fn>;
  reload: ReturnType<typeof vi.fn>;
  finish: () => void;
}[] = [];
/** Ends the answer that the mocked engine streams now. */
let endAnswer: (() => void) | null = null;

vi.mock('@mlc-ai/web-llm', () => ({
  CreateMLCEngine: () =>
    new Promise((resolve) => {
      const engine = {
        unload: vi.fn(() => Promise.resolve()),
        reload: vi.fn(() => Promise.resolve()),
        setInitProgressCallback: vi.fn(),
        interruptGenerate: vi.fn(),
        chat: {
          completions: {
            create: () =>
              Promise.resolve({
                async *[Symbol.asyncIterator]() {
                  await new Promise<void>((done) => {
                    endAnswer = done;
                  });
                  yield { choices: [{ delta: { content: 'Tide.' } }] };
                },
              }),
          },
        },
      };
      created.push({
        unload: engine.unload,
        reload: engine.reload,
        finish: () => {
          resolve(engine);
        },
      });
    }),
}));

class NoObserver {
  observe() {
    return undefined;
  }
  takeRecords() {
    return [];
  }
  disconnect() {
    return undefined;
  }
}

beforeEach(() => {
  created.length = 0;
  endAnswer = null;
  vi.stubGlobal('PerformanceObserver', NoObserver);
  Object.defineProperty(navigator, 'gpu', {
    configurable: true,
    value: { requestAdapter: () => Promise.resolve({}) },
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  Reflect.deleteProperty(navigator, 'gpu');
});

/** Waits until the mocked library has started an engine. */
async function started(count: number) {
  await vi.waitFor(() => {
    expect(created).toHaveLength(count);
  });
}

describe('loadWebLlm', () => {
  test('an unload during the load frees the model and refuses the engine', async () => {
    const { loadWebLlm, unloadWebLlm, WEBLLM_MODELS, LOAD_CANCELLED } =
      await import('@/features/ai/engine/webllm');
    const model = WEBLLM_MODELS[0]?.id ?? '';
    const load = loadWebLlm(model, () => undefined);
    await started(1);
    await unloadWebLlm();
    created[0]?.finish();
    await expect(load).rejects.toThrow(LOAD_CANCELLED);
    expect(created[0]?.unload).toHaveBeenCalledTimes(1);

    // A cancel works the same way, and the next load starts a new engine.
    const { cancelWebLlmLoad } = await import('@/features/ai/engine/webllm');
    const second = loadWebLlm(model, () => undefined);
    await started(2);
    cancelWebLlmLoad();
    created[1]?.finish();
    await expect(second).rejects.toThrow(LOAD_CANCELLED);

    const third = loadWebLlm(model, () => undefined);
    await started(3);
    created[2]?.finish();
    await expect(third).resolves.toMatchObject({ id: 'webllm' });
    expect(created[2]?.unload).not.toHaveBeenCalled();
    await unloadWebLlm();
    expect(created[2]?.unload).toHaveBeenCalledTimes(1);
  });

  test('a load of another model during an answer fails, and the engine does not reload', async () => {
    const { loadWebLlm, loadWebLlmScorer, unloadWebLlm, WEBLLM_MODELS } =
      await import('@/features/ai/engine/webllm');
    const load = loadWebLlm(WEBLLM_MODELS[0]?.id ?? '', () => undefined);
    await started(1);
    created[0]?.finish();
    const engine = await load;
    const answer = engine.generate({ system: 'Write.', messages: [], maxTokens: 10 })[Symbol.asyncIterator]();
    const first = answer.next();
    await vi.waitFor(() => {
      expect(endAnswer).not.toBeNull();
    });
    await expect(loadWebLlmScorer(WEBLLM_MODELS[1]?.id ?? '', () => undefined)).rejects.toThrow(
      'The co-writer is using the model.',
    );
    expect(created[0]?.reload).not.toHaveBeenCalled();
    endAnswer?.();
    expect(await first).toEqual({ done: false, value: 'Tide.' });
    await answer.return?.(undefined);
    await unloadWebLlm();
  });
});
