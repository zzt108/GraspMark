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
		/** The addresses that were loaded, and those that could not be. */
		this.loaded = new Set();
		this.failed = new Set();
	}
	allowWeb(view) {
		this.webAllowed = true;
		view.dispatch({ effects: redraw.of(null) });
	}
	/** `outcome` is `loaded` or `failed`. */
	ended(outcome, address, view) {
		if (outcome.has(address)) return;
		outcome.add(address);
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
		if (found.kind === 'web' && !this.webAllowed) return new WebBox(this, description, found.server);
		const load = found.kind === 'local' ? this.current(found.load) : found.load;
		return this.failed.has(load) ? undefined : new Picture(this, description, load);
	}
	/** The browser keeps a picture under its address, so a changed file needs another one. */
	current(address) {
		if (this.version === 0) return address;
		const url = new URL(address);
		url.search += `${url.search ? '&' : '?'}graspmark=${this.version}`;
		return url.href;
	}
}

export const images = Facet.define({ combine: ([only]) => only });

class Picture extends WidgetType {
	constructor(owner, description, load) {
		super();
		this.owner = owner;
		this.description = description;
		this.load = load;
		this.loaded = owner.loaded.has(load);
	}
	/**
	 * A picture that has loaded counts as another one. The lines below it have moved, and CodeMirror
	 * measures them again only where a drawing changes: asking with `requestMeasure` is not enough
	 * while the text is shorter than the window. Without it a click lands in the wrong line.
	 */
	eq(other) {
		return this.samePicture(other) && other.loaded === this.loaded;
	}
	samePicture(other) {
		return other.load === this.load && other.description === this.description;
	}
	/** Keeps the picture that is there instead of loading it a second time. */
	updateDOM(_picture, _view, before) {
		return before instanceof Picture && this.samePicture(before);
	}
	toDOM(view) {
		const picture = document.createElement('img');
		picture.className = 'cm-image';
		picture.alt = this.description;
		picture.draggable = false;
		picture.referrerPolicy = 'no-referrer';
		picture.addEventListener('load', () => this.owner.ended(this.owner.loaded, this.load, view));
		picture.addEventListener('error', () => this.owner.ended(this.owner.failed, this.load, view));
		picture.src = this.load;
		return picture;
	}
	/** A click puts the cursor at the image, and its Markdown shows. */
	ignoreEvent() {
		return false;
	}
}

/** Stands for an image from the web until the user asks for these. */
class WebBox extends WidgetType {
	constructor(owner, description, server) {
		super();
		this.owner = owner;
		this.description = description;
		this.server = server;
	}
	eq(other) {
		return other.server === this.server && other.description === this.description;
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
		part('cm-image-action', 'Click to load all web images');
		// The cursor stays where it is.
		box.addEventListener('mousedown', (event) => event.preventDefault());
		box.addEventListener('click', () => this.owner.allowWeb(view));
		return box;
	}
	ignoreEvent() {
		return true;
	}
}
