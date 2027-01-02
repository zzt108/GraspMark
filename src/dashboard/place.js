/** Where the reader is: the card that stays in its place when the page changes. */

/** @typedef {{ key: string, top: number }} Place */

/** @param {Element} card */
const topOf = (card) => card.getBoundingClientRect().top;

/**
 * The cards in view, the one that the reader most likely reads first: that under the mouse, then from top to bottom,
 * those that begin above the window last.
 * @param {HTMLElement[]} cards
 */
export function cardsInView(cards) {
	const rank = (/** @type {HTMLElement} */ card) => (card.matches(':hover') ? -1 : topOf(card) < 0 ? window.innerHeight - topOf(card) : topOf(card));
	return cards.filter((card) => card.getBoundingClientRect().bottom > 0 && topOf(card) < window.innerHeight).sort((a, b) => rank(a) - rank(b));
}

/**
 * Makes a change, and scrolls so that the card of the reader stays where it is. At the top of the page nothing scrolls,
 * unless the mouse points at a card: else the picture there would go out of view.
 * @param {HTMLElement[]} cards
 * @param {() => void} change
 */
export function changeAround(cards, change) {
	const isAtTop = window.scrollY === 0;
	const before = cardsInView(cards)
		.filter((card) => !isAtTop || card.matches(':hover'))
		.map((card) => ({ card, top: topOf(card), parent: card.parentElement }));
	change();
	// One that has left the page or its column is no place any more.
	const stays = before.find(({ card, parent }) => card.isConnected && card.parentElement === parent);
	// A browser cuts off parts of a pixel, and the card would creep away with every change.
	if (stays) window.scrollBy(0, Math.round(topOf(stays.card) - stays.top));
}

/**
 * Nothing at the top of the page.
 * @param {HTMLElement[]} cards
 * @returns {Place | undefined}
 */
export function placeOf(cards) {
	const [card] = window.scrollY === 0 ? [] : cardsInView(cards);
	return card && { key: card.dataset.key ?? '', top: topOf(card) };
}

/**
 * @param {HTMLElement[]} cards
 * @param {Place | undefined} place
 */
export function goBackTo(cards, place) {
	const card = place && cards.find(({ dataset }) => dataset.key === place.key);
	if (card) window.scrollBy(0, topOf(card) - place.top);
}
