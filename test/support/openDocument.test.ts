/** `OpenDocument` with the stand-in for VS Code: a save of ours while VS Code saves by itself. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SEND_SIGN } from '../../src/doneBox.ts';
import type { MessageToPage } from '../../src/messages.ts';
import { OpenDocument } from '../../src/openDocument.ts';
import { VsCodeFile } from './vsCodeFile.ts';

const text = (answer: string, letter = ' ') => `${answer}\n\n- [${letter}] done ${SEND_SIGN}\n`;
const pass = (ms: number) => vi.advanceTimersByTimeAsync(ms);

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

/** An unsaved document. VS Code begins to save it by itself while our code looks at the file for the button. */
async function pressedDuringSave(button: 'send' | 'save') {
	const vsCode = new VsCodeFile(text('a'));
	let savesItself = false;
	let isSlow = false;
	let savesAsked = 0;
	const host = new OpenDocument(
		{
			readText: () => vsCode.text,
			replaceText: (newText) => vsCode.edit(newText),
			isDirty: () => vsCode.isMarked,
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
		},
		() => undefined,
		() => undefined,
	);
	vsCode.host = {
		textChanged: () => host.textChanged(),
		markChanged: () => host.markChanged(),
		saveStarts: () => host.saveStarts(),
		fileSaved: () => host.fileSaved(),
		fileChanged: () => host.fileChanged(),
	};
	const sent: MessageToPage[] = [];
	const page = host.addPage((message) => sent.push(message));
	page.receive({ type: 'initialized' });
	await pass(1000);
	vsCode.change(text('ab'));
	await pass(1000);
	savesItself = true;
	page.receive(button === 'send' ? { type: 'send', edit: 0, outside: 1 } : { type: 'save' });
	await pass(100);
	expect(savesAsked, 'our save waits').toBe(0);
	return { vsCode, sent, savesAsked: () => savesAsked };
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
