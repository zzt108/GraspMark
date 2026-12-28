/**
 * The buttons of a fenced code block. They stand in the line of its opening fence, which is empty while the cursor is
 * elsewhere, so they cover no code. They never change the document.
 */
import { syntaxTree } from '@codemirror/language';
import { StateEffect, StateField } from '@codemirror/state';
import { Decoration, ViewPlugin, WidgetType } from '@codemirror/view';
import { isEmptyScript, lineOfInvisibleSign, shellOf } from '../script.ts';
import { mouseHeld } from './mouse.js';
import { frontMatterEnd } from './preview.js';

/** How long the button says whether it has copied. */
const COPIED_MS = 2000;
/** How long the button asks before it says "Run" again. */
const ASKS_MS = 3000;
/** A click on the question counts only after this time. Windows takes 500 ms as the limit of a double click. */
const DOUBLE_CLICK_MS = 500;

/** Without the error object: it can hold document text. */
const reportFailure = () => console.error('Graspmark: the buttons of the code blocks failed');

const isClosed = (node) => node.getChildren('CodeMark').length > 1;

/** The code as Markdown means it: without the fences, the signs of a quote and the indent of a list. */
function textOf(state, node) {
	const { doc } = state;
	const parts = node.getChildren('CodeText').map(({ from, to }) => ({ from, text: state.sliceDoc(from, to) }));
	const joined = parts.map(({ text }) => text).join('');
	// Without a closing fence, the last line end of the file is no part of the code.
	const code = isClosed(node) ? joined : joined.replace(/\n$/, '');
	const first = parts.find(({ text }) => /\S/.test(text));
	if (!first) return code;
	// The fence can stand further to the right than the text around it. Each line loses as many spaces, as far as it
	// has them. Where the text around it begins is to be seen only in the lines of the code.
	const line = doc.lineAt(first.from + first.text.search(/\S/));
	const start = Math.max(first.from, line.from) - line.from;
	const extra = node.from - doc.lineAt(node.from).from - start;
	return extra > 0 ? code.replace(new RegExp(`(^|\\n) {1,${extra}}`, 'g'), '$1') : code;
}

/** What stands behind the fence, up to the first space. */
function languageOf(state, node) {
	const info = node.getChild('CodeInfo');
	return info ? state.sliceDoc(info.from, info.to).split(/\s/, 1)[0] : '';
}

/**
 * The block that begins in the line of this place. The parser reads a block to its end in one step, however long it is,
 * so its text is never cut.
 */
function blockAt(state, pos) {
	const line = state.doc.lineAt(pos);
	let node = syntaxTree(state).resolveInner(line.to, -1);
	while (node && node.name !== 'FencedCode') node = node.parent;
	if (!node || node.from < line.from) return undefined;
	return { at: node.from, language: languageOf(state, node), text: textOf(state, node) };
}

const isSame = (one, other) => one.at === other.at && one.language === other.language && one.text === other.text;

/** Whether the script is still the one that the button asks about. It counts as such until the parser has come there. */
function isStillThere(state, asked) {
	const block = blockAt(state, asked.at);
	return block ? isSame(block, asked) : syntaxTree(state).length <= asked.at;
}

/**
 * A button shall say something else than its name: `{ id, button, at, words }`. `at` is the start of its block. The
 * button "Run" asks, and then `language` and `text` are those of the script.
 */
const say = StateEffect.define();
/** It says something new: `{ id, words }`. */
const sayNow = StateEffect.define();
/** The button says its name again. The value is the `id`. */
const sayName = StateEffect.define();
/** The host has said with which programs and in which folder scripts run. */
const placeChanged = StateEffect.define();

/** The same list if there is nothing to take out, so that nothing is drawn again. */
const without = (list, isOut) => (list.some(isOut) ? list.filter((one) => !isOut(one)) : list);

const sayings = StateField.define({
	create: () => [],
	update(now, { startState, state, changes, docChanged, effects }) {
		try {
			let next = now;
			if (docChanged && now.length) next = now.map((one) => ({ ...one, at: changes.mapPos(one.at, 1) }));
			if (docChanged || syntaxTree(startState) !== syntaxTree(state)) {
				next = without(next, (one) => one.button === 'run' && !isStillThere(state, one));
			}
			for (const effect of effects) {
				const { value } = effect;
				// The question was about another folder.
				if (effect.is(placeChanged)) next = without(next, ({ button }) => button === 'run');
				if (effect.is(sayName)) next = without(next, ({ id }) => id === value);
				if (effect.is(sayNow)) next = next.map((one) => (one.id === value.id ? { ...one, ...value } : one));
				// Only one block asks at a time.
				if (effect.is(say)) {
					const isOld = ({ button, at }) => button === value.button && (button === 'run' || at === value.at);
					next = [...without(next, isOld), value];
				}
			}
			return next;
		} catch {
			// An error here would also undo what the user types.
			reportFailure();
			return [];
		}
	},
});

class Buttons extends WidgetType {
	/** `shown` is what they say. `press` has a function for each of them. */
	constructor(shown, press) {
		super();
		this.shown = shown;
		this.press = press;
	}
	eq(other) {
		return JSON.stringify(other.shown) === JSON.stringify(this.shown);
	}
	toDOM(view) {
		const box = document.createElement('span');
		box.className = 'cm-code-buttons';
		const button = (name) => {
			const element = document.createElement('button');
			element.type = 'button';
			element.tabIndex = -1;
			element.addEventListener('click', (event) => {
				try {
					this.press[name](view, view.posAtDOM(box), event);
				} catch {
					reportFailure();
				}
			});
			return element;
		};
		const message = document.createElement('span');
		// "Run" stands at the right edge, so it stays under the mouse when its words change.
		box.append(button('copy'), message, button('run'));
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
		const [copyButton, message, runButton] = box.children;
		const { copy, refusal, run, hint, asks } = this.shown;
		copyButton.textContent = copy;
		message.hidden = !refusal;
		message.textContent = refusal ?? '';
		runButton.hidden = !run;
		runButton.textContent = run ?? '';
		runButton.title = hint ?? '';
		runButton.classList.toggle('cm-code-asks', !!asks);
	}
}

const firstLine = Decoration.line({ class: 'cm-code-first' });

/**
 * What the buttons of a block say. `place` is the message `runPlace`, if it has come. Without `run` there is no such
 * button, and `refusal` says why, if the user has to know.
 */
function shownFor(state, node, place) {
	const said = (button) => state.field(sayings).find((one) => one.at === node.from && one.button === button)?.words;
	const copy = said('copy') ?? 'Copy';
	const shell = place?.shells[shellOf(languageOf(state, node))];
	if (!shell || !isClosed(node)) return { copy };
	const text = textOf(state, node);
	if (isEmptyScript(text)) return { copy };
	const line = lineOfInvisibleSign(text);
	if (line) return { copy, refusal: `Cannot run: invisible sign in line ${line}` };
	const question = said('run');
	return { copy, run: question ?? 'Run', asks: !!question, hint: `Runs with ${shell} in ${place.folder}` };
}

/** Only the visible part gets buttons. */
function draw(view, place, press) {
	try {
		const { state } = view;
		const frontMatter = frontMatterEnd(state.doc);
		/** By their place: a block can reach over several visible ranges. */
		const found = new Map();
		for (const { from, to } of view.visibleRanges) {
			syntaxTree(state).iterate({
				from,
				to,
				enter: (node) => {
					// The parser does not know front matter; what it finds there is wrong.
					if (node.name !== 'FencedCode' || node.from < frontMatter) return;
					const line = state.doc.lineAt(node.from);
					// The code is in view, but not its first line.
					if (line.to < from || found.has(line.from)) return;
					if (!node.node.getChild('CodeText')) return;
					found.set(line.from, new Buttons(shownFor(state, node.node, place), press));
				},
			});
		}
		return Decoration.set(
			[...found].flatMap(([from, widget]) => [
				firstLine.range(from),
				// In front of the text, so that a long line beside them wraps and does not lie below them.
				Decoration.widget({ widget, side: -1 }).range(from),
			]),
			true
		);
	} catch {
		reportFailure();
		return Decoration.none;
	}
}

/**
 * `copy` puts a text on the clipboard, and resolves to whether it is there. `run` gets the language and the text of
 * a script. `setPlace` takes the message `runPlace`, also before the first text.
 */
export function codeButtons({ copy, run }) {
	let count = 0;
	let place;
	const press = {
		async copy(view, pos) {
			const block = blockAt(view.state, pos);
			if (!block) return;
			const id = ++count;
			// From now on it knows its place, also when the text above changes.
			view.dispatch({ effects: say.of({ id, at: block.at, button: 'copy', words: undefined }) });
			const isCopied = await copy(block.text);
			view.dispatch({ effects: sayNow.of({ id, words: isCopied ? 'Copied' : 'Not copied' }) });
			setTimeout(() => view.dispatch({ effects: sayName.of(id) }), COPIED_MS);
		},
		run(view, pos, event) {
			// The second click of a double click has the count 2, but only if the mouse hardly moves between the clicks.
			if (event.detail !== 1) return;
			const block = blockAt(view.state, pos);
			if (!block) return;
			const asked = view.state.field(sayings).find((one) => one.button === 'run' && isSame(one, block));
			if (asked) {
				if (event.timeStamp - asked.since < DOUBLE_CLICK_MS) return;
				view.dispatch({ effects: sayName.of(asked.id) });
				run(block.language, block.text);
				return;
			}
			const id = ++count;
			const lines = block.text.split('\n').length;
			const words = lines > 1 ? `Run ${lines} lines?` : 'Run now?';
			view.dispatch({ effects: say.of({ id, button: 'run', words, since: event.timeStamp, ...block }) });
			setTimeout(() => view.dispatch({ effects: sayName.of(id) }), ASKS_MS);
		},
	};
	const drawn = ViewPlugin.fromClass(
		class {
			constructor(view) {
				this.decorations = draw(view, place, press);
			}
			update({ view, state, startState, docChanged, viewportChanged, changes, transactions }) {
				// While the mouse button is down the text must not move under the mouse.
				if (state.field(mouseHeld)) {
					this.decorations = this.decorations.map(changes);
					return;
				}
				const isNew =
					startState.field(mouseHeld) ||
					docChanged ||
					viewportChanged ||
					transactions.some(({ effects }) => effects.some((effect) => effect.is(placeChanged))) ||
					startState.field(sayings) !== state.field(sayings) ||
					syntaxTree(startState) !== syntaxTree(state);
				if (isNew) this.decorations = draw(view, place, press);
			}
		},
		{ decorations: (plugin) => plugin.decorations }
	);
	return {
		extension: [sayings, drawn],
		setPlace(view, message) {
			place = message;
			view.dispatch({ effects: placeChanged.of(null) });
		},
	};
}
