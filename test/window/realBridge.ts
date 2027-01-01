/** Claude's side of a real bridge, for the run with real windows. Node runs this file itself, so it imports nothing of `src/`. */
import { dirname } from 'node:path';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

export interface RealBridge {
	/** The text of the answer. */
	call(tool: string, asked: Record<string, unknown>): Promise<string>;
	close(): Promise<void>;
}

/** Starts the program as Claude Code does. `graspmarkHome` stands for `~/.graspmark`. */
export async function startBridge(program: string, graspmarkHome: string): Promise<RealBridge> {
	const client = new Client({ name: 'test', version: '1.0.0' });
	const env = { ...process.env, GRASPMARK_HOME: graspmarkHome } as Record<string, string>;
	await client.connect(new StdioClientTransport({ command: process.execPath, args: [program], env, cwd: dirname(program), stderr: 'inherit' }));
	return {
		async call(tool, asked) {
			const { content } = await client.callTool({ name: tool, arguments: asked });
			return (content as { type: string; text?: string }[]).map(({ text }) => text ?? '').join('\n');
		},
		close: () => client.close(),
	};
}
