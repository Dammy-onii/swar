import js from '@eslint/js';
import globals from 'globals';

export default [
  { ignores: ['dist/', 'archive/', 'ref/'] },
  js.configs.recommended,
  { files: ['src/**/*.js'], languageOptions: { globals: globals.browser } },
  { files: ['test/**/*.js', '*.config.js'], languageOptions: { globals: globals.node } },
  // The rules of the game run anywhere: no browser, no drawing.
  { files: ['src/rules/**/*.js'], languageOptions: { globals: globals['shared-node-browser'] } },
  {
    rules: {
      eqeqeq: 'error',
      'no-var': 'error',
      'prefer-const': ['error', { destructuring: 'all' }],
      'no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
    },
  },
];
