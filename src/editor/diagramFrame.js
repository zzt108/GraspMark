/**
 * The closed frame that draws diagrams. Somebody else may have written the source, so PlantUML runs where it
 * reaches neither the page nor VS Code nor the network. The page trusts nothing that comes from there.
 */
import { failed, NO_ENGINE, NOT_SHOWN, readAnswer, TOO_LONG } from '../diagramResult.ts';
import { worker } from './diagramWorker.js';
import { readableDrawing } from './readableDrawing.js';

/** How long PlantUML may take for one drawing: a source can be a program that never ends. */
const LIMIT_MS = 10_000;
/** How long the frame stays while nothing is drawn. A new one takes almost a second. */
const REST_LIMIT_MS = 30_000;
/** The same when another tab covers the view. Longer than the pause between two drawings. */
const COVERED_REST_LIMIT_MS = 1000;

/** Stricter than the policy of the page, which holds there too and allows images from the web. */
const frameHtml = (nonce) => `<!DOCTYPE html>
<html>
	<head>
		<meta charset="UTF-8" />
		<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'nonce-${nonce}'; style-src 'unsafe-inline'; img-src data:" />
	</head>
	<body>
		<script nonce="${nonce}">(${worker})(${readableDrawing});</script>
	</body>
</html>`;

/** How often a drawing is repeated because its colours were not checked. The frame says so, and nobody trusts it. */
const LONGEST_REPEAT = 3;

/** While another tab covers the view, VS Code takes it out of the layout, and nothing in it has a size. */
const hasSize = () => document.body.getBoundingClientRect().width > 0;

/** Resolves as soon as the view is in the layout. */
function sized() {
	return new Promise((resolve) => {
		const observer = new ResizeObserver(() => {
			if (!hasSize()) return;
			observer.disconnect();
			resolve();
		});
		observer.observe(document.body);
	});
}

/** As an image, nothing in the drawing can run, load or be clicked. Resolves to nothing if the browser cannot show it. */
function asImage(svg) {
	return new Promise((resolve) => {
		const image = new Image();
		image.onload = () => resolve({ address: image.src, width: image.naturalWidth, height: image.naturalHeight });
		image.onerror = () => resolve(undefined);
		// Half of an emoji would make `encodeURIComponent` throw.
		image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.toWellFormed())}`;
	});
}

export class DiagramFrame {
	/** `post` sends a message to the host. */
	constructor(post) {
		this.post = post;
		/** There from a drawing on until `rest` or `stop` removes it. */
		this.frame = undefined;
		/** The page's end of the channel to the frame. */
		this.port = undefined;
		/** Resolves to whether the engine is there. */
		this.engine = undefined;
		this.engineArrived = undefined;
		/** The host could not read the engine, or its file held something else. */
		this.isBroken = false;
		/** The request that has no answer yet. There is never more than one. */
		this.open = undefined;
		this.requests = 0;
		this.isDrawing = false;
		/** Another tab does not cover the view. */
		this.isShown = true;
		/** Runs only while nothing is drawn. */
		this.resting = undefined;
		this.hasAskedForEmoji = false;
		/** By the number that the host gets, the one of the frame for the same included file. */
		this.includes = new Map();
		this.askedIncludes = 0;
	}
	/**
	 * Resolves to a drawing with `address`, `width` and `height`, or to an `error` as in `diagramResult.ts`. With
	 * `canChange` another try can give another result: it depends on other files, or says nothing about the source.
	 * `isChecked`: the user asks for another try, so a missing engine is loaded again. To be called again only
	 * after the answer.
	 */
	async draw(source, dark, isChecked) {
		const asked = this.askedIncludes;
		let result;
		let repeated = 0;
		// `readableDrawing.js` finds what is behind a text by its place. Without sizes it cannot, so the view has to
		// be in the layout before, meanwhile and after. Nobody sees the drawing until then.
		do {
			if (!hasSize()) await sized();
			this.isDrawing = true;
			clearTimeout(this.resting);
			if (isChecked && this.isBroken) this.remove();
			result = await this.resultOf(source, dark);
			this.isDrawing = false;
			this.isBroken = result.error === NO_ENGINE;
			this.rest();
		} while (result.address && (!hasSize() || (!result.isMeasured && ++repeated <= LONGEST_REPEAT)));
		return { ...result, canChange: this.askedIncludes > asked || this.isBroken || result.error === TOO_LONG };
	}
	async resultOf(source, dark) {
		if (!this.port) this.start();
		if (!(await this.engine)) return { error: NO_ENGINE };
		const { svg, isMeasured, reason, hasNoEngine, isTooLate } = await new Promise((resolve) => {
			const limit = setTimeout(() => this.stop(), LIMIT_MS);
			this.open = { id: ++this.requests, resolve, limit };
			this.port.postMessage({ type: 'draw', id: this.open.id, source, dark });
		});
		if (isTooLate) return { error: TOO_LONG };
		if (hasNoEngine) return { error: NO_ENGINE };
		if (typeof svg !== 'string') return { error: failed(String(reason)) };
		const answer = readAnswer(svg);
		if (answer.error) return answer;
		const image = await asImage(answer.svg);
		return image ? { ...image, isMeasured } : { error: NOT_SHOWN };
	}
	start() {
		const { port1, port2 } = new MessageChannel();
		this.port = port1;
		port1.onmessage = ({ data }) => this.answered(data);
		const frame = (this.frame = document.createElement('iframe'));
		frame.className = 'graspmark-diagram-frame';
		frame.setAttribute('sandbox', 'allow-scripts');
		frame.setAttribute('aria-hidden', 'true');
		frame.tabIndex = -1;
		frame.srcdoc = frameHtml(document.querySelector('script[nonce]').nonce);
		// The frame has no origin that could be named here. The policy of the page lets it load no other address.
		frame.addEventListener('load', () => frame.contentWindow.postMessage(undefined, '*', [port2]), { once: true });
		document.body.append(frame);
		this.engine = new Promise((resolve) => (this.engineArrived = resolve));
		this.post({ type: 'needEngine', part: 'engine' });
	}
	/** The host tells when another tab covers the view, and when it no longer does. */
	viewShown(isShown) {
		this.isShown = isShown;
		if (!this.isDrawing) this.rest();
	}
	/**
	 * Removes the frame if nothing is drawn for a while. VS Code runs the frames of all views in one process: while
	 * another view has one, `stop` cannot end a program.
	 */
	rest() {
		clearTimeout(this.resting);
		this.resting = setTimeout(() => this.remove(), this.isShown ? REST_LIMIT_MS : COVERED_REST_LIMIT_MS);
	}
	/** Ends a drawing that takes too long. Only taking the frame away stops the program in it. */
	stop() {
		this.remove();
		this.end({ isTooLate: true });
	}
	remove() {
		if (!this.port) return;
		this.frame.remove();
		this.port.close();
		this.port = undefined;
		this.hasAskedForEmoji = false;
	}
	end(answer) {
		const { resolve, limit } = this.open;
		clearTimeout(limit);
		this.open = undefined;
		this.includes.clear();
		resolve(answer);
	}
	/** Takes the answer of the host to `needEngine`: a frame cannot load a file by its address inside VS Code. */
	receive({ part, code }) {
		if (part === 'emoji' || code !== undefined) this.port?.postMessage({ type: part, code });
		// Without the file the next diagram may ask again. An answer can also come for a frame that is gone.
		if (part === 'emoji' && code === undefined) this.hasAskedForEmoji = false;
		if (part === 'engine') this.engineArrived?.(code !== undefined);
	}
	/** Takes the answer of the host to `readInclude`. One that comes after the end of its drawing goes nowhere. */
	receiveInclude({ id, file, text }) {
		if (!this.includes.has(id)) return;
		this.port.postMessage({ type: 'include', id: this.includes.get(id), file, text });
		this.includes.delete(id);
	}
	/** Only what belongs to the open request counts. */
	answered(message) {
		if (!this.open) return;
		if (message?.type === 'needEmoji' && !this.hasAskedForEmoji) {
			this.hasAskedForEmoji = true;
			this.post({ type: 'needEngine', part: 'emoji' });
		}
		if (message?.type === 'readInclude') {
			const { path, from } = message;
			if (typeof path !== 'string' || (from !== undefined && typeof from !== 'string')) return;
			this.includes.set(++this.askedIncludes, message.id);
			this.post({ type: 'readInclude', id: this.askedIncludes, path, from });
		}
		if (message?.type !== 'drawn' || message.id !== this.open.id) return;
		this.end(message);
	}
}
