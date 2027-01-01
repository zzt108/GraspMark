import { expect, test } from 'vitest';
import { readWindowObservations } from './observed.ts';

test('"Connect Claude Code" shows the line, runs it after a click in a terminal, and runs nothing at the second time', () => {
	const { bridge, asked, runsBefore, runs, runsLater, terminals, messages, askedAgain } = readWindowObservations().claudeConnected!;
	const path = bridge.replaceAll('\\', '/');
	const same = (text: string) => text.replaceAll('\u00a0', ' ').toLowerCase();
	expect(same(asked)).toContain(same(`claude mcp add --scope user graspmark -- node "${path}"`));
	expect(runsBefore).toBe(0);
	expect(runs.map((args) => args.map(same))).toEqual([['mcp', 'add', '--scope', 'user', 'graspmark', '--', 'node', same(path)]]);
	expect(terminals).toEqual(['Graspmark: Claude Code']);
	expect(messages).toEqual([expect.stringContaining('Claude Code is already connected to Graspmark.')]);
	expect(askedAgain).toBe(false);
	expect(runsLater).toEqual(runs);
});
