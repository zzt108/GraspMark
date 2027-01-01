import eslint from '@eslint/js';
import { defineConfig } from 'eslint/config';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default defineConfig(
	{ ignores: ['dist/', 'out/', 'test/out/'] },
	{
		files: ['**/*.ts', '**/*.js', '**/*.mjs'],
		extends: [eslint.configs.recommended, tseslint.configs.recommended],
		languageOptions: { globals: { ...globals.browser, ...globals.node } },
		linterOptions: { reportUnusedDisableDirectives: 'warn' },
		rules: {
			semi: [2, 'always'],
			'@typescript-eslint/no-unused-vars': 0,
			'@typescript-eslint/no-explicit-any': 0,
			'@typescript-eslint/explicit-module-boundary-types': 0,
			'@typescript-eslint/no-non-null-assertion': 0,
		},
	},
	{
		files: ['test/window/**'],
		rules: {
			'no-restricted-syntax': [
				'error',
				{
					selector:
						"CallExpression:matches([callee.name='writeFileSync'], [callee.property.name='writeFileSync']):matches([arguments.0.name='settingsFile'], [arguments.0.property.name='settingsFile'])",
					message: 'VS Code can miss a change of its settings while it starts. Use `settings` of `WindowPlan`.',
				},
			],
		},
	},
);
