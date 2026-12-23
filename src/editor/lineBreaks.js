import {
	HtmlDataProcessor,
	Markdown,
	MarkdownGfmMdToHtml,
	MarkdownGfmMdToHtmlDefaultPlugins,
	Plugin,
} from 'ckeditor5';
import { visit } from 'unist-util-visit';
import { WRAP_ATTRIBUTE, writeMarkdown } from './markdownWriter.js';

/** Does what `remark-breaks` does, turns line wraps into breaks, and marks them as wraps. */
function breaksWithMarkedWraps() {
	const turnWrapsIntoBreaks = MarkdownGfmMdToHtmlDefaultPlugins.remarkBreaks.call(this);
	return (tree) => {
		const hardBreaks = new Set();
		visit(tree, 'break', (node) => {
			hardBreaks.add(node);
		});
		turnWrapsIntoBreaks(tree);
		visit(tree, 'break', (node) => {
			if (!hardBreaks.has(node)) node.data = { hProperties: { [WRAP_ATTRIBUTE]: '1' } };
		});
	};
}

/** Turns Markdown into the editor's view and back, like the one of CKEditor's `Markdown` plugin. */
class MarkdownDataProcessor {
	constructor(viewDocument) {
		this.html = new HtmlDataProcessor(viewDocument);
		this.reader = new MarkdownGfmMdToHtml({
			// The new step takes the place of the old one in the chain.
			plugins: { ...MarkdownGfmMdToHtmlDefaultPlugins, remarkBreaks: breaksWithMarkedWraps },
		});
	}

	toView(markdown) {
		return this.html.toView(this.reader.parse(markdown));
	}

	toData(viewFragment) {
		return writeMarkdown(this.html.toData(viewFragment));
	}

	registerRawContentMatcher(pattern) {
		this.html.registerRawContentMatcher(pattern);
	}

	useFillerType() {
		// CKEditor calls it; for Markdown it has no effect.
	}
}

/**
 * Keeps line wraps and hard line breaks apart. A hard break is CKEditor's `softBreak`, a wrap is a
 * `lineWrap`. An attribute on `softBreak` would not do: CKEditor removes it at the next keystroke.
 */
export class KeepLineBreaks extends Plugin {
	static get pluginName() {
		return 'KeepLineBreaks';
	}

	static get requires() {
		return [Markdown];
	}

	constructor(editor) {
		super(editor);
		// `Markdown` is created before this plugin and has set its own.
		editor.data.processor = new MarkdownDataProcessor(editor.data.viewDocument);
	}

	init() {
		const { model, conversion } = this.editor;

		model.schema.register('lineWrap', { inheritAllFrom: 'softBreak' });
		conversion.for('upcast').elementToElement({
			view: { name: 'br', attributes: { [WRAP_ATTRIBUTE]: true } },
			model: 'lineWrap',
			converterPriority: 'high',
		});
		conversion.for('downcast').elementToElement({
			model: 'lineWrap',
			view: (_element, { writer }) => writer.createEmptyElement('br', { [WRAP_ATTRIBUTE]: '1' }),
		});

		model.document.registerPostFixer((writer) => this.replaceWrapsInCodeBlocks(writer));
	}

	/** CKEditor's code blocks know only `softBreak` as the end of a line. Returns whether it changed something. */
	replaceWrapsInCodeBlocks(writer) {
		const { model } = this.editor;
		const wraps = model.document.differ
			.getChanges()
			.filter((change) => change.type === 'insert')
			.flatMap(({ position, length }) => [
				...writer.createRange(position, position.getShiftedBy(length)).getItems(),
			])
			.filter((item) => item.is('element', 'lineWrap') && item.parent.is('element', 'codeBlock'));
		for (const wrap of wraps) writer.rename(wrap, 'softBreak');
		return wraps.length > 0;
	}
}
