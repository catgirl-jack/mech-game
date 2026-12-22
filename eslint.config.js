import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';

const engineMessage = 'The engine must give the same result everywhere, for the same inputs.';

const outsideWorld = [
  ...['globalThis', 'window', 'self', 'global', 'process', 'document', 'navigator'],
  ...['localStorage', 'sessionStorage', 'indexedDB', 'fetch', 'crypto'],
  ...['Date', 'performance', 'setTimeout', 'setInterval', 'setImmediate', 'requestAnimationFrame'],
];

export default tseslint.config(
  { ignores: ['dist', 'playwright-report', 'test-results'] },
  js.configs.recommended,
  ...tseslint.configs.strict,
  { files: ['src/ui/**'], languageOptions: { globals: globals.browser } },
  { files: ['tools/**', '*.config.*'], languageOptions: { globals: globals.node } },
  {
    // The engine holds the rules. It knows nothing about the screen, the clock or true randomness.
    files: ['src/engine/**/*.{ts,tsx}'],
    ignores: ['**/*.test.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: [{ group: ['react', 'react-dom', 'react/*', 'node:*', '**/ui/**'], message: engineMessage }] },
      ],
      'no-restricted-globals': [
        'error',
        ...outsideWorld.map((name) => ({ name, message: engineMessage })),
      ],
      'no-restricted-properties': ['error', { object: 'Math', property: 'random', message: engineMessage }],
    },
  },
);
