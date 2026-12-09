import { defineConfig } from 'tsdown';

// One build, so the four entries share one copy of the engine:
// - browser and universal use no Node APIs: they run in browsers, Deno, Bun and workers
// - node and cli add reading a QTI package from disk, and the qti-score command
export default defineConfig({
  entry: ['src/browser.ts', 'src/universal.ts', 'src/node.ts', 'src/cli.ts'],
  format: 'esm',
  platform: 'neutral',
  target: 'es2022',
  dts: true,
  sourcemap: true,
  clean: true,
  // the browser entry imports neither of these, so bundlers leave them out of browser builds
  external: ['@xmldom/xmldom', 'fflate', /^node:/],
});
