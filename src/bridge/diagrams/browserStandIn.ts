/**
 * What the engine of PlantUML needs of a browser, so that it runs in plain Node.js. It has only what the engine calls
 * for the diagrams of `plantUml.check.ts`. Anything else throws a `TypeError` or a `ReferenceError`, and then the checker
 * says that it could not check. The sizes of texts are estimates, because nobody sees the drawing.
 */

/** The width of a letter and the heights, as parts of the size of the font. */
const WIDTH = 0.55;
const ASCENT = 0.8;
const DESCENT = 0.2;

const SIGNS: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
const withEntities = (text: string) => text.replace(/[&<>"]/g, (sign) => SIGNS[sign]!);

/** A part of a drawing that is written as it is. */
class Written {
	constructor(private readonly text: string) {}
	toString(): string {
		return this.text;
	}
}

class Element {
	readonly style: Record<string, string> = {};
	private readonly attributes = new Map<string, string>();
	private children: (Element | Written)[] = [];
	constructor(readonly tagName: string) {}
	get ownerDocument() {
		return page;
	}
	get firstChild() {
		return this.children[0] ?? null;
	}
	appendChild(child: Element | Written) {
		this.children.push(child);
		return child;
	}
	removeChild(child: Element | Written) {
		this.children = this.children.filter((other) => other !== child);
		return child;
	}
	set textContent(text: string) {
		this.children = [new Written(withEntities(text))];
	}
	setAttribute(name: string, value: unknown) {
		this.attributes.set(name, String(value));
	}
	setAttributeNS(_space: string, name: string, value: unknown) {
		this.setAttribute(name, value);
	}
	getBBox() {
		const size = Number(this.attributes.get('font-size'));
		return { x: 0, y: -ASCENT * size, width: this.children.join('').length * size * WIDTH, height: size };
	}
	toString(): string {
		const attributes = [...this.attributes].map(([name, value]) => ` ${name}="${withEntities(value)}"`).join('');
		return `<${this.tagName}${attributes}>${this.children.join('')}</${this.tagName}>`;
	}
}

/** Measures texts, and takes the pixels of a small picture. */
class Canvas extends Element {
	getContext() {
		return {
			font: '',
			measureText(text: string) {
				const size = Number(/([\d.]+)px/.exec(this.font)?.[1]);
				return {
					width: text.length * size * WIDTH,
					actualBoundingBoxAscent: size * ASCENT,
					actualBoundingBoxDescent: size * DESCENT,
					fontBoundingBoxAscent: size * ASCENT,
					fontBoundingBoxDescent: size * DESCENT,
				};
			},
			createImageData: (width: number, height: number) => ({ data: new Uint8ClampedArray(width * height * 4) }),
			putImageData: () => undefined,
		};
	}
	toDataURL() {
		return 'data:image/png;base64,';
	}
}

const page = {
	body: new Element('body'),
	createElement: (name: string) => (name === 'canvas' ? new Canvas(name) : new Element(name)),
	createElementNS: (_space: string, name: string) => new Element(name),
	createProcessingInstruction: (name: string, text: string) => new Written(`<?${name} ${text}?>`),
};

/** Changes global names, so it belongs into a thread of its own. */
export function standInForBrowser(): void {
	Object.assign(globalThis, {
		window: globalThis,
		document: page,
		XMLSerializer: class {
			serializeToString = String;
		},
	});
}
