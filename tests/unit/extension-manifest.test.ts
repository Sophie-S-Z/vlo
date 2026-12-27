import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { VLO } from '../../extension/marks';

/* What the Chrome Web Store checks in the package (docs/extension-setup.md, part 4). */

const manifest = JSON.parse(readFileSync('extension/manifest.json', 'utf8')) as {
  description: string;
  permissions: string[];
  host_permissions?: string[];
  content_scripts: { matches: string[] }[];
  icons: Record<string, string>;
};

/** The width and the height in the header of a PNG file. */
function pngSize(path: string): [number, number] {
  const file = readFileSync(path);
  return [file.readUInt32BE(16), file.readUInt32BE(20)];
}

describe('the extension manifest', () => {
  it('has a description of at most 132 characters', () => {
    expect(manifest.description.length).toBeLessThanOrEqual(132);
  });

  it('runs at once only on Vlo, and asks for each other site', () => {
    expect(manifest.content_scripts.flatMap((script) => script.matches)).toEqual([`${VLO}/*`]);
    // The same site as the content script, so the browser shows no other warning.
    expect(manifest.host_permissions).toEqual([`${VLO}/*`]);
    expect(manifest.permissions).toEqual(['activeTab', 'scripting', 'storage']);
  });

  it('gives each icon at its own size', () => {
    expect(Object.keys(manifest.icons)).toEqual(['16', '32', '48', '128']);
    for (const [size, path] of Object.entries(manifest.icons))
      expect(pngSize(`extension/${path}`)).toEqual([Number(size), Number(size)]);
  });
});
