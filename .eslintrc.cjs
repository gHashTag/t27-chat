/* eslint-env node */
module.exports = {
  root: true,
  parser: '@typescript-eslint/parser',
  parserOptions: { ecmaVersion: 2022, sourceType: 'module', ecmaFeatures: { jsx: true } },
  plugins: ['react-hooks'],
  settings: { react: { version: '18' } },
  env: { browser: true, es2022: true },
  ignorePatterns: ['dist/', 'node_modules/'],
  rules: {
    // The 2026-12-18 outage: a useEffect nested in an useEffect crashed the
    // framed chat with React #321. Hooks are not optional here.
    'react-hooks/rules-of-hooks': 'error',
    'react-hooks/exhaustive-deps': 'warn',
  },
  overrides: [
    {
      files: ['*.ts', '*.tsx'],
      parser: '@typescript-eslint/parser',
      rules: {},
    },
  ],
}