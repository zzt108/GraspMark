/** The text size of the page: the theme that sets it. The host owns the size. */
import { EditorView } from '@codemirror/view';

/** The size at which a diagram has its natural size. */
const NATURAL = 14;

let size;
/** One theme for each size: CodeMirror keeps the rules of every theme that it has seen. */
const themes = new Map();

/** The size against the one at which drawings have their natural size; nothing before the host has told a size. */
export const textScale = () => size && size / NATURAL;

/** A changed theme makes CodeMirror measure all lines again, also in a text that is shorter than the window. */
export function textSizeTheme(px) {
	size = px;
	if (!themes.has(px)) {
		themes.set(px, EditorView.theme({ '.cm-content': { fontSize: `${px}px`, '--graspmark-scale': String(textScale()) } }));
	}
	return themes.get(px);
}

/** A width that grows with the text, so that the browser resizes a drawing without a redraw. */
export const widthInText = (width) => `calc(var(--graspmark-scale, 1) * ${width}px)`;
