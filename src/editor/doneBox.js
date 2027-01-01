/** The done box of the text, see `src/doneBox.ts`. */
import { invertedEffects, redo, undo } from '@codemirror/commands';
import { StateEffect, StateField, Transaction } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { findDoneBox } from '../doneBox.ts';
import { isSentText } from '../stateLine.ts';

/** `undefined` for a text without one. */
export const doneBox = StateField.define({
	create: (state) => findDoneBox(state.doc.toString()),
	update: (box, { docChanged, newDoc }) => (docChanged ? findDoneBox(newDoc.toString()) : box),
});

/** An undo step: the user has ticked the done box. Its value is the text with the tick. */
const ticked = StateEffect.define();
const isDoneBox = (state, letter) => state.field(doneBox, false)?.letter === letter;

/** Changes the letter between the brackets of a task, as the user wants it. */
export function toggleTask(view, letter) {
	const { state } = view;
	const insert = state.sliceDoc(letter, letter + 1) === ' ' ? 'x' : ' ';
	const userEvent = 'input.toggle';
	const changes = { from: letter, to: letter + 1, insert };
	if (!isDoneBox(state, letter)) return view.dispatch({ changes, userEvent });
	// The host changes this letter too, and undo would put a letter back beside the new one. So the step has no letter.
	view.dispatch({ changes, userEvent, annotations: Transaction.addToHistory.of(false) });
	if (insert === 'x') view.dispatch({ effects: ticked.of(view.state.doc), userEvent });
}

/** To be called after every transaction. If undo or redo has come to a tick of the done box, this carries it out. */
export function followTick(transaction, view) {
	const step = transaction.effects.find((effect) => effect.is(ticked));
	const isUndo = transaction.isUserEvent('undo');
	if (!step || !(isUndo || transaction.isUserEvent('redo'))) return;
	const { doc } = view.state;
	const box = view.state.field(doneBox);
	// Redo must not tick questions that came in the meantime.
	const isOpen = box?.ticked === isUndo && (isUndo || isSentText(doc.toString(), step.value.toString()));
	if (!isOpen) return void (isUndo ? undo : redo)(view);
	view.dispatch({
		changes: { from: box.letter, to: box.letter + 1, insert: isUndo ? ' ' : 'x' },
		annotations: Transaction.addToHistory.of(false),
	});
}

export const tickSteps = [
	invertedEffects.of(({ effects }) => effects.filter((effect) => effect.is(ticked))),
	EditorView.updateListener.of(({ transactions, view }) => transactions.forEach((one) => followTick(one, view))),
];
