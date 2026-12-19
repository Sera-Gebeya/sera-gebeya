import { pathToFileURL } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import { isMain } from '../src/lib/is-main';

const original = process.argv[1];
afterEach(() => {
  process.argv[1] = original as string;
});

describe('isMain', () => {
  it('matches the running script', () => {
    process.argv[1] = '/home/me/sera-gebeya/apps/api/src/db/seed.ts';
    expect(isMain(pathToFileURL(process.argv[1]).href, 'seed')).toBe(true);
    expect(isMain('file:///somewhere/else.ts', 'seed')).toBe(false);
  });

  it('tells bundled modules apart by script name', () => {
    // In dist/seed-demo.js, seed.ts and seed-demo.ts share one file URL.
    process.argv[1] = '/app/apps/api/dist/seed-demo.js';
    const bundleUrl = pathToFileURL(process.argv[1]).href;
    expect(isMain(bundleUrl, 'seed-demo')).toBe(true);
    expect(isMain(bundleUrl, 'seed')).toBe(false);
  });
});
