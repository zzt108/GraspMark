/** Ctrl with the wheel, for the text size. Also the Work Dashboard uses it, so nothing here needs the editor. */
import { isMac } from './platform.js';

/** One notch of a wheel gives about 100, a touchpad many small amounts. */
const STEP_DELTA = 50;
/** After this time without a movement, the next one begins a new sum, in milliseconds. */
const PAUSE = 200;

/**
 * Calls `step` for each step that the wheel makes over `element`, with Ctrl, on macOS also with Cmd.
 * @param {HTMLElement} element
 * @param {(step: 1 | -1) => void} step
 */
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
