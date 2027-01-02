/** A project in a temporary folder and the memory of the bridge beside it, never those of the user. */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { elsewhere, type OtherPlace, type Told } from '../../src/bridge/elsewhere';
import { type Ending, finish, type Finished } from '../../src/bridge/finish';
import { checkDiagrams } from '../../src/bridge/diagrams/checkFile';
import { type CheckDiagrams, type HandedOver, handOver } from '../../src/bridge/handOver';
import { type Memory, projectMemory } from '../../src/bridge/memory';
import { bridgeFolder, type Outside } from '../../src/bridge/outside';
import { type Asked, place, type Placed } from '../../src/bridge/place';
import { type Progress, progress, type Recorded } from '../../src/bridge/progress';
import { take, type Taken } from '../../src/bridge/take';
import type { Opening, Windows } from '../../src/bridge/windows';
import { withDoneBoxEmptied, withDoneBoxTicked } from '../../src/doneBox';
import { VERSION } from './bridgeProgram';

export const HOUR_MS = 60 * 60 * 1000;

const QUESTION = '- [ ] yes\n- [ ] no\n';
const DONE_BOX = '- [ ] **Paused** / **Done, sent** <!-- graspmark:send -->\n';
export const WAITING = '> ⏳ **WAITING FOR YOU.** Press Send when you have finished.\n\n';
export const READ = '> ✅ **ANSWERS READ.** Claude works on them.\n\n';

/** A round as Claude writes it, without a state line. */
export const roundText = (heading: string) => `${heading}\n\n${QUESTION}\n${DONE_BOX}`;

/** The windows of VS Code as the bridge sees them. They only note what they are asked. */
class FalseWindows implements Windows {
	isOpen = true;
	/** What happens in the moment in which the bridge asks. It says whether a window has a text that is not saved. */
	unsaved: (file: string) => boolean = () => false;
	/** The files that the bridge has asked for, as pages. */
	readonly pages: string[] = [];
	/** The files for which the bridge has asked for the sound of finished work. */
	readonly sounds: string[] = [];
	/** The files for which the bridge has asked for the signal of a new question. */
	readonly signals: string[] = [];

	async open(file: string): Promise<Opening> {
		if (this.isOpen) this.pages.push(file);
		return { is: this.isOpen ? 'opened' : 'no window' };
	}

	async hasUnsaved(file: string): Promise<boolean> {
		return this.isOpen && this.unsaved(file);
	}

	async playFinished(file: string): Promise<boolean> {
		if (this.isOpen) this.sounds.push(file);
		return this.isOpen;
	}

	async playSignal(file: string): Promise<boolean> {
		if (this.isOpen) this.signals.push(file);
		return this.isOpen;
	}
}

export class BridgeOnDisk {
	private readonly base = mkdtempSync(join(tmpdir(), 'graspmark-bridge-'));
	/** The folder that stands for the home folder of the user. */
	readonly home: string;
	readonly project: string;
	/** The folder in which Claude works. */
	private session: string;
	/** How far the clock of the bridge is ahead. */
	private ahead = 0;
	readonly outside: Outside;
	/** What the tools ask. A test can put the real search for a window in its place. */
	windows: Windows;
	readonly falseWindows = new FalseWindows();
	/** How diagrams are checked. The worker needs the built bridge at the path of `outside.program`. */
	check: CheckDiagrams = (file, text) => checkDiagrams(file, text, { program: this.outside.program, version: VERSION });

	constructor({ project = 'Shop', home = 'home' } = {}) {
		// The tests can run in a session of Claude Code. A test that needs its variable sets it itself.
		const { CLAUDE_CODE_HOST_SESSION_ID: _session, ...environment } = process.env;
		this.project = join(this.base, project);
		this.session = this.project;
		this.home = join(this.base, home);
		this.windows = this.falseWindows;
		this.outside = {
			environment: {
				...environment,
				GRASPMARK_HOME: join(this.home, 'graspmark'),
				APPDATA: join(this.home, 'appdata'),
				// The user's own settings of Git could ignore question files already.
				GIT_CONFIG_GLOBAL: join(this.home, 'gitconfig'),
				GIT_CONFIG_NOSYSTEM: '1',
			},
			home: this.home,
			program: join(this.home, 'bridge.js'),
			now: () => Date.now() + this.ahead,
			// Only the clock goes on, so no test waits.
			pause: async (milliseconds) => this.pass(milliseconds),
		};
		mkdirSync(this.home);
		mkdirSync(join(this.project, '.doc'), { recursive: true });
	}

	close(): void {
		rmSync(this.base, { recursive: true, force: true, maxRetries: 5 });
	}

	/** Whether the bridge has waited, or a test has let the clock go on. */
	get hasWaited(): boolean {
		return this.ahead > 0;
	}

	get bridgeFolder(): string {
		return bridgeFolder(this.outside);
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
		return join(this.project, '.doc', `${basename(this.project)}-dialogue${file === 1 ? '' : `-${file}`}.md`);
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

	/** Claude tells where a work stands. */
	progress(told: Partial<Progress> & { work: string }): Promise<Recorded> {
		return progress({ folder: this.session, ...told }, this.outside);
	}

	/** A file in the folder in which Claude works. */
	sessionPath(file: string): string {
		return join(this.session, file);
	}

	/** The files in the folder of the records, with their texts. */
	records(): { path: string; text: string }[] {
		const folder = join(this.bridgeFolder, 'works');
		const paths = existsSync(folder) ? readdirSync(folder).map((name) => join(folder, name)) : [];
		return paths.map((path) => ({ path, text: readFileSync(path, 'utf8') }));
	}

	async memoryOf(file: string): Promise<Memory> {
		const { last } = await projectMemory(this.project, this.outside).read();
		return last.find(({ dialogue }) => dialogue.file === file)!;
	}

	/** Claude hands over what is in the file. */
	handOverAsItIs(file: string, minutesAfter?: number): Promise<HandedOver> {
		return handOver({ file, minutesAfter }, this.windows, this.outside, this.check);
	}

	/** Claude writes a round into its file and hands it over. It gives the reasons against it. */
	async handOver(file: string, text: string, minutesAfter?: number): Promise<string[]> {
		mkdirSync(dirname(file), { recursive: true });
		writeFileSync(file, text);
		const answer = await this.handOverAsItIs(file, minutesAfter);
		return answer.is === 'refused' ? answer.reasons : [];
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

	take(file: string): Promise<Taken> {
		return take(file, this.outside);
	}

	/** Claude reads the answers that the user has sent. */
	async read(file: string): Promise<Taken & { is: 'taken' }> {
		const taken = await this.take(file);
		if (taken.is !== 'taken') throw new Error(`The answers cannot be read: ${taken.is}`);
		return taken;
	}

	/** Claude needs the user in another place. */
	elsewhere(file: string, { where = 'the terminal', task = 'start the trial', minutesAfter }: Partial<OtherPlace> = {}): Promise<Told> {
		return elsewhere({ file, where, task, minutesAfter }, this.windows, this.outside);
	}

	finish(file: string, { outcome = 'Merged.', stillOpen = [] }: Partial<Ending> = {}): Promise<Finished> {
		return finish({ file, outcome, stillOpen }, this.windows, this.outside);
	}

	/** The names of all files in the memory of the bridge. */
	memories(): string[] {
		const folder = join(this.outside.environment.GRASPMARK_HOME!, 'rounds');
		return existsSync(folder) ? readdirSync(folder) : [];
	}
}
