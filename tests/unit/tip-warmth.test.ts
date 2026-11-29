import { afterEach, beforeAll, expect, test, vi } from 'vitest';
import { warmTips } from '@/ui/tipWarmth';

const root = document.documentElement;

beforeAll(() => {
  warmTips();
});

afterEach(() => {
  vi.useRealTimers();
  document.body.innerHTML = '';
  root.removeAttribute('data-tips-warm');
});

function over(target: Element) {
  target.dispatchEvent(new Event('pointerover', { bubbles: true }));
}

test('the tips warm after the first tip waits, and cool after the pointer leaves them', () => {
  vi.useFakeTimers();
  document.body.innerHTML = '<button class="vlo-tip" data-tip="Bold"><svg></svg></button><p>Text</p>';
  const tip = document.querySelector('svg');
  const text = document.querySelector('p');
  if (!tip || !text) throw new Error('No fixture');

  over(tip);
  vi.advanceTimersByTime(399);
  expect(root.hasAttribute('data-tips-warm')).toBe(false);
  vi.advanceTimersByTime(1);
  expect(root.hasAttribute('data-tips-warm')).toBe(true);

  over(text);
  vi.advanceTimersByTime(200);
  over(tip);
  vi.advanceTimersByTime(500);
  expect(root.hasAttribute('data-tips-warm')).toBe(true);

  over(text);
  vi.advanceTimersByTime(300);
  expect(root.hasAttribute('data-tips-warm')).toBe(false);
});

test('a short pass over a tip does not warm the tips', () => {
  vi.useFakeTimers();
  document.body.innerHTML = '<button class="vlo-tip" data-tip="Bold"></button><p>Text</p>';
  const [tip, text] = [document.querySelector('button'), document.querySelector('p')];
  if (!tip || !text) throw new Error('No fixture');
  over(tip);
  vi.advanceTimersByTime(200);
  over(text);
  vi.advanceTimersByTime(1_000);
  expect(root.hasAttribute('data-tips-warm')).toBe(false);
});
