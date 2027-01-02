/**
 * The colours of the page, from the theme of VS Code. A text that would be hard to read is moved towards black or white.
 * `styles.css` finds the colours in variables of the body.
 */
import { contrast, css, layered, READABLE } from '../editor/contrast.js';

/** @typedef {import('../editor/contrast.js').Colour} Colour */

/** What the theme can leave out. */
const OWN = {
	dark: { background: '#1f1f1f', text: '#cccccc', yellow: '#cca700', blue: '#3794ff', green: '#89d185', red: '#f14c4c', link: '#4daafc' },
	light: { background: '#ffffff', text: '#3b3b3b', yellow: '#bf8803', blue: '#1a85ff', green: '#388a34', red: '#e51400', link: '#005fb8' },
};

/**
 * @param {Colour} one
 * @param {Colour} other
 * @param {number} share how much of the other one is in the mix, 0 to 1
 * @returns {Colour}
 */
const mix = (one, other, share) => /** @type {Colour} */ (one.map((part, index) => Math.round(part + (other[index] - part) * share)));

/**
 * The colour, or the nearest one on the way to black or white that can be read on each of these backgrounds.
 * @param {Colour} colour
 * @param {Colour[]} backgrounds
 * @returns {Colour}
 */
function readable(colour, backgrounds) {
	/** @param {Colour} one */
	const least = (one) => Math.min(...backgrounds.map((background) => contrast(one, background)));
	/** @type {Colour[]} */
	const ends = [
		[255, 255, 255],
		[0, 0, 0],
	];
	const [end] = ends.sort((a, b) => least(b) - least(a));
	for (let share = 0; share < 1; share += 0.02) {
		const mixed = mix(colour, end, share);
		if (least(mixed) >= READABLE) return mixed;
	}
	return end;
}

function setColours() {
	const theme = getComputedStyle(document.documentElement);
	const { classList, style } = document.body;
	const isContrast = classList.contains('vscode-high-contrast') || classList.contains('vscode-high-contrast-light');
	const own = OWN[classList.contains('vscode-light') || classList.contains('vscode-high-contrast-light') ? 'light' : 'dark'];
	/**
	 * @param {string} variable
	 * @param {string} other
	 */
	const ofTheme = (variable, other) => {
		const colour = theme.getPropertyValue(`--vscode-${variable}`).trim();
		return CSS.supports('color', colour) ? colour : other;
	};
	const page = layered(ofTheme('editor-background', own.background));
	/** @param {string} colour */
	const onPage = (colour) => layered(css(page), colour);
	const written = onPage(ofTheme('editor-foreground', own.text));
	const yellow = onPage(ofTheme('charts-yellow', own.yellow));
	const blue = onPage(ofTheme('charts-blue', own.blue));

	// A theme with high contrast has lines in the place of coloured areas.
	const card = isContrast ? page : mix(page, written, 0.05);
	const yellowArea = isContrast ? page : mix(card, yellow, 0.14);
	const blueArea = isContrast ? page : mix(card, blue, 0.14);
	const areas = [page, card, yellowArea, blueArea];
	const text = readable(written, areas);
	const button = onPage(ofTheme('button-background', own.blue));
	const buttonArea = isContrast ? page : button;
	const colours = {
		page,
		card,
		'yellow-area': yellowArea,
		'blue-area': blueArea,
		text,
		quiet: readable(mix(text, page, 0.3), areas),
		link: readable(onPage(ofTheme('textLink-foreground', own.link)), areas),
		'yellow-text': readable(yellow, areas),
		'blue-text': readable(blue, areas),
		'red-text': readable(onPage(ofTheme('errorForeground', own.red)), areas),
		button: buttonArea,
		'button-text': readable(onPage(ofTheme('button-foreground', '#ffffff')), [buttonArea]),
		yellow,
		blue,
		green: onPage(ofTheme('charts-green', own.green)),
		empty: mix(card, text, 0.16),
		line: isContrast ? onPage(ofTheme('contrastBorder', css(text))) : mix(card, text, 0.12),
	};
	for (const [name, colour] of Object.entries(colours)) style.setProperty(`--${name}`, css(colour));
}

/** Sets the colours now, and again when another theme is chosen. */
export function followTheme() {
	setColours();
	const changes = new MutationObserver(setColours);
	changes.observe(document.documentElement, { attributeFilter: ['style'] });
	// Not its style: the colours themselves are there.
	changes.observe(document.body, { attributeFilter: ['class', 'data-vscode-theme-id'] });
}
