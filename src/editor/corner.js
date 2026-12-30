/**
 * The buttons that float over the text in the lower right corner while the toolbar is hidden. Their row
 * is a child of the editor between the text and the bar below it, so it is always just above the bar.
 */
import { EditorView, ViewPlugin } from '@codemirror/view';
import { button, icon } from './toolbar.js';

/** A line, and below it an arrow that points down. */
const SHOW_ICON = 'M3 3.5h10M4.5 7.5L8 11l3.5-3.5';

const corner = (showToolbar, jumps, sendButton) =>
	ViewPlugin.define(
		(view) => {
			const dom = document.createElement('div');
			dom.className = 'graspmark-corner';
			const show = button('Show toolbar', showToolbar);
			show.append(icon(SHOW_ICON));
			dom.append(jumps, sendButton, show);
			view.scrollDOM.after(dom);

			/** The corner is that of the text, without the scroll bars. */
			const place = () =>
				view.requestMeasure({
					key: dom,
					read: ({ scrollDOM }) => [
						scrollDOM.offsetWidth - scrollDOM.clientWidth,
						scrollDOM.offsetHeight - scrollDOM.clientHeight,
					],
					write([width, height]) {
						dom.style.marginRight = `${width}px`;
						dom.style.marginBottom = `${height}px`;
					},
				});
			place();
			return {
				dom,
				update(update) {
					if (update.geometryChanged) place();
				},
				destroy: () => dom.remove(),
			};
		},
		{
			// The editor scrolls so that the line of the cursor is not under the buttons.
			provide: (plugin) =>
				EditorView.coveredMargins.of((view) => {
					const dom = view.plugin(plugin)?.dom;
					if (!dom) return null;
					// The row itself has no height. "Show toolbar" is always there, "Send" is not.
					return { bottom: dom.lastElementChild.getBoundingClientRect().top, elt: dom };
				}),
		},
	);

/** `showToolbar` is called by the button "Show toolbar"; `jumps` are those of `jumps.js`, `sendButton` that of `sendBar.js`. */
export const floatingCorner = (showToolbar, jumps, sendButton) => [
	corner(showToolbar, jumps, sendButton),
	// Gives the end of the text its room.
	EditorView.editorAttributes.of({ class: 'graspmark-with-corner' }),
];
