// The save of a pause that waits, for example behind the edits of the document, and the user ticks the box again meanwhile.
import { describe, expect, it } from 'vitest';
import { SEND_SIGN } from '../../src/doneBox';
import { Pause } from '../../src/sending';

describe('a pause whose save waits', () => {
	const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

	it('does not save when the box is ticked again before the save writes', async () => {
		let goOn = () => undefined as void;
		let saved = false;
		const pause = new Pause(
			{
				joinFile: async () => `- [x] a ${SEND_SIGN}`,
				save: async (isWanted) => {
					await new Promise<void>((resolve) => (goOn = resolve));
					saved = isWanted();
				},
			},
			() => undefined,
		);
		pause.begins();
		await settle();
		pause.ends();
		goOn();
		await settle();
		expect(saved).toBe(false);
	});
});
