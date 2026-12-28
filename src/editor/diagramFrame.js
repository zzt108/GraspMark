/**
 * The closed frame that draws diagrams. Somebody else may have written the source, so PlantUML runs where it
 * reaches neither the page nor VS Code nor the network. The page trusts nothing that comes from there.
 */
import { readAnswer } from './diagramResult.js';
import { worker } from './diagramWorker.js';

/** Stricter than the policy of the page, which holds there too and allows images from the web. */
const frameHtml = (nonce) => `<!DOCTYPE html>
<html>
	<head>
		<meta charset="UTF-8" />
		<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'nonce-${nonce}'; style-src 'unsafe-inline'; img-src data:" />
	</head>
	<body>
		<script nonce="${nonce}">(${worker})();</script>
	</body>
</html>`;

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
		/** The page's end of the channel to the frame, from the first diagram on. */
		this.port = undefined;
		/** Resolves to whether the engine is there. */
		this.engine = undefined;
		this.engineArrived = undefined;
		/** The request that has no answer yet. There is never more than one. */
		this.open = undefined;
		this.requests = 0;
		this.hasAskedForEmoji = false;
	}
	/**
	 * Resolves to a drawing with `address`, `width` and `height`, or to a result without them. To be called again
	 * only after the answer.
	 */
	async draw(source, dark) {
		if (!this.port) this.start();
		if (!(await this.engine)) return {};
		const { svg } = await new Promise((resolve) => {
			this.open = { id: ++this.requests, resolve };
			this.port.postMessage({ type: 'draw', id: this.open.id, source, dark });
		});
		const answer = svg === undefined ? {} : readAnswer(svg);
		return (answer.svg && (await asImage(answer.svg))) ?? {};
	}
	start() {
		const { port1, port2 } = new MessageChannel();
		this.port = port1;
		port1.onmessage = ({ data }) => this.answered(data);
		const frame = document.createElement('iframe');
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
	/** Takes the answer of the host to `needEngine`: a frame cannot load a file by its address inside VS Code. */
	receive({ part, code }) {
		if (part === 'emoji' || code !== undefined) this.port?.postMessage({ type: part, code });
		// Without the file the next diagram may ask again.
		if (part === 'emoji') this.hasAskedForEmoji = code !== undefined;
		if (part === 'engine') this.engineArrived?.(code !== undefined);
	}
	/** Only what belongs to the open request counts. */
	answered(message) {
		if (!this.open) return;
		if (message?.type === 'needEmoji' && !this.hasAskedForEmoji) {
			this.hasAskedForEmoji = true;
			this.post({ type: 'needEngine', part: 'emoji' });
		}
		if (message?.type !== 'drawn' || message.id !== this.open.id) return;
		const { resolve } = this.open;
		this.open = undefined;
		resolve({ svg: typeof message.svg === 'string' ? message.svg : undefined });
	}
}
