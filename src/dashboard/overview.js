/**
 * The picture at the top of the page, in the manner of a mind map: the two lists with their works. In a wide tab the
 * works stand on both sides, as the columns below them.
 */
import { drawn, element, foreign, setText, show } from './parts.js';

/** @typedef {import('../dashboardMessages').DashboardPage} PageData */
/** @typedef {import('../dashboardMessages').DashboardCard} CardData */
/** @typedef {{ from: HTMLElement, to: HTMLElement, className: string }} Line */

/** More would make the picture too long. */
const MOST_WORKS = 12;
/** How far a line goes out to the side between two boxes that stand below each other, in pixels. */
const BOW = 28;

/** @param {CardData} data */
const partOf = ({ key, short, tasks }) => ({ key, short, tasks: tasks?.share === undefined ? undefined : { text: tasks.text, share: tasks.share } });

/**
 * All that the picture shows, so that it is drawn again only when this differs.
 * @param {PageData} page
 */
function contentOf({ waiting, inProgress, stopped }) {
	const named = [...waiting, ...inProgress].slice(0, MOST_WORKS);
	const groups = [
		{ className: 'waiting', title: 'Waiting for you', all: waiting },
		{ className: 'in-progress', title: 'In progress', all: inProgress },
	].map(({ className, title, all }) => {
		const works = all.filter((work) => named.includes(work));
		return { className, title: `${title}: ${all.length}`, works: works.map(partOf), left: all.length - works.length };
	});
	return { groups: groups.filter(({ works, left }) => works.length + left > 0), stopped: stopped.lines.length };
}

/**
 * @param {ReturnType<typeof partOf>} work
 * @param {string} className
 * @param {(key: string) => void} goTo
 */
function workBox({ key, short, tasks }, className, goTo) {
	const name = foreign('box-name');
	setText(name, short.name);
	const box = element('button', `box work ${className}`, name);
	box.type = 'button';
	box.dataset.key = key;
	box.addEventListener('click', () => goTo(key));
	if (short.detail) {
		const detail = foreign('box-detail');
		setText(detail, short.detail);
		box.append(detail);
	}
	if (tasks) {
		const filled = element('span', 'filled');
		filled.style.width = `${tasks.share * 100}%`;
		box.append(element('span', 'progress', element('span', 'bar', filled), element('span', 'count', tasks.text)));
	}
	return box;
}

/**
 * A curve between the sides of two boxes that face each other. Boxes that stand below each other are joined at the side
 * of the works.
 * @param {DOMRect} origin
 * @param {DOMRect} from
 * @param {DOMRect} to
 * @param {boolean} isLeft whether the works of this list stand on its left
 */
function curve(origin, from, to, isLeft) {
	const isBelow = to.left < from.right && to.right > from.left;
	const startX = (isLeft ? from.left : from.right) - origin.left;
	const endX = (isLeft === isBelow ? to.left : to.right) - origin.left;
	const [startY, endY] = [from, to].map(({ top, height }) => top + height / 2 - origin.top);
	const middle = (startX + endX) / 2;
	const side = isLeft ? Math.min(startX, endX) - BOW : Math.max(startX, endX) + BOW;
	const [first, second] = isBelow ? [side, side] : [middle, middle];
	return `M${startX} ${startY}C${first} ${startY} ${second} ${endY} ${endX} ${endY}`;
}

/** @param {(key: string) => void} goTo is called with the key of the work that the user clicks */
export function createOverview(goTo) {
	const picture = drawn('svg', { class: 'lines', 'aria-hidden': 'true' });
	const root = element('nav', 'overview');
	root.setAttribute('aria-label', 'Overview');
	/** @type {Line[]} */
	let lines = [];
	let shown = '';

	function drawLines() {
		const origin = root.getBoundingClientRect();
		const paths = lines.map(({ from, to, className }) => {
			const [start, end] = [from.getBoundingClientRect(), to.getBoundingClientRect()];
			const works = root.querySelector(`.works.${className}`)?.getBoundingClientRect();
			return drawn('path', { class: className, d: curve(origin, start, end, works !== undefined && works.left < start.left) });
		});
		picture.replaceChildren(...paths);
	}
	// Also when the text size or the width of the tab changes, and when the picture is shown for the first time.
	new ResizeObserver(drawLines).observe(root);

	return {
		element: root,
		/** @param {PageData} page */
		update(page) {
			const content = contentOf(page);
			const text = JSON.stringify(content);
			if (text === shown) return;
			shown = text;
			const { groups, stopped } = content;
			show(root, groups.length > 0);
			const focused = document.activeElement instanceof HTMLElement && root.contains(document.activeElement) ? document.activeElement.dataset.key : undefined;

			const left = groups.reduce((sum, group) => sum + group.left, 0);
			const more = element('span', 'box more', `and ${left} more`);
			const hub = element('div', 'hub');
			/** @type {HTMLElement[]} */
			const parts = [];
			lines = [];
			for (const { className, title, works, left: leftOfGroup } of groups) {
				const from = element('strong', `box list ${className}`, title);
				const boxes = works.map((work) => workBox(work, className, goTo));
				hub.append(from);
				parts.push(element('div', `works ${className}`, ...boxes));
				lines.push(...[...boxes, ...(leftOfGroup > 0 ? [more] : [])].map((to) => ({ from, to, className })));
			}
			if (stopped > 0) hub.append(element('strong', 'box list stopped', `No progress: ${stopped}`));
			root.classList.toggle('two-sided', groups.length > 1);
			root.replaceChildren(picture, hub, ...parts, ...(left > 0 ? [more] : []));
			if (focused) /** @type {HTMLElement | null} */ (root.querySelector(`[data-key="${CSS.escape(focused)}"]`))?.focus({ preventScroll: true });
			drawLines();
		},
	};
}
