import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { RESOLVED_THEMES } from '@/app/preferences';
import { THEMES } from '@/app/themes';

const css = readFileSync('src/styles/themes.css', 'utf8');

function themeBlock(theme: string): Record<string, string> {
  const match = new RegExp(`\\[data-theme='${theme}'\\][^{]*\\{([^}]*)\\}`).exec(css);
  if (!match?.[1]) throw new Error(`No block for theme ${theme}`);
  const vars: Record<string, string> = {};
  for (const [, name, value] of match[1].matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6})/g)) {
    if (name && value) vars[name] = value.toLowerCase();
  }
  return vars;
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

describe.each(RESOLVED_THEMES)('theme %s', (theme) => {
  const vars = themeBlock(theme);
  test.each(['text', 'muted', 'accent-text'])('--%s meets WCAG AA on --bg and --surface', (fg) => {
    const color = vars[fg];
    expect(color, `--${fg} in ${theme}`).toBeDefined();
    for (const bg of ['bg', 'surface']) {
      const back = vars[bg];
      expect(back, `--${bg} in ${theme}`).toBeDefined();
      expect(contrast(color ?? '', back ?? '')).toBeGreaterThanOrEqual(4.5);
    }
  });

  test('--accent meets 3:1 for large text and icons on --bg', () => {
    expect(contrast(vars.accent ?? '', vars.bg ?? '')).toBeGreaterThanOrEqual(3);
  });

  test('a focused or picked start card meets 3:1 against a card at rest', () => {
    // Its 2 px ring of --text covers the 1 px --rule border and 1 px of --surface inside it.
    expect(contrast(vars.text ?? '', vars.surface ?? '')).toBeGreaterThanOrEqual(3);
  });
});

test('the Contrast theme meets 7:1 for text and 3:1 for borders', () => {
  const vars = themeBlock('contrast');
  for (const fg of ['text', 'muted', 'accent-text'])
    for (const bg of ['bg', 'surface'])
      expect(contrast(vars[fg] ?? '', vars[bg] ?? '')).toBeGreaterThanOrEqual(7);
  expect(contrast(vars['on-accent'] ?? '', vars.accent ?? '')).toBeGreaterThanOrEqual(7);
  expect(contrast(vars.rule ?? '', vars.surface ?? '')).toBeGreaterThanOrEqual(3);
});

test('spec colors are present unchanged', () => {
  expect(themeBlock('ink')).toMatchObject({
    bg: '#0b0e14',
    surface: '#14171e',
    text: '#ebe9e5',
    muted: '#979ba3',
    rule: '#282b32',
    accent: '#a9d4b3',
  });
  expect(themeBlock('paper')).toMatchObject({
    bg: '#f5f4f1',
    surface: '#fcfcf9',
    text: '#141a23',
    muted: '#5b616a',
    rule: '#dfded9',
    accent: '#689373',
  });
  expect(themeBlock('sepia')).toMatchObject({ bg: '#efe3cc', text: '#3a2e22', accent: '#325e3f' });
});

test('text on the accent color meets WCAG AA in every theme', () => {
  for (const theme of RESOLVED_THEMES) {
    const vars = themeBlock(theme);
    expect(contrast(vars['on-accent'] ?? '', vars.accent ?? ''), theme).toBeGreaterThanOrEqual(4.5);
  }
});

test('an unchecked switch has a --muted border, which meets 3:1 for controls in every theme', () => {
  const switchSource = readFileSync('src/ui/switch.tsx', 'utf8');
  expect(switchSource).toMatch(/rounded-full border border-muted bg-rule/);
  for (const theme of RESOLVED_THEMES) {
    const vars = themeBlock(theme);
    expect(contrast(vars.muted ?? '', vars.surface ?? '')).toBeGreaterThanOrEqual(3);
    expect(contrast(vars.muted ?? '', vars.bg ?? '')).toBeGreaterThanOrEqual(3);
  }
});

/** The color seen when `fg` is drawn at `alpha` opacity over `bg`. */
function blend(fg: string, bg: string, alpha: number): string {
  const channel = (hex: string, i: number) => parseInt(hex.slice(i, i + 2), 16);
  return `#${[1, 3, 5]
    .map((i) =>
      Math.round(alpha * channel(fg, i) + (1 - alpha) * channel(bg, i))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
}

test('dimmed lines in focus mode still meet WCAG AA in every theme', () => {
  const editorCss = readFileSync('src/styles/editor.css', 'utf8');
  const opacity = Number(/\.vlo-dim\s*\{[^}]*opacity:\s*([\d.]+)/.exec(editorCss)?.[1]);
  expect(opacity).toBeGreaterThan(0);
  for (const theme of RESOLVED_THEMES.filter((t) => t !== 'contrast')) {
    const vars = themeBlock(theme);
    for (const bg of ['bg', 'surface']) {
      const back = vars[bg] ?? '';
      const seen = blend(vars.text ?? '', back, opacity);
      expect(contrast(seen, back), `${theme} on --${bg}`).toBeGreaterThanOrEqual(4.5);
    }
  }
});

test('each atmosphere has a photograph, a picture for Settings and a color scheme that matches its tone', () => {
  const atmospheres = readFileSync('src/styles/atmospheres.css', 'utf8');
  for (const theme of RESOLVED_THEMES) {
    const info = THEMES[theme];
    const block = new RegExp(`\\[data-theme='${theme}'\\] \\{([^}]*)\\}`).exec(atmospheres)?.[1] ?? '';
    for (const layer of ['photo', 'thumb']) {
      const url = new RegExp(
        `--atmosphere-${layer}: url\\('\\.\\./(assets/backdrops/[\\w-]+\\.webp)'\\)`,
      ).exec(block)?.[1];
      expect(url !== undefined, `${theme} ${layer}`).toBe(info.atmosphere);
      if (url) expect(existsSync(`src/${url}`), url).toBe(true);
    }
    // The veil keeps text readable: most of the middle of the screen is the theme color.
    if (info.atmosphere)
      expect(Number(/--veil-mid: (\d+)%/.exec(block)?.[1]), theme).toBeGreaterThanOrEqual(55);
    const colors = new RegExp(`\\[data-theme='${theme}'\\][^{]*\\{([^}]*)\\}`).exec(css)?.[1] ?? '';
    expect(colors, theme).toContain(`color-scheme: ${info.tone};`);
  }
});
