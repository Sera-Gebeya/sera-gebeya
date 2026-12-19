import { defineConfig } from 'tsup';

export default defineConfig({
  // server: the API. migrate + seed-demo: run before the server starts on each deploy.
  entry: { server: 'src/server.ts', migrate: 'src/db/migrate.ts', 'seed-demo': 'src/db/seed-demo.ts' },
  format: ['esm'],
  target: 'node22',
  platform: 'node',
  sourcemap: true,
  clean: true,
  // Bundle the workspace package so production doesn't need TypeScript.
  noExternal: ['@sera/shared'],
});
