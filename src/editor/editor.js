/** The editor of the formatted view. `scripts/buildEditor.ts` builds it into `dist/`. */
import { history, isolateHistory, redo, standardKeymap, undo } from '@codemirror/commands';
import { markdown, markdownLanguage } from '@codemirror/lang-markdown';
import { Annotation, Compartment, EditorSelection, EditorState, Transaction } from '@codemirror/state';
import { EditorView, keymap } from '@codemirror/view';
import { placeOf } from '../headings.ts';
import { PageText } from './pageText.ts';
import { fromOutside, jumpButtons } from './jumps.js';
import { arrival, arrivedAt } from './arrival.js';
import { codeButtons } from './codeButtons.js';
import { codeColours } from './codeColours.js';
import { backspace, enter, noEmptyStruck, shiftEnter, shiftTab, tab } from './commands.js';
import { floatingCorner } from './corner.js';
import { DiagramFrame } from './diagramFrame.js';
import { diagramMouse } from './diagramMouse.js';
import { Diagrams, diagrams, drawnBlocksOfDiagrams } from './diagrams.js';
import { drawnBlocks } from './drawnBlocks.js';
import { stepButtons } from './guidedSteps.js';
import { Images, images } from './images.js';
import { linkMouse } from './linkMouse.js';
import { mouse } from './mouse.js';
import { parseWholly, preview } from './preview.js';
import { paragraphKey, secondKey, shortcutKeymap } from './shortcuts.js';
import { tableMouse } from './tableMouse.js';
import { doneBox, tickSteps } from './doneBox.js';
import { readableColours } from './readableColours.js';
import { SendBar } from './sendBar.js';
import { drawnTables } from './tables.js';
import { textSizeTheme, watchWheel } from './textSize.js';
import { toolbarPanel } from './toolbar.js';
import './styles.css';

/** Marks a change that came from the document, not from the user. */
const received = Annotation.define();

/** The undo history, in a compartment of its own so that it can start again. */
const undoHistory = new Compartment();

/** The toolbar, or the floating buttons while it is hidden. */
const toolbarPlace = new Compartment();

/** The bar of a question file, or nothing. */
const barPlace = new Compartment();

/** The size of the text, once the host has told it. */
const textSizePlace = new Compartment();

/** Before CodeMirror's own keys, which they replace. */
const writingKeymap = [
	{ key: 'Enter', run: enter },
	{ key: 'Shift-Enter', run: shiftEnter },
	{ key: 'Backspace', run: backspace },
	{ key: 'Tab', run: tab },
	{ key: 'Shift-Tab', run: shiftTab },
];

const undoKeymap = [
	{ key: 'Mod-z', run: undo },
	{ key: 'Mod-y', run: redo },
	{ key: 'Mod-Shift-z', run: redo },
];

/**
 * VS Code gets every key that the page does not stop, and has an undo history of its own. So a key
 * of the editor stops here, also when its command does nothing.
 */
const keptFromVsCode = (bindings) =>
	bindings.map((binding) => ({ ...binding, preventDefault: true, stopPropagation: true }));

/**
 * Runs a change that may take away the button with the focus. Then the text gets the focus, so that the
 * keys do not go nowhere.
 */
function keepFocus(view, change) {
	const before = document.activeElement;
	change();
	if (!before || before === document.body || before === view.contentDOM) return;
	// A button that only moved to another place has lost the focus too.
	if (document.activeElement === before && before.checkVisibility({ visibilityProperty: true })) return;
	if (document.hasFocus()) view.focus();
	// Now it would take the focus from another view or from the command palette.
	else window.addEventListener('focus', () => view.focus(), { once: true });
}

/**
 * VS Code takes the focus from the element that has it, for example for its command palette or when Zen Mode
 * starts, and gives it back only to the page. So the page remembers the element. An opened view has none yet,
 * so it takes the focus from nobody. If the element is gone or hidden by then, the text gets the focus.
 */
function returnFocus(view) {
	let last;
	document.addEventListener('focusin', ({ target }) => (last = target));
	window.addEventListener('focus', () => {
		if (!last || document.activeElement !== document.body) return;
		last.focus({ preventScroll: true });
		if (document.activeElement === document.body) view.focus();
	});
}

/**
 * Runs a change that may take height from the text. The line of the cursor and the done box stay in view
 * if they were.
 */
function keepInView(view, change) {
	const { scrollDOM } = view;
	const height = scrollDOM.clientHeight;
	const area = scrollDOM.getBoundingClientRect();
	const inView = (place) => {
		const box = view.coordsAtPos(place);
		return box !== null && box.bottom > area.top && box.top < area.bottom;
	};
	const cursor = view.state.selection.main.head;
	const places = [view.state.field(doneBox, false)?.letter, cursor].filter((place) => place !== undefined && inView(place));
	change();
	if (!places.length || scrollDOM.clientHeight >= height) return;
	// If there is no room for both, the head of the range counts: the cursor.
	const range = EditorSelection.range(places[0], places.at(-1));
	view.dispatch({ effects: EditorView.scrollIntoView(range) });
}

/** Runs a change that shows, hides or moves parts around the text. */
const changeLayout = (view, change) => keepFocus(view, () => keepInView(view, change));

/** The messages that `PageText` takes. */
const TEXT_MESSAGES = ['load', 'documentChanged', 'written'];

/**
 * `post` sends a message to the host; `folders` are those of `ImageFolders`. `drawDiagram` is what `Diagrams`
 * needs; without it PlantUML draws, in a closed frame.
 */
function createMarkdownEditor(parent, post, folders, drawDiagram) {
	const pictures = new Images(folders);
	const diagramFrame = new DiagramFrame(post);
	/** By the number of the copy, what waits for the answer of the host. */
	const copies = new Map();
	let copyCount = 0;
	const copy = (text) =>
		new Promise((resolve) => {
			const id = ++copyCount;
			copies.set(id, resolve);
			post({ type: 'copy', id, text });
		});
	const plantUml = new Diagrams(
		drawDiagram ?? ((source, dark, isChecked) => diagramFrame.draw(source, dark, isChecked)),
		copy
	);
	const buttonsOfCode = codeButtons({ copy, run: (language, text) => post({ type: 'run', language, text }) });
	const sendBar = new SendBar({
		send: () => pageText.send(),
		save: () => pageText.save(),
		merge: () => pageText.merge(),
		keepOpen: () => post({ type: 'keepOpen' }),
		isWaiting: () => pageText.isWaiting,
		text: () => text(),
		draw: (shown, change) =>
			changeLayout(view, () => {
				change();
				if (shown === (barPlace.get(view.state) === sendBar.panel)) return;
				view.dispatch({ effects: barPlace.reconfigure(shown ? sendBar.panel : []) });
			}),
	});
	const { sendButton } = sendBar;
	const jumps = jumpButtons({ view: () => view, change: (change) => changeLayout(view, change) });
	const setToolbar = (shown) => post({ type: 'setToolbar', shown });
	const stepTextSize = (step) => post({ type: 'stepTextSize', step });
	const toolbar = toolbarPanel({ openSettings: () => post({ type: 'openSettings' }), stepTextSize, hide: () => setToolbar(false), jumps: jumps.element, sendButton });
	/** Empty until the host tells a size. */
	let textSize = [];
	const corner = floatingCorner(() => setToolbar(true), jumps.element, sendButton);
	/** As the host says. It waits here for the first text, so that a hidden toolbar is never built. */
	let toolbarShown = true;
	/** As the host says, before the first text. */
	let isOnlyRead = false;
	/** Whether the first text has arrived. */
	let hasText = false;
	const extensions = [
		doneBox,
		noEmptyStruck,
		undoHistory.of(history()),
		// Before all other keys.
		secondKey,
		paragraphKey,
		mouse,
		drawnBlocks,
		drawnTables,
		diagrams.of(plantUml),
		drawnBlocksOfDiagrams,
		stepButtons({ save: () => pageText.saveAnswer() }),
		// Before the other two: they must not get the second press of a double click on a link.
		linkMouse((address) => (address.startsWith('#') ? goTo(address.slice(1)) : post({ type: 'openLink', address }))),
		tableMouse,
		diagramMouse,
		keymap.of(keptFromVsCode([...writingKeymap, ...shortcutKeymap, ...undoKeymap, ...standardKeymap])),
		// Without the package's own keys and helpers: they would change text that the user did not type.
		markdown({ base: markdownLanguage, addKeymap: false, completeHTMLTags: false, pasteURLAsLink: false }),
		EditorView.lineWrapping,
		images.of(pictures),
		preview,
		buttonsOfCode.extension,
		codeColours,
		readableColours,
		arrival,
		jumps.extension,
		EditorView.updateListener.of((update) => {
			const byUser = update.transactions.some((t) => t.docChanged && !t.annotation(received));
			// The emptying comes back here as a change of its own, so that both are posted as one edit.
			if (byUser && !sendBar.changedByUser(update)) pageText.edited(update.state.doc.toString());
		}),
		// Last, because it can change the text.
		tickSteps,
	];
	// Nothing can be typed until the document's text has arrived.
	const view = new EditorView({
		parent,
		state: EditorState.create({ extensions: [EditorState.readOnly.of(true), EditorView.editable.of(false)] }),
	});
	watchWheel(view.scrollDOM, stepTextSize);
	parent.append(sendBar.status);
	returnFocus(view);
	const text = () => view.state.doc.toString();

	/** The place that the host asked for before the first text was there. */
	let wantedPlace;
	/** Goes to a heading or a line of this document, named as after the `#` of a link. */
	function goTo(fragment) {
		if (!hasText) {
			wantedPlace = fragment;
			return;
		}
		const place = placeOf(text(), fragment);
		if (place.kind === 'notFound') return post({ type: 'noHeading', fragment });
		const { from } = view.state.doc.line(place.kind === 'line' ? place.line : 1);
		view.dispatch({
			selection: { anchor: from },
			effects: [EditorView.scrollIntoView(from, { y: 'start' }), arrivedAt.of(from)],
			userEvent: 'select',
		});
	}

	const pageText = new PageText({
		/** A new state, so that undo cannot go back to the empty view. */
		load(loaded) {
			const place = toolbarPlace.of(toolbarShown ? toolbar : corner);
			view.setState(EditorState.create({ doc: loaded, extensions: [extensions, place, barPlace.of([]), textSizePlace.of(textSize), EditorState.readOnly.of(isOnlyRead)] }));
			hasText = true;
			sendBar.loaded(view.state.field(doneBox));
			parseWholly(view);
		},
		join({ changes, kept, place }, outside) {
			// CodeMirror would leave a cursor at the start of a line in front of new lines.
			const { ranges, mainIndex } = view.state.selection;
			const selection = EditorSelection.create(
				ranges.map(({ anchor, head }) => EditorSelection.range(place(anchor), place(head))),
				mainIndex,
			);
			if (changes.length) {
				view.dispatch({
					changes,
					// With lines still to come, the places are not there yet.
					selection: kept.length ? undefined : selection,
					annotations: [received.of(true), fromOutside.of(true), Transaction.addToHistory.of(false)],
				});
			}
			if (kept.length) {
				// Undoing an older step would put its letters into the lines from outside, because the
				// lines in which they were are gone. So the history starts again.
				view.dispatch({ effects: undoHistory.reconfigure([]) });
				view.dispatch({ effects: undoHistory.reconfigure(history()) });
				// The user's own lines: one step of the undo history, apart from what is typed next.
				view.dispatch({
					changes: kept,
					selection,
					annotations: [received.of(true), isolateHistory.of('full')],
				});
			}
			// With an edit on its way the joined text is posted anyway.
			if (changes.length || kept.length) {
				sendBar.changedOutside(view, pageText.isWaiting ? [received.of(true)] : [], outside);
			}
		},
		text,
	}, post);

	const receive = (message) => {
		if (message.type === 'imagesChanged') {
			pictures.filesChanged(view);
		} else if (message.type === 'toolbar') {
			if (message.shown === toolbarShown) return;
			toolbarShown = message.shown;
			// Without effect before the first text, which brings the compartment.
			changeLayout(view, () => view.dispatch({ effects: toolbarPlace.reconfigure(toolbarShown ? toolbar : corner) }));
		} else if (message.type === 'textSize') {
			textSize = textSizeTheme(message.px);
			// Without effect before the first text, which brings the compartment.
			// The snapshot keeps the top line: a shorter text would else cut off the scroll position.
			changeLayout(view, () => view.dispatch({ effects: [textSizePlace.reconfigure(textSize), view.scrollSnapshot()] }));
		} else if (message.type === 'onlyRead') {
			isOnlyRead = true;
		} else if (message.type === 'keywordStyle') {
			// Only the style sheet changes, so nothing is read again. CodeMirror writes the classes of its own elements.
			parent.classList.toggle('graspmark-keyword-background', message.style === 'background');
		} else if (message.type === 'saveState') {
			sendBar.saveStateChanged(message);
		} else if (message.type === 'sendEnded') {
			sendBar.ended(message.result);
		} else if (message.type === 'copied') {
			copies.get(message.id)?.(message.isCopied);
			copies.delete(message.id);
		} else if (message.type === 'runPlace') {
			buttonsOfCode.setPlace(view, message);
		} else if (message.type === 'engine') {
			diagramFrame.receive(message);
		} else if (message.type === 'shown') {
			diagramFrame.viewShown(message.shown);
		} else if (message.type === 'include') {
			diagramFrame.receiveInclude(message);
		} else if (TEXT_MESSAGES.includes(message.type)) {
			pageText.receive(message);
			sendBar.show();
			if (wantedPlace === undefined || !hasText) return;
			const place = wantedPlace;
			wantedPlace = undefined;
			goTo(place);
		} else if (message.type === 'goTo') {
			goTo(message.fragment);
		}
	};
	return { receive, text };
}

window.createMarkdownEditor = createMarkdownEditor;
