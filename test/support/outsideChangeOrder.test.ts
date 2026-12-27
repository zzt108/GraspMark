/**
 * Every order of events: two pages, the host and the document exchange messages with random delays,
 * while letters are typed and other programs change the text. All of our own code is the real one;
 * only the editor and VS Code are stand-ins. The random numbers are fixed, so a failure comes back.
 */
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { DocumentSync } from '../../src/documentSync.ts';
import type { MessageFromPage, TextMessage } from '../../src/messages.ts';
import { applyChanges, type Joined } from '../../src/outsideChange.ts';
import { PageText } from '../../src/editor/pageText.ts';
import { COLLECT_MS } from '../../src/pageSync.ts';

const RUNS = Number(process.env.GRASPMARK_ORDER_RUNS ?? 10000);
const EVENTS = 40;
const STARTS = ['a\nb\nc\nd\n', 'a\nb\nc', 'a\n', '', 'a\n\nb\n\n'];

/** A letter that no text has yet, so that each one can be counted. */
const FIRST_LETTER = 0xe000;

class World {
	private letters = FIRST_LETTER;
	readonly byUser = new Set<string>();
	readonly byOutside = new Set<string>();
	/** Taken out on purpose, or typed into a view that was closed or loaded again before they were written. */
	readonly mayBeGone = new Set<string>();
	conflicts = 0;
	/** Next to empty lines a changed line can count as a removed and a new one; then both versions stay. */
	hadEmptyLines = false;
	reported = 0;
	refused = 0;

	text: string;
	private version = 0;
	/** What VS Code still has to do. */
	readonly vsCode: (() => void)[] = [];
	readonly sync: DocumentSync;
	readonly pages: Page[] = [];

	constructor(readonly random: (count: number) => number, start: string) {
		this.text = start;
		this.noteEmptyLines(start);
		this.sync = new DocumentSync(
			{
				readText: () => this.text,
				replaceText: (text) =>
					new Promise((resolve) => {
						const { version } = this;
						this.vsCode.push(() => {
							const refusedForNoReason = this.random(12) === 0;
							const accepted = version === this.version && !refusedForNoReason;
							if (refusedForNoReason) this.refused++;
							if (accepted) this.change(text);
							// The answer comes after the change, other things can happen in between.
							this.vsCode.push(() => resolve(accepted));
						});
					}),
			},
			() => this.reported++,
			() => undefined,
		);
		for (let i = 0; i < 2; i++) this.pages.push(new Page(this));
	}

	change(text: string): void {
		if (text === this.text) return;
		this.text = text;
		this.noteEmptyLines(text);
		this.version++;
		this.sync.documentChanged();
	}

	noteEmptyLines(text: string): void {
		// The end of the last line is none.
		if (text.replace(/\n$/, '').split('\n').includes('')) this.hadEmptyLines = true;
	}

	newLetter(letters: Set<string>): string {
		const letter = String.fromCharCode(this.letters++);
		letters.add(letter);
		return letter;
	}

	changeOutside(): void {
		const lines = this.text.split('\n');
		const at = this.random(lines.length);
		const kind = this.random(5);
		if (kind < 2) lines.splice(at, 0, this.newLetter(this.byOutside));
		else if (kind < 4) lines[at] += this.newLetter(this.byOutside);
		else for (const letter of lines.splice(at, 1)[0]!) this.mayBeGone.add(letter);
		const before = this.text;
		this.change(lines.join('\n'));
		// Taken back at once: a change without a visible difference.
		if (this.random(6) === 0 && kind < 4) {
			for (const letter of this.text) if (!before.includes(letter)) this.mayBeGone.add(letter);
			this.change(before);
		}
	}
}

class Page {
	private shown = '';
	private isLoaded = false;
	private closed = false;
	private readonly toHost: MessageFromPage[] = [];
	private toPage: TextMessage[] = [];
	private pageText!: PageText;
	private readonly view: ReturnType<DocumentSync['addView']>;
	private lastTyped: string | undefined;
	/** The letters of this page that were not in the document yet, as far as it knows. */
	private readonly typed = new Set<string>();

	constructor(private readonly world: World) {
		this.view = world.sync.addView((message) => this.toPage.push(message));
		this.load();
	}

	private load(): void {
		this.isLoaded = false;
		this.lastTyped = undefined;
		this.toPage = [];
		this.pageText = new PageText(
			{
				load: (text) => {
					this.shown = text;
					this.isLoaded = true;
				},
				join: (joined: Joined) => {
					if (joined.kept.length) this.world.conflicts++;
					this.shown = applyChanges(applyChanges(this.shown, joined.changes), joined.kept);
					expect(this.shown).toBe(joined.text);
				},
				text: () => this.shown,
			},
			(message) => this.toHost.push(message),
		);
		this.toHost.push({ type: 'initialized' });
	}

	text(): string | undefined {
		return this.closed ? undefined : this.shown;
	}

	private giveUp(): void {
		for (const letter of this.typed) if (!this.world.text.includes(letter)) this.world.mayBeGone.add(letter);
	}

	close(): void {
		if (this.closed) return;
		this.giveUp();
		this.closed = true;
		this.toHost.length = 0;
		this.view.close();
	}

	loadAgain(): void {
		if (this.closed) return;
		this.giveUp();
		this.load();
	}

	type(): void {
		if (this.closed || !this.isLoaded) return;
		if (this.lastTyped && this.world.random(6) === 0) {
			// Undo of the last letter, wherever it is by now.
			this.world.mayBeGone.add(this.lastTyped);
			if (!this.shown.includes(this.lastTyped)) return;
			this.shown = this.shown.replace(this.lastTyped, '');
			this.lastTyped = undefined;
		} else {
			const at = this.world.random(this.shown.length + 1);
			this.lastTyped = this.world.newLetter(this.world.byUser);
			this.typed.add(this.lastTyped);
			const newLine = this.world.random(5) === 0 ? '\n' : '';
			this.shown = this.shown.slice(0, at) + this.lastTyped + newLine + this.shown.slice(at);
		}
		this.world.noteEmptyLines(this.shown);
		this.pageText.edited(this.shown);
	}

	/** Hands over the oldest message in one direction; `false` when there is none. */
	hostReceives(): boolean {
		const message = this.toHost.shift();
		if (message?.type === 'initialized') this.view.pageLoaded();
		if (message?.type === 'webviewChanged') this.view.pageEdited(message);
		return message !== undefined;
	}

	pageReceives(): boolean {
		const message = this.closed ? undefined : this.toPage.shift();
		if (message) this.pageText.receive(message);
		return message !== undefined;
	}
}

const settle = async () => {
	for (let i = 0; i < 12; i++) await Promise.resolve();
};

/** The faults of one run. */
async function run(seed: number): Promise<{ world: World; faults: string[]; twiceBesideEmptyLines: boolean }> {
	let state = seed * 7919 + 13;
	const random = (count: number) => {
		state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
		return Math.floor((state / 2 ** 32) * count);
	};
	const world = new World(random, STARTS[random(STARTS.length)]!);
	// Views are closed and loaded again in some of the runs only, so that the others are strict.
	const strict = random(3) > 0;
	const deliver = () => {
		const page = world.pages[random(2)]!;
		if (random(3) === 0 && world.vsCode.length) world.vsCode.shift()!();
		else if (random(2) === 0) page.hostReceives();
		else page.pageReceives();
	};
	for (let i = 0; i < EVENTS; i++) {
		const kind = random(20);
		if (kind < 5) world.pages[random(2)]!.type();
		else if (kind < 7) world.changeOutside();
		else if (kind < 8) vi.advanceTimersByTime(1 + random(COLLECT_MS));
		else if (kind < 9 && !strict && random(4) === 0) world.pages[random(2)]!.close();
		else if (kind < 9 && !strict && random(2) === 0) world.pages[random(2)]!.loadAgain();
		else deliver();
		await settle();
	}
	// Until nothing is on its way any more.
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

	const faults: string[] = [];
	// A refused edit stays in its page until the next one, so there the texts may differ.
	if (world.refused === 0) {
		for (const page of world.pages) {
			if (page.text() !== undefined && page.text() !== world.text) faults.push('a page differs from the document');
		}
	}
	const everywhere = [world.text, ...world.pages.map((page) => page.text() ?? '')].join('');
	const count = (letter: string) => world.text.split(letter).length - 1;
	for (const letter of world.byUser) {
		if (!world.mayBeGone.has(letter) && !everywhere.includes(letter)) faults.push('a typed letter is lost');
	}
	for (const letter of world.byOutside) {
		if (!world.mayBeGone.has(letter) && count(letter) === 0) faults.push('an outside change is lost');
	}
	// In a conflict both versions of a line stay, and with them the letters that both have.
	let twiceBesideEmptyLines = false;
	if (world.conflicts === 0) {
		for (const letter of new Set(world.text.replaceAll('\n', ''))) {
			// A deleted line comes back once for each view in which it was typed in.
			if (count(letter) < 2 || world.mayBeGone.has(letter)) continue;
			if (world.hadEmptyLines) twiceBesideEmptyLines = true;
			else faults.push('a text is there twice');
		}
	}
	if (world.refused === 0 && world.reported > 0) faults.push('an error message without a refused edit');
	return { world, faults, twiceBesideEmptyLines };
}

beforeAll(() => void vi.useFakeTimers());
afterAll(() => void vi.useRealTimers());

it(
	'keeps typing and outside changes in every order of events',
	async () => {
		const failed: string[] = [];
		let conflicts = 0;
		let withoutConflict = 0;
		let twice = 0;
		for (let seed = 1; seed <= RUNS; seed++) {
			const { world, faults, twiceBesideEmptyLines } = await run(seed);
			conflicts += world.conflicts;
			if (world.conflicts === 0 && !world.hadEmptyLines) withoutConflict++;
			if (twiceBesideEmptyLines) twice++;
			if (faults.length) failed.push(`run ${seed}: ${[...new Set(faults)].join(', ')}`);
		}
		expect(failed.slice(0, 5), `${failed.length} of ${RUNS} runs failed`).toEqual([]);
		// Known and accepted, but it must stay rare: 79 of 10,000 when this was written.
		// A few runs only would prove nothing.
		if (RUNS >= 10000) expect(twice, 'runs with a text twice beside empty lines').toBeLessThan(RUNS / 100);
		// Otherwise the runs would prove little.
		expect(conflicts).toBeGreaterThan(RUNS / 10);
		expect(withoutConflict).toBeGreaterThan(RUNS / 10);
	},
	120000,
);
