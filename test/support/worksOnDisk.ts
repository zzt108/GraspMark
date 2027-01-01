/** Projects in a temporary folder, the real tools of the bridge beside them, and the page "Work" that is made of both. */
import { existsSync, mkdirSync, readdirSync, readFileSync, unlinkSync, utimesSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { hashOfPath } from '../../src/bridge/memory';
import { type LookDisk, lookDisk } from '../../src/knownFiles';
import { pageWriter, workPage } from '../../src/workPage';
import { keepLooking, type Works, WorksLook } from '../../src/works';
import { BridgeOnDisk } from './bridgeOnDisk';

/** One work as the page shows it. */
export interface ShownWork {
	name: string;
	section: string;
	/** The text below the name. */
	says: string;
	details: string;
}

/** The works in the text of a page. */
export function worksIn(page: string): ShownWork[] {
	const works: ShownWork[] = [];
	let section = '';
	for (const block of page.trim().split('\n\n')) {
		const last = works.at(-1);
		if (block.startsWith('## ')) section = block.slice(3);
		else if (block.startsWith('### ')) works.push({ name: block.slice(4), section, says: '', details: '' });
		else if (section.startsWith('No progress') && block.startsWith('- ')) {
			for (const line of block.split('\n')) {
				const [, name, says] = /^- (.*?)\. (Last activity: .*)$/.exec(line)!;
				works.push({ name: name!, section, says: says!, details: '' });
			}
		} else if (last && block.startsWith('- ')) last.details = block;
		else if (last && !block.startsWith('The data of ')) last.says = block;
	}
	return works;
}

export class WorksOnDisk {
	readonly bridge = new BridgeOnDisk();
	private readonly base = dirname(this.bridge.project);
	opened = [this.bridge.project];
	/** The question files that VS Code knows. */
	questionFiles: string[] = [];
	/** Every path that a look has asked the disk for, and those of the files that it has read. */
	asked: string[] = [];
	read: string[] = [];
	isFailing = false;
	private readonly disk: LookDisk = {
		names: (folder) => {
			if (this.isFailing) throw new Error('The disk fails.');
			return lookDisk.names(folder);
		},
		stat: (path) => {
			this.asked.push(path);
			return lookDisk.stat(path);
		},
		read: (path) => {
			this.read.push(path);
			return lookDisk.read(path);
		},
	};
	private readonly works = new WorksLook(
		{
			bridge: this.bridge.bridgeFolder,
			opened: () => this.opened,
			questionFiles: () => this.questionFiles,
			now: () => this.now(),
		},
		this.disk,
	);
	/** The texts of the page that is open, one for each time that it was written. */
	written: string[] = [];
	/** How long Graspmark has waited before each new look. */
	waits: number[] = [];
	private next: (() => void) | undefined;
	private stopLooking: (() => void) | undefined;

	constructor() {
		// Ten seconds behind the minute, so that the time of the test itself does not change it.
		this.setTime('09:00');
	}

	close(): void {
		this.stopLooking?.();
		this.next?.();
		this.bridge.close();
	}

	now(): number {
		return this.bridge.outside.now();
	}

	/** On the first day of the examples. */
	setTime(time: string): void {
		const [hours, minutes] = time.split(':').map(Number);
		this.bridge.pass(new Date(2027, 2, 1, hours, minutes, 10).getTime() - this.now());
	}

	/** The clock shows the same time of the day then, also if summer time begins. */
	passDays(days: number): void {
		const date = new Date(this.now());
		this.bridge.pass(date.setDate(date.getDate() + days) - this.now());
	}

	/** The path of a project, or of a file in one. It can be missing. */
	path(name: string): string {
		return join(this.base, name);
	}

	/** The folder of a project, which it makes if it is missing. */
	project(name: string): string {
		mkdirSync(join(this.path(name), '.doc'), { recursive: true });
		return this.path(name);
	}

	/** The time of the file is the one of the clock. */
	write(path: string, text: string): void {
		mkdirSync(dirname(path), { recursive: true });
		writeFileSync(path, text);
		this.touch(path);
	}

	touch(path: string, time = new Date(this.now())): void {
		utimesSync(path, time, time);
	}

	/** The newest memory, or the record, of a project. */
	fileOfBridge(kind: 'memory' | 'record', project: string): string {
		const folder = join(this.bridge.bridgeFolder, kind === 'memory' ? 'rounds' : 'works');
		const hash = hashOfPath(this.path(project));
		const names = existsSync(folder) ? readdirSync(folder).filter((name) => name.startsWith(hash) && !name.endsWith('-wait')) : [];
		return join(folder, names.sort().at(-1)!);
	}

	/** Changes what a memory or a record holds. */
	change(path: string, change: Record<string, unknown>): void {
		this.write(path, JSON.stringify({ ...JSON.parse(readFileSync(path, 'utf8')), ...change }));
	}

	look(): Promise<Works> {
		return this.works.look();
	}

	/** The text of the page now, as `readable`. */
	async page(): Promise<string> {
		return this.readable(workPage(await this.look()));
	}

	/** With short links: without the folder of the tests, and with the codes of the address resolved. */
	readable(page: string): string {
		const beginning = `](<${pathToFileURL(this.base).href}/`;
		return page.split(beginning).map((part, index) => (index === 0 ? part : part.replace(/^([^>]*)>/, (_all, path: string) => decodeURIComponent(path)))).join('](');
	}

	/** Opens the page, which goes on looking until the end of the test. */
	async openPage(): Promise<void> {
		const write = pageWriter((page) => void this.written.push(this.readable(page)));
		const isWaiting = this.nextPause();
		this.stopLooking = keepLooking(this.works, write, (milliseconds) => {
			this.waits.push(milliseconds);
			this.onPause?.();
			return new Promise((resolve) => (this.next = resolve));
		});
		await isWaiting;
	}

	private onPause: (() => void) | undefined;
	private readonly nextPause = () => new Promise<void>((resolve) => (this.onPause = resolve));

	/** The time until the next look of the open page is over, and the look too. */
	async lookAgain(): Promise<void> {
		const isWaiting = this.nextPause();
		this.next!();
		await isWaiting;
	}

	delete(path: string): void {
		unlinkSync(path);
	}
}
