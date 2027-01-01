/**
 * Sending in every order of events: two pages, the host, VS Code and the disk, with random delays,
 * while letters are typed and taken back and another program writes the file. Our own code is the real one, also the bar.
 */
import { history, isolateHistory, redo, undo } from '@codemirror/commands';
import { Annotation, Compartment, EditorState, type Extension, Transaction, type TransactionSpec } from '@codemirror/state';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { findDoneBox, SEND_SIGN } from '../../src/doneBox.ts';
import type { MessageFromPage, MessageToPage, SaveStateSeen } from '../../src/messages.ts';
import { OpenDocument } from '../../src/openDocument.ts';
import { lineOfClaude, PAUSED, stateLineOf, WAITING_FOR_YOU, withStateLine } from '../../src/stateLine.ts';
import { type OutsideText, PageText } from '../../src/editor/pageText.ts';
import { COLLECT_MS } from '../../src/pageSync.ts';
import { VsCodeFile } from './vsCodeFile.ts';

const RUNS = Number(process.env.GRASPMARK_ORDER_RUNS ?? 5000);
const EVENTS = 75;
const COUNTDOWN_MS = 5000;
/** Longer than the half second in which a click on "Undo", or on "Send" after it, does nothing. */
const PAUSE_MS = 600;
/** After it a save counts as refused. */
const SLOW_SAVE_MS = 2000;
/** So long our code tries to read the file before a save. */
const HANDLER_LIMIT_MS = 900;
const START = `a\n\nb\n\n- [ ] done ${SEND_SIGN}\n`;
const ANSWERS_READ = '> ✅ **ANSWERS READ.** Claude works on them.';
/** Each typed or written letter is a new one, so that it can be followed. */
const FIRST_LETTER = 0xe000;
const lettersOf = (text: string) => [...text].filter((letter) => letter.charCodeAt(0) >= FIRST_LETTER && letter.charCodeAt(0) < 0xf900);

interface Bar {
	pressed(event: { detail: number }): void;
	timePassed(): void;
	changedByUser(update: Record<string, unknown>): boolean;
	changedOutside(view: Record<string, unknown>, annotations: unknown[], outside: OutsideText): void;
	loaded(box: unknown): void;
	saveStateChanged(state: SaveStateSeen): void;
	ended(result: string): void;
	show(): void;
	state(): { text?: string; button?: string };
	phase(): string;
	button: Button;
	sendButton: Button;
}
/** What the stand-in for the page keeps of a button. */
interface Button {
	hidden: boolean;
	disabled: boolean;
	textContent: string;
}
let SendBar: new (host: { send(): void; save(): void; merge(): void; keepOpen(): void; isWaiting(): boolean; text(): string; draw(shown: boolean, change: () => void): void }) => Bar;
let doneBox: Parameters<EditorState['field']>[0];
let tickSteps: Extension;
let toggleTask: (view: object, letter: number) => void;
let followTick: (transaction: Transaction, view: object) => void;

class World {
	private letters = FIRST_LETTER;
	/** What the user has sent, or saved with a ticked box in view. */
	readonly released = new Set<string>();
	/** The letters of other programs, and those of them that the user saw before a tick. */
	private readonly ofOthers = new Set<string>();
	readonly seen = new Set<string>();
	readonly faults = new Set<string>();
	ended = { done: 0, changed: 0, failed: 0 };
	/** How often a page was told each reason. */
	readonly reasons = { 'other text': 0, unreadable: 0, refused: 0, pause: 0 };
	/** The user has emptied the ticked box in a page, and nobody has ticked it since. */
	private isPaused = false;
	/** VS Code has refused a save since then. */
	private isRefused = false;
	/** By the user, with its line. */
	isBoxDeleted = false;
	/** At the end of this many runs a pause was still on, and saved. */
	pausesSaved = 0;
	/** And in this many the bar said that it is not saved. */
	pausesTold = 0;

	/** How often our code had to save, and how often it asked VS Code to do so. */
	savesDue = 0;
	savesAsked = 0;
	/** A save by the user runs or waits. One behind it takes what the document has by then, whoever typed it. */
	private userSavesNow = 0;
	/** Steps of VS Code that wait. */
	readonly steps: (() => void)[] = [];
	/** The writing of the file, on its own because the text can change meanwhile. */
	readonly writes: (() => void)[] = [];
	readonly readings: (() => void)[] = [];
	private readonly vsCode: VsCodeFile;
	private textBefore: string;
	/** A box was ticked by "Send", and the save for it was not asked yet. */
	private saveIsNext = false;
	/**
	 * The ticked texts that came from a page. The user can have gone on typing by the time they are in the document, so
	 * this test does not count a save for them. It does not notice when the save after a change taken back is missing:
	 * the examples of `Send.ChangeAfterSending` do.
	 */
	readonly tickedByPage = new Set<string>();
	/** Saves that a page asked for with "Save", and that did not come yet. */
	pageSaves = 0;
	readonly host: OpenDocument;
	readonly pages: Page[] = [];

	/** Every letter that must be there at the end. */
	private readonly expected = new Set<string>();
	/** The files that our code has read. */
	private readonly read = new Set<string>();
	/** Whether the program wrote the file after our code had looked at it for the save that runs. */
	private isTooLate = false;
	/** Writes that VS Code overwrote before anybody could read them. */
	unread = 0;
	/** The letters in the file that the save that runs has written over, and those of all slow saves. */
	private overwritten: string[] = [];
	private readonly overwrittenSlowly = new Set<string>();
	/** Lost letters of other programs that wrote again and again during a save of more than 2 seconds. */
	lostInSlowSave = 0;

	/** How often a pause was shown in the first line, and how often Claude's line was there again after one. */
	linesPaused = 0;
	linesBack = 0;
	/**
	 * Pauses that were not saved after Ctrl+Z: our code emptied the box itself, because it put back text that VS Code
	 * had saved over, and a page with other changes shows the same text. The file has an older text that was sent.
	 */
	pausesMissed = 0;
	/**
	 * Pauses in which the first line still says that Claude works, although the box is empty. Rare, and older than Ctrl+Y
	 * in this test: seen when a letter was typed into the sign of the first line and taken back, and with two views.
	 */
	linesWrong = 0;

	constructor(
		readonly random: (count: number) => number,
		readonly othersWrite = true,
		/** At the start: no first line that says whose turn it is, or one before or after Claude has read the answers. */
		readonly firstLine: 'none' | 'waiting' | 'read' = 'none',
		/** The user also presses Ctrl+Z. */
		readonly undoes = false,
	) {
		const start = { none: START, waiting: `${WAITING_FOR_YOU}\n\n${START}`, read: `${ANSWERS_READ}\n\n${START.replace('[ ]', '[x]')}` }[firstLine];
		this.textBefore = start;
		const later = <T>(waiting: (() => void)[], run: () => T) =>
			new Promise<T>((resolve) => waiting.push(() => resolve(run())));
		this.vsCode = new VsCodeFile(start, start, {
			step: (run, what) => later(what === 'write' ? this.writes : this.steps, run),
			reading: (run) => later(this.readings, run),
		});
		this.vsCode.refusesEdit = () => this.random(15) === 0;
		this.vsCode.refusesSave = () => this.random(15) === 0;
		this.vsCode.onRefusal = () => (this.isRefused = true);
		this.vsCode.onWrite = (text, over) => this.written(text, over.text);
		this.host = new OpenDocument(
			{
				readText: () => this.text,
				replaceText: (text) => this.vsCode.edit(text),
				isDirty: () => this.vsCode.isMarked,
				disk: {
					...this.vsCode.disk,
					read: async () => {
						const file = await this.vsCode.disk.read();
						this.read.add(file.text);
						return file;
					},
				},
				save: () => {
					this.savesAsked++;
					// With both on their way, nobody can tell which one this is.
					const isFromPage = this.pageSaves > 0;
					if (isFromPage) this.pageSaves--;
					else this.saveIsNext = false;
					// "Save" is like Ctrl+S: it also saves what was typed since the click.
					return isFromPage || this.userSavesNow > 0 ? this.saveForUser() : this.vsCode.save();
				},
				readEngine: async () => undefined,
				readInclude: async () => undefined,
				copyText: async () => true,
			},
			() => undefined,
			() => undefined,
		);
		this.vsCode.host = {
			textChanged: () => this.textChanged(),
			markChanged: () => this.host.markChanged(),
			saveStarts: () => this.host.saveStarts(),
			fileSaved: () => {
				if (this.vsCode.saveTime >= SLOW_SAVE_MS) this.overwritten.forEach((letter) => this.overwrittenSlowly.add(letter));
				this.host.fileSaved();
			},
			fileChanged: () => this.host.fileChanged(),
		};
		for (let i = 0; i < 2; i++) this.pages.push(new Page(this));
	}

	get hasStateLine(): boolean {
		return this.firstLine !== 'none';
	}

	get text(): string {
		return this.vsCode.text;
	}

	get disk(): string {
		return this.vsCode.file.text;
	}

	private textChanged(): void {
		const [wasTicked, isTicked] = [this.textBefore, this.text].map((text) => findDoneBox(text)?.ticked === true);
		if (isTicked) this.isPaused = false;
		// A page has the text before the document, but gets one that the host has made only later.
		else if (wasTicked && this.vsCode.isEditing && this.pages.some((page) => page.text() === this.text)) {
			this.isPaused = true;
			this.isRefused = false;
		}
		const isTick =
			this.vsCode.isEditing && findDoneBox(this.text)?.ticked && !findDoneBox(this.textBefore)?.ticked && !this.tickedByPage.has(this.text);
		// Nobody has sent this text, so our code does not save it.
		if (this.saveIsNext) this.savesDue--;
		this.saveIsNext = isTick === true;
		if (isTick) this.savesDue++;
		if (stateLineOf(this.textBefore) === PAUSED && lineOfClaude(this.text)) this.linesBack++;
		this.textBefore = this.text;
		this.host.textChanged();
	}

	/** VS Code writes the text of the document over that of the file. */
	private written(text: string, over: string): void {
		this.overwritten = lettersOf(over).filter((letter) => !text.includes(letter));
		if (this.userSavesNow > 0) for (const letter of lettersOf(text)) this.released.add(letter);
		if (over !== text && !this.read.has(over)) {
			const lost = lettersOf(over).filter((letter) => !text.includes(letter) && !this.text.includes(letter));
			if (lost.length && (this.isTooLate || this.vsCode.handlerTime >= HANDLER_LIMIT_MS)) this.unread++;
			else if (lost.length) this.faults.add('our code did not look at the file before a save');
			for (const letter of lost) this.expected.delete(letter);
		}
		if (!findDoneBox(text)?.ticked) return;
		for (const letter of lettersOf(text)) {
			if (!this.released.has(letter)) this.faults.add('sent what nobody sent');
			if (this.ofOthers.has(letter) && !this.seen.has(letter)) this.faults.add('sent new questions that nobody read');
		}
	}

	/** One that is typed or written now. */
	newLetter(): string {
		const letter = String.fromCharCode(this.letters++);
		this.expected.add(letter);
		return letter;
	}

	/** Ctrl+S, or VS Code saves by itself. */
	userSaves(): void {
		this.pages.forEach((page) => page.releaseAll());
		void this.saveForUser();
	}
	private saveForUser(): Promise<boolean> {
		this.userSavesNow++;
		return this.vsCode.save().finally(() => this.userSavesNow--);
	}

	/** Somebody takes a typed letter away again. */
	takenBack(letters: string[]): void {
		for (const letter of letters) this.expected.delete(letter);
	}

	/** Claude reads the answers and says so in the first line. */
	take(): void {
		if (!this.hasStateLine || !findDoneBox(this.disk)?.ticked) return;
		const text = withStateLine(this.disk, ANSWERS_READ);
		this.takenBack(lettersOf(this.disk).filter((letter) => !text.includes(letter)));
		this.isTooLate = this.vsCode.isWriting;
		this.vsCode.writeOnDisk(text, 'another length');
	}

	/** Claude adds a line, or writes the next questions with an empty box. */
	writeOnDisk(): void {
		const letter = this.newLetter();
		this.ofOthers.add(letter);
		const next = this.random(2) === 0;
		if (!next && findDoneBox(this.disk)?.ticked) {
			this.released.add(letter);
			this.seen.add(letter);
		}
		const first = this.hasStateLine ? `${WAITING_FOR_YOU}\n\n` : '';
		const nextQuestions = (filler: string) => `${first}${letter}${filler}\n\n- [ ] done ${SEND_SIGN}\n`;
		// VS Code does not notice a text of the same length, or one with an older time.
		const missing = Math.max(0, this.vsCode.knownLength - nextQuestions('').length);
		const from = stateLineOf(this.disk) === undefined ? 0 : this.disk.indexOf('\n') + 1;
		const withLine = `${this.disk.slice(0, from)}${letter}\n${this.disk.slice(from)}`;
		const text = next ? nextQuestions(this.random(2) === 0 ? 'z'.repeat(missing) : '') : withLine;
		// The program takes away what it does not write again.
		for (const old of lettersOf(this.disk)) if (!text.includes(old)) this.expected.delete(old);
		this.isTooLate = this.vsCode.isWriting;
		this.vsCode.writeOnDisk(text, this.random(3) === 0 ? 'older time' : 'another length');
	}

	/** The user takes the file from the disk, whatever was typed. */
	revert(): void {
		// During a save the file can still get the text from before, whatever our code does.
		if (this.disk === this.text || this.vsCode.isWriting) return;
		for (const letter of lettersOf(this.text)) if (!this.disk.includes(letter)) this.expected.delete(letter);
		this.vsCode.revert();
	}

	/** When everything has arrived: Claude can notice the pause, or the user is told that it is not saved. */
	checkPauseIsSaved(): void {
		if (findDoneBox(this.disk)?.ticked && stateLineOf(this.disk) === PAUSED) this.faults.add('the first line says "PAUSED" after the sending');
		if (!this.isPaused) return;
		if (!findDoneBox(this.disk)?.ticked) {
			if (stateLineOf(this.disk) === PAUSED) this.linesPaused++;
			if (lineOfClaude(this.disk)) this.linesWrong++;
		}
		if (!findDoneBox(this.disk)?.ticked) this.pausesSaved++;
		else if (!this.isRefused && this.undoes) this.pausesMissed++;
		else if (!this.isRefused) this.faults.add('the file keeps the tick that the user has taken away');
		else if (this.pages.some(({ bar }) => bar.phase() !== 'pause')) this.faults.add('nobody says that the pause is not saved');
		else this.pausesTold++;
	}

	/** When everything has arrived. An edit that VS Code refused is still in its view, and the user is told. */
	checkNothingIsLost(): void {
		const texts = [this.text, this.disk, ...this.pages.map((page) => page.text())];
		for (const letter of this.expected) {
			if (texts.some((text) => text.includes(letter))) continue;
			// Our code does not wait longer, because VS Code does not tell when it refuses a save.
			if (this.ofOthers.has(letter) && this.overwrittenSlowly.has(letter)) this.lostInSlowSave++;
			else this.faults.add('a letter is lost');
		}
	}
}

const received = Annotation.define<boolean>();
const undoHistory = new Compartment();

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
	private isCountdownOver = false;

	constructor(private readonly world: World) {
		this.host = world.host.addPage((message) => this.toPage.push(message));
		this.bar = new SendBar({
			send: () => {
				// The bar also asks for a save after a change taken back: only what was sent before.
				if (this.isCountdownOver) {
					this.release(this.text());
					this.seesAll();
				}
				this.pageText.send();
			},
			save: () => {
				this.release(this.text());
				this.pageText.save();
			},
			merge: () => this.pageText.merge(),
			keepOpen: () => undefined,
			isWaiting: () => this.pageText.isWaiting,
			text: () => this.text(),
			draw: (shown, change) => {
				change();
				this.barIsShown = shown;
				if (this.buttons().length > 1) world.faults.add('more than one button to press');
			},
		});
		const timePassed = this.bar.timePassed.bind(this.bar);
		this.bar.timePassed = () => {
			this.isCountdownOver = true;
			timePassed();
			this.isCountdownOver = false;
		};
		this.pageText = new PageText(
			{
				load: (text) => {
					this.state = EditorState.create({ doc: text, extensions: [doneBox, undoHistory.of(history()), tickSteps] });
					this.bar.loaded(this.state.field(doneBox));
				},
				join: ({ changes, kept }, outside) => {
					if (changes.length) {
						this.dispatch({ changes, annotations: [received.of(true), Transaction.addToHistory.of(false)] });
					}
					if (kept.length) {
						this.dispatch({ effects: undoHistory.reconfigure([]) });
						this.dispatch({ effects: undoHistory.reconfigure(history()) });
						this.dispatch({ changes: kept, annotations: [received.of(true), isolateHistory.of('full')] });
					}
					if (changes.length || kept.length) {
						this.bar.changedOutside(this.view, this.pageText.isWaiting ? [received.of(true)] : [], outside);
					}
				},
				text: () => this.text(),
			},
			(message) => {
				if (message.type === 'webviewChanged' && findDoneBox(message.text)?.ticked) this.world.tickedByPage.add(message.text);
				this.toHost.push(message);
			},
		);
		this.toHost.push({ type: 'initialized' });
	}

	/** Shows the newest state, also to somebody who got it before a change. */
	private readonly view = ((page: Page) => ({
		get state() {
			return page.state;
		},
		dispatch: (change: TransactionSpec | Transaction) => (change instanceof Transaction ? page.apply(change) : page.dispatch(change)),
	}))(this);

	private dispatch(spec: TransactionSpec): void {
		this.apply(this.state.update(spec));
	}

	private apply(transaction: Transaction): void {
		const { startState, state, changes } = transaction;
		this.state = state;
		if (transaction.docChanged && !transaction.annotation(received)) {
			const update = { startState, state, changes, transactions: [transaction], view: this.view };
			if (!this.bar.changedByUser(update)) this.pageText.edited(this.text());
		}
		followTick(transaction, this.view);
	}

	private release(text: string): void {
		for (const letter of lettersOf(text)) this.world.released.add(letter);
	}

	/** The user has the text in view and ticks its box. */
	private seesAll(): void {
		for (const letter of lettersOf(this.text())) this.world.seen.add(letter);
	}

	releaseAll(): void {
		this.release(this.text());
	}

	text(): string {
		return this.state?.doc.toString() ?? '';
	}

	/** By hand, with a click on the box. */
	tick(): void {
		const box = this.state && findDoneBox(this.text());
		if (!box) return;
		if (!box.ticked) {
			this.releaseAll();
			this.seesAll();
		}
		toggleTask(this.view, box.letter);
	}

	/** Ctrl+Z, or sometimes Ctrl+Y. */
	undo(): void {
		if (!this.state) return;
		const command = this.world.random(4) === 0 ? redo : undo;
		const before = lettersOf(this.text());
		const hadBox = findDoneBox(this.text()) !== undefined;
		command({ state: this.state, dispatch: (transaction) => this.apply(transaction) });
		this.world.takenBack(before.filter((letter) => !this.text().includes(letter)));
		// It can have come back together with the user's own lines, as one step.
		if (hadBox && !findDoneBox(this.text())) this.world.isBoxDeleted = true;
	}

	/** Empties the box or deletes its line. */
	pause(): void {
		const box = this.state && findDoneBox(this.text());
		if (!box?.ticked) return;
		if (this.world.random(5) > 0) return this.tick();
		this.world.isBoxDeleted = true;
		const { from, to } = this.state.doc.lineAt(box.letter);
		this.dispatch({ changes: { from, to: Math.min(to + 1, this.text().length) } });
	}

	/** Not into the done box itself. */
	type(): void {
		if (!this.state) return;
		const box = this.text().indexOf('- [');
		const at = this.world.random(box < 0 ? this.text().length + 1 : box);
		const letter = this.world.newLetter();
		// This line belongs to Claude, who writes over it with the next reading.
		if (at <= (lineOfClaude(this.text())?.length ?? -1)) this.world.takenBack([letter]);
		this.dispatch({ changes: { from: at, insert: letter } });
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
		if (message?.type === 'save') {
			this.world.savesDue++;
			this.world.pageSaves++;
		}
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
		} else if ('edit' in message) {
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
	for (let quiet = 0; quiet < 4; ) {
		let moved = false;
		for (const page of world.pages) {
			while (page.hostReceives()) moved = true;
			await settle();
			while (page.pageReceives()) moved = true;
		}
		while (world.steps.length + world.readings.length + world.writes.length) {
			(world.steps.shift() ?? world.readings.shift() ?? world.writes.shift()!)();
			await settle();
			moved = true;
		}
		// The host waits up to a second for a quiet file, and for VS Code to load it.
		vi.advanceTimersByTime(quiet ? 1000 : COLLECT_MS);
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
	// Every second run is one in which nobody else writes the file.
	const world = new World(random, seed % 2 === 0, (['none', 'waiting', 'read'] as const)[seed % 3], Math.floor(seed / 8) % 2 === 0);
	// A tick by hand asks for no save, and nobody can tell it from the tick of "Send".
	const countsSaves = seed % 4 === 1;
	// The disk is mostly faster than the user, but an order with a slow one has to be safe too.
	const isQuickDisk = seed % 8 < 4;
	const deliver = () => {
		const page = world.pages[random(2)]!;
		const waiting = [world.readings, world.writes, world.steps, world.steps][random(4)]!;
		if (random(3) === 0 && waiting.length) waiting.shift()!();
		else if (random(2) === 0) page.hostReceives();
		else page.pageReceives();
	};
	await allArrives(world);
	for (let i = 0; i < EVENTS; i++) {
		// Without the two last kinds of events the runs stay as they were before there were such events.
		const kind = random(25 + (world.hasStateLine ? 1 : 0) + (world.undoes ? 2 : 0));
		if (kind < 2) world.pages[random(2)]!.type();
		else if (kind === 25 && world.hasStateLine) world.take();
		else if (kind >= 25) world.pages[random(2)]!.undo();
		else if (kind < 3 && world.othersWrite) world.writeOnDisk();
		else if (kind < 3) world.userSaves();
		else if (kind < 4) world.revert();
		else if (kind < 7) world.pages[random(2)]!.press();
		else if (kind < 9) vi.advanceTimersByTime(COUNTDOWN_MS);
		// A click just after "Undo" became "Send" does nothing.
		else if (kind < 10) vi.advanceTimersByTime(PAUSE_MS);
		else if (kind < 11 && (world.othersWrite || random(3) === 0)) world.userSaves();
		else if (kind < 12 && !countsSaves) world.pages[random(2)]!.tick();
		else if (kind < 14 && !countsSaves && findDoneBox(world.text)?.ticked) {
			// Claude writes the first line at the same moment.
			if (world.othersWrite && random(2) === 0) world.writeOnDisk();
			world.pages[random(2)]!.pause();
		}
		else deliver();
		await settle();
		for (; isQuickDisk && world.readings.length; await settle()) world.readings.shift()!();
	}
	vi.advanceTimersByTime(COUNTDOWN_MS);
	await allArrives(world);
	// Longer than the bar still says "Sent" while the host compares the file.
	vi.advanceTimersByTime(PAUSE_MS);
	world.checkNothingIsLost();
	world.checkPauseIsSaved();
	if (countsSaves && world.savesAsked < world.savesDue) world.faults.add('a save was left out although nobody else wrote');
	for (const page of world.pages) {
		const phase = page.bar.phase();
		if (phase === 'sending') world.faults.add('the sending never ends');
		if (page.bar.state().text === 'Sent' && phase !== 'saved') world.faults.add('"Sent" stays without a saved file');
		if (phase === 'saved' && (world.disk !== page.text() || !findDoneBox(world.disk)?.ticked)) {
			world.faults.add('"Sent", but the file is another one');
		}
		if (!findDoneBox(page.text()) && !world.isBoxDeleted) world.faults.add('the done box is damaged');
		if (phase === 'problem') world.faults.add('"Merge", although the common text is known');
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
	({ doneBox, tickSteps, toggleTask, followTick } = await import('../../src/editor/doneBox.js'));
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
		let refused = 0;
		let pausesSaved = 0;
		let pausesTold = 0;
		let unread = 0;
		let lostInSlowSave = 0;
		let pausesMissed = 0;
		let linesWrong = 0;
		let linesPaused = 0;
		let linesBack = 0;
		for (let seed = 1; seed <= RUNS; seed++) {
			const world = await run(seed);
			for (const how of ['done', 'changed', 'failed'] as const) ended[how] += world.ended[how];
			refused += world.reasons.refused;
			pausesSaved += world.pausesSaved;
			pausesTold += world.pausesTold;
			unread += world.unread;
			lostInSlowSave += world.lostInSlowSave;
			pausesMissed += world.pausesMissed;
			linesWrong += world.linesWrong;
			linesPaused += world.linesPaused;
			linesBack += world.linesBack;
			if (world.faults.size) failed.push(`run ${seed}: ${[...world.faults].join(', ')}`);
		}
		expect(failed.slice(0, 5), `${failed.length} of ${RUNS} runs failed`).toEqual([]);
		// Otherwise the runs would prove little.
		expect(ended.done).toBeGreaterThan(RUNS / 10);
		expect(ended.changed).toBeGreaterThan(RUNS / 20);
		expect(ended.failed).toBeGreaterThan(RUNS / 100);
		expect(refused).toBeGreaterThan(RUNS / 100);
		expect(pausesSaved).toBeGreaterThan(RUNS / 100);
		expect(pausesTold).toBeGreaterThan(RUNS / 1000);
		expect(pausesMissed).toBeLessThan(RUNS / 1000);
		// Measured: 4 of 40,000 runs, and 2 before Ctrl+Y was a part of this test.
		expect(linesWrong, 'the first line says that Claude works during a pause').toBeLessThan(RUNS / 1000);
		expect(linesPaused).toBeGreaterThan(RUNS / 200);
		expect(linesBack).toBeGreaterThan(RUNS / 200);
		// Written between the last reading and the save, or during a reading of about a second.
		// Measured: 2.5 percent.
		expect(unread).toBeLessThan(RUNS * 0.04);
		expect(lostInSlowSave).toBeLessThan(RUNS / 1000);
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
	// The host looks into the file before it ticks the box.
	while (!world.steps.length) {
		world.readings.shift()!();
		await settle();
	}
	world.steps.shift()!();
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
