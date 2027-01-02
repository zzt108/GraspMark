/**
 * The text size of the page: the theme that sets it, and Ctrl with the wheel. The host owns the size; the page only
 * asks for a step.
 */
import { EditorView } from '@codemirror/view';
import { isMac } from './platform.js';

/** The size at which a diagram has its natural size. */
const NATURAL = 14;
/** One notch of a wheel gives about 100, a touchpad many small amounts. */
const STEP_DELTA = 50;
/** After this time without a movement, the next one begins a new sum, in milliseconds. */
const PAUSE = 200;

let size;
/** One theme for each size: CodeMirror keeps the rules of every theme that it has seen. */
const themes = new Map();

/** The size against the one at which drawings have their natural size; nothing before the host has told a size. */
export const textScale = () => size && size / NATURAL;

/** A changed theme makes CodeMirror measure all lines again, also in a text that is shorter than the window. */
export function textSizeTheme(px) {
	size = px;
	if (!themes.has(px)) {
		themes.set(px, EditorView.theme({ '.cm-content': { fontSize: `${px}px`, '--graspmark-scale': String(textScale()) } }));
	}
	return themes.get(px);
}

/** A width that grows with the text, so that the browser resizes a drawing without a redraw. */
export const widthInText = (width) => `calc(var(--graspmark-scale, 1) * ${width}px)`;

/** Calls `step` for each step that the wheel makes over `element`, with Ctrl, on macOS also with Cmd. */
export function watchWheel(element, step) {
	let sum = 0;
	let last = 0;
	element.addEventListener(
		'wheel',
		(event) => {
			if (!event.ctrlKey && !(isMac && event.metaKey)) {
				sum = 0;
				return;
			}
			// Also when no step comes of it: the text must not scroll.
			event.preventDefault();
			// Lines or pages in place of pixels count as a notch each.
			const delta = event.deltaMode ? Math.sign(event.deltaY) * 100 : event.deltaY;
			if (!delta) return;
			if (event.timeStamp - last > PAUSE || Math.sign(delta) !== Math.sign(sum)) sum = 0;
			last = event.timeStamp;
			sum += delta;
			if (Math.abs(sum) < STEP_DELTA) return;
			step(sum < 0 ? 1 : -1);
			sum = 0;
		},
		{ passive: false },
	);
}
