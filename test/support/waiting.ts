/** The command `wait` in this process, with a clock that stands still until the test lets a second pass. */
import type { Outside } from '../../src/bridge/outside';
import { waitForUser, type WaitEnd } from '../../src/bridge/wait';

export interface WaitCommand {
	program: string;
	memory: string;
	isAfterPause: boolean;
}

/** The parts of a command as an answer of the bridge names it. */
export function partsOf(command: string): WaitCommand {
	const [, program, memory, option] = /^node "([^"]+)" wait "([^"]+)"( --after-pause)?$/.exec(command) ?? [];
	if (!program || !memory) throw new Error('The bridge names no command that Claude could start.');
	return { program, memory, isAfterPause: option !== undefined };
}

export class Waiting {
	end: WaitEnd | undefined;
	private failure: unknown;
	private wake: (() => void) | undefined;
	/** Ends when the command sleeps or has ended. */
	private rests!: Promise<void>;
	private hasRest!: () => void;

	constructor(command: string, outside: Outside) {
		this.begin();
		const pause = (milliseconds: number) =>
			new Promise<void>((resolve, reject) => {
				// The examples count in seconds.
				if (milliseconds !== 1000) reject(new Error(`The command sleeps for ${milliseconds} ms.`));
				this.wake = resolve;
				this.hasRest();
			});
		const { memory, isAfterPause } = partsOf(command);
		waitForUser(memory, isAfterPause, { ...outside, pause })
			.then((end) => (this.end = end), (error) => (this.failure = error))
			.finally(() => this.hasRest());
	}

	private begin(): void {
		this.rests = new Promise((resolve) => (this.hasRest = resolve));
	}

	/** The command looks at the file once at its start, and once after each second. */
	async pass(seconds: number): Promise<void> {
		for (let second = 0; ; second++) {
			await this.rests;
			if (this.failure) throw this.failure;
			if (this.end || second === seconds) return;
			this.begin();
			this.wake!();
		}
	}

	get state(): string {
		return this.end ? `has ended with ${this.end.is}` : 'still waits';
	}
}
