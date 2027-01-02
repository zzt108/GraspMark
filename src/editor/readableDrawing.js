/**
 * Makes every text of a drawing readable against what is behind it. `diagramFrame.js` puts the text of the
 * function into the closed frame, so it can use nothing from outside of itself.
 *
 * Returns the drawing as it came if no text needs another colour, or if it cannot be checked.
 */
export function readableDrawing(svg, dark) {
	const LIMIT_MS = 1000;
	const CONTRAST = 4.5;
	/** The background of the editor is not known in the frame. */
	const paper = dark ? [30, 30, 30] : [255, 255, 255];
	const SHAPES = ['rect', 'path', 'polygon', 'ellipse', 'circle'];
	/** Only these go into the page to be measured. Nothing else can load, run or style anything. */
	const MEASURED = [...SHAPES, 'svg', 'g', 'a', 'text'];
	const SVG = 'http://www.w3.org/2000/svg';

	/** Red, green, blue and opacity, or nothing if the value is no plain colour. */
	const colourOf = (value) => {
		const found = /^rgba?\(([^)]*)\)$/.exec(value);
		if (!found) return undefined;
		const [red, green, blue, alpha = 1] = found[1].split(',').map(Number);
		return [red, green, blue, alpha];
	};
	const over = ([red, green, blue, alpha], back) =>
		[red, green, blue].map((part, i) => part * alpha + back[i] * (1 - alpha));
	const light = (colour) => {
		const [red, green, blue] = colour.map((part) => {
			const share = part / 255;
			return share <= 0.03928 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
		});
		return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
	};
	const contrast = (one, other) => {
		const [more, less] = [light(one), light(other)].sort((a, b) => b - a);
		return (more + 0.05) / (less + 0.05);
	};

	let copy;
	try {
		const start = performance.now();
		const drawing = new DOMParser().parseFromString(svg, 'image/svg+xml');
		if (drawing.getElementsByTagName('parsererror').length) return svg;

		/** In the order in which they are painted: each a shape or a text, with its copy. */
		const parts = [];
		const copyOf = (element) => {
			const name = element.localName;
			const made = document.createElementNS(SVG, name === 'a' ? 'g' : name);
			for (const { name: attribute, value } of element.attributes) {
				if (!attribute.includes(':') && !attribute.startsWith('on') && attribute !== 'href') {
					made.setAttribute(attribute, value);
				}
			}
			if (name === 'text') {
				made.textContent = element.textContent;
				parts.push({ element, made, isText: true });
				return made;
			}
			if (SHAPES.includes(name)) parts.push({ element, made, isText: false });
			for (const child of element.children) {
				if (child.namespaceURI === SVG && MEASURED.includes(child.localName)) made.append(copyOf(child));
			}
			return made;
		};
		copy = copyOf(drawing.documentElement);
		document.body.append(copy);
		// Out of the layout nothing has a size, so nothing would be found behind a text.
		if (!copy.getBoundingClientRect().width) return svg;

		/** The shapes so far: the place of each in the drawing, and its colour. */
		const shapes = [];
		let isChanged = false;
		for (const { element, made, isText } of parts) {
			if (performance.now() - start > LIMIT_MS) return svg;
			const style = getComputedStyle(made);
			if (style.fill === 'none') continue;
			const box = made.getBBox();
			const matrix = made.getCTM();
			if (!matrix) continue;
			const corners = [
				new DOMPoint(box.x, box.y),
				new DOMPoint(box.x + box.width, box.y),
				new DOMPoint(box.x, box.y + box.height),
				new DOMPoint(box.x + box.width, box.y + box.height),
			].map((corner) => corner.matrixTransform(matrix));
			const colour = colourOf(style.fill);
			if (colour) colour[3] *= Number(style.fillOpacity) * Number(style.opacity);

			if (!isText) {
				const xs = corners.map(({ x }) => x);
				const ys = corners.map(({ y }) => y);
				shapes.push({
					made,
					colour,
					back: matrix.inverse(),
					left: Math.min(...xs),
					right: Math.max(...xs),
					top: Math.min(...ys),
					bottom: Math.max(...ys),
				});
				continue;
			}
			if (!colour) continue;
			const x = (corners[0].x + corners[3].x) / 2;
			const y = (corners[0].y + corners[3].y) / 2;
			let behind = paper;
			for (const shape of shapes) {
				if (x < shape.left || x > shape.right || y < shape.top || y > shape.bottom) continue;
				if (shape.colour?.[3] === 0 || !shape.made.isPointInFill(new DOMPoint(x, y).matrixTransform(shape.back))) continue;
				// A gradient or a pattern: nothing is known until a plain colour covers it.
				if (!shape.colour) behind = undefined;
				else if (behind || shape.colour[3] === 1) behind = over(shape.colour, behind ?? paper);
			}
			if (!behind || contrast(over(colour, behind), behind) >= CONTRAST) continue;
			const black = contrast([0, 0, 0], behind) > contrast([255, 255, 255], behind);
			// The attribute stays: `diagramResult.ts` finds an error of PlantUML by it.
			element.style.setProperty('fill', black ? '#000000' : '#ffffff');
			element.style.setProperty('fill-opacity', '1');
			isChanged = true;
		}
		return isChanged ? new XMLSerializer().serializeToString(drawing) : svg;
	} catch {
		return svg;
	} finally {
		copy?.remove();
	}
}
