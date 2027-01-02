/**
 * Decides what a PlantUML block shows: its drawing or its source, and the message below it. Knows what
 * draws only as a function from the source and the theme to a result, see `diagramFrame.js`.
 */
import { textScale, widthInText } from './textSize.js';
import { syntaxTree } from '@codemirror/language';
import { Facet, StateEffect, StateField } from '@codemirror/state';
import { Decoration, EditorView, ViewPlugin, WidgetType } from '@codemirror/view';
import { copiedText, NOT_SHOWN, shownMessage } from '../diagramResult.ts';
import { drawings, drawsAgain, sourceShowsAtEnds } from './drawnBlocks.js';
import { mouseHeld } from './mouse.js';

const LANGUAGES = ['plantuml', 'puml'];

/** The most results that are kept for later. */
const KEPT = 100;

/** How long the button says whether it has copied. */
const COPIED_MS = 2000;
const COPY = 'Copy error and source';

/** A result has arrived (`{ source, dark, result }`), or the theme has changed (`null`). */
const redraw = StateEffect.define();

/** The user wants to know whether PlantUML can draw the block that begins here. */
const check = StateEffect.define();

/** VS Code marks the page with its theme, a light one with high contrast with both of these. */
export function isDark() {
	const { classList } = document.body;
	if (classList.contains('vscode-high-contrast-light')) return false;
	return classList.contains('vscode-dark') || classList.contains('vscode-high-contrast');
}

const pause = () => new Promise((resolve) => setTimeout(resolve));

const keyOf = (source, dark) => `${dark} ${source}`;

/** Draws the diagrams of one page, one after another. */
export class Diagrams {
	/**
	 * `draw` gets a source and whether the theme is dark, and resolves to a result: a drawing has an `address`,
	 * a `width` and a `height`, anything else an `error` as in `diagramResult.ts`. With `canChange` another try can
	 * give another result for the same source. `isChecked` tells `draw` that the user has pressed "Check".
	 * `copy` puts a text on the clipboard, and resolves to whether it is there.
	 */
	constructor(draw, copy) {
		this.draw = draw;
		this.copy = copy;
		this.isDrawing = false;
		/** By theme and source, the one used last at the end. */
		this.results = new Map();
	}
	resultOf(source, dark) {
		const result = this.results.get(keyOf(source, dark));
		if (result) this.keep(source, dark, result);
		return result;
	}
	keep(source, dark, result) {
		const key = keyOf(source, dark);
		this.results.delete(key);
		this.results.set(key, result);
		if (this.results.size > KEPT) this.results.delete(this.results.keys().next().value);
	}
	/** Draws what is missing. What the user edits waits until the cursor has left it, or for "Check". */
	async drawMissing(view) {
		if (this.isDrawing || !missing(view.state).length) return;
		this.isDrawing = true;
		try {
			// The editor is still taking the change in that led here.
			await undefined;
			for (let block = nextMissing(view); block; block = nextMissing(view)) {
				const { source, dark, isChecked } = block;
				const result = await this.resultFor(source, dark, isChecked);
				if (!result.canChange) this.keep(source, dark, result);
				view.dispatch({ effects: redraw.of({ source, dark, result }) });
				// CodeMirror keeps the text in the window where it is when something above it changes its height, but
				// only the last change before a layout, and only with a request to measure or a wrong estimate.
				// Reading a place does the layout now.
				view.requestMeasure({ read: () => undefined });
				view.lineBlockAtHeight(0);
				// Typed keys come first.
				await pause();
			}
		} catch {
			// Without the error object: it can hold document text.
			console.error('Graspmark: the diagrams could not be drawn');
		} finally {
			this.isDrawing = false;
		}
	}
	/** Always a result: a source without one would be drawn again and again. */
	async resultFor(source, dark, isChecked) {
		try {
			return await this.draw(source, dark, isChecked);
		} catch {
			return { error: NOT_SHOWN };
		}
	}
}

const missing = (state) =>
	state
		.field(blocks)
		.filter(({ result, isChecked, from, to }) => !result && (isChecked || !sourceShowsAtEnds(state, from, to)));

/** First what the user waits for, then what is in the window. */
function nextMissing(view) {
	const all = missing(view.state);
	if (all.length < 2) return all[0];
	const checked = all.find(({ isChecked }) => isChecked);
	if (checked) return checked;
	const top = view.scrollDOM.getBoundingClientRect().top - view.documentTop;
	const first = view.lineBlockAtHeight(top).from;
	const last = view.lineBlockAtHeight(top + view.scrollDOM.clientHeight).to;
	return all.find(({ from, to }) => from <= last && to >= first) ?? all[0];
}

export const diagrams = Facet.define({ combine: ([only]) => only });

class Drawing extends WidgetType {
	constructor(picture) {
		super();
		this.picture = picture;
	}
	eq(other) {
		return other.picture.address === this.picture.address;
	}
	get estimatedHeight() {
		return this.picture.height * (textScale() ?? 1);
	}
	toDOM() {
		const box = document.createElement('div');
		box.className = 'cm-diagram';
		const image = document.createElement('img');
		image.alt = 'Diagram';
		image.draggable = false;
		box.append(image);
		this.fill(image);
		return box;
	}
	/** Keeps the element, so that the old drawing shows until the browser has the new one. */
	updateDOM(box) {
		this.fill(box.firstChild);
		return true;
	}
	fill(image) {
		const { address, width, height } = this.picture;
		image.width = width;
		image.height = height;
		image.style.width = widthInText(width);
		image.src = address;
	}
}

/**
 * Stands below the source. `isEditing`: with the button "Check". `result` is what to say about the source, if there
 * is something to say.
 */
class Note extends WidgetType {
	constructor(isEditing, result) {
		super();
		this.isEditing = isEditing;
		this.isError = !!result?.error;
		this.canCopy = this.isError && !result.error.withoutCopy;
		this.message = this.isError ? shownMessage(result.error) : result ? 'No error found.' : '';
	}
	eq(other) {
		return other.message === this.message && other.isEditing === this.isEditing;
	}
	/** Of one line of text. */
	get estimatedHeight() {
		return 32 * (textScale() ?? 1);
	}
	toDOM(view) {
		const box = document.createElement('div');
		box.className = 'cm-diagram-note';
		const message = document.createElement('span');
		message.className = 'cm-diagram-message';
		const button = (name, press) => {
			const element = document.createElement('button');
			element.type = 'button';
			element.tabIndex = -1;
			element.textContent = name;
			element.addEventListener('click', () => {
				const pos = view.posAtDOM(box);
				const block = view.state.field(blocks).find(({ from, to }) => from <= pos && pos <= to);
				if (block) press(block, element);
			});
			return element;
		};
		box.append(
			button('Check', ({ from }) => view.dispatch({ effects: check.of(from) })),
			message,
			button(COPY, async ({ source, result }, element) => {
				if (!result?.error) return;
				const isCopied = await view.state.facet(diagrams).copy(copiedText(result.error, source));
				// Another message came meanwhile.
				if (message.textContent !== shownMessage(result.error)) return;
				element.textContent = isCopied ? 'Copied' : 'Not copied';
				setTimeout(() => (element.textContent = COPY), COPIED_MS);
			})
		);
		// The cursor and the focus stay where they are.
		box.addEventListener('mousedown', (event) => event.preventDefault());
		this.fill(box);
		return box;
	}
	/** Keeps the buttons: the mouse can be on one. */
	updateDOM(box) {
		this.fill(box);
		return true;
	}
	fill(box) {
		const [checkButton, message, copyButton] = box.children;
		checkButton.hidden = !this.isEditing;
		message.textContent = this.message;
		message.classList.toggle('cm-diagram-error', this.isError);
		copyButton.hidden = !this.canCopy;
		// It may have said "Copied" of another message.
		copyButton.textContent = COPY;
	}
}

/** The source of a PlantUML block, or `undefined` for any other one and without a closing fence. */
function sourceOf(state, node) {
	const info = node.getChild('CodeInfo');
	if (!info || node.getChildren('CodeMark').length < 2) return undefined;
	const [language] = state.sliceDoc(info.from, info.to).toLowerCase().split(/\s/);
	if (!LANGUAGES.includes(language)) return undefined;
	const { doc } = state;
	// An empty block has nothing between its fences.
	return state.sliceDoc(doc.lineAt(node.from).to + 1, Math.max(doc.lineAt(node.from).to + 1, doc.lineAt(node.to).from - 1));
}

/**
 * All PlantUML blocks of the text. `result` belongs to the source as it is and to the theme, and is missing until
 * it is drawn.
 * `picture` is what the block shows: until a new result is there, the last drawing stays.
 * `isChecked`: the user has pressed "Check" for this source and is still in the block.
 * `arrived` is what the effect `redraw` brings.
 */
function blocksOf(state, before, arrived) {
	const found = [];
	const dark = isDark();
	syntaxTree(state).iterate({
		enter: (node) => {
			if (node.name === 'Document') return true;
			// Blocks inside lists and quotes are not at this level, and show as source.
			if (node.name !== 'FencedCode') return false;
			const source = sourceOf(state, node.node);
			if (source === undefined) return false;
			const from = state.doc.lineAt(node.from).from;
			const last = before.get(from);
			const isSame = last?.source === source && last.dark === dark;
			const isArrived = arrived?.source === source && arrived.dark === dark;
			// A document can have more diagrams than results are kept.
			const result = isArrived
				? arrived.result
				: (isSame && last.result) || state.facet(diagrams).resultOf(source, dark);
			const picture = result ? result.address && result : last?.picture;
			const isChecked = isSame && last.isChecked;
			found.push({ from, to: state.doc.lineAt(node.to).to, source, dark, result, picture, isChecked });
			return false;
		},
	});
	return found;
}

const blocks = StateField.define({
	create: (state) => blocksOf(state, new Map()),
	update(now, { startState, state, docChanged, changes, effects }) {
		const redrawn = effects.find((effect) => effect.is(redraw));
		const isSame = !redrawn && !docChanged && syntaxTree(startState) === syntaxTree(state);
		const found = isSame
			? now
			: blocksOf(state, new Map(now.map((block) => [changes.mapPos(block.from, 1), block])), redrawn?.value);
		const wanted = effects.find((effect) => effect.is(check))?.value;
		const isLeft = ({ isChecked, from, to }) => isChecked && !sourceShowsAtEnds(state, from, to);
		if (wanted === undefined && !found.some(isLeft)) return found;
		return found.map((block) => {
			// For example, an included file can have changed since then.
			const result = block.result?.canChange ? undefined : block.result;
			if (block.from === wanted) return { ...block, result, isChecked: true };
			return isLeft(block) ? { ...block, isChecked: false } : block;
		});
	},
});

function drawPictures(state) {
	const drawn = state.field(blocks).filter(({ picture, from, to }) => picture && !sourceShowsAtEnds(state, from, to));
	return Decoration.set(
		drawn.map(({ picture, from, to }) =>
			Decoration.replace({ widget: new Drawing(picture), block: true, fenced: true }).range(from, to)
		)
	);
}

function drawNotes(state) {
	const found = [];
	for (const { from, to, result, isChecked } of state.field(blocks)) {
		const isEditing = sourceShowsAtEnds(state, from, to);
		if (!isEditing && !result?.error) continue;
		const widget = new Note(isEditing, !isEditing || isChecked ? result : undefined);
		found.push(Decoration.widget({ widget, block: true, side: 1 }).range(to));
	}
	return Decoration.set(found);
}

/** Holds what `draw` makes of the blocks. */
const drawnBy = (draw) =>
	StateField.define({
		create: draw,
		update(drawn, transaction) {
			const { startState, state, changes } = transaction;
			const isNew = !state.field(mouseHeld) && startState.field(blocks) !== state.field(blocks);
			return isNew || drawsAgain(transaction) ? draw(state) : drawn.map(changes);
		},
		provide: (field) => EditorView.decorations.from(field),
	});

const drawnDiagrams = drawnBy(drawPictures);
/** A field of its own: the arrow keys go into the drawings, but not into these. */
const notes = drawnBy(drawNotes);

const drawer = ViewPlugin.define((view) => {
	const drawMissing = () => void view.state.facet(diagrams).drawMissing(view);
	drawMissing();
	const theme = new MutationObserver(() => {
		if (view.state.field(blocks).some(({ dark }) => dark !== isDark())) view.dispatch({ effects: redraw.of(null) });
	});
	theme.observe(document.body, { attributeFilter: ['class'] });
	return { update: drawMissing, destroy: () => theme.disconnect() };
});

export const drawnBlocksOfDiagrams = [blocks, drawnDiagrams, notes, drawings.of(drawnDiagrams), drawer];
