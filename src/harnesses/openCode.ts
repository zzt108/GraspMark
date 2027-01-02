import type { HarnessAdapter } from './index';

export const openCode: HarnessAdapter = {
	client: 'opencode',
	title: 'OpenCode',
	sessionOf: ({ meta }) => meta?.['ai.opencode/sessionID'],
	session: /^ses_[\da-z]{1,64}$/i,
	linkOf: (id) => `opencode://session/${id}`,
};
