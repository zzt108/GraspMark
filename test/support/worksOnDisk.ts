/** Projects in a temporary folder, the real tools of the bridge beside them, and the page "Work" that is made of both. */
import { existsSync, mkdirSync, readdirSync, readFileSync, unlinkSync, utimesSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { hashOfPath } from '../../src/bridge/memory';
import { type LookDisk, lookDisk } from '../../src/knownFiles';
import type { DashboardPage } from '../../src/dashboardMessages';
import { dashboardPage, workPage } from '../../src/workPage';
import { type Works, WorksLook } from '../../src/works';
import { WorkWatch } from '../../src/workWatch';
import { BridgeOnDisk } from './bridgeOnDisk';

/** One work as the page shows it. */
export interface ShownWork {
	name: string;
	section: string;
	/** The text below the name. */
	says: string;
	details: string;
	/** The estimated end and the silence. */
	news?: string;
	reports?: string;
}

/** The headings of the sections, and how the examples call them. */
const SECTIONS: Record<string, string> = {
	'## ⏳ Waiting for you': 'Waiting for you',
	"## 🛠️ Claude's turn": "Claude's turn",
	'## 💤 No progress for more than 7 days': 'No progress for more than 7 days',
};

/** The works in the text of a page. */
export function worksIn(page: string): ShownWork[] {
	const works: ShownWork[] = [];
	let section = '';
	for (const block of page.trim().split('\n\n')) {
		const last = works.at(-1);
		if (block.startsWith('## ')) {
			if (!SECTIONS[block]) throw new Error(`Unknown heading: ${block}`);
			section = SECTIONS[block];
		}
		else if (block.startsWith('### ')) works.push({ name: block.slice(4), section, says: '', details: '' });
		else if (section.startsWith('No progress') && block.startsWith('- ')) {
			for (const line of block.split('\n')) {
				const [, name, says] = /^- (.*?)\. (Last activity: .*)$/.exec(line)!;
				works.push({ name: name!, section, says: says!, details: '' });
			}
		} else if (last && block.startsWith('- ')) last.details = block;
		else if (last && block.startsWith('* ')) last.reports = block;
		else if (last && /^(Estimated end:|No news for) /.test(block)) last.news = block;
		else if (last && !block.startsWith('The data of ')) last.says = block;
	}
	return works;
}

/** The PlantUML block of a page, if it has one. */
export const pictureIn = (page: string) => /^```plantuml\n.*?\n```$/ms.exec(page)?.[0];

/** One box of the picture with the boxes to which its arrows lead. A grey square is "□" here, a new line is " / ". */
export interface PictureBox {
	text: string;
	leadsTo: string[];
}

/** The boxes of the picture, from its source. */
export function boxesIn(picture: string): PictureBox[] {
	const texts = new Map<string, string>();
	for (const [, text, id] of picture.matchAll(/^rectangle "(.*)" <<\w+>> as (\w+)$/gm)) {
		const plain = text!
			.replace(/<color:#6b6b6b>(■+)<\/color>/g, (_all, squares: string) => '□'.repeat(squares.length))
			.replace(/<color:#1b5e20>(■+)<\/color>/g, '$1')
			.replaceAll('**', '')
			.replaceAll('\\n', ' / ')
			.replace(/<U\+(\w{4})>/g, (_all, number: string) => String.fromCharCode(parseInt(number, 16)));
		texts.set(id!, plain);
	}
	const arrows = [...picture.matchAll(/^(\w+) --> (\w+)$/gm)];
	return [...texts].map(([id, text]) => ({ text, leadsTo: arrows.filter(([, from]) => from === id).map(([, , to]) => texts.get(to!)!) }));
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
	/** The text in the status bar. */
	status: string | undefined;
	private isStatusWanted = true;
	private hasWindow = false;
	private isPageOpen = false;
	private isLooking = false;
	readonly watch = new WorkWatch({
		look: (isForPage) => this.look(isForPage),
		// Without a window only the page is there.
		isStatusWanted: () => this.hasWindow && this.isStatusWanted,
		isPageOpen: () => this.isPageOpen,
		showStatus: (text) => (this.status = text),
		writePage: (page) => void this.written.push(this.readable(page)),
		pause: (milliseconds) => {
			this.waits.push(milliseconds);
			this.onPause?.();
			return new Promise((resolve) => (this.next = resolve));
		},
	});

	constructor() {
		// Ten seconds behind the minute, so that the time of the test itself does not change it.
		this.setTime('09:00');
	}

	close(): void {
		this.watch.stop();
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

	look(isForPage = true): Promise<Works> {
		return this.works.look(isForPage);
	}

	/** The text of the page now, as `readable`. */
	async page(): Promise<string> {
		return this.readable(workPage(await this.look()));
	}

	/** What the Work Dashboard shows now. */
	async dashboard(): Promise<DashboardPage> {
		return dashboardPage(await this.look());
	}

	/** With short links: without the folder of the tests, and with the codes of the address resolved. */
	readable(page: string): string {
		const beginning = `](<${pathToFileURL(this.base).href}/`;
		return page.split(beginning).map((part, index) => (index === 0 ? part : part.replace(/^([^>]*)>/, (_all, path: string) => decodeURIComponent(path)))).join('](');
	}

	/** Opens the page, which goes on looking until the end of the test. */
	async openPage(): Promise<void> {
		this.isPageOpen = true;
		await this.watch.fillPage();
		await this.check();
	}

	/** The start of VS Code. The text in the status bar is turned on, as long as nobody turns it off. */
	async openWindow(): Promise<void> {
		this.hasWindow = true;
		await this.check();
	}

	/** The pause of the last look ends, and no new look begins. */
	async expectNoLook(): Promise<void> {
		const { length } = this.waits;
		this.next!();
		await new Promise((resolve) => setTimeout(resolve, 50));
		if (this.waits.length > length) throw new Error('Graspmark still looks.');
	}

	/** What VS Code calls after a change; waits for the look that this starts. */
	private async check(): Promise<void> {
		const isNeeded = () => this.isPageOpen || (this.hasWindow && this.isStatusWanted);
		const isWaiting = this.nextPause();
		this.watch.check();
		if (isNeeded() && !this.isLooking) await isWaiting;
		this.isLooking = isNeeded();
	}

	async closePage(): Promise<void> {
		this.isPageOpen = false;
		await this.check();
	}

	/** The user changes the setting for the text in the status bar. */
	async wantStatus(isWanted: boolean): Promise<void> {
		this.isStatusWanted = isWanted;
		await this.check();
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
