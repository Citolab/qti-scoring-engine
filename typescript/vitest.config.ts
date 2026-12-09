import { defineConfig } from 'vitest/config';
import { playwright } from '@vitest/browser-playwright';

// The same specs run twice: in Node, where XML goes through @xmldom/xmldom, and in real
// browsers, where the native DOMParser and XMLSerializer are used.
export default defineConfig({
  // the test fixtures live at the root of the repository, outside this package
  server: { fs: { allow: ['..'] } },
  test: {
    projects: [
      {
        test: {
          name: 'node',
          environment: 'node',
          include: ['test/**/*.spec.ts'],
        },
      },
      {
        test: {
          name: 'browser',
          include: ['test/**/*.spec.ts'],
          // reading packages from disk is Node only
          exclude: ['test/node/**'],
          browser: {
            enabled: true,
            headless: true,
            provider: playwright(),
            instances: [{ browser: 'chromium' }, { browser: 'firefox' }, { browser: 'webkit' }],
          },
        },
      },
    ],
  },
});
