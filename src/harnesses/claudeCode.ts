import type { HarnessAdapter } from './index';

/** Its session is known only in the desktop app. */
export const claudeCode: HarnessAdapter = {
	client: 'claude-code',
	title: 'Claude Code',
	// A harness that Claude Code has started inherits this variable, so only this adapter may read it.
	sessionOf: ({ environment }) => environment.CLAUDE_CODE_HOST_SESSION_ID,
	session: /^local_[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i,
	// Not documented. Seen working with the app of January 2027.
	linkOf: (id) => `claude://code/continue?session=${id}`,
};
