// @ts-check
import tseslint from 'typescript-eslint';
import prettier from 'eslint-config-prettier';

export default tseslint.config(
  // Base TypeScript rules
  ...tseslint.configs.recommended,

  // Turn off ESLint formatting rules that conflict with Prettier
  prettier,

  {
    rules: {
      // Prefer `import type` for type-only imports
      '@typescript-eslint/consistent-type-imports': [
        'error',
        { prefer: 'type-imports', fixStyle: 'inline-type-imports' },
      ],

      // Allow unused vars prefixed with _ (e.g. _sdkKeyValue in snippet callbacks)
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],

      // `any` casts in tests are fine; warn elsewhere
      '@typescript-eslint/no-explicit-any': 'warn',

      // Non-null assertions are allowed but should be intentional
      '@typescript-eslint/no-non-null-assertion': 'warn',
    },
  },

  // In tests, non-null assertions on known-good values are intentional
  {
    files: ['src/__tests__/**/*.ts'],
    rules: {
      '@typescript-eslint/no-non-null-assertion': 'off',
    },
  },

  // Files to ignore
  {
    ignores: ['dist/**', 'node_modules/**'],
  },
);
