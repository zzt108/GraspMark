/**
 * Sending in every order of events: two pages, the host, VS Code and the disk, with random delays,
 * while letters are typed and another program writes the file. Our own code is the real one, also the
 * bar; VS Code is a stand-in that behaves as measured (`.doc/26-12-25 Send button/todo.md`, task 1).
 */
import { Annotation, EditorState, type TransactionSpec } from '@codemirror/state';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { findDoneBox, SEND_SIGN } from '../../src/doneBox.ts';
import type { MessageFromPage, MessageToPage, SaveStateSeen } from '../../src/messages.ts';
import { OpenDocument } from '../../src/openDocument.ts';
import { PageText } from '../../src/pageText.ts';
import { COLLECT_MS } from '../../src/pageSync.ts';

const RUNS = Number(process.env.GRASPMARK_ORDER_RUNS ?? 5000);
const EVENTS = 75;
const COUNTDOWN_MS = 5000;
/** Longer than the half second in which a click on "Undo", or on "Send" after it, does nothing. */
const PAUSE_MS = 600;
const START = `a\n\nb\n\n- [ ] done ${SEND_SIGN}\n`;
/** Each typed or written letter is a new one, so that it can be followed. */
const FIRST_LETTER = 0xe000;
const lettersOf = (text: string) => [...text].filter((letter) => letter.charCodeAt(0) >= FIRST_LETTER && letter.charCodeAt(0) < 0xf900);

interface Bar {
	pressed(event: { detail: number }): void;
	changedByUser(update: Record<string, unknown>): boolean;
	changedOutside(view: Record<string, unknown>, annotations: unknown[]): void;
	saveStateChanged(state: SaveStateSeen): void;
	ended(result: string): void;
	show(): void;
	state(): { text?: string; button?: string };
	phase(): string;
	box: unknown;
	button: Button;
	sendButton: Button;
}
/** What the stand-in for the page keeps of a button. */
interface Button {
	hidden: boolean;
	disabled: boolean;
	textContent: string;
}
let SendBar: new (host: { send(): void; save(): void; keepOpen(): void; isWaiting(): boolean; draw(shown: boolean, change: () => void): void }) => Bar;
let doneBox: Parameters<EditorState['field']>[0];

class World {
	private letters = FIRST_LETTER;
	/** What the user has sent, or saved with a ticked box in view. */
	readonly released = new Set<string>();
	readonly faults = new Set<string>();
	ended = { done: 0, changed: 0, failed: 0 };
	/** How often a page was told each reason. */
	readonly reasons = { 'newer text': 0, refused: 0 };

	text = START;
	disk = START;
	dirty = false;
	/** The file on the disk is newer than the document, so VS Code does not save. */
	private crossed = false;
	private version = 0;
	readonly vsCode: (() => void)[] = [];
	readonly host: OpenDocument;
	readonly pages: Page[] = [];

	constructor(readonly random: (count: number) => number) {
		const later = <T>(run: () => T) => new Promise<T>((resolve) => this.vsCode.push(() => resolve(run())));
		this.host = new OpenDocument(
			{
				readText: () => this.text,
				replaceText: (text) => {
					const { version } = this;
					return later(() => {
						if (version !== this.version || this.random(15) === 0) return false;
						this.change(text);
						return true;
					});
				},
				isDirty: () => this.dirty,
				readFile: () => later(() => this.disk),
				save: () => this.save(later),
			},
			() => undefined,
			() => undefined,
		);
		for (let i = 0; i < 2; i++) this.pages.push(new Page(this));
	}

	private change(text: string): void {
		if (text === this.text) return;
		this.text = text;
		this.version++;
		this.host.textChanged();
		this.dirty = text !== this.disk;
		this.host.markChanged();
	}

	private async save(later: <T>(run: () => T) => Promise<T>): Promise<boolean> {
		if (!this.dirty && this.text === this.disk) return true;
		const { text } = this;
		return later(() => {
			if (this.crossed || this.random(15) === 0) return false;
			this.disk = text;
			// Also after a change in the meantime.
			this.dirty = false;
			if (findDoneBox(text)?.ticked) {
				for (const letter of lettersOf(text)) {
					if (!this.released.has(letter)) this.faults.add('sent what nobody sent');
				}
			}
			this.host.markChanged();
			this.host.fileSaved();
			return true;
		});
	}

	newLetter(): string {
		return String.fromCharCode(this.letters++);
	}

	/** Claude adds a line, or writes the next questions with an empty box. */
	writeOnDisk(): void {
		const letter = this.newLetter();
		const next = this.random(2) === 0;
		if (!next && findDoneBox(this.disk)?.ticked) this.released.add(letter);
		this.disk = next ? `${letter}\n\n- [ ] done ${SEND_SIGN}\n` : `${letter}\n${this.disk}`;
		if (this.dirty) this.crossed = true;
		else this.change(this.disk);
	}

	/** The user takes the file from the disk, as VS Code offers. */
	revert(): void {
		if (!this.crossed) return;
		this.crossed = false;
		this.change(this.disk);
		this.dirty = false;
		this.host.markChanged();
	}
}

const received = Annotation.define<boolean>();

/** What `editor.js` does, without an editor. */
class Page {
	private state!: EditorState;
	readonly bar: Bar;
	private readonly toHost: MessageFromPage[] = [];
	private readonly toPage: MessageToPage[] = [];
	private readonly host: ReturnType<OpenDocument['addPage']>;
	private readonly pageText: PageText;
	private barIsShown = false;
	/** When "Send" was pressed last. */
	private begun = 0;

	constructor(private readonly world: World) {
		this.host = world.host.addPage((message) => this.toPage.push(message));
		this.bar = new SendBar({
			send: () => {
				this.release(this.text());
				this.pageText.send();
			},
			save: () => {
				this.release(this.text());
				this.pageText.save();
			},
			keepOpen: () => undefined,
			isWaiting: () => this.pageText.isWaiting,
			draw: (shown, change) => {
				change();
				this.barIsShown = shown;
				if (this.buttons().length > 1) world.faults.add('more than one button to press');
			},
		});
		this.pageText = new PageText(
			{
				load: (text) => {
					this.state = EditorState.create({ doc: text, extensions: [doneBox] });
					this.bar.box = this.state.field(doneBox);
				},
				join: ({ changes, kept }) => {
					if (changes.length) this.dispatch({ changes, annotations: received.of(true) });
					if (kept.length) this.dispatch({ changes: kept, annotations: received.of(true) });
					if (changes.length || kept.length) {
						this.bar.changedOutside(this.view, this.pageText.isWaiting ? [received.of(true)] : []);
					}
				},
				text: () => this.text(),
			},
			(message) => this.toHost.push(message),
		);
		this.toHost.push({ type: 'initialized' });
	}

	/** Shows the newest state, also to somebody who got it before a change. */
	private readonly view = ((page: Page) => ({
		get state() {
			return page.state;
		},
		dispatch: (spec: TransactionSpec) => page.dispatch(spec),
	}))(this);

	private dispatch(spec: TransactionSpec): void {
		const startState = this.state;
		const transaction = startState.update(spec);
		this.state = transaction.state;
		if (transaction.annotation(received)) return;
		if (!this.bar.changedByUser({ startState, state: this.state, view: this.view })) this.pageText.edited(this.text());
	}

	private release(text: string): void {
		for (const letter of lettersOf(text)) this.world.released.add(letter);
	}

	text(): string {
		return this.state?.doc.toString() ?? '';
	}

	/** Not into the done box itself. */
	type(): void {
		if (!this.state) return;
		const at = this.world.random(this.text().indexOf('- ['));
		this.dispatch({ changes: { from: at, insert: this.world.newLetter() } });
	}

	/** The names of those that can be pressed. */
	buttons(): string[] {
		const { button, sendButton } = this.bar;
		return [...(this.barIsShown ? [button] : []), sendButton]
			.filter(({ hidden, disabled }) => !hidden && !disabled)
			.map(({ textContent }) => textContent);
	}

	press(): void {
		const [button] = this.buttons();
		if (button === 'Undo' && Date.now() - this.begun < PAUSE_MS) {
			vi.advanceTimersByTime(PAUSE_MS);
			// In the meantime this countdown may have stopped.
			if (this.buttons()[0] !== button) return;
		}
		if (button === 'Send') this.begun = Date.now();
		if (button) this.bar.pressed({ detail: 1 });
	}

	hostReceives(): boolean {
		const message = this.toHost.shift();
		// Like Ctrl+S it saves the document, also with what was typed in the other view by then.
		if (message?.type === 'save') this.world.pages.forEach((page) => page !== this && this.release(page.text()));
		if (message) this.host.receive(message);
		return message !== undefined;
	}

	pageReceives(): boolean {
		const message = this.toPage.shift();
		if (!message) return false;
		if (message.type === 'saveState') {
			if (message.reason) this.world.reasons[message.reason]++;
			this.bar.saveStateChanged(message);
		} else if (message.type === 'sendEnded') {
			this.world.ended[message.result]++;
			this.bar.ended(message.result);
		} else if (message.type !== 'imagesChanged' && message.type !== 'toolbar') {
			this.pageText.receive(message);
			this.bar.show();
		}
		return true;
	}
}

const settle = async () => {
	for (let i = 0; i < 20; i++) await Promise.resolve();
};

/** Until nothing is on its way any more. */
const allArrives = async (world: World) => {
	for (let quiet = 0; quiet < 3; ) {
		let moved = false;
		for (const page of world.pages) {
			while (page.hostReceives()) moved = true;
			await settle();
			while (page.pageReceives()) moved = true;
		}
		while (world.vsCode.length) {
			world.vsCode.shift()!();
			await settle();
			moved = true;
		}
		vi.advanceTimersByTime(COLLECT_MS);
		await settle();
		quiet = moved ? 0 : quiet + 1;
	}
};

async function run(seed: number): Promise<World> {
	let state = seed * 7919 + 13;
	const random = (count: number) => {
		state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
		return Math.floor((state / 2 ** 32) * count);
	};
	const world = new World(random);
	const deliver = () => {
		const page = world.pages[random(2)]!;
		if (random(3) === 0 && world.vsCode.length) world.vsCode.shift()!();
		else if (random(2) === 0) page.hostReceives();
		else page.pageReceives();
	};
	await allArrives(world);
	for (let i = 0; i < EVENTS; i++) {
		const kind = random(24);
		if (kind < 2) world.pages[random(2)]!.type();
		else if (kind < 3) world.writeOnDisk();
		else if (kind < 4) world.revert();
		else if (kind < 7) world.pages[random(2)]!.press();
		else if (kind < 9) vi.advanceTimersByTime(COUNTDOWN_MS);
		// A click just after "Undo" became "Send" does nothing.
		else if (kind < 10) vi.advanceTimersByTime(PAUSE_MS);
		else deliver();
		await settle();
	}
	vi.advanceTimersByTime(COUNTDOWN_MS);
	await allArrives(world);
	// Longer than the bar still says "Sent" while the host compares the file.
	vi.advanceTimersByTime(PAUSE_MS);
	for (const page of world.pages) {
		const phase = page.bar.phase();
		if (phase === 'sending') world.faults.add('the sending never ends');
		if (page.bar.state().text === 'Sent' && phase !== 'saved') world.faults.add('"Sent" stays without a saved file');
		if (phase === 'saved' && (world.disk !== page.text() || !findDoneBox(world.disk)?.ticked)) {
			world.faults.add('"Sent", but the file is another one');
		}
		if (!findDoneBox(page.text())) world.faults.add('the done box is damaged');
		if (phase === 'newer') {
			if (world.disk === world.text) world.faults.add('"newer text", but the file has the same text');
			if (page.buttons().length) world.faults.add('a button beside "newer text"');
		}
	}
	return world;
}

beforeAll(async () => {
	vi.useFakeTimers();
	const nothing = () => undefined;
	const element = () => ({ append: nothing, setAttribute: nothing, addEventListener: nothing });
	vi.stubGlobal('document', { createElement: element, documentElement: { style: {} } });
	vi.stubGlobal('window', { addEventListener: nothing });
	// @ts-expect-error The scripts of the page have no types.
	({ SendBar } = await import('../../src/editor/sendBar.js'));
	// @ts-expect-error The same.
	({ doneBox } = await import('../../src/editor/doneBox.js'));
});
afterAll(() => {
	vi.unstubAllGlobals();
	vi.useRealTimers();
});

it(
	'sends only what was there at the end of a countdown, in every order of events',
	async () => {
		const failed: string[] = [];
		const ended = { done: 0, changed: 0, failed: 0 };
		const reasons = { 'newer text': 0, refused: 0 };
		for (let seed = 1; seed <= RUNS; seed++) {
			const world = await run(seed);
			for (const how of ['done', 'changed', 'failed'] as const) ended[how] += world.ended[how];
			for (const reason of ['newer text', 'refused'] as const) reasons[reason] += world.reasons[reason];
			if (world.faults.size) failed.push(`run ${seed}: ${[...world.faults].join(', ')}`);
		}
		expect(failed.slice(0, 5), `${failed.length} of ${RUNS} runs failed`).toEqual([]);
		// Otherwise the runs would prove little.
		expect(ended.done).toBeGreaterThan(RUNS / 2);
		expect(ended.changed).toBeGreaterThan(RUNS / 20);
		expect(ended.failed).toBeGreaterThan(RUNS / 100);
		expect(reasons['newer text']).toBeGreaterThan(RUNS / 20);
		expect(reasons.refused).toBeGreaterThan(RUNS / 100);
	},
	120000,
);

it('empties the box when a letter was typed after the tick, but before the page got it', async () => {
	// Never refuses.
	const world = new World(() => 1);
	const [page] = world.pages as [Page, Page];
	await allArrives(world);
	page.press();
	vi.advanceTimersByTime(COUNTDOWN_MS);
	page.hostReceives();
	await settle();
	world.vsCode.shift()!();
	await settle();
	expect(findDoneBox(world.text)!.ticked).toBe(true);
	page.type();
	await allArrives(world);
	expect(page.bar.state()).toEqual({ text: 'Changed after sending', button: 'Send' });
	expect(findDoneBox(world.text)!.ticked).toBe(false);
	expect(world.text).toBe(page.text());
});

it('takes no second click of a double click for a new "Send", also when it comes late', async () => {
	const world = new World(() => 1);
	const [{ bar }] = world.pages as [Page, Page];
	await allArrives(world);
	bar.pressed({ detail: 1 });
	vi.advanceTimersByTime(PAUSE_MS);
	bar.pressed({ detail: 1 });
	expect(bar.state()).toEqual({ button: 'Send' });
	// Longer than the half second in which every click is ignored; the time of a double click can be set in Windows.
	vi.advanceTimersByTime(PAUSE_MS);
	bar.pressed({ detail: 2 });
	expect(bar.state()).toEqual({ button: 'Send' });
});
