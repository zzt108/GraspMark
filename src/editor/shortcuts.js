/** The keys of the formatting and block commands. */
import { Prec } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import {
	bulletList,
	codeBlock,
	format,
	heading,
	numberedList,
	quote,
	toggleTask,
} from './commands.js';

/**
 * VS Code has no shortcut for pasting plain text, and a script in the page cannot paste. So the host
 * runs its paste command, which inserts plain text.
 */
function plainPaste() {
	window.vscode.postMessage({ type: 'plainPaste' });
	return true;
}

/**
 * Ctrl+Shift+1, by the key's place: on a layout where Shift+1 still gives "1", a match by character
 * would take it for Ctrl+1.
 */
export const paragraphKey = Prec.highest(
	EditorView.domEventHandlers({
		keydown(event, view) {
			const held = (event.ctrlKey || event.metaKey) && event.shiftKey && !event.altKey;
			if (!held || event.code !== 'Digit1') return false;
			event.preventDefault();
			// Kept from VS Code, as every key of the editor.
			event.stopPropagation();
			return heading(0)(view);
		},
	})
);

/**
 * With Ctrl and Alt together, Windows matches a key only by the character it gives, which with Shift
 * is the capital letter.
 */
export const shortcutKeymap = [
	...[1, 2, 3, 4, 5, 6].map((level) => ({ key: `Mod-${level}`, run: heading(level) })),
	{ key: 'Mod-b', run: format('bold') },
	{ key: 'Mod-q', run: format('bold') },
	{ key: 'Mod-i', run: format('italic') },
	{ key: 'Mod-Shift-x', run: format('strike') },
	{ key: 'Mod-Shift-c', run: format('code') },
	{ key: 'Mod-Alt-Shift-C', run: codeBlock },
	{ key: 'Mod-Alt-Shift-B', run: quote },
	{ key: 'Mod-Shift-b', run: bulletList },
	{ key: 'Mod-Shift-n', run: numberedList },
	{ key: 'Mod-Enter', run: toggleTask },
	{ key: 'Mod-Shift-v', run: plainPaste },
];
