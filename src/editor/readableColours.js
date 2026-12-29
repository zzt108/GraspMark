/**
 * The colours of the code, from the theme. One that is hard to read on the background of the code is moved towards the
 * colour of the text. `styles.css` finds them in the variables `--code-<name>` of the editor.
 */
import { ViewPlugin } from '@codemirror/view';
import { isDark } from './diagrams.js';

/** By the name in `styles.css`, the variable of VS Code. */
const THEME_COLOURS = {
	red: '--vscode-terminal-ansiRed',
	green: '--vscode-terminal-ansiGreen',
	yellow: '--vscode-terminal-ansiYellow',
	blue: '--vscode-terminal-ansiBlue',
	magenta: '--vscode-terminal-ansiMagenta',
	cyan: '--vscode-terminal-ansiCyan',
	quiet: '--vscode-descriptionForeground',
};
/** Colours of our own, for what the theme has no clear colour. */
const OWN_COLOURS = {
	orange: { dark: '#ff9f1a', light: '#a84b00' },
	'strong-blue': { dark: '#4da3ff', light: '#0b62c4' },
	'strong-green': { dark: '#3ddc6b', light: '#117a32' },
};
/** If the theme has none: the same as in `styles.css`. */
const CODE_BACKGROUND = 'rgba(127, 127, 127, 0.15)';

/** The contrast that is easy to read. */
const READABLE = 4.5;
/** With a text that has less itself, this part of its contrast. */
const SHARE_OF_TEXT = 0.8;
/** The steps in which two colours are mixed. */
const PERCENTS = Array.from({ length: 99 }, (_, index) => index + 1);

/** The letters on a colour of our own, see `styles.css`. */
const LETTERS = { dark: [0, 0, 0], light: [255, 255, 255] };

/** Without the error object, as for every part of the view. */
const reportFailure = () => console.error('Graspmark: the colours of the theme could not be read');

const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true });

const isColour = (colour) => CSS.supports('color', colour);

/** Red, green and blue of what the eye sees when these colours lie on each other, the lowest one first. All but it can be half transparent. */
function layered(...colours) {
	for (const colour of colours) {
		canvas.fillStyle = colour;
		canvas.fillRect(0, 0, 1, 1);
	}
	return [...canvas.getImageData(0, 0, 1, 1).data.slice(0, 3)];
}

const css = (parts) => `rgb(${parts.join(', ')})`;

function brightness(colour) {
	const [red, green, blue] = colour.map((part) => {
		const share = part / 255;
		return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
	});
	return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

/** The definition of the Web Content Accessibility Guidelines, from 1 to 21. */
function contrast(one, other) {
	const [dark, light] = [brightness(one), brightness(other)].sort((a, b) => a - b);
	return (light + 0.05) / (dark + 0.05);
}

/** The least contrast that a colour of the code may have. */
function leastContrast(text, background) {
	const ofText = contrast(text, background);
	return ofText < READABLE ? ofText * SHARE_OF_TEXT : READABLE;
}

/** The first colour with so many percent of `other` in it that can be read. */
function firstReadable(percents, colour, other, text, background) {
	const least = leastContrast(text, background);
	for (const percent of percents) {
		const mixed = colour.map((part, index) => Math.round(part + ((other[index] - part) * percent) / 100));
		if (contrast(mixed, background) >= least) return css(mixed);
	}
	return css(text);
}

/** The colour as it is, if it can be read; else with as much of the colour of the text as it needs. */
function readable(colour, text, background) {
	const shown = layered(css(background), colour);
	if (contrast(shown, background) >= leastContrast(text, background)) return colour;
	return firstReadable(PERCENTS, shown, text, text, background);
}

/** For the comments. In some themes, such as Light Modern, the quiet text looks like the text; then they get a paler one. */
function quiet(colour, text, background) {
	if (css(layered(css(background), colour)) !== css(text)) return readable(colour, text, background);
	return firstReadable(PERCENTS.toReversed(), text, background, text, background);
}

function setColours(view) {
	try {
		const theme = getComputedStyle(document.documentElement);
		const ofTheme = (variable, other) => {
			const colour = theme.getPropertyValue(variable).trim();
			return isColour(colour) ? colour : other;
		};
		const background = layered(
			ofTheme('--vscode-editor-background', '#ffffff'),
			ofTheme('--vscode-textCodeBlock-background', CODE_BACKGROUND),
		);
		const text = layered(css(background), getComputedStyle(view.contentDOM).color);
		const kind = isDark() ? 'dark' : 'light';
		const colours = [
			...Object.entries(THEME_COLOURS).map(([name, variable]) => [name, ofTheme(variable)]),
			...Object.entries(OWN_COLOURS).map(([name, own]) => [name, own[kind]]),
		];
		for (const [name, colour] of colours) {
			// If the theme has no such colour, the code has the colour of the text.
			const shown = name === 'quiet' ? quiet : readable;
			if (colour) view.dom.style.setProperty(`--code-${name}`, shown(colour, text, background));
			else view.dom.style.removeProperty(`--code-${name}`);
		}
		// Behind a word, a colour of our own must let the letters be read. A mix with the text of an odd theme may not.
		view.dom.style.setProperty('--code-letters', css(LETTERS[kind]));
		for (const [name, own] of Object.entries(OWN_COLOURS)) {
			const mixed = readable(own[kind], text, background);
			const isReadable = contrast(LETTERS[kind], layered(css(background), mixed)) >= READABLE;
			view.dom.style.setProperty(`--code-${name}-behind`, isReadable ? mixed : own[kind]);
		}
	} catch {
		reportFailure();
	}
}

export const readableColours = ViewPlugin.define((view) => {
	setColours(view);
	// VS Code changes these when another theme is chosen, also from one dark theme to another.
	const theme = new MutationObserver(() => setColours(view));
	theme.observe(document.documentElement, { attributeFilter: ['style'] });
	theme.observe(document.body, { attributeFilter: ['class', 'data-vscode-theme-id'] });
	return { destroy: () => theme.disconnect() };
});
