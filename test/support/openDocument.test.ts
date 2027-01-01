/** `OpenDocument` with the stand-in for VS Code. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SEND_SIGN } from '../../src/doneBox.ts';
import type { MessageToPage } from '../../src/messages.ts';
import { type HostDocument, OpenDocument } from '../../src/openDocument.ts';
import { PAUSED, WAITING_FOR_YOU } from '../../src/stateLine.ts';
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
	return { vsCode, host, onEnd, addPage };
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

describe('unsaved changes, as Claude asks for them', () => {
	it('are there while the text is not in the file', async () => {
		const { vsCode, host, addPage } = openedDocument();
		addPage();
		await pass(1000);
		expect(host.hasUnsaved).toBe(false);
		vsCode.change(text('ab'));
		expect(host.hasUnsaved).toBe(true);
		await vsCode.save();
		await pass(1000);
		expect(host.hasUnsaved).toBe(false);
	});

	it('are there while an edit of the page waits for VS Code', async () => {
		const vsCode = new VsCodeFile(text('a'));
		let goOn: () => void = () => undefined;
		vi.spyOn(vsCode, 'edit').mockImplementation(async (newText) => {
			await new Promise<void>((resolve) => (goOn = resolve));
			vsCode.change(newText);
			return true;
		});
		const { host, addPage } = openedDocument(vsCode);
		const page = addPage();
		await pass(1000);
		page.receive({ type: 'webviewChanged', text: text('ab'), edit: 1, outside: 0 });
		expect(vsCode.text, 'VS Code has not got the letter').toBe(text('a'));
		expect(host.hasUnsaved).toBe(true);
		goOn();
		await pass(0);
		await vsCode.save();
		await pass(1000);
		expect(host.hasUnsaved).toBe(false);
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

describe('a done box that is emptied after sending', () => {
	const PAUSE = expect.objectContaining({ type: 'saveState', reason: 'pause' });
	const lastState = (sent: MessageToPage[]) => sent.filter(({ type }) => type === 'saveState').at(-1);

	/** Sent before, and open in one view. `edit` is what the user does there. */
	async function sentDocument(vsCode: VsCodeFile, saveOnOpening = true) {
		const opened = openedDocument(vsCode);
		const page = opened.addPage();
		let edits = 0;
		await pass(1000);
		if (saveOnOpening) expect(vsCode.file.text).toBe(vsCode.text);
		return { ...opened, page, edit: (newText: string, outside = 0) => page.receive({ type: 'webviewChanged', text: newText, edit: ++edits, outside }) };
	}

	it.each([1000, 3000])('is empty in the file also when the save of "Send" takes %i ms', async (writingTakes) => {
		let isSlow = false;
		const vsCode = new VsCodeFile(text('a'), text('a'), {
			step: async (run, what) => {
				if (what === 'write' && isSlow) await new Promise((resolve) => setTimeout(resolve, writingTakes));
				return run();
			},
			reading: async (run) => run(),
		});
		const { page, edit } = await sentDocument(vsCode);
		isSlow = true;
		page.receive({ type: 'send', edit: 0, outside: 0 });
		await pass(500);
		expect([vsCode.text, vsCode.file.text]).toEqual([text('a', 'x'), text('a')]);
		edit(text('ab'), 1);
		await pass(100);
		expect([vsCode.text, vsCode.file.text]).toEqual([text('ab'), text('a')]);
		isSlow = false;
		await pass(6000);
		expect(vsCode.file.text).toBe(text('ab'));
		expect(page.sent).not.toContainEqual(PAUSE);
	});

	it('is saved once when VS Code begins a save at the same moment', async () => {
		const vsCode = new VsCodeFile(text('a', 'x'));
		const written = vi.fn();
		vsCode.onWrite = written;
		const { page, edit } = await sentDocument(vsCode);
		edit(text('a'));
		await pass(0);
		void vsCode.save();
		await pass(3000);
		expect(vsCode.file.text).toBe(text('a'));
		expect(written).toHaveBeenCalledOnce();
		expect(page.sent).not.toContainEqual(PAUSE);
	});

	it('is saved once together with the first line, which the next "Send" gives back', async () => {
		const read = '> ✅ **ANSWERS READ.** Claude works on them.\n\n';
		const vsCode = new VsCodeFile(read + text('a', 'x'));
		const written = vi.fn();
		vsCode.onWrite = written;
		const { page, edit } = await sentDocument(vsCode);
		edit(`${PAUSED}\n\n${text('ab')}`);
		await pass(3000);
		expect(vsCode.file.text).toBe(`${PAUSED}\n\n${text('ab')}`);
		expect(written).toHaveBeenCalledOnce();
		page.receive({ type: 'send', edit: 1, outside: 0 });
		await pass(3000);
		expect(vsCode.file.text).toBe(read + text('ab', 'x'));
		expect(written).toHaveBeenCalledTimes(2);
	});

	it('can be sent from a window that was opened during the pause', async () => {
		const vsCode = new VsCodeFile(`${PAUSED}\n\n${text('a')}`);
		const { page } = await sentDocument(vsCode);
		page.receive({ type: 'send', edit: 0, outside: 0 });
		await pass(3000);
		expect(vsCode.file.text).toBe(`${WAITING_FOR_YOU}\n\n${text('a', 'x')}`);
	});

	it('is noticed when another program empties the file for a moment and writes it again', async () => {
		const vsCode = new VsCodeFile(text('a', 'x'));
		const { edit } = await sentDocument(vsCode);
		vsCode.file = { text: '', time: vsCode.file.time + 1 };
		edit(text('a'));
		await pass(300);
		vsCode.writeOnDisk(text('read\na', 'x'));
		await pass(5000);
		expect(vsCode.file.text).toBe(text('read\na'));
	});

	it('is not saved while the user has to ask for "Merge"', async () => {
		// Unsaved before the view was opened.
		const vsCode = new VsCodeFile(text('a', 'x'), text('mine', 'x'));
		const { page, edit } = await sentDocument(vsCode, false);
		vsCode.writeOnDisk(text('other', 'x'));
		await pass(2000);
		expect(lastState(page.sent)).toMatchObject({ reason: 'other text' });
		edit(text('mine'));
		await pass(5000);
		expect(vsCode.file.text).toBe(text('other', 'x'));
		expect(lastState(page.sent)).toMatchObject({ reason: 'other text' });
	});

	it('counts as unsaved after a refusal, whatever the mark of VS Code says', async () => {
		const vsCode = new VsCodeFile(text('a', 'x'));
		const { host, edit } = await sentDocument(vsCode);
		vsCode.refusesSave = () => true;
		edit(text('a'));
		await pass(3000);
		vsCode.isMarked = false;
		expect(host.hasUnsaved).toBe(true);
	});

	it('is saved although the last view was closed at once', async () => {
		const vsCode = new VsCodeFile(text('a', 'x'));
		const { page, edit } = await sentDocument(vsCode);
		edit(text('a'));
		page.close();
		await pass(3000);
		expect(vsCode.file.text).toBe(text('a'));
	});

	it('is saved by the button "Save" after a refusal, also when the file has new text by then', async () => {
		const vsCode = new VsCodeFile(text('a', 'x'));
		const { page, edit } = await sentDocument(vsCode);
		vsCode.refusesSave = () => true;
		edit(text('a'));
		await pass(3000);
		expect(lastState(page.sent)).toEqual({ type: 'saveState', saved: false, reason: 'pause' });
		vsCode.refusesSave = () => false;
		// Nobody tells our code of it.
		vsCode.file = { text: text('read\na', 'x'), time: vsCode.file.time + 1 };
		page.receive({ type: 'save' });
		await pass(3000);
		expect(vsCode.file.text).toBe(text('read\na'));
		expect(lastState(page.sent)).toEqual({ type: 'saveState', saved: false, reason: undefined });
	});

	it('is not saved when another editor has emptied it', async () => {
		const vsCode = new VsCodeFile(text('a', 'x'));
		await sentDocument(vsCode);
		vsCode.change(text('a'));
		await pass(3000);
		expect(vsCode.file.text).toBe(text('a', 'x'));
	});
});
