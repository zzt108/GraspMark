/**
 * Ctrl+click on a link opens it, on a Mac Cmd+click. The element under the mouse says where it leads, see `links.js`.
 * While the key is held, the mouse pointer over a link is a hand.
 */
import { ViewPlugin } from '@codemirror/view';
import { isMac } from './platform.js';
import { stop } from './tableMouse.js';

/** With Alt it would also be AltGr. */
const asksToOpen = (event) =>
	(isMac ? event.metaKey && !event.ctrlKey : event.ctrlKey && !event.metaKey) &&
	!event.altKey &&
	!event.shiftKey &&
	!event.getModifierState('AltGraph');

/** On the editor while a click would open a link, for `styles.css`. A class would not stay: CodeMirror writes those. */
const OPENS = 'data-opens-links';

/** `open` gets the address as the Markdown means it. To be added before the other parts that watch the mouse. */
export const linkMouse = (open) =>
	ViewPlugin.define((view) => {
		/** The link on which the button went down. */
		let pressed;
		/** Whether this press and those that follow in a double click belong to a link. */
		let taken = false;
		const linkAt = (event) => event.target.closest('[data-address]');
		const listeners = {
			mousedown(event) {
				pressed = undefined;
				if (event.button === 0 && event.detail > 1) {
					// After the first click something else can be under the mouse, for which this press is not meant.
					if (!taken) return;
					event.stopImmediatePropagation();
				} else {
					taken = event.button === 0 && asksToOpen(event) && !!linkAt(event);
					if (!taken) return;
					pressed = linkAt(event);
				}
				// The editor never learns of this press: it moves no cursor, selects nothing and waits for no release.
				stop(event);
			},
			mouseup(event) {
				if (event.button !== 0 || !pressed) return;
				const isSame = linkAt(event) === pressed;
				const { address } = pressed.dataset;
				pressed = undefined;
				if (isSame) open(address);
			},
			click(event) {
				// The box of a web image would load it. A click by a key or a screen reader has no count of presses.
				if (taken && event.detail > 0) stop(event);
			},
		};
		// Before all others, as in `tableMouse.js`.
		for (const [type, listener] of Object.entries(listeners)) view.dom.addEventListener(type, listener, true);
		// On the window: the keys can go down and up while the focus is elsewhere in the page. A key that went down
		// outside of the page is known only when the mouse moves.
		const page = view.dom.ownerDocument.defaultView;
		const showHand = (event) => view.dom.toggleAttribute(OPENS, asksToOpen(event));
		const hideHand = () => view.dom.removeAttribute(OPENS);
		const watched = ['mousemove', 'keydown', 'keyup'];
		for (const type of watched) page.addEventListener(type, showHand, true);
		page.addEventListener('blur', hideHand);
		return {
			destroy() {
				for (const type of watched) page.removeEventListener(type, showHand, true);
				page.removeEventListener('blur', hideHand);
				hideHand();
				for (const [type, listener] of Object.entries(listeners)) view.dom.removeEventListener(type, listener, true);
			},
		};
	});
