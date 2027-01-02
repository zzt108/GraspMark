/** Projects in a temporary folder, the real tools of the bridge beside them, and the Work Dashboard that is made of both. */
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, unlinkSync, utimesSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { hashOfPath } from '../../src/bridge/memory';
import { type LookDisk, lookDisk } from '../../src/knownFiles';
import type { LinkDoors } from '../../src/dashboardLinks';
import type { DashboardPage, MessageFromDashboard, MessageToDashboard } from '../../src/dashboardMessages';
import { linkTarget } from '../../src/linkTarget';
import { type FolderWindow, openFolder } from '../../src/openFolder';
import { EDITOR_SIZE, type Levels, OWN_SIZE, type SizeSetting, TextSizes, type WriteLevel } from '../../src/textSize';
import { dashboardPage } from '../../src/workPage';
import { type DashboardPanel, WorkDashboard } from '../../src/workDashboard';
import { type Works, WorksLook } from '../../src/works';
import { BridgeOnDisk } from './bridgeOnDisk';

/** In VS Code, this is a panel with the page. Here it notes what it gets. */
class FalsePanel implements DashboardPanel {
	private readonly onClose: (() => void)[] = [];
	isOpen = true;

	constructor(
		readonly tab: FalseTab,
		private readonly note: (message: MessageToDashboard) => void,
	) {}

	reveal(): void {
		this.tab.isInFront = true;
	}

	dispose(): void {
		if (!this.isOpen) return;
		this.isOpen = false;
		for (const run of this.onClose) run();
	}

	onDidDispose(run: () => void): void {
		this.onClose.push(run);
	}

	send(message: MessageToDashboard): void {
		this.note(message);
	}
}

/** A tab that VS Code has restored has no panel, until it is loaded. */
export interface FalseTab {
	kind: 'dashboard' | 'old page';
	column: number;
	isInFront: boolean;
	panel?: FalsePanel;
}

const kindOnDisk = (path: string) => {
	const found = statSync(path, { throwIfNoEntry: false });
	return found?.isDirectory() ? 'folder' : found && 'file';
};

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
	/** What the page that is open has got. */
	written: DashboardPage[] = [];
	/** What the links of the dashboard have opened: "file", "outside" or "folder", and the target. */
	done: string[] = [];
	/** The tabs of the window that belong to the dashboard, or to the page of earlier versions. */
	tabs: FalseTab[] = [];
	/** How long Graspmark has waited before each new look. */
	waits: number[] = [];
	private next: (() => void) | undefined;
	/** The text in the status bar. */
	status: string | undefined;
	private isStatusWanted = true;
	private hasWindow = false;
	private isLooking = false;
	private readonly listed = (kind: FalseTab['kind']) =>
		this.tabs.filter((tab) => tab.kind === kind).map((tab) => ({ column: tab.column, isInFront: tab.isInFront, close: async () => this.remove(tab) }));
	readonly folders: FolderWindow = {
		program: () => this.folderProgram,
		// No such program lies on the computer of the test.
		kindOf: async (path) => (path.startsWith('C:\\Tools\\') ? 'file' : kindOnDisk(path)),
		start: async (program, args) => {
			if (this.isFolderProgramBroken) throw new Error('spawn UNKNOWN');
			this.done.push([program, ...args].join(' '));
		},
		openOutside: async (folder) => this.done.push(`file manager ${folder}`) > 0,
		warn: (message) => void this.done.push(message),
	};
	/** The setting `graspmark.work.folderProgram`. */
	folderProgram = '';
	isFolderProgramBroken = false;
	/** The settings for the text size, each with its levels. */
	readonly sizeSettings: Record<SizeSetting, Levels> = { [EDITOR_SIZE]: { defaultValue: 14 }, [OWN_SIZE]: { defaultValue: 14 } };
	sizeSource = 'editor';
	/** What the page that is open has got. */
	readonly sizes: number[] = [];
	private readonly textSizes = new TextSizes<{ languageId: string }>(
		{
			source: () => this.sizeSource,
			// As VS Code does it: it tells the values for a language only to who asks for this language.
			inspect: (setting, { languageId }) =>
				Object.fromEntries(Object.entries(this.sizeSettings[setting]).filter(([level]) => languageId === 'markdown' || !level.endsWith('LanguageValue'))),
			write: async (setting, level, _scope, value) => void (this.sizeSettings[setting][level] = value),
			folder: () => '',
		},
		() => {
			throw new Error('The text size was not written.');
		},
	);
	/** The user changes the settings by hand. */
	changeSize(setting: SizeSetting, level: WriteLevel, value: number): void {
		this.sizeSettings[setting][level] = value;
		this.textSizes.settingsChanged();
	}

	private readonly doors: LinkDoors = {
		openFile: async (address) => {
			const target = linkTarget(address, {}, process.platform);
			if (target.kind !== 'file') throw new Error(`No address of a file: ${address}`);
			this.done.push(`${target.path}${target.fragment ? `#${target.fragment}` : ''}`);
		},
		openOutside: async (address) => void this.done.push(address),
		openFolder: (folder) => openFolder(this.folders, folder, 'win32'),
	};
	readonly window = new WorkDashboard<FalsePanel>({
		dashboards: () => this.listed('dashboard'),
		oldPages: () => this.listed('old page'),
		create: (column = 1) => {
			const tab: FalseTab = { kind: 'dashboard', column, isInFront: true };
			this.tabs.push(tab);
			return this.load(tab);
		},
		fill: () => undefined,
		doors: () => this.doors,
		textSizes: this.textSizes,
		look: (isForPage) => this.look(isForPage),
		// Without a window only the page is there.
		isStatusWanted: () => this.hasWindow && this.isStatusWanted,
		showStatus: (text) => (this.status = text),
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
		this.window.stop();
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

	/** What the Work Dashboard shows now. */
	async dashboard(): Promise<DashboardPage> {
		return dashboardPage(await this.look());
	}

	/** A text with paths, without the folder of the tests and with "/". */
	readable(text: string): string {
		return text.replaceAll(`${this.base}\\`, '').replaceAll('\\', '/');
	}

	/** The panel with the page, if there is one. */
	get panel(): FalsePanel | undefined {
		return this.tabs.find(({ panel }) => panel)?.panel;
	}

	private load(tab: FalseTab): FalsePanel {
		tab.panel = new FalsePanel(tab, (message) => {
			if (message.type === 'page') this.written.push(message.page);
			else this.sizes.push(message.px);
		});
		tab.panel.onDidDispose(() => this.remove(tab));
		return tab.panel;
	}

	private remove(tab: FalseTab): void {
		this.tabs = this.tabs.filter((one) => one !== tab);
		tab.panel?.dispose();
	}

	/** What the page says to Graspmark. */
	receive(message: MessageFromDashboard): Promise<void> {
		return this.window.receive(this.panel!, message);
	}

	/** Opens the dashboard, which goes on looking until the end of the test. */
	async openPage(): Promise<void> {
		await this.whileChecking(async () => {
			await this.window.show();
			await this.receive({ type: 'ready' });
		});
	}

	/** VS Code loads the page of a tab that it has restored. */
	async loadRestored(tab: FalseTab): Promise<void> {
		await this.whileChecking(async () => {
			this.window.restored(this.load(tab));
			if (tab.panel?.isOpen) await this.receive({ type: 'ready' });
		});
	}

	/** The start of VS Code. The text in the status bar is turned on, as long as nobody turns it off. */
	async openWindow(): Promise<void> {
		this.hasWindow = true;
		await this.whileChecking(() => this.window.start());
	}

	/** The pause of the last look ends, and no new look begins. */
	async expectNoLook(): Promise<void> {
		const { length } = this.waits;
		this.next!();
		await new Promise((resolve) => setTimeout(resolve, 50));
		if (this.waits.length > length) throw new Error('Graspmark still looks.');
	}

	/** Waits for the look that a change in VS Code starts. */
	private async whileChecking(change: () => unknown): Promise<void> {
		const isWaiting = this.nextPause();
		await change();
		const isNeeded = this.panel !== undefined || (this.hasWindow && this.isStatusWanted);
		if (isNeeded && !this.isLooking) await isWaiting;
		this.isLooking = isNeeded;
	}

	async closePage(): Promise<void> {
		await this.whileChecking(() => this.panel!.dispose());
	}

	/** The user changes the setting for the text in the status bar. */
	async wantStatus(isWanted: boolean): Promise<void> {
		this.isStatusWanted = isWanted;
		await this.whileChecking(() => this.window.settingsChanged());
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
