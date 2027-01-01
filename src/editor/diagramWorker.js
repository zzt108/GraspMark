/**
 * The script inside the closed frame: runs PlantUML and gives back what it draws. `diagramFrame.js` puts its
 * text into the frame, so it can use nothing from outside of the function. `readable` is that of
 * `readableDrawing.js`, put into the frame in the same way.
 */
export function worker(readable) {
	// PlantUML writes names of files there, and the browser the text of an error that nobody caught.
	for (const name of Object.keys(console)) {
		if (typeof console[name] === 'function') console[name] = () => undefined;
	}
	for (const type of ['error', 'unhandledrejection']) window.addEventListener(type, (event) => event.preventDefault());

	const { nonce } = document.currentScript;
	const run = (code) => {
		const script = document.createElement('script');
		script.nonce = nonce;
		script.textContent = code;
		document.head.append(script);
		script.remove();
	};

	let port;
	/** Tells PlantUML how its question for the emoji file ended. */
	let emojiArrived;
	// Without it PlantUML would add a script with this name to the page, and the browser would log the name.
	window.PLANTUML_STDLIB_LOADER = (name, loaded, refuse) => {
		if (name !== 'emoji.js') return refuse('');
		emojiArrived = (code) => {
			emojiArrived = undefined;
			if (code === undefined) return refuse('');
			run(code);
			loaded();
		};
		port.postMessage({ type: 'needEmoji' });
	};

	/** The questions for included files that have no answer yet. PlantUML can ask for several at once. */
	const includes = new Map();
	let asked = 0;
	window.PLANTUML_FILE_LOADER = (path, from, loaded, refuse) => {
		includes.set(++asked, { loaded, refuse });
		port.postMessage({ type: 'readInclude', id: asked, path, from: from ?? undefined });
	};

	const receive = (message) => {
		if (message.type === 'engine') return run(message.code);
		if (message.type === 'emoji') return emojiArrived?.(message.code);
		if (message.type === 'include') {
			const { loaded, refuse } = includes.get(message.id);
			includes.delete(message.id);
			return message.text === undefined ? refuse('') : loaded(message.file, message.text);
		}
		/** While another tab covers the view, nothing has a size here, so `readable` cannot check the colours. */
		const hasSize = () => document.documentElement.getBoundingClientRect().width > 0;
		const answer = (part) => port.postMessage({ type: 'drawn', id: message.id, ...part });
		// The file held something else.
		if (!window.diagramEngine) return answer({ hasNoEngine: true });
		try {
			window.diagramEngine.renderToString(
				message.source.split('\n'),
				(svg) => answer({ isMeasured: hasSize(), svg: readable(svg, message.dark) }),
				(reason) => answer({ reason: String(reason) }),
				// The default of 8192 refuses a long sequence.
				{ dark: message.dark, maxSvgSize: 32768 }
			);
		} catch (error) {
			answer({ reason: String(error) });
		}
	};

	// One port, and only from the page: nobody else can ask for drawings later.
	const connect = (event) => {
		if (event.source !== window.parent || !event.ports.length) return;
		window.removeEventListener('message', connect);
		[port] = event.ports;
		port.onmessage = ({ data }) => receive(data);
	};
	window.addEventListener('message', connect);
}
