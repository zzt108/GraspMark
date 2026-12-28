/**
 * Decides what a PlantUML block shows: its drawing or its source. Knows what draws only as a function from the
 * source and the theme to a result, see `diagramFrame.js`.
 */
import { syntaxTree } from '@codemirror/language';
import { Facet, StateEffect, StateField } from '@codemirror/state';
import { Decoration, EditorView, ViewPlugin, WidgetType } from '@codemirror/view';
import { drawings, drawsAgain, sourceShowsAtEnds } from './drawnBlocks.js';
import { mouseHeld } from './mouse.js';

const LANGUAGES = ['plantuml', 'puml'];

/** The most results that are kept for later. */
const KEPT = 100;

/** A result has arrived, or the theme has changed. */
const redraw = StateEffect.define();

/** VS Code marks the page with its theme, a light one with high contrast with both of these. */
function isDark() {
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
	 * a `width` and a `height`.
	 */
	constructor(draw) {
		this.draw = draw;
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
	/** Draws what is missing. What the user edits waits until the cursor has left it. */
	async drawMissing(view) {
		if (this.isDrawing || !missing(view.state).length) return;
		this.isDrawing = true;
		// The editor is still taking the change in that led here.
		await undefined;
		for (let block = nextMissing(view); block; block = nextMissing(view)) {
			const { source, dark } = block;
			this.keep(source, dark, await this.draw(source, dark));
			view.dispatch({ effects: redraw.of(null) });
			// CodeMirror keeps the text in the window where it is when something above it changes its height, but
			// only the last change before a layout, and only with a request to measure or a wrong estimate.
			// Reading a place does the layout now.
			view.requestMeasure({ read: () => undefined });
			view.lineBlockAtHeight(0);
			// Typed keys come first.
			await pause();
		}
		this.isDrawing = false;
	}
}

const missing = (state) =>
	state.field(blocks).filter(({ result, from, to }) => !result && !sourceShowsAtEnds(state, from, to));

/** First what is in the window. */
function nextMissing(view) {
	const all = missing(view.state);
	if (all.length < 2) return all[0];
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
		return this.picture.height;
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
		image.src = address;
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
 */
function blocksOf(state, before) {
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
			// A document can have more diagrams than results are kept.
			const result = (isSame && last.result) || state.facet(diagrams).resultOf(source, dark);
			const picture = result ? result.address && result : last?.picture;
			found.push({ from, to: state.doc.lineAt(node.to).to, source, dark, result, picture });
			return false;
		},
	});
	return found;
}

const blocks = StateField.define({
	create: (state) => blocksOf(state, new Map()),
	update(now, { startState, state, docChanged, changes, effects }) {
		const isNew = effects.some((effect) => effect.is(redraw));
		if (!isNew && !docChanged && syntaxTree(startState) === syntaxTree(state)) return now;
		return blocksOf(state, new Map(now.map((block) => [changes.mapPos(block.from, 1), block])));
	},
});

function draw(state) {
	const drawn = state.field(blocks).filter(({ picture, from, to }) => picture && !sourceShowsAtEnds(state, from, to));
	return Decoration.set(
		drawn.map(({ picture, from, to }) =>
			Decoration.replace({ widget: new Drawing(picture), block: true, fenced: true }).range(from, to)
		)
	);
}

const drawnDiagrams = StateField.define({
	create: draw,
	update(drawn, transaction) {
		const { startState, state, changes } = transaction;
		const isNew = !state.field(mouseHeld) && startState.field(blocks) !== state.field(blocks);
		return isNew || drawsAgain(transaction) ? draw(state) : drawn.map(changes);
	},
	provide: (field) => EditorView.decorations.from(field),
});

const drawer = ViewPlugin.define((view) => {
	const drawMissing = () => void view.state.facet(diagrams).drawMissing(view);
	drawMissing();
	const theme = new MutationObserver(() => {
		if (view.state.field(blocks).some(({ dark }) => dark !== isDark())) view.dispatch({ effects: redraw.of(null) });
	});
	theme.observe(document.body, { attributeFilter: ['class'] });
	return { update: drawMissing, destroy: () => theme.disconnect() };
});

export const drawnBlocksOfDiagrams = [blocks, drawnDiagrams, drawings.of(drawnDiagrams), drawer];
