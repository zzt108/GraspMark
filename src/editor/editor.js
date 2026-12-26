/** The editor of the formatted view. `scripts/buildEditor.ts` builds it into `dist/`. */
import { history, isolateHistory, redo, standardKeymap, undo } from '@codemirror/commands';
import { markdown, markdownLanguage } from '@codemirror/lang-markdown';
import { Annotation, Compartment, EditorSelection, EditorState, Transaction } from '@codemirror/state';
import { EditorView, keymap } from '@codemirror/view';
import { PageText } from '../pageText.ts';
import { backspace, enter, shiftEnter, shiftTab, tab } from './commands.js';
import { Images, images } from './images.js';
import { mouse } from './mouse.js';
import { parseWholly, preview } from './preview.js';
import { paragraphKey, shortcutKeymap } from './shortcuts.js';
import { tableMouse } from './tableMouse.js';
import { doneBox } from './doneBox.js';
import { SendBar } from './sendBar.js';
import { drawnTables } from './tables.js';
import { toolbarPanel } from './toolbar.js';
import './styles.css';

/** Marks a change that came from the document, not from the user. */
const received = Annotation.define();

/** The undo history, in a compartment of its own so that it can start again. */
const undoHistory = new Compartment();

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

/** `post` sends a message to the host; `folders` are those of `ImageFolders`. */
function createMarkdownEditor(parent, post, folders) {
	const pictures = new Images(folders);
	const sendBar = new SendBar({
		send: () => pageText.send(),
		save: () => pageText.save(),
		keepOpen: () => post({ type: 'keepOpen' }),
		isWaiting: () => pageText.isWaiting,
	});
	const extensions = [
		doneBox,
		undoHistory.of(history()),
		paragraphKey,
		mouse,
		drawnTables,
		tableMouse,
		keymap.of(keptFromVsCode([...writingKeymap, ...shortcutKeymap, ...undoKeymap, ...standardKeymap])),
		// Without the package's own keys and helpers: they would change text that the user did not type.
		markdown({ base: markdownLanguage, addKeymap: false, completeHTMLTags: false, pasteURLAsLink: false }),
		EditorView.lineWrapping,
		images.of(pictures),
		preview,
		toolbarPanel(() => post({ type: 'openSettings' })),
		sendBar.panel,
		EditorView.updateListener.of((update) => {
			const byUser = update.transactions.some((t) => t.docChanged && !t.annotation(received));
			// The emptying comes back here as a change of its own, so that both are posted as one edit.
			if (byUser && !sendBar.changedByUser(update)) pageText.edited(update.state.doc.toString());
		}),
	];
	// Nothing can be typed until the document's text has arrived.
	const view = new EditorView({
		parent,
		state: EditorState.create({ extensions: [EditorState.readOnly.of(true), EditorView.editable.of(false)] }),
	});
	const text = () => view.state.doc.toString();

	const pageText = new PageText({
		/** A new state, so that undo cannot go back to the empty view. */
		load(loaded) {
			view.setState(EditorState.create({ doc: loaded, extensions }));
			parseWholly(view);
		},
		join({ changes, kept, place }) {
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
					annotations: [received.of(true), Transaction.addToHistory.of(false)],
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
			if (changes.length || kept.length) sendBar.changedOutside(view, pageText.isWaiting ? [received.of(true)] : []);
		},
		text,
	}, post);

	const receive = (message) => {
		if (message.type === 'imagesChanged') {
			pictures.filesChanged(view);
		} else if (message.type === 'saveState') {
			sendBar.saveStateChanged(message.saved);
		} else if (message.type === 'sendEnded') {
			sendBar.ended(message.result);
		} else {
			pageText.receive(message);
			sendBar.show();
		}
	};
	return { receive, text };
}

window.createMarkdownEditor = createMarkdownEditor;
