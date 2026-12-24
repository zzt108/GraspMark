import { GFM, parser } from '@lezer/markdown';

const markdown = parser.configure(GFM);
const BLOCKS = /^(Blockquote|ListItem|Paragraph|Task|FencedCode|CodeBlock|HTMLBlock|CommentBlock|HorizontalRule|Table|ATXHeading\d|SetextHeading\d)$/;

/** For each line the blocks that hold it, outermost first: its kind and its list and quote level. */
export function blocksOfLines(text: string): string[] {
	const tree = markdown.parse(text);
	let end = -1;
	return text.split('\n').map((line) => {
		end += line.length + 1;
		const names: string[] = [];
		const behind = end - (line.length - line.trimEnd().length);
		for (let node: ReturnType<typeof tree.resolveInner> | null = tree.resolveInner(behind, -1); node; node = node.parent) {
			if (BLOCKS.test(node.name)) names.unshift(node.name);
		}
		return names.join('>');
	});
}
