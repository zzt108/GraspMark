/** The page of the Work Dashboard: draws what the host sends, and keeps the place of the reader. */
import './styles.css';
import { watchWheel } from '../editor/wheel.js';
import { createCard } from './card.js';
import { followTheme } from './colours.js';
import { createOverview } from './overview.js';
import { arrange, element, foreign, say, setText, show } from './parts.js';
import { changeAround, goBackTo, placeOf } from './place.js';

/** @typedef {import('../dashboardMessages').DashboardPage} PageData */
/** @typedef {import('../dashboardMessages').DashboardCard} CardData */
/** @typedef {{ unfolded?: string[], place?: import('./place.js').Place }} State */

/** So many unfolded cards are remembered, also those of works that are gone. */
const MOST_UNFOLDED = 100;
/** In milliseconds. */
const SAVE_AFTER = 100;

// eslint-disable-next-line no-undef
const host = acquireVsCodeApi();
const post = (/** @type {import('../dashboardMessages').MessageFromDashboard} */ message) => host.postMessage(message);
/** @type {State} */
const old = host.getState() ?? {};
const unfolded = new Set(old.unfolded);
/** Nothing until the first data is there. */
let isDrawn = false;
/** @type {Map<string, ReturnType<typeof createCard>>} */
const cards = new Map();

const elements = () => [...cards.values()].map((card) => card.element);

function saveState() {
	/** @type {State} */
	const state = { unfolded: [...unfolded].slice(-MOST_UNFOLDED), place: placeOf(elements()) };
	host.setState(state);
}

/**
 * A heading with the cards below it, or a text when there are none.
 * @param {string} title
 * @param {string} none
 * @param {string} className
 */
function createColumn(title, none, className) {
	const list = element('div', 'cards');
	const empty = element('p', 'empty quiet', none);
	return {
		element: element('section', `column ${className}`, element('h2', '', title), empty, list),
		/** @param {CardData[]} data */
		update(data) {
			show(empty, data.length === 0);
			arrange(list, data.map(drawCard));
		},
	};
}

/** @param {CardData} data */
function drawCard(data) {
	let card = cards.get(data.key);
	if (!card) {
		card = createCard(data.key, {
			open: (key, what) => post({ type: 'open', key, what }),
			unfold(key, isUnfolded) {
				unfolded.delete(key);
				if (isUnfolded) unfolded.add(key);
				saveState();
			},
		});
		cards.set(data.key, card);
	}
	card.update(data, unfolded.has(data.key));
	return card.element;
}

const note = element('p', 'note');
const overview = createOverview((key) => {
	const card = cards.get(key)?.element;
	if (!card) return;
	card.scrollIntoView({ block: 'start' });
	card.focus({ preventScroll: true });
	// Twice the same card: the animation begins again.
	card.classList.remove('arrived');
	void card.offsetWidth;
	card.classList.add('arrived');
});
const waiting = createColumn('Waiting for you', 'No work waits for you.', 'waiting');
const inProgress = createColumn('In progress', 'No work is in progress.', 'in-progress');
const columns = element('div', 'columns', waiting.element, inProgress.element);
const lines = element('ul');
const stoppedTitle = element('h2');
const stopped = element('section', 'stopped', stoppedTitle, lines);
const leftOut = element('p', 'left-out');

/** @param {PageData['stopped']} stoppedWorks */
function drawLines({ title, lines: data }) {
	setText(stoppedTitle, title);
	while (lines.children.length > data.length) lines.lastElementChild?.remove();
	while (lines.children.length < data.length) lines.append(element('li', '', foreign(), element('span', 'quiet')));
	data.forEach(({ name, activity }, index) => {
		const [nameBox, activityBox] = lines.children[index].children;
		setText(nameBox, name);
		setText(activityBox, activity);
	});
	show(stopped, data.length > 0);
}

/** @param {PageData} data */
function draw(data) {
	const keys = new Set([...data.waiting, ...data.inProgress].map(({ key }) => key));
	for (const key of cards.keys()) if (!keys.has(key)) cards.delete(key);
	say(note, data.note);
	overview.update(data);
	show(columns, keys.size > 0);
	waiting.update(data.waiting);
	inProgress.update(data.inProgress);
	drawLines(data.stopped);
	say(leftOut, data.leftOut);
}

window.addEventListener('message', (event) => {
	// VS Code sends its messages with the origin of the page.
	if (event.origin !== window.origin) return;
	/** @type {import('../dashboardMessages').MessageToDashboard} */
	const data = event.data;
	if (data.type === 'textSize') {
		return changeAround(elements(), () => document.documentElement.style.setProperty('--graspmark-text-size', `${data.px}px`));
	}
	if (data.type !== 'page') return;
	if (isDrawn) return changeAround(elements(), () => draw(data.page));
	draw(data.page);
	document.getElementById('dashboard')?.replaceChildren(element('h1', '', 'Work Dashboard'), note, overview.element, columns, stopped, leftOut);
	goBackTo(elements(), old.place);
	isDrawn = true;
});

/** @type {ReturnType<typeof setTimeout> | undefined} */
let saving;
window.addEventListener('scroll', () => {
	clearTimeout(saving);
	// Before the first data the page is short, and its place says nothing.
	if (isDrawn) saving = setTimeout(saveState, SAVE_AFTER);
});

watchWheel(document.documentElement, (step) => post({ type: 'stepTextSize', step }));
followTheme();
post({ type: 'ready' });
