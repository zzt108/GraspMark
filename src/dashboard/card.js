/** One card: made once for a work, and then only changed where the data differs. */
import { arrange, element, foreign, icon, say, setText, show } from './parts.js';

/** @typedef {import('../dashboardMessages').DashboardCard} CardData */
/** @typedef {import('../dashboardMessages').LinkKind} LinkKind */
/** @typedef {{ open(key: string, what: LinkKind): void, unfold(key: string, isUnfolded: boolean): void }} CardActions */

/**
 * A row with a word at its beginning.
 * @param {string} word
 * @param {(Node | string)[]} content
 */
const row = (word, ...content) => element('div', 'row', element('span', 'word', word), element('div', 'content', ...content));

/** @param {() => void} click */
function linkButton(click, className = 'link') {
	const button = element('button', className);
	button.type = 'button';
	button.addEventListener('click', click);
	return button;
}

/**
 * @param {string} key
 * @param {CardActions} actions
 */
export function createCard(key, actions) {
	const project = foreign();
	const name = foreign();
	const harness = foreign('harness');
	const waiting = element('span', 'waiting-time');
	const silence = element('span', 'silence');
	const overdue = element('span', 'overdue', 'Overdue');
	const signals = element('p', 'signals', waiting, silence, overdue);
	const state = foreign();
	const stateLine = element('p', 'state', state);

	const estimate = foreign();
	const stage = foreign();
	const told = element('span', 'quiet');
	const stageRow = row('Stage', stage, ' ', told);

	const filled = element('div', 'filled');
	const bar = element('div', 'bar', filled);
	bar.setAttribute('role', 'progressbar');
	bar.setAttribute('aria-label', 'Tasks');
	const count = element('span', 'count');
	const nextTitle = foreign();
	const nextButton = linkButton(() => actions.open(key, 'task'));
	nextButton.append(nextTitle);
	const next = element('div', 'next', element('span', 'quiet', 'Next: '), nextButton);
	const tasksRow = row('Tasks', element('div', 'progress', bar, count), next);

	const toggle = linkButton(() => {
		actions.unfold(key, !isUnfolded);
		isUnfolded = !isUnfolded;
		showReports();
	}, 'link toggle');
	const list = element('ol', 'reports');
	const reportsRow = row('Reports', toggle, list);

	const links = element('div', 'links');
	const started = element('span');
	const activity = element('span');
	const times = element('div', 'times quiet', started, activity);

	const card = element(
		'article',
		'card',
		element('header', '', element('div', 'project', project), harness),
		element('h3', '', name),
		signals,
		stateLine,
		element('div', 'rows', row('Estimate', estimate), stageRow, tasksRow, reportsRow),
		element('footer', '', links, times),
	);
	card.tabIndex = -1;
	card.dataset.key = key;

	let isUnfolded = false;
	let earlier = 0;
	/** @type {Map<LinkKind, HTMLElement>} */
	const madeLinks = new Map();

	function showReports() {
		show(toggle, earlier > 0);
		setText(toggle, isUnfolded ? 'Hide earlier reports' : 'Show earlier reports');
		toggle.setAttribute('aria-expanded', String(isUnfolded));
		[...list.children].forEach((item, index) => show(/** @type {HTMLElement} */ (item), isUnfolded || index >= earlier));
	}

	/** @param {CardData['reports']} reports */
	function setReports(reports) {
		while (list.children.length > reports.length) list.lastElementChild?.remove();
		while (list.children.length < reports.length) list.append(element('li', '', element('time'), foreign()));
		reports.forEach(({ time, text }, index) => {
			const [timeBox, textBox] = list.children[index].children;
			setText(timeBox, time);
			setText(textBox, text);
		});
		show(reportsRow, reports.length > 0);
	}

	/** @param {CardData['links']} wanted */
	function setLinks(wanted) {
		const shown = wanted.map(({ what, text, isLink }) => {
			let link = madeLinks.get(what);
			if (!link || (link.tagName === 'BUTTON') !== isLink) {
				const className = `link ${what}`;
				link = isLink ? linkButton(() => actions.open(key, what), className) : element('span', 'plain');
				link.append(icon(what), foreign());
				madeLinks.set(what, link);
			}
			setText(/** @type {Element} */ (link.lastElementChild), text);
			return link;
		});
		arrange(links, shown);
	}

	return {
		element: card,
		/**
		 * @param {CardData} data
		 * @param {boolean} unfolded
		 */
		update(data, unfolded) {
			setText(project, data.project);
			setText(name, data.name);
			setText(harness, data.harness);
			say(waiting, data.waiting);
			say(silence, data.silence);
			show(overdue, data.estimate.isOverdue);
			show(signals, data.waiting !== undefined || data.silence !== undefined || data.estimate.isOverdue);
			say(state, data.state, stateLine);
			setText(estimate, data.estimate.text);
			say(stage, data.stage?.text, stageRow);
			setText(told, data.stage ? `(${data.stage.told})` : '');
			say(count, data.tasks?.text, tasksRow);
			const share = data.tasks?.share;
			show(bar, share !== undefined);
			if (share !== undefined) {
				filled.style.width = `${share * 100}%`;
				bar.setAttribute('aria-valuenow', String(Math.floor(share * 100)));
			}
			say(nextTitle, data.tasks?.next, next);
			isUnfolded = unfolded;
			earlier = data.earlier;
			setReports(data.reports);
			showReports();
			setLinks(data.links);
			say(started, data.started);
			say(activity, data.activity);
		},
	};
}
