/** The harnesses: their names, the links to their sessions, and the newer entries that the bridge stores. */
import { describe, expect, it } from 'vitest';
import { callingHarness, type NewEntries, sessionLink, withoutWrongEntries } from '../../src/harness.ts';

const UUID = '1b2c3d4e-0a1b-4c2d-8e3f-0123456789ab';
const CLAUDE = `local_${UUID}`;
const OPENCODE = 'ses_d2887252bffeJiAj1ahSsdBx3n';

const call = ({ variable, meta }: { variable?: string; meta?: Record<string, unknown> } = {}) => ({
	environment: { CLAUDE_CODE_HOST_SESSION_ID: variable },
	meta,
});

describe('the name of a harness (Work.HarnessShown)', () => {
	it.each([
		['claude-code', undefined, 'Claude Code'],
		['opencode', undefined, 'OpenCode'],
		['codex-mcp-client', 'Another title', 'Codex'],
		['my-agent', 'My Agent', 'My Agent'],
		['my-agent', undefined, 'my-agent'],
		['my-agent', ' \n', 'my-agent'],
		['my-agent', `My\r\n\tAgent ${'x'.repeat(60)}`, `My Agent ${'x'.repeat(31)}`],
		['my-agent', '🎨'.repeat(60), '🎨'.repeat(40)],
	])('of the client "%s" with the title %j is %j', (name, title, shown) => {
		expect(callingHarness({ name, title }, call())?.name).toBe(shown);
	});

	it('is missing if the client says none', () => {
		expect(callingHarness(undefined, call())).toBeUndefined();
		expect(callingHarness({ name: ' ' }, call())).toBeUndefined();
	});
});

describe('the link to a session (Work.SessionOpened)', () => {
	const linkOf = (name: string, told: Parameters<typeof call>[0]) => sessionLink(callingHarness({ name }, call(told))!);
	const openCode = (id: unknown) => ({ 'ai.opencode/sessionID': id });

	it.each([
		['claude-code', { variable: CLAUDE }, `claude://code/continue?session=${CLAUDE}`],
		['opencode', { meta: openCode(OPENCODE) }, `opencode://session/${OPENCODE}`],
		['codex-mcp-client', { meta: { threadId: UUID } }, `codex://threads/${UUID}`],
	])('of %s has its id', (name, told, link) => {
		expect(linkOf(name, told)).toBe(link);
	});

	it.each<[string, string, Parameters<typeof call>[0]]>([
		['Claude Code in a terminal', 'claude-code', {}],
		['OpenCode, started by Claude Code', 'opencode', { variable: CLAUDE }],
		['Codex, started by Claude Code', 'codex-mcp-client', { variable: CLAUDE }],
		['an unknown harness', 'my-agent', { variable: CLAUDE, meta: { ...openCode(OPENCODE), threadId: UUID } }],
		['an id that is no text', 'opencode', { meta: openCode(5) }],
		...['x&y', `${CLAUDE}&x=1`, `${CLAUDE}\n`, ` ${CLAUDE}`, UUID].map((variable) => [`the id ${JSON.stringify(variable)}`, 'claude-code', { variable }] as [string, string, object]),
		...['x&y', 'ses_', `ses_${'a'.repeat(65)}`, 'ses_a/b'].map((id) => [`the id ${JSON.stringify(id)}`, 'opencode', { meta: openCode(id) }] as [string, string, object]),
		...['x&y', `${UUID}/x`, CLAUDE].map((threadId) => [`the id ${JSON.stringify(threadId)}`, 'codex-mcp-client', { meta: { threadId } }] as [string, string, object]),
	])('is missing for %s', (_what, name, told) => {
		const harness = callingHarness({ name }, call(told))!;
		expect(harness).not.toHaveProperty('session');
		expect(sessionLink(harness)).toBeUndefined();
	});

	it('is missing if the stored id is no id, also when somebody has changed the file', () => {
		for (const client of ['claude-code', 'opencode', 'codex-mcp-client', 'my-agent']) {
			expect(sessionLink({ name: 'x', client, session: 'x&y' }), client).toBeUndefined();
		}
	});
});

describe('a newer entry', () => {
	const RIGHT: Required<NewEntries> = {
		harness: { name: 'OpenCode', client: 'opencode', session: OPENCODE, told: 1 },
		started: 1,
		project: 'C:\\Shop',
		asked: 2,
		sent: { round: 1, pr: 25, at: 3 },
		needs: { round: 1, minutes: 40 },
	};

	it('is kept if its form is right', () => {
		expect(withoutWrongEntries({ work: 'Icons', ...RIGHT })).toEqual({ work: 'Icons', ...RIGHT });
	});

	it.each<[keyof NewEntries, unknown]>([
		['harness', null],
		['harness', 'OpenCode'],
		['harness', { ...RIGHT.harness, name: undefined }],
		['harness', { ...RIGHT.harness, name: '' }],
		['harness', { ...RIGHT.harness, name: 'Open\nCode' }],
		['harness', { ...RIGHT.harness, name: 'x'.repeat(41) }],
		['harness', { ...RIGHT.harness, client: 5 }],
		['harness', { ...RIGHT.harness, session: 5 }],
		['harness', { ...RIGHT.harness, told: '09:00' }],
		['started', '09:00'],
		['project', 5],
		['asked', null],
		['sent', { at: 3 }],
		['sent', { round: 1 }],
		['sent', { round: 1, pr: '25', at: 3 }],
		['needs', { minutes: 40 }],
		['needs', { round: 1, minutes: 0 }],
		['needs', { round: 1, minutes: 1441 }],
		['needs', { round: 1, minutes: 1.5 }],
	])('"%s" counts as missing with %j, and the others stay', (name, wrong) => {
		const { [name]: _left, ...others } = RIGHT;
		const read = withoutWrongEntries({ work: 'Icons', ...RIGHT, [name]: wrong });
		expect(read).toEqual({ work: 'Icons', ...others });
		expect(read).not.toHaveProperty(name);
	});
});
