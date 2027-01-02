/** `TextSizes` with settings in memory, and views that note what they get. */
import { EDITOR_SIZE, type Levels, TextSizes, type WriteLevel } from '../../src/textSize';

const DEFAULTS: Levels = { defaultValue: 14 };

export class FakeSizes {
	readonly writes: { level: WriteLevel; value: number | undefined }[] = [];
	/** The sizes that the view got. */
	readonly sent: number[] = [];
	messages = 0;
	isSlow = false;
	isRefused = false;
	/** The time that `TextSizes` reads, in milliseconds. */
	time = 100_000;
	/** The sizes that the view of the second document got. */
	readonly sentToSecond: number[] = [];
	readonly sizes: TextSizes<string>;
	private readonly editor: Levels;
	private readonly own: Levels;

	/** With `folders`, each of the documents `a` and `b` lies in a folder of its own, with this value there. */
	constructor({ source = 'editor', editor = {}, own = {}, folders }: { source?: string; editor?: Levels; own?: Levels; folders?: number }) {
		const inFolder: Record<string, number | undefined> = { a: folders, b: folders };
		this.editor = { ...DEFAULTS, ...editor };
		this.own = { ...DEFAULTS, ...own };
		this.sizes = new TextSizes<string>(
			{
				source: () => source,
				inspect: (setting, document) => ({
					...(setting === EDITOR_SIZE ? this.editor : this.own),
					...(folders !== undefined && { workspaceFolderValue: inFolder[document] }),
				}),
				write: async (setting, level, document, value) => {
					if (this.isSlow) await new Promise((resolve) => setTimeout(resolve, 5));
					if (this.isRefused) throw new Error('refused');
					this.writes.push({ level, value });
					if (level === 'workspaceFolderValue') inFolder[document] = value;
					else (setting === EDITOR_SIZE ? this.editor : this.own)[level] = value;
					// As VS Code does, while the write is still on its way.
					this.sizes.settingsChanged();
				},
				folder: (document) => (folders === undefined ? '' : document),
			},
			() => this.messages++,
			() => this.time,
		);
		this.sizes.addPage('a', (size) => this.sent.push(size));
		this.sizes.addPage('b', (size) => this.sentToSecond.push(size));
	}

	/** Until every write has ended. */
	settle(): Promise<void> {
		return new Promise((resolve) => setTimeout(resolve, this.isSlow ? 40 : 0));
	}
}
