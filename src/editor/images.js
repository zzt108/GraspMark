/**
 * Draws the images of the text. Only this file creates an `<img>` with an address: the page's policy allows every
 * `https:` address, so what is here keeps images from the web back until the user asks for them.
 */
import { Facet, StateEffect } from '@codemirror/state';
import { WidgetType } from '@codemirror/view';
import { imageAddress } from '../imageAddress.ts';

/** Asks for a new drawing although the text did not change. */
export const redraw = StateEffect.define();

/** What the images of one page need to know. Lives as long as the page and is never saved. */
export class Images {
	/** `folders`: see `ImageFolders` in `imageAddress.ts`. */
	constructor(folders) {
		this.folders = folders;
		/** Whether the user has asked for the images from the web. */
		this.webAllowed = false;
		/** Counts the changes of image files. */
		this.version = 0;
		/** How often a picture has arrived from each address. */
		this.arrivals = new Map();
		/** The addresses that could not be loaded. */
		this.failed = new Set();
	}
	/** Also tries again what could not be loaded. */
	allowWeb(view) {
		this.webAllowed = true;
		this.failed.clear();
		view.dispatch({ effects: redraw.of(null) });
	}
	arrived(load, view) {
		this.arrivals.set(load, (this.arrivals.get(load) ?? 0) + 1);
		view.dispatch({ effects: redraw.of(null) });
	}
	notLoaded(load, view) {
		if (this.failed.has(load)) return;
		this.failed.add(load);
		view.dispatch({ effects: redraw.of(null) });
	}
	/** An image file has changed, or one that was missing is there. */
	filesChanged(view) {
		this.version++;
		view.dispatch({ effects: redraw.of(null) });
	}
	/** What stands for an image in the view, or `undefined` when its Markdown shows. */
	widget(address, description) {
		const found = imageAddress(address, this.folders);
		if (found.kind === 'none') return undefined;
		const load = found.kind === 'local' ? this.current(found.load) : found.load;
		const failed = this.failed.has(load);
		if (found.kind === 'web' && (failed || !this.webAllowed)) {
			return new WebBox(this, description, found.server, failed ? TRY_AGAIN : LOAD_ALL);
		}
		return failed ? undefined : new Picture(this, description, found.load, load);
	}
	/** The browser keeps a picture under its address, so a changed file needs another one. */
	current(address) {
		if (this.version === 0) return address;
		const url = new URL(address);
		url.search += `${url.search ? '&' : '?'}graspmark=${this.version}`;
		return url.href;
	}
}

const LOAD_ALL = 'Click to load all web images';
const TRY_AGAIN = 'Could not be loaded. Click to try again';

export const images = Facet.define({ combine: ([only]) => only });

class Picture extends WidgetType {
	/** `address` names the picture; `load` is where its newest version is. */
	constructor(owner, description, address, load) {
		super();
		this.owner = owner;
		this.description = description;
		this.address = address;
		this.load = load;
		this.arrivals = owner.arrivals.get(load);
	}
	/**
	 * A picture that has arrived counts as another one. The lines below it have moved, and CodeMirror
	 * measures them again only where a drawing changes: asking with `requestMeasure` is not enough
	 * while the text is shorter than the window. Without it a click lands in the wrong line.
	 * Counted, because a picture that is drawn a second time can arrive late again.
	 */
	eq(other) {
		return other.load === this.load && other.description === this.description && other.arrivals === this.arrivals;
	}
	/**
	 * Keeps the picture that is there instead of loading it a second time. When its file has changed, the
	 * browser shows the old one until the new one has arrived, so the text around it keeps its place.
	 */
	updateDOM(picture, view, before) {
		if (!(before instanceof Picture) || before.address !== this.address) return false;
		picture.alt = this.description;
		if (before.load !== this.load) this.fill(picture, view);
		return true;
	}
	toDOM(view) {
		const picture = document.createElement('img');
		picture.className = 'cm-image';
		picture.alt = this.description;
		picture.draggable = false;
		picture.referrerPolicy = 'no-referrer';
		this.fill(picture, view);
		return picture;
	}
	fill(picture, view) {
		picture.onload = () => this.owner.arrived(this.load, view);
		picture.onerror = () => this.owner.notLoaded(this.load, view);
		picture.src = this.load;
	}
	/** A click puts the cursor at the image, and its Markdown shows. */
	ignoreEvent() {
		return false;
	}
}

/** Stands for an image from the web until the user asks for these, and for one that could not be loaded. */
class WebBox extends WidgetType {
	constructor(owner, description, server, action) {
		super();
		this.owner = owner;
		this.description = description;
		this.server = server;
		this.action = action;
	}
	eq(other) {
		return (
			other.server === this.server && other.description === this.description && other.action === this.action
		);
	}
	toDOM(view) {
		const box = document.createElement('button');
		box.type = 'button';
		box.className = 'cm-image-box';
		box.tabIndex = -1;
		const part = (className, text) => {
			const element = document.createElement('span');
			element.className = className;
			element.textContent = text;
			box.append(element);
		};
		if (this.description) part('cm-image-description', this.description);
		part('cm-image-server', this.server);
		part('cm-image-action', this.action);
		// The cursor stays where it is.
		box.addEventListener('mousedown', (event) => event.preventDefault());
		box.addEventListener('click', () => this.owner.allowWeb(view));
		return box;
	}
	ignoreEvent() {
		return true;
	}
}
