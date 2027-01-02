/** Claude's side of the bridge: the client of the MCP SDK, with the server in this process or with the real program. */
import { dirname } from 'node:path';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { bridgeServer } from '../../src/bridge/server';
import type { BridgeOnDisk } from './bridgeOnDisk';
import { VERSION, writeBridge } from './bridgeProgram';

export interface Answer {
	/** The first word. */
	is: string;
	/** All that the bridge says itself. */
	says: string;
	/** What follows as a text of its own. */
	texts: string[];
	isError: boolean;
}

export class BridgeClient {
	private readonly client: Client;
	/** What the real program has printed as an error. */
	errors = '';

	/** What the harness says of itself in the handshake. */
	constructor(harness: { name: string; title?: string } = { name: 'test' }) {
		this.client = new Client({ version: '1.0.0', ...harness });
	}

	/** The server in this process, with the false windows and the clock of `disk`. */
	async connect(disk: BridgeOnDisk): Promise<this> {
		const [ours, theirs] = InMemoryTransport.createLinkedPair();
		await bridgeServer(disk.windows, disk.outside, VERSION).connect(theirs);
		await this.client.connect(ours);
		return this;
	}

	/** The real program, as Claude Code starts it. `before` is a script that runs in it first. */
	start(disk: BridgeOnDisk, before?: string): Promise<this> {
		writeBridge(disk.outside.program);
		return this.startCopy(disk.outside.program, disk, before);
	}

	/** The same with a program that is there already. */
	async startCopy(program: string, disk: BridgeOnDisk, before?: string): Promise<this> {
		const { environment, home } = disk.outside;
		const transport = new StdioClientTransport({
			command: process.execPath,
			args: [...(before ? ['--import', `data:text/javascript,${encodeURIComponent(before)}`] : []), program],
			env: { ...(environment as Record<string, string>), USERPROFILE: home, HOME: home },
			cwd: dirname(program),
			stderr: 'pipe',
		});
		transport.stderr!.on('data', (part: Buffer) => (this.errors += part.toString()));
		await this.client.connect(transport);
		return this;
	}

	get instructions(): string {
		return this.client.getInstructions() ?? '';
	}

	get version(): string | undefined {
		return this.client.getServerVersion()?.version;
	}

	async tools() {
		return (await this.client.listTools()).tools;
	}

	async call(name: string, asked: Record<string, unknown>, meta?: Record<string, unknown>): Promise<Answer> {
		const { content, isError = false } = (await this.client.callTool({ name, arguments: asked, _meta: meta })) as CallToolResult;
		const [says = '', ...texts] = content.map((part) => (part.type === 'text' ? part.text : part.type));
		return { is: /^\w[^\n]*/.exec(says)?.[0] ?? '', says, texts, isError };
	}

	close(): Promise<void> {
		return this.client.close();
	}
}
