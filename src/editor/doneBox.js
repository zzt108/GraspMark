/** The done box of the text, see `src/doneBox.ts`. */
import { StateField, Transaction } from '@codemirror/state';
import { findDoneBox } from '../doneBox.ts';

/** `undefined` for a text without one. */
export const doneBox = StateField.define({
	create: (state) => findDoneBox(state.doc.toString()),
	update: (box, { docChanged, newDoc }) => (docChanged ? findDoneBox(newDoc.toString()) : box),
});

/**
 * For a change of the letter at this place. That of the done box is no undo step: the host changes it
 * too, and undo would put a letter back beside the new one.
 */
export const tickOutsideHistory = (state, letter) =>
	state.field(doneBox, false)?.letter === letter ? [Transaction.addToHistory.of(false)] : [];
