import { defineConfig } from 'tsdown';

export default defineConfig({
  entry: ['src/browser.ts', 'src/universal.ts'],
  format: 'esm',
  platform: 'neutral',
  target: 'es2022',
  dts: true,
  sourcemap: true,
  clean: true,
  // keep the xmldom import external: the browser entry never imports it, so bundlers drop it
  external: ['@xmldom/xmldom'],
});
