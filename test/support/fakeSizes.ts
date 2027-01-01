/** `TextSizes` with settings in memory, and one view that notes what it gets. */
import { EDITOR_SIZE, type Levels, TextSizes, type WriteLevel } from '../../src/textSize';

const DEFAULTS: Levels = { defaultValue: 14 };

export class FakeSizes {
	readonly writes: { level: WriteLevel; value: number | undefined }[] = [];
	/** The sizes that the view got. */
	readonly sent: number[] = [];
	messages = 0;
	isSlow = false;
	isRefused = false;
	readonly sizes: TextSizes<string>;
	private readonly editor: Levels;
	private readonly own: Levels;

	constructor({ source = 'editor', editor = {}, own = {} }: { source?: string; editor?: Levels; own?: Levels }) {
		this.editor = { ...DEFAULTS, ...editor };
		this.own = { ...DEFAULTS, ...own };
		this.sizes = new TextSizes<string>(
			{
				source: () => source,
				inspect: (setting) => ({ ...(setting === EDITOR_SIZE ? this.editor : this.own) }),
				write: async (setting, level, _document, value) => {
					if (this.isSlow) await new Promise((resolve) => setTimeout(resolve, 5));
					if (this.isRefused) throw new Error('refused');
					this.writes.push({ level, value });
					(setting === EDITOR_SIZE ? this.editor : this.own)[level] = value;
					// As VS Code does, while the write is still on its way.
					this.sizes.settingsChanged();
				},
				folder: () => '',
			},
			() => this.messages++,
		);
		this.sizes.addPage('a', (size) => this.sent.push(size));
	}

	/** Until every write has ended. */
	settle(): Promise<void> {
		return new Promise((resolve) => setTimeout(resolve, this.isSlow ? 40 : 0));
	}
}
