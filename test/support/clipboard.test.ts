import { expect, it } from 'vitest';
import { copyText } from '../../src/clipboard.ts';

/** Ignores as many texts as `refusals` says, without an error, as Windows does through VS Code. */
function clipboardWith(refusals: number) {
	let held = 'coffee';
	let writes = 0;
	return {
		writeText: async (text: string) => {
			if (++writes > refusals) held = text;
		},
		readText: async () => held,
	};
}

async function copy(clipboard: Parameters<typeof copyText>[0]) {
	let waited = 0;
	const isCopied = await copyText(clipboard, 'error', async (ms) => void (waited += ms));
	return { isCopied, waited };
}

it('tries again until the clipboard holds the text', async () => {
	const clipboard = clipboardWith(3);
	expect(await copy(clipboard)).toEqual({ isCopied: true, waited: 300 });
	expect(await clipboard.readText()).toBe('error');
});

it('gives up after 2 seconds and says so', async () => {
	expect(await copy(clipboardWith(Infinity))).toEqual({ isCopied: false, waited: 1900 });
});

it('takes an error for a refusal', async () => {
	const fail = () => Promise.reject(new Error('refused'));
	expect((await copy({ writeText: fail, readText: fail })).isCopied).toBe(false);
});
