/**
 * The buttons of the steps of a manual check. They take the place of the two tasks whose boxes they tick. While the
 * cursor is in the lines of the tasks, these show as Markdown.
 */
import { EditorSelection, Facet, StateEffect, StateField } from '@codemirror/state';
import { Decoration, EditorView, WidgetType } from '@codemirror/view';
import { guidedSteps } from '../guidedSteps.ts';
import { outlineOf } from '../headings.ts';
import { drawings, drawsAgain, sourceShows } from './drawnBlocks.js';
import { mouseHeld } from './mouse.js';

/** The user wants to carry out a step that Claude has checked. The value is a place in the line of its first button. */
const repeat = StateEffect.define();

const buttonFields = Facet.define();

/** A place in the line of a task that no click on a box changes. */
const markOf = ({ letter }) => letter - 1;
const buttonTasks = ({ tasks }) => tasks.filter(({ sign }) => sign !== 'checked');

/** The steps with buttons, and the marks of those that the user repeats. */
const guided = StateField.define({
	create: (state) => ({ steps: stepsIn(state.doc), repeated: [] }),
	update(now, { docChanged, newDoc, changes, effects }) {
		const marks = effects.filter((effect) => effect.is(repeat)).map(({ value }) => value);
		if (!docChanged && !marks.length) return now;
		const repeated = [...now.repeated.map((mark) => changes.mapPos(mark)), ...marks];
		return { steps: docChanged ? stepsIn(newDoc) : now.steps, repeated };
	},
});

function stepsIn(doc) {
	try {
		return guidedSteps(doc.toString()).filter(({ isDamaged }) => !isDamaged);
	} catch {
		// An error here would also undo what the user types. Without the error object: it can hold document text.
		console.error('Graspmark: the steps of the manual check failed');
		return [];
	}
}

/** What a reader sees of the text of a task. */
function labelOf(state, { letter, to }) {
	return outlineOf(`# ${state.sliceDoc(letter + 3, to)}`).headings[0].text.trim();
}

class Buttons extends WidgetType {
	/** `shown` has for each button its `label`, and the `sign` of its task; "Repeat" has none. `row` tells the rows apart. */
	constructor(row, shown, press) {
		super();
		this.row = row;
		this.shown = shown;
		this.press = press;
	}
	eq(other) {
		return other.row === this.row && JSON.stringify(other.shown) === JSON.stringify(this.shown);
	}
	toDOM(view) {
		const box = document.createElement('div');
		box.className = 'cm-step-buttons';
		box.dataset.row = this.row;
		// The cursor and the focus stay where they are.
		box.addEventListener('mousedown', (event) => event.preventDefault());
		box.addEventListener('click', (event) => {
			const button = event.target.closest('button');
			// The second click of a double click would take the first one back, or answer another step.
			if (button && event.detail <= 1) this.press(view, view.posAtDOM(box), button.dataset.sign);
		});
		this.fill(box);
		return box;
	}
	/** Keeps the buttons, because one can have the focus. It must not go to the button of another step. */
	updateDOM(box) {
		if (box.dataset.row !== this.row) return false;
		this.fill(box);
		return true;
	}
	fill(box) {
		while (box.children.length > this.shown.length) box.lastChild.remove();
		this.shown.forEach(({ sign, label, isTicked }, index) => {
			const button = box.children[index] ?? box.appendChild(document.createElement('button'));
			button.type = 'button';
			button.textContent = label;
			if (!sign) {
				// The button can have been the one of a task, and a click would still answer the step.
				delete button.dataset.sign;
				button.removeAttribute('aria-pressed');
				return;
			}
			button.dataset.sign = sign;
			button.setAttribute('aria-pressed', String(isTicked));
		});
	}
}

/** Tasks in lines that follow each other have their buttons side by side. */
function rowsOf({ doc }, tasks) {
	const rows = [];
	for (const task of tasks) {
		const before = rows.at(-1)?.at(-1);
		if (before && doc.lineAt(before.to).number + 1 === doc.lineAt(task.from).number) rows.at(-1).push(task);
		else rows.push([task]);
	}
	return rows;
}

function draw(state, press) {
	const { steps, repeated } = state.field(guided);
	const drawn = [];
	for (const [number, step] of steps.entries()) {
		const tasks = buttonTasks(step);
		const waits = step.answer === 'checked' && !repeated.includes(markOf(tasks[0]));
		rowsOf(state, tasks).forEach((row, index) => {
			const [from, to] = [row[0].from, row.at(-1).to];
			if (sourceShows(state, from, to)) return;
			const buttons = row.map((task) => ({ sign: task.sign, label: labelOf(state, task), isTicked: task.isTicked }));
			const shown = waits ? [{ label: 'Repeat' }].slice(index) : buttons;
			drawn.push(Decoration.replace({ widget: new Buttons(`${number}/${index}`, shown, press), block: true }).range(from, to));
		});
	}
	return Decoration.set(drawn);
}

const stepAt = (state, at) =>
	state.field(guided).steps.find((step) => step.tasks.some(({ from, to }) => from <= at && at <= to));

/** Brings the next step without an answer into view; of a long one the beginning. */
function toNextStep(state, step) {
	const { steps } = state.field(guided);
	const next = steps.find(({ from, answer }) => from > step.from && answer === 'open');
	return next ? [EditorView.scrollIntoView(EditorSelection.range(next.end, next.from))] : [];
}

/** Whether the line that begins here is drawn as a button. */
export function isStepButton(state, from) {
	let found = false;
	for (const field of state.facet(buttonFields)) state.field(field).between(from, from, () => void (found = true));
	return found;
}

/** `save` saves the answer. */
export function stepButtons({ save }) {
	const press = (view, at, sign) => {
		const { state } = view;
		const step = stepAt(state, at);
		if (!step || state.readOnly) return;
		const tasks = buttonTasks(step);
		if (!sign) return view.dispatch({ effects: repeat.of(markOf(tasks[0])) });
		const pressed = tasks.find((task) => task.sign === sign);
		const isAnswer = !pressed.isTicked;
		const changed = tasks.filter((task) => task === pressed || (isAnswer && task.isTicked));
		const writesRemark = isAnswer && sign === 'other';
		view.dispatch({
			changes: changed.map(({ letter, isTicked }) => ({ from: letter, to: letter + 1, insert: isTicked ? ' ' : 'x' })),
			...(writesRemark ? { selection: { anchor: step.end }, scrollIntoView: true } : {}),
			effects: isAnswer && sign === 'ok' ? toNextStep(state, step) : [],
			userEvent: 'input.toggle',
		});
		save();
		if (writesRemark) view.focus();
	};
	const buttons = StateField.define({
		create: (state) => draw(state, press),
		update(drawn, transaction) {
			const { startState, state, changes } = transaction;
			const isNew = !state.field(mouseHeld) && startState.field(guided) !== state.field(guided);
			return isNew || drawsAgain(transaction) ? draw(state, press) : drawn.map(changes);
		},
		provide: (field) => EditorView.decorations.from(field),
	});
	return [guided, buttons, drawings.of(buttons), buttonFields.of(buttons)];
}
