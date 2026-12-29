/**
 * Colours the code of the fenced code blocks by role, see `codeRoles.js`. Only the visible lines are drawn. The document
 * never changes, and the host learns nothing of it.
 */
import { syntaxTree } from '@codemirror/language';
import { StateEffect } from '@codemirror/state';
import { Decoration, ViewPlugin } from '@codemirror/view';
import { grammarOf, languageNamed } from './codeLanguages.js';
import { CodeReader } from './codeReader.js';
import { roleOf } from './codeRoles.js';
import { languageOf, linesOf } from './codeText.js';
import { guessLanguage } from './guessLanguage.js';
import { mouseHeld } from './mouse.js';
import { frontMatterEnd } from './preview.js';

/** So long a reading holds up the typing at most; then it goes on later. One line is never divided. */
const SLICE_MS = 10;
/** So many blocks keep what was read. */
const MOST_BLOCKS = 200;

/** Without the error object: it can hold document text. */
const reportFailure = () => console.error('Graspmark: the colours of the code blocks failed');

/** More lines were read. */
const linesRead = StateEffect.define();

const marks = new Map();

function markOf(role) {
	if (!marks.has(role)) marks.set(role, Decoration.mark({ class: `cm-code-${role}` }));
	return marks.get(role);
}

/**
 * The language of a block whose fence has no word that says it, guessed from its code. Only the colours use it: "Run"
 * still needs the word.
 */
function guessed(lines) {
	try {
		const word = guessLanguage(lines.map(({ text }) => text).join('\n'));
		return word && languageNamed(word);
	} catch {
		reportFailure();
		return undefined;
	}
}

class Colours {
	constructor(view) {
		this.view = view;
		/**
		 * The blocks that were visible, the last seen one at the end: `{ from, language, lines, reader, hasFailed }`.
		 * There is no `reader` until the grammar has arrived.
		 */
		this.blocks = [];
		/** The visible ones, each with the numbers of its visible lines: `{ block, numbers }`. */
		this.visible = [];
		/** The parser has not read the text behind this place yet. */
		this.parsedTo = 0;
		this.decorations = Decoration.none;
		this.guard(() => {
			this.find();
			this.draw();
		});
	}
	/** An error must not reach the editor: it would also stop what the user types. */
	guard(step) {
		try {
			step();
		} catch {
			reportFailure();
			this.blocks = [];
			this.visible = [];
			this.decorations = Decoration.none;
		}
	}
	update({ startState, state, changes, docChanged, viewportChanged, transactions }) {
		this.guard(() => {
			if (docChanged) {
				this.decorations = this.decorations.map(changes);
				// With another text a block that has failed can be readable again.
				this.blocks = this.blocks.filter(({ hasFailed }) => !hasFailed);
				for (const block of this.blocks) block.from = changes.mapPos(block.from, 1);
			}
			// Bold letters can be wider, and the text must not move under the mouse.
			if (state.field(mouseHeld)) return;
			const isNew =
				startState.field(mouseHeld) ||
				docChanged ||
				viewportChanged ||
				syntaxTree(startState) !== syntaxTree(state);
			if (isNew) this.find();
			if (isNew || transactions.some(({ effects }) => effects.some((effect) => effect.is(linesRead)))) this.draw();
		});
	}
	/** Finds the visible blocks that have a language, and their visible lines. */
	find() {
		const { state, visibleRanges } = this.view;
		const tree = syntaxTree(state);
		// The parser does not know front matter; what it finds there is wrong.
		const frontMatter = frontMatterEnd(state.doc);
		const found = new Map();
		for (const { from, to } of visibleRanges) {
			tree.iterate({
				from,
				to,
				enter: ({ name, node }) => {
					if (name !== 'FencedCode' || node.from < frontMatter || found.has(node.from)) return;
					let language = languageNamed(languageOf(state, node));
					// The code of such a word stays plain on purpose.
					if (language === null) return;
					const lines = linesOf(state, node);
					language ??= guessed(lines);
					if (language) found.set(node.from, this.seen(node.from, language, lines));
				},
			});
		}
		this.parsedTo = tree.length;
		this.visible = [...found.values()].map((block) => ({
			block,
			numbers: [...block.lines.keys()].filter((number) => {
				const { from, text } = block.lines[number];
				return visibleRanges.some((range) => from <= range.to && from + text.length >= range.from);
			}),
		}));
		this.blocks = this.blocks.slice(-MOST_BLOCKS);
		this.schedule();
	}
	/** The block at this place, as it is now. */
	seen(from, language, lines) {
		const known = this.blocks.find((block) => block.from === from && block.language === language);
		const block = known ?? { from, language };
		block.lines = lines;
		block.reader?.setLines(lines.map(({ text }) => text));
		this.blocks = [...this.blocks.filter((other) => other.from !== from), block];
		if (!known) this.loadGrammar(block);
		return block;
	}
	async loadGrammar(block) {
		const grammar = await grammarOf(block.language);
		// The block can be gone by now, and the view too.
		if (!grammar || !this.blocks.includes(block)) return;
		block.reader = new CodeReader(grammar, roleOf);
		block.reader.setLines(block.lines.map(({ text }) => text));
		this.schedule();
	}
	/** The visible blocks whose visible lines are not all read. */
	unread() {
		return this.visible.filter(
			({ block: { reader, hasFailed }, numbers }) => reader && !hasFailed && numbers.length && !reader.partsOf(numbers.at(-1))
		);
	}
	/** Reads later, so that typing does not wait for it. A timer also runs when another tab covers the view. */
	schedule() {
		if (this.timer === undefined && this.unread().length) this.timer = setTimeout(() => this.read());
	}
	read() {
		this.timer = undefined;
		const start = performance.now();
		const hasTime = () => performance.now() - start < SLICE_MS;
		for (const { block, numbers } of this.unread()) {
			try {
				block.reader.read(numbers.at(-1) + 1, hasTime);
			} catch {
				reportFailure();
				block.hasFailed = true;
			}
			if (!hasTime()) break;
		}
		// Else the release of the button draws them.
		if (!this.view.state.field(mouseHeld)) this.view.dispatch({ effects: linesRead.of(null) });
		this.schedule();
	}
	draw() {
		const ranges = [];
		const keepOld = (start, end) =>
			this.decorations.between(start, end, (from, to, mark) => {
				if (from < end && to > start) ranges.push(mark.range(Math.max(from, start), Math.min(to, end)));
			});
		for (const { block, numbers } of this.visible) {
			if (!block.reader || block.hasFailed) continue;
			for (const number of numbers) {
				const { from, text } = block.lines[number];
				const parts = block.reader.partsOf(number);
				if (!parts) keepOld(from, from + text.length);
				else for (const part of parts) ranges.push(markOf(part.role).range(from + part.from, from + part.to));
			}
		}
		keepOld(this.parsedTo, this.view.state.doc.length);
		this.decorations = Decoration.set(ranges, true);
	}
	destroy() {
		clearTimeout(this.timer);
		this.blocks = [];
		this.visible = [];
	}
}

export const codeColours = ViewPlugin.fromClass(Colours, { decorations: (colours) => colours.decorations });
