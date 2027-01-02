/** The toolbar above the text. A click leaves the focus in the text. */
import { showPanel } from '@codemirror/view';
import {
	bulletList,
	codeBlock,
	format,
	heading,
	horizontalLine,
	image,
	link,
	numberedList,
	quote,
	table,
	taskList,
} from './commands.js';

/** Our own icons: the lines of a 16 by 16 drawing. */
const CONTROLS = [
	['Heading', 'M3 3v10M11 3v10M3 8h8M14 11l1 2', undefined],
	['Bold', 'M5 3h4a2.5 2.5 0 0 1 0 5H5zM5 8h5a2.5 2.5 0 0 1 0 5H5z', format('bold')],
	['Italic', 'M7 3h5M4 13h5M9.5 3l-3 10', format('italic')],
	['Struck', 'M3 8h10M11 4.5C10 3 5 2.5 5 5.5M5 11.5c1 1.5 6 2 6-1', format('strike')],
	['Code', 'M6 4L2 8l4 4M10 4l4 4-4 4', format('code')],
	['Bullet list', 'M6 4h8M6 8h8M6 12h8M2.5 4h.5M2.5 8h.5M2.5 12h.5', bulletList],
	['Numbered list', 'M7 4h7M7 8h7M7 12h7M3 2.5v3M2 9h2l-2 3h2', numberedList],
	['Task list', 'M8 4h6M8 12h6M2 4l1.5 1.5L6 3M2 10h4v4H2z', taskList],
	['Quote', 'M3 3v10M6 5h8M6 8h8M6 11h5', quote],
	['Code block', 'M2 3h12v10H2zM6.5 6L5 8l1.5 2M9.5 6L11 8l-1.5 2', codeBlock],
	['Link', 'M7 9.5L9 7M6 7L4.5 8.5a2 2 0 0 0 3 3L9 10M7 6l1.5-1.5a2 2 0 0 1 3 3L10 9', link],
	['Image', 'M2 3h12v10H2zM2 11l3.5-3.5L9 11l2-2 3 3M10.5 6h.5', image],
	['Table', 'M2 3h12v10H2zM2 6.5h12M2 10h12M8 3v10', table],
	['Line', 'M2 8h12', horizontalLine],
];

/** A gear. */
const SETTINGS_ICON =
	'M8 3.5a4.5 4.5 0 1 0 0 9a4.5 4.5 0 1 0 0-9M8 6.2a1.8 1.8 0 1 0 0 3.6a1.8 1.8 0 1 0 0-3.6' +
	'M8 3.5v-2M8 12.5v2M3.5 8h-2M12.5 8h2M4.8 4.8L3.4 3.4M11.2 4.8l1.4-1.4M4.8 11.2l-1.4 1.4M11.2 11.2l1.4 1.4';

/** A capital A, and beside it a minus or a plus. */
const SMALLER_ICON = 'M2 13L5.5 4L9 13M3.3 10h4.4M11 8h4';
const LARGER_ICON = `${SMALLER_ICON}M13 6v4`;

/** A line, and below it an arrow that points up. */
const HIDE_ICON = 'M3 3.5h10M4.5 11L8 7.5l3.5 3.5';

const HEADINGS = ['Paragraph', ...[1, 2, 3, 4, 5, 6].map((level) => `Heading ${level}`)];

export function icon(path) {
	const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
	svg.setAttribute('viewBox', '0 0 16 16');
	svg.setAttribute('aria-hidden', 'true');
	const lines = document.createElementNS('http://www.w3.org/2000/svg', 'path');
	lines.setAttribute('d', path);
	svg.append(lines);
	return svg;
}

/** A button that does not take the focus from the text. */
export function button(name, onClick) {
	const element = document.createElement('button');
	element.type = 'button';
	element.className = 'graspmark-button';
	element.title = name;
	element.setAttribute('aria-label', name);
	element.addEventListener('mousedown', (event) => event.preventDefault());
	element.addEventListener('click', onClick);
	return element;
}

function toolbar(view, { openSettings, stepTextSize, hide, jumps, sendButton }) {
	const dom = document.createElement('div');
	dom.className = 'graspmark-toolbar';
	dom.setAttribute('role', 'toolbar');

	const menu = document.createElement('div');
	menu.className = 'graspmark-menu';
	menu.setAttribute('role', 'menu');
	menu.hidden = true;
	const run = (command) => {
		menu.hidden = true;
		command(view);
		// Also after a button was pressed with the keyboard.
		view.focus();
	};
	HEADINGS.forEach((name, level) => {
		const entry = button(name, () => run(heading(level)));
		entry.setAttribute('role', 'menuitem');
		entry.textContent = name;
		menu.append(entry);
	});
	dom.addEventListener('keydown', (event) => {
		if (event.key === 'Escape') run(() => true);
	});

	for (const [name, path, command] of CONTROLS) {
		const element = button(name, () => {
			if (command) run(command);
			else menu.hidden = !menu.hidden;
		});
		// In a page that can only be read, it would do nothing.
		element.disabled = view.state.readOnly;
		element.append(icon(path));
		dom.append(element);
		if (command) continue;
		element.setAttribute('aria-haspopup', 'menu');
		dom.append(menu);
	}
	// Also in a page that can only be read: they change no text.
	const smaller = button('A-', () => stepTextSize(-1));
	smaller.append(icon(SMALLER_ICON));
	const larger = button('A+', () => stepTextSize(1));
	larger.append(icon(LARGER_ICON));
	const settings = button('Settings', openSettings);
	settings.append(icon(SETTINGS_ICON));
	const hideButton = button('Hide toolbar', hide);
	hideButton.append(icon(HIDE_ICON));
	dom.append(smaller, larger, settings, jumps, hideButton, sendButton);
	return {
		dom,
		top: true,
		update(update) {
			// A click into the text closes the menu.
			if (update.selectionSet) menu.hidden = true;
		},
	};
}

/**
 * `parts` are the actions `openSettings` for the gear, `stepTextSize` for "A-" and "A+", and `hide` for "Hide toolbar", the `jumps` of `jumps.js`
 * before the latter, and behind it the `sendButton` of `sendBar.js`.
 */
export const toolbarPanel = (parts) => showPanel.of((view) => toolbar(view, parts));
