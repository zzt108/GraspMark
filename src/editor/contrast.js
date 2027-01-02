/** How colours look on each other, and whether a text in one can be read on another. Also the Work Dashboard uses it. */

/** Red, green and blue, each from 0 to 255. */
/** @typedef {[number, number, number]} Colour */

/** The contrast that is easy to read. */
export const READABLE = 4.5;

const canvas = /** @type {CanvasRenderingContext2D} */ (document.createElement('canvas').getContext('2d', { willReadFrequently: true }));

/**
 * What the eye sees when these colours lie on each other, the lowest one first. All but it can be half transparent.
 * @param {string[]} colours
 */
export function layered(...colours) {
	for (const colour of colours) {
		canvas.fillStyle = colour;
		canvas.fillRect(0, 0, 1, 1);
	}
	const [red, green, blue] = canvas.getImageData(0, 0, 1, 1).data;
	return /** @type {Colour} */ ([red, green, blue]);
}

/** @param {Colour} parts */
export const css = (parts) => `rgb(${parts.join(', ')})`;

/** @param {Colour} colour */
function brightness(colour) {
	const [red, green, blue] = colour.map((part) => {
		const share = part / 255;
		return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
	});
	return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

/**
 * The definition of the Web Content Accessibility Guidelines, from 1 to 21.
 * @param {Colour} one
 * @param {Colour} other
 */
export function contrast(one, other) {
	const [dark, light] = [brightness(one), brightness(other)].sort((a, b) => a - b);
	return (light + 0.05) / (dark + 0.05);
}
