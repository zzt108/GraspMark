/**@type {import('eslint').Linter.Config} */
// eslint-disable-next-line no-undef
module.exports = {
	root: true,
	parser: '@typescript-eslint/parser',
	plugins: ['@typescript-eslint'],
	extends: ['eslint:recommended', 'plugin:@typescript-eslint/recommended'],
	rules: {
		semi: [2, 'always'],
		'@typescript-eslint/no-unused-vars': 0,
		'@typescript-eslint/no-explicit-any': 0,
		'@typescript-eslint/explicit-module-boundary-types': 0,
		'@typescript-eslint/no-non-null-assertion': 0,
	},
	overrides: [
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
	],
	env: {
		browser: true,
		node: true,
	},
	ignorePatterns: ['test/out/'],
};
