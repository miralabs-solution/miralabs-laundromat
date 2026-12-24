import js from '@eslint/js';
import tseslint from 'typescript-eslint';

const CROSS_MODULE_PATTERNS = {
  group: [
    '../mod-*/domain/*',
    '../mod-*/application/*',
    '../mod-*/infrastructure/*',
    '../mod-*/src/*',
    '../../mod-*/*',
    '@laundro/mod-*/*',
  ],
  message:
    'Cross-module communication must use the target module public index.ts entry point or EventBusPort.',
};

export default tseslint.config(
  {
    ignores: [
      '**/node_modules/**',
      '**/.next/**',
      '**/dist/**',
      '**/.turbo/**',
      '**/coverage/**',
      'packages/db/src/migrations/**',
      'apps/web/next-env.d.ts',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
    },
  },
  {
    files: ['packages/modules/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [CROSS_MODULE_PATTERNS],
        },
      ],
    },
  },
  {
    files: [
      'packages/modules/*/domain/**/*.{ts,tsx}',
      'packages/modules/*/src/domain/**/*.{ts,tsx}',
    ],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            CROSS_MODULE_PATTERNS,
            {
              group: [
                'next',
                'next/*',
                'react',
                'react/*',
                '@supabase/*',
                'drizzle-orm',
                'drizzle-orm/*',
                'postgres',
                '@laundro/db',
                '@laundro/db/*',
                '@laundro/adapter-*',
                '@laundro/adapters',
                '@laundro/adapters/*',
                '**/packages/adapters/**',
              ],
              message:
                'Domain layer must remain pure. External frameworks, SDKs, database clients, and adapters are forbidden.',
            },
          ],
        },
      ],
    },
  },
  {
    files: [
      'packages/modules/*/application/**/*.{ts,tsx}',
      'packages/modules/*/src/application/**/*.{ts,tsx}',
    ],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            CROSS_MODULE_PATTERNS,
            {
              group: [
                '@supabase/*',
                'drizzle-orm',
                'drizzle-orm/*',
                'postgres',
                '@laundro/adapter-*',
                '@laundro/adapters',
                '@laundro/adapters/*',
                '**/packages/adapters/**',
              ],
              message:
                'Application layer must depend solely on its own domain, @laundro/kernel, and @laundro/ports. Adapters and external SDKs are strictly forbidden.',
            },
          ],
        },
      ],
    },
  }
);
