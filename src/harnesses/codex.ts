import type { HarnessAdapter } from './index';

export const codex: HarnessAdapter = {
	client: 'codex-mcp-client',
	title: 'Codex',
	sessionOf: ({ meta }) => meta?.threadId,
	session: /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i,
	linkOf: (id) => `codex://threads/${id}`,
};
