/** Projects in a temporary folder, a list of Claude Code, and one window of VS Code that looks for question files. */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { QuestionBell } from '../../src/questionBell';
import { diskMemory } from '../../src/questionMemory';
import { Look, rememberedFiles, soundChoice } from '../../src/questionPlaces';
import { soundsOf } from '../../src/questionSound';

export class Projects {
	readonly folder = mkdtempSync(join(tmpdir(), 'graspmark-places-'));
	readonly listFile = join(this.folder, '.claude.json');
	/** The files that are on a tab. */
	readonly tabs: string[] = [];
	/** The names of the projects that the window has open. */
	readonly opened: string[] = [];
	userSound = 'once';
	projectSound = 'once';
	userFolder: unknown;
	private readonly heard: string[] = [];
	private waiting: (() => void)[] = [];
	private bells = new Map<string, QuestionBell>();
	private looking!: Look;
	private readonly reports: Promise<void>[] = [];
	private writes = 0;

	constructor() {
		this.start();
	}

	/** VS Code starts, or starts again: only what lies on the disk stays. */
	start(): void {
		for (const bell of this.bells.values()) bell.stop();
		this.bells = new Map();
		this.looking = new Look(
			this.listFile,
			rememberedFiles(join(this.folder, 'question-files')),
			{ tabs: () => this.tabs, isOpened: (file) => this.isOpened(file), folder: () => this.userFolder },
			(file, atStart) => this.report(file, atStart),
		);
	}

	folderOf(project: string): string {
		return join(this.folder, project);
	}

	list(projects: string[]): void {
		this.listPaths(Object.fromEntries(projects.map((name) => [this.folderOf(name), true])));
	}

	listPaths(trusted: Record<string, boolean>): void {
		const projects = Object.entries(trusted).map(([path, is]) => [
			path.replace(/\\/g, '/'),
			{ hasTrustDialogAccepted: is },
		]);
		this.save(this.listFile, JSON.stringify({ projects: Object.fromEntries(projects) }));
	}

	breakList(): void {
		this.save(this.listFile, '{"projects": {');
	}

	/** Writes the question file of a project, and gives its path. */
	write(project: string, text: string, inFolder = ''): string {
		const file = join(this.folderOf(project), inFolder, `${project}-dialogue.md`);
		this.save(file, text);
		return file;
	}

	remove(project: string): void {
		rmSync(this.folderOf(project), { recursive: true, force: true });
	}

	/** What the watcher of VS Code reports for a file of an opened folder. */
	report(file: string, atStart = false): void {
		let bell = this.bells.get(file.toLowerCase());
		if (!bell) {
			this.bells.set(file.toLowerCase(), (bell = this.bellOf(file)));
			this.reports.push(rememberedFiles(join(this.folder, 'question-files')).add(file));
		}
		this.reports.push(bell.report(atStart));
	}

	/** One look, and then all the time that the bells wait. */
	async look(): Promise<void> {
		await this.looking.look();
		let isDone = false;
		const all = Promise.all(this.reports.splice(0)).then(() => (isDone = true));
		while (!isDone) {
			await new Promise((resolve) => setImmediate(resolve));
			this.waiting.splice(0).forEach((end) => end());
		}
		await all;
	}

	get said(): string {
		return this.heard.join(', ') || 'nothing';
	}

	close(): void {
		for (const bell of this.bells.values()) bell.stop();
		rmSync(this.folder, { recursive: true, force: true });
	}

	/** What was heard until now was the preparation of an example. */
	forgetSounds(): void {
		this.heard.length = 0;
	}

	private choiceFor(file: string) {
		return soundChoice(!this.isOpened(file), this.projectSound, this.userSound);
	}

	private isOpened(file: string): boolean {
		return this.opened.some((name) => file.toLowerCase().startsWith(`${this.folderOf(name)}\\`.toLowerCase()));
	}

	/** Each write gets a time of its own, so that the look sees it also when the size stays the same. */
	private save(file: string, text: string): void {
		mkdirSync(dirname(file), { recursive: true });
		writeFileSync(file, text);
		const time = new Date(statSync(file).mtimeMs + ++this.writes * 1000);
		utimesSync(file, time, time);
	}

	private bellOf(file: string): QuestionBell {
		return new QuestionBell({
			file,
			read: async () => readFileSync(file, 'utf8'),
			memory: diskMemory(join(this.folder, 'memory')),
			wait: () => new Promise((end) => this.waiting.push(end)),
			sounds: () => soundsOf(this.choiceFor(file).sound),
			remembersSilent: () => this.choiceFor(file).remembersSilent,
			play: async (place) => void this.heard.push(place === 'wake' ? 'wake-up sound' : 'signal'),
		});
	}
}
