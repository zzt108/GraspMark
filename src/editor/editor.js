/** The editor of the formatted view. `scripts/buildEditor.ts` builds it into `dist/`. */
import {
	Alignment,
	Autoformat,
	AutoImage,
	AutoLink,
	BlockQuote,
	Bold,
	ClassicEditor,
	Clipboard,
	Code,
	CodeBlock,
	Essentials,
	Heading,
	HorizontalLine,
	Image,
	ImageCaption,
	ImageInsert,
	ImageResize,
	ImageStyle,
	ImageToolbar,
	Indent,
	Italic,
	Link,
	List,
	ListProperties,
	Markdown,
	Paragraph,
	PasteFromOffice,
	SourceEditing,
	Strikethrough,
	Subscript,
	Superscript,
	Table,
	TableToolbar,
	TodoList,
	Underline,
} from 'ckeditor5';
import { KeepLineBreaks } from './lineBreaks.js';
import { Shortcuts } from './shortcuts.js';

// The order counts: our styles replace some of CKEditor's.
import 'ckeditor5/ckeditor5.css';
import './styles.css';

class MarkdownEditor extends ClassicEditor {}

MarkdownEditor.builtinPlugins = [
	Alignment,
	Autoformat,
	AutoImage,
	AutoLink,
	BlockQuote,
	Bold,
	Clipboard,
	Code,
	CodeBlock,
	Essentials,
	Heading,
	HorizontalLine,
	Image,
	ImageCaption,
	ImageInsert,
	ImageResize,
	ImageStyle,
	ImageToolbar,
	Indent,
	Italic,
	Link,
	List,
	ListProperties,
	Markdown,
	Paragraph,
	PasteFromOffice,
	SourceEditing,
	Strikethrough,
	Subscript,
	Superscript,
	Table,
	TableToolbar,
	TodoList,
	Underline,
	KeepLineBreaks,
	Shortcuts,
];

MarkdownEditor.defaultConfig = {
	// The open source licence, GPL 2 or later.
	licenseKey: 'GPL',
	// The licence wants CKEditor's logo to be visible. On the border, its default place, there is no room
	// for it below our full-height editor, and CKEditor hides it. The offset leaves the scroll bar free.
	ui: { poweredBy: { position: 'inside', side: 'right', horizontalOffset: 24 } },
	toolbar: {
		items: [
			'heading',
			'|',
			'bold',
			'italic',
			'underline',
			'strikethrough',
			'code',
			'|',
			'bulletedList',
			'numberedList',
			'todoList',
			'blockQuote',
			'codeBlock',
			'|',
			'link',
			'insertImage',
			'insertTable',
			'horizontalLine',
		],
	},
	image: {
		toolbar: ['imageStyle:side', '|', 'imageTextAlternative'],
	},
	table: {
		contentToolbar: ['tableColumn', 'tableRow', 'mergeTableCells'],
	},
	list: {
		// Markdown has a sign for the start number only.
		properties: { styles: false, startIndex: true, reversed: false },
	},
	heading: {
		options: [
			{ model: 'paragraph', title: 'Paragraph' },
			{ model: 'heading1', view: 'h1', title: 'Heading 1' },
			{ model: 'heading2', view: 'h2', title: 'Heading 2' },
			{ model: 'heading3', view: 'h3', title: 'Heading 3' },
			{ model: 'heading4', view: 'h4', title: 'Heading 4' },
			{ model: 'heading5', view: 'h5', title: 'Heading 5' },
			{ model: 'heading6', view: 'h6', title: 'Heading 6' },
		],
	},
	codeBlock: {
		// The label of a language that is not listed here is lost.
		languages: [
			{ language: '', label: 'Plain text' },
			{ language: 'c', label: 'C' },
			{ language: 'cs', label: 'C#' },
			{ language: 'cpp', label: 'C++' },
			{ language: 'css', label: 'CSS' },
			{ language: 'diff', label: 'Diff' },
			{ language: 'html', label: 'HTML' },
			{ language: 'java', label: 'Java' },
			{ language: 'javascript', label: 'JavaScript' },
			{ language: 'js', label: 'JS' },
			{ language: 'json', label: 'JSON' },
			{ language: 'mermaid', label: 'Mermaid' },
			{ language: 'php', label: 'PHP' },
			{ language: 'plantuml', label: 'PlantUML' },
			{ language: 'python', label: 'Python' },
			{ language: 'ruby', label: 'Ruby' },
			{ language: 'typescript', label: 'TypeScript' },
			{ language: 'xml', label: 'XML' },
		],
	},
};

window.MarkdownEditor = MarkdownEditor;
