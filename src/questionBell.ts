/**
 * Decides when a new round of questions gets its sound. Knows no VS Code: the reading, the memory, the clock and the
 * player come from outside. No text of a question file goes into a log or into the memory.
 */
import { findDoneBox } from './doneBox';
import { headingOf } from './questionRound';
import type { Place, Sounds } from './questionSound';

/** The last round of each question file that needs no sound any more. */
export interface BellMemory {
	has(file: string, heading: string): Promise<boolean>;
	/** `there`: somebody else has added it. `failed`: it cannot be written. */
	add(file: string, heading: string): Promise<'added' | 'there' | 'failed'>;
}

/** What one bell needs for its file. */
export interface BellSystem {
	/** The path of the question file. */
	file: string;
	/** The text of the file, nothing when there is no such file. It fails when the file cannot be read. */
	read(): Promise<string | undefined>;
	memory: BellMemory;
	wait(milliseconds: number): Promise<void>;
	sounds(): Sounds;
	/** Whether a round that stays silent is kept from the other windows. Nothing means yes. */
	remembersSilent?(): boolean;
	/** Plays a sound to its end. */
	play(place: Place): Promise<void>;
}

/** A program can write a file in several steps, so the text has to stay the same for so long. */
const STILL_MS = 1000;
/** From the end of the wake-up sound to the signal. */
const DELAY_MS = 12_000;

/** Whether the bell watches a file of this path. */
export function isQuestionFile(path: string): boolean {
	const parts = path.split(/[\\/]/);
	return /-dialogue(-\d+)?\.md$/i.test(parts[parts.length - 1]!) && !parts.includes('node_modules');
}

interface Round {
	heading: string;
	ticked: boolean;
}

/** The round of a text; nothing without a heading or a done box. */
export function roundOf(text: string): Round | undefined {
	const lines = text.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
	const heading = headingOf(lines);
	const box = findDoneBox(lines);
	return heading && box ? { heading, ticked: box.ticked } : undefined;
}

/** The bell of one question file. */
export class QuestionBell {
	/** The round that gets its sound just now. Another object, or none, means that it was dropped. */
	private job: { heading: string } | undefined;
	/** The last round that needs no sound any more, also when the memory could not be written. */
	private finished: string | undefined;
	private reports = 0;
	/** A report of the start of VS Code that no look has taken up yet. */
	private isStarting = false;
	private isStopped = false;

	constructor(private readonly system: BellSystem) {}

	/** The file was created or changed, or it was there when VS Code started. */
	async report(atStart = false): Promise<void> {
		this.isStarting ||= atStart;
		const report = ++this.reports;
		const text = await this.stillText(() => report === this.reports);
		if (report !== this.reports || this.isStopped) return;
		const isStarting = this.isStarting;
		this.isStarting = false;
		const round = text === undefined ? undefined : roundOf(text);
		if (round) await this.look(round, isStarting);
	}

	/** Nothing is played any more. */
	stop(): void {
		this.isStopped = true;
		this.job = undefined;
		this.reports++;
	}

	/** The text once it has stayed the same for a moment; nothing when the file is gone or nobody waits for it. */
	private async stillText(isWanted: () => boolean): Promise<string | undefined> {
		let last: string | undefined;
		while (isWanted()) {
			let text: string | undefined;
			try {
				text = await this.system.read();
				if (text === undefined) return undefined;
			} catch {
				// Held by another program. Again in a moment.
			}
			if (text !== undefined && text === last) return text;
			last = text;
			await this.system.wait(STILL_MS);
		}
		return undefined;
	}

	private async look({ heading, ticked }: Round, isStarting: boolean): Promise<void> {
		const isWorkedOn = this.job?.heading === heading;
		if (this.job && !isWorkedOn) this.job = undefined;
		if (this.finished === heading) return;
		if (isWorkedOn) {
			// Answered before the signal.
			if (ticked) await this.finish(heading);
			return;
		}
		const job = { heading };
		// Before the first wait, so that a second report of this round starts nothing.
		this.job = job;
		if (await this.system.memory.has(this.system.file, heading)) {
			this.finished = heading;
		} else if (this.job !== job) {
			return;
		} else if (ticked) {
			// Else a program that writes in several steps can still have the old tick there.
			if (isStarting) await this.finish(heading);
		} else {
			const sounds = this.system.sounds();
			// A window that does not have the project open must not silence the one that has.
			if (sounds === 'off') await this.finish(heading, this.system.remembersSilent?.() ?? true);
			else return this.ring(job, sounds);
		}
		if (this.job === job) this.job = undefined;
	}

	private async finish(heading: string, isShared = true): Promise<void> {
		this.job = undefined;
		this.finished = heading;
		if (isShared) await this.system.memory.add(this.system.file, heading);
	}

	private async ring(job: { heading: string }, sounds: Sounds): Promise<void> {
		const isDropped = () => this.job !== job;
		if (sounds === 'twice') {
			await this.system.play('wake');
			if (isDropped()) return;
			await this.system.wait(DELAY_MS);
		}
		let hasMissed = false;
		while (!isDropped()) {
			let text: string | undefined;
			try {
				text = await this.system.read();
			} catch {
				await this.system.wait(STILL_MS);
				continue;
			}
			if (isDropped()) return;
			const round = text === undefined ? undefined : roundOf(text);
			if (!round) {
				// Once more: a program can empty the file for a moment while it writes.
				if (text === undefined || hasMissed) break;
				hasMissed = true;
				await this.system.wait(STILL_MS);
				continue;
			}
			if (round.heading !== job.heading) {
				this.job = undefined;
				return this.report();
			}
			if (round.ticked) return this.finish(job.heading);
			this.job = undefined;
			this.finished = job.heading;
			// Only one of several windows can add it.
			if ((await this.system.memory.add(this.system.file, job.heading)) !== 'there' && !this.isStopped) {
				await this.system.play('signal');
			}
			return;
		}
		if (!isDropped()) this.job = undefined;
	}
}
