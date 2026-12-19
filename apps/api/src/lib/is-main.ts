import { basename, extname } from 'node:path';
import { pathToFileURL } from 'node:url';

/**
 * True when this module is the script being run (`tsx src/db/seed.ts`, `node dist/seed-demo.js`),
 * not merely imported.
 *
 * - Compares file URLs, so Windows paths (C:\...) work as well as Mac/Linux.
 * - `scriptName` must match the running file's name too. When the build bundles several modules into
 *   one file (seed.ts ends up inside dist/seed-demo.js), every bundled module shares the same URL,
 *   so the URL alone can't tell them apart.
 */
export function isMain(moduleUrl: string, scriptName: string): boolean {
  const entry = process.argv[1];
  if (entry === undefined) return false;
  const name = basename(entry, extname(entry));
  return name === scriptName && pathToFileURL(entry).href === moduleUrl;
}
