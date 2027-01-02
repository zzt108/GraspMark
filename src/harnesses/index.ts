/**
 * The harnesses that Graspmark knows. A harness is the program in which the AI runs, such as Claude Code. All that
 * belongs to one of them is in its own adapter, and everything else uses only `HarnessAdapter`.
 */
import { claudeCode } from './claudeCode';
import { codex } from './codex';
import { openCode } from './openCode';

/** What a call of a tool tells about the session that calls. */
export interface HarnessCall {
	/** The variables with which the harness has started the bridge. */
	environment: NodeJS.ProcessEnv;
	/** The `_meta` of the call. */
	meta: Record<string, unknown> | undefined;
}

export interface HarnessAdapter {
	/** The name with which the harness introduces itself to an MCP server. */
	client: string;
	/** The name for the user. */
	title: string;
	/** The id of the session that calls, as the harness tells it. */
	sessionOf(call: HarnessCall): unknown;
	/** A whole id of a session. It holds only signs that are harmless in an address. */
	session: RegExp;
	/** The address that opens a session. `id` fits the pattern. */
	linkOf(id: string): string;
}

const HARNESSES: HarnessAdapter[] = [claudeCode, openCode, codex];

/** Nothing for a harness that Graspmark does not know. */
export const adapterOf = (client: string) => HARNESSES.find((harness) => harness.client === client);
