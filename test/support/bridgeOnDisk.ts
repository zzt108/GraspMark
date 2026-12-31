/** A project in a temporary folder and the memory of the bridge beside it, never those of the user. */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { answersRead, type Dialogue, finished, handedOver } from '../../src/bridge/dialogue';
import { type Memory, projectMemory } from '../../src/bridge/memory';
import type { Outside } from '../../src/bridge/outside';
import { type Asked, place, type Placed } from '../../src/bridge/place';
import { withDoneBoxEmptied, withDoneBoxTicked } from '../../src/doneBox';
import { reasonsAgainst } from '../../src/questionRound';

export const HOUR_MS = 60 * 60 * 1000;

const QUESTION = '- [ ] yes\n- [ ] no\n';
const DONE_BOX = '- [ ] **Paused** / **Done, sent** <!-- graspmark:send -->\n';
export const WAITING = '> ⏳ **WAITING FOR YOU.** Press Send when you have finished.\n\n';
export const READ = '> ✅ **ANSWERS READ.** Claude works on them.\n\n';
const FINISHED = '> ✅ **FINISHED.**\n\n';

/** A round as Claude writes it, without a state line. */
export const roundText = (heading: string) => `${heading}\n\n${QUESTION}\n${DONE_BOX}`;

export class BridgeOnDisk {
	private readonly base = mkdtempSync(join(tmpdir(), 'graspmark-bridge-'));
	readonly project = join(this.base, 'Shop');
	/** The folder in which Claude works. */
	private session = this.project;
	/** How far the clock of the bridge is ahead. */
	private ahead = 0;
	readonly outside: Outside = {
		environment: {
			...process.env,
			GRASPMARK_HOME: join(this.base, 'graspmark'),
			APPDATA: join(this.base, 'appdata'),
			// The user's own settings of Git could ignore question files already.
			GIT_CONFIG_GLOBAL: join(this.base, 'gitconfig'),
			GIT_CONFIG_NOSYSTEM: '1',
		},
		home: this.base,
		now: () => Date.now() + this.ahead,
	};

	constructor() {
		mkdirSync(join(this.project, '.doc'), { recursive: true });
	}

	close(): void {
		rmSync(this.base, { recursive: true, force: true, maxRetries: 5 });
	}

	pass(milliseconds: number): void {
		this.ahead += milliseconds;
	}

	git(...args: string[]): string {
		const author = ['-c', 'user.name=Test', '-c', 'user.email=test@example.invalid'];
		return execFileSync('git', ['-C', this.project, ...author, ...args], {
			encoding: 'utf8',
			env: this.outside.environment,
			stdio: ['ignore', 'pipe', 'pipe'],
		});
	}

	/** What `info/exclude` holds before the bridge comes. */
	excludeBefore = '';

	startGit(): void {
		this.git('init', '--quiet');
		// A last line without a line end.
		this.write('.git/info/exclude', '# own lines\n*.log');
		this.excludeBefore = '# own lines\n*.log\n';
	}

	track(file: number): void {
		this.write(file, 'answers of long ago', 48 * HOUR_MS);
		this.git('add', '--force', this.path(file));
	}

	linkWorkingTree(): void {
		this.git('commit', '--quiet', '--allow-empty', '-m', 'first');
		this.session = join(this.base, 'linked');
		this.git('worktree', 'add', '--quiet', this.session);
	}

	removeFolder(name: string): void {
		rmSync(this.path(name), { recursive: true });
	}

	/** The question file with this number, or any other file of the project. */
	path(file: number | string): string {
		if (typeof file === 'string') return join(this.project, file);
		return join(this.project, '.doc', `Shop-dialogue${file === 1 ? '' : `-${file}`}.md`);
	}

	/** `age`: so many milliseconds ago it was changed. */
	write(file: number | string, text: string, age = 0): void {
		const path = this.path(file);
		mkdirSync(dirname(path), { recursive: true });
		writeFileSync(path, text);
		const time = new Date(this.outside.now() - age);
		utimesSync(path, time, time);
	}

	text(file: number | string): string {
		return readFileSync(this.path(file), 'utf8');
	}

	remove(file: number): void {
		rmSync(this.path(file));
	}

	/** Each call is like the first one of a new session, because the bridge keeps nothing outside of the disk. */
	place(asked: Partial<Asked> & { work: string }): Promise<Placed> {
		return place({ folder: this.session, headingPattern: '{work}, round {n}', ...asked }, this.outside);
	}

	async memoryOf(file: string): Promise<Memory> {
		const { last } = await projectMemory(this.project, this.outside).read();
		return last.find(({ dialogue }) => dialogue.file === file)!;
	}

	/** Writes a round into its file and hands it over, with the check of the bridge. It gives the reasons against it. */
	async handOver(file: string, text: string): Promise<string[]> {
		const { dialogue } = await this.memoryOf(file);
		const { beginning } = (dialogue.next ?? dialogue.round)!;
		const reasons = reasonsAgainst(text, { beginning, isRead: false });
		if (reasons.length === 0) await this.change(file, WAITING + text, handedOver);
		return reasons;
	}

	/** The user ticks an answer and sends. */
	send(file: string, answer = 'yes'): void {
		const text = readFileSync(file, 'utf8').replace(`- [ ] ${answer}`, `- [x] ${answer}`);
		writeFileSync(file, withDoneBoxTicked(text)!);
	}

	/** The user empties the done box after sending. */
	pauseAnswer(file: string): void {
		writeFileSync(file, withDoneBoxEmptied(readFileSync(file, 'utf8')));
	}

	async read(file: string): Promise<void> {
		await this.change(file, readFileSync(file, 'utf8').replace(WAITING, READ), answersRead);
	}

	async finish(file: string): Promise<void> {
		await this.change(file, `${FINISHED}# The outcome\n\nMerged.\n`, finished);
	}

	/** The names of all files in the memory of the bridge. */
	memories(): string[] {
		const folder = join(this.outside.environment.GRASPMARK_HOME!, 'rounds');
		return existsSync(folder) ? readdirSync(folder) : [];
	}

	private async change(file: string, text: string, to: (dialogue: Dialogue, text: string) => Dialogue): Promise<void> {
		mkdirSync(dirname(file), { recursive: true });
		writeFileSync(file, text);
		const { path, dialogue } = await this.memoryOf(file);
		await projectMemory(this.project, this.outside).save({ path, dialogue: to(dialogue, text) });
	}
}
