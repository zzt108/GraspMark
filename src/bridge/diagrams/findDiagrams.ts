/** Finds the diagrams in a Markdown text. Pure. */
import { GFM, parser } from '@lezer/markdown';
import { withPlainLineEnds } from '../../headings';

export interface Diagram {
	/** The word behind the fence, in small letters. */
	language: string;
	/** What stands between the fences, with `\n` as its line end. */
	source: string;
	/** The line of the file where the source begins, counted from 1. */
	line: number;
}

const markdown = parser.configure([GFM]);

/**
 * The closed code blocks that name one of these languages. As in the formatted view, a block in a list, a quote, HTML
 * or a longer fence does not count: the view does not draw it.
 */
export function findDiagrams(text: string, languages: string[]): Diagram[] {
	const plain = withPlainLineEnds(text.replace(/^\uFEFF/, ''));
	return markdown.parse(plain).topNode.getChildren('FencedCode').flatMap((node) => {
		const info = node.getChild('CodeInfo');
		if (!info || node.getChildren('CodeMark').length < 2) return [];
		const [language] = plain.slice(info.from, info.to).toLowerCase().split(/\s/);
		if (!languages.includes(language)) return [];
		const source = plain.slice(node.from, node.to).split('\n').slice(1, -1).join('\n');
		return [{ language, source, line: plain.slice(0, node.from).split('\n').length + 1 }];
	});
}
