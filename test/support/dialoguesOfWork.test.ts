import { describe, expect, it } from 'vitest';
import { type Dialogue, dialoguesOfWork } from '../../src/bridge/dialogue.ts';

/** Only the facts that the search reads. */
const dialogueOf = (work: string, pr?: number) => ({ dialogue: { work, pr } as Dialogue });

describe('The question files of a work', () => {
	const ofName = dialogueOf('Guided tests');
	const ofPr = dialogueOf('Test guide', 25);
	const other = dialogueOf('Icons', 24);

	// The disk gives them in an order that depends on the path of the project, so an example with files cannot choose it.
	it.each([
		['last', [ofName, other, ofPr]],
		['first', [ofPr, other, ofName]],
	])('begin with the one of the pull request, also when it comes %s', (_place, given) => {
		expect(dialoguesOfWork(given, { names: ['guided tests'], pr: 25 })).toEqual([ofPr, ofName]);
	});
});
