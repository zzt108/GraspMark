/** `OpenDocument` with the stand-in for VS Code. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SEND_SIGN } from '../../src/doneBox.ts';
import type { MessageToPage } from '../../src/messages.ts';
import { type HostDocument, OpenDocument } from '../../src/openDocument.ts';
import { VsCodeFile } from './vsCodeFile.ts';

const text = (answer: string, letter = ' ') => `${answer}\n\n- [${letter}] done ${SEND_SIGN}\n`;
/** An answer of the disk. */
const later = <T>(answer: T) => new Promise<T>((resolve) => setTimeout(resolve, 300, answer));
const pass = (ms: number) => vi.advanceTimersByTimeAsync(ms);

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

function openedDocument(
	vsCode = new VsCodeFile(text('a')),
	{ disk = vsCode.disk, save = () => vsCode.save() }: Partial<Pick<HostDocument, 'disk' | 'save'>> = {},
) {
	const onEnd = vi.fn();
	const host = new OpenDocument(
		{
			readText: () => vsCode.text,
			replaceText: (newText) => vsCode.edit(newText),
			isDirty: () => vsCode.isMarked,
			disk,
			save,
			readEngine: () => later('code'),
			readInclude: (path) => later({ file: path, text: 'included' }),
			copyText: () => later(true),
		},
		() => undefined,
		onEnd,
	);
	vsCode.host = {
		textChanged: () => host.textChanged(),
		markChanged: () => host.markChanged(),
		saveStarts: () => host.saveStarts(),
		fileSaved: () => host.fileSaved(),
		fileChanged: () => host.fileChanged(),
	};
	const addPage = () => {
		const sent: MessageToPage[] = [];
		const page = host.addPage((message) => sent.push(message));
		page.receive({ type: 'initialized' });
		return { ...page, sent };
	};
	return { vsCode, onEnd, addPage };
}

/** An unsaved document. VS Code begins to save it by itself while our code looks at the file for the button. */
async function pressedDuringSave(button: 'send' | 'save') {
	const vsCode = new VsCodeFile(text('a'));
	let savesItself = false;
	let isSlow = false;
	let savesAsked = 0;
	const { addPage } = openedDocument(vsCode, {
		disk: {
			...vsCode.disk,
			read: async () => {
				if (isSlow) await new Promise((resolve) => setTimeout(resolve, 300));
				isSlow = savesItself;
				if (savesItself) void vsCode.save();
				savesItself = false;
				return vsCode.disk.read();
			},
		},
		save: () => {
			savesAsked++;
			return vsCode.save();
		},
	});
	const page = addPage();
	await pass(1000);
	vsCode.change(text('ab'));
	await pass(1000);
	savesItself = true;
	page.receive(button === 'send' ? { type: 'send', edit: 0, outside: 1 } : { type: 'save' });
	await pass(100);
	expect(savesAsked, 'our save waits').toBe(0);
	return { vsCode, sent: page.sent, savesAsked: () => savesAsked };
}

describe('a save of ours while the handler of another save runs', () => {
	it.each([
		['does not save', 'send', 0],
		['saves', 'save', 1],
	] as const)('%s what was typed meanwhile, for "%s"', async (_what, button, saves) => {
		const { vsCode, savesAsked } = await pressedDuringSave(button);
		vsCode.change(vsCode.text.replace('ab', 'abc'));
		await pass(3000);
		expect(savesAsked()).toBe(saves);
	});

	it.each(['send', 'save'] as const)('waits for it, so VS Code does not refuse, for "%s"', async (button) => {
		const { vsCode, sent, savesAsked } = await pressedDuringSave(button);
		await pass(3000);
		expect(savesAsked()).toBe(1);
		expect(sent).not.toContainEqual(expect.objectContaining({ reason: 'refused' }));
		expect(vsCode.file.text).toBe(text('ab', button === 'send' ? 'x' : ' '));
	});
});

describe('a page that is closed', () => {
	it('is not told the end of its "Send"', async () => {
		const { addPage } = openedDocument();
		const [closed, open] = [addPage(), addPage()];
		await pass(1000);
		for (const page of [closed, open]) page.receive({ type: 'send', edit: 0, outside: 0 });
		closed.close();
		await pass(3000);
		const ends = ({ sent }: typeof open) => sent.filter(({ type }) => type === 'sendEnded').length;
		expect([ends(closed), ends(open)]).toEqual([0, 1]);
	});

	it('gets no answer about a diagram that was ready only later', async () => {
		const { addPage } = openedDocument();
		const [closed, open] = [addPage(), addPage()];
		await pass(1000);
		for (const page of [closed, open]) {
			page.receive({ type: 'needEngine', part: 'emoji' });
			page.receive({ type: 'readInclude', id: 7, path: 'a.puml' });
			page.receive({ type: 'copy', id: 8, text: 'error' });
		}
		closed.close();
		await pass(1000);
		const answers = ({ sent }: typeof open) => sent.filter(({ type }) => ['engine', 'include', 'copied'].includes(type));
		expect(answers(closed)).toEqual([]);
		expect(answers(open)).toEqual([
			{ type: 'engine', part: 'emoji', code: 'code' },
			{ type: 'include', id: 7, file: 'a.puml', text: 'included' },
			{ type: 'copied', id: 8, isCopied: true },
		]);
	});

	it('ends the document, but only when it is the last one', async () => {
		const { addPage, onEnd } = openedDocument();
		const [first, last] = [addPage(), addPage()];
		await pass(1000);
		first.close();
		await pass(1000);
		expect(onEnd).not.toHaveBeenCalled();
		last.close();
		await pass(1000);
		expect(onEnd).toHaveBeenCalledOnce();
	});
});

it('looks for new text at once after VS Code has refused a "Save", not only after 2 seconds', async () => {
	const { vsCode, addPage } = openedDocument();
	const page = addPage();
	await pass(1000);
	vsCode.change(text('ab'));
	const refusesSave = vi.fn(() => true);
	vsCode.refusesSave = refusesSave;
	page.receive({ type: 'save' });
	await pass(500);
	expect(refusesSave).toHaveBeenCalledOnce();
	vsCode.writeOnDisk(`new\n${text('a')}`);
	await pass(1000);
	expect(vsCode.text).toBe(`new\n${text('ab')}`);
});
