/** Makes and changes elements. A text is set only with `textContent`, so a foreign one never becomes HTML. */

/**
 * @template {keyof HTMLElementTagNameMap} Tag
 * @param {Tag} tag
 * @param {string} [className]
 * @param {(Node | string)[]} children
 * @returns {HTMLElementTagNameMap[Tag]}
 */
export function element(tag, className, ...children) {
	const made = document.createElement(tag);
	if (className) made.className = className;
	made.append(...children);
	return made;
}

/** An element that keeps the direction of a foreign text away from what stands around it. */
export const foreign = (className = '') => element('bdi', className);

/**
 * Changes only what differs, so that a selected text stays selected.
 * @param {Element} target
 * @param {string} text
 */
export function setText(target, text) {
	if (target.textContent !== text) target.textContent = text;
}

/**
 * @param {HTMLElement} target
 * @param {boolean} isShown
 */
export function show(target, isShown) {
	if (target.hidden === isShown) target.hidden = !isShown;
}

/**
 * Shows the text, or hides the element when there is none. `whole` is what gets hidden.
 * @param {HTMLElement} target
 * @param {string | undefined} text
 * @param {HTMLElement} [whole]
 */
export function say(target, text, whole = target) {
	show(whole, text !== undefined);
	setText(target, text ?? '');
}

/**
 * Puts exactly these children into the parent, in this order. Those that are in their place already are not touched, so
 * they keep the focus.
 * @param {Element} parent
 * @param {Element[]} wanted
 */
export function arrange(parent, wanted) {
	for (const child of [...parent.children]) if (!wanted.includes(child)) child.remove();
	wanted.forEach((child, index) => {
		if (parent.children[index] !== child) parent.insertBefore(child, parent.children[index] ?? null);
	});
}

const SVG = 'http://www.w3.org/2000/svg';

/**
 * @param {string} tag
 * @param {Record<string, string>} attributes
 */
export function drawn(tag, attributes) {
	const made = document.createElementNS(SVG, tag);
	for (const [name, value] of Object.entries(attributes)) made.setAttribute(name, value);
	return made;
}

/** Our own, on a field of 16 by 16. */
const ICONS = {
	questions: 'M3 3h10v8H8l-3 2.5V11H3zM6 7h4',
	session: 'M2.5 3.5h11v9h-11zM5 6.5l2 1.5-2 1.5M8.5 10H11',
	pullRequest: 'M4.5 5.5v5M4.5 5.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM4.5 13.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM11.5 13.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM11.5 10.5V7q0-2.5-2.5-2.5H8',
	folder: 'M2 4h4l1.5 1.5H14V12.5H2z',
};

/** @param {keyof typeof ICONS} name */
export function icon(name) {
	const picture = drawn('svg', { viewBox: '0 0 16 16', class: 'icon', 'aria-hidden': 'true' });
	picture.append(drawn('path', { d: ICONS[name] }));
	return picture;
}
