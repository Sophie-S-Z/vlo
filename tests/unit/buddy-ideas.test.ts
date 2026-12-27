import { describe, expect, it } from 'vitest';
import { ideaGroupOf, IDEAS } from '@/features/buddy/ideas';

describe('the buddy prompts', () => {
  it('has 20 different prompts in each group, with no em dash', () => {
    for (const prompts of Object.values(IDEAS)) {
      expect(prompts).toHaveLength(20);
      expect(new Set(prompts).size).toBe(20);
      for (const prompt of prompts) expect(prompt).not.toMatch(/\u2014/);
    }
  });

  it('picks the prompts that fit the project', () => {
    expect(ideaGroupOf(['memoir'])).toBe('memoir');
    expect(ideaGroupOf(['poetry'])).toBe('poetry');
    expect(ideaGroupOf(['novel', 'essay'])).toBe('novel');
  });
});
