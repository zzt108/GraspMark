import { expect, test } from 'vitest';
import { readWindowObservations } from './observed.ts';

test('"Set up Claude Code" shows the line and the folder, runs the line after a click in a terminal, and changes nothing at the second time', () => {
	const { bridge, skillFolder, asked, runsBefore, runs, runsLater, terminals, messages, askedAgain } = readWindowObservations().claudeSetUp!;
	const path = bridge.replaceAll('\\', '/');
	const same = (text: string) => text.replaceAll('\u00a0', ' ').toLowerCase();
	expect(same(asked)).toContain(same(`claude mcp add --scope user graspmark -- node "${path}"`));
	expect(same(asked)).toContain(same(skillFolder));
	expect(runsBefore).toBe(0);
	expect(runs.map((args) => args.map(same))).toEqual([['mcp', 'add', '--scope', 'user', 'graspmark', '--', 'node', same(path)]]);
	expect(terminals).toEqual(['Graspmark: Claude Code']);
	expect(messages).toEqual([expect.stringContaining('Claude Code is set up already: it is connected to Graspmark, and it has the skill.')]);
	expect(askedAgain).toBe(false);
	expect(runsLater).toEqual(runs);
});
