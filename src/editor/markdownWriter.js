/**
 * Writes the HTML of the editor as Markdown.
 *
 * The chain of packages follows CKEditor's own writer, the class `MarkdownGfmHtmlToMd` of
 * `@ckeditor/ckeditor5-markdown-gfm` 49.3.2:
 * Copyright (c) 2003-2026, CKSource Holding sp. z o.o. All rights reserved.
 * Licensed under the GNU General Public License, version 2 or later.
 *
 * It differs in three points: italics are marked with `*`, because `_` does not work inside a word; a line
 * wrap and a hard line break are written differently; front matter stays closed. After an upgrade of CKEditor, compare this
 * file with its writer and use the package versions that it uses.
 */
import { trustedHtml } from 'ckeditor5';
import { fromDom } from 'hast-util-from-dom';
import { defaultHandlers } from 'mdast-util-to-markdown';
import rehypeRemark from 'rehype-remark';
import remarkGfm from 'remark-gfm';
import remarkStringify from 'remark-stringify';
import { unified } from 'unified';
import { visit } from 'unist-util-visit';

/** The attribute of a `<br>` that stands for a line wrap in the file. Any other `<br>` is a hard break. */
export const WRAP_ATTRIBUTE = 'data-wrap';

/** Lets the browser parse the HTML; the string passes through the editor's Trusted Types policy. */
function parseWithBrowser() {
	this.parser = (html) => {
		const template = document.createElement('template');
		template.innerHTML = trustedHtml(html);
		return fromDom(template.content);
	};
}

/** Makes the checkbox and the text of a task direct children of its list item, as Markdown needs them. */
function removeTaskLabels() {
	return (tree) =>
		visit(tree, 'element', (node, index, parent) => {
			if (node.tagName === 'label' && parent.tagName === 'li') {
				parent.children.splice(index, 1, ...node.children);
			}
		});
}

/**
 * Underlines a level 2 heading of several lines with exactly `---`. The editor takes front matter for such
 * a heading, and a longer line would not close it.
 */
function writeHeading(node, ...rest) {
	const text = defaultHandlers.heading(node, ...rest);
	return node.depth === 2 ? text.replace(/\n-+$/, '\n---') : text;
}

const processor = unified()
	.use(parseWithBrowser)
	.use(removeTaskLabels)
	.use(rehypeRemark, {
		// `dataWrap` is the name of the attribute in the parsed tree.
		handlers: { br: (_state, node) => ({ type: 'break', isWrap: 'dataWrap' in node.properties }) },
	})
	.use(remarkGfm, { singleTilde: true })
	.use(remarkStringify, {
		resourceLink: true,
		emphasis: '*',
		rule: '-',
		handlers: { break: (node) => (node.isWrap ? '\n' : '  \n'), heading: writeHeading },
		unsafe: [{ character: '<' }],
	});

export function writeMarkdown(html) {
	return processor.processSync(html).toString().trim();
}
