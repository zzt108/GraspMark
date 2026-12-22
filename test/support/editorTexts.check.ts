import { expect, it } from 'vitest';
import { isRecording, readCurrentEditorTexts, readRecordedEditorTexts } from './records';

/**
 * Separate from the round trip rules, which judge the files: the editor may write another text that
 * ends in the same file. After a wanted change, look at the rules first and then record.
 */
it('the editor gives back the recorded text of every sample', () => {
	const recorded = isRecording ? readCurrentEditorTexts() : readRecordedEditorTexts();
	expect(readCurrentEditorTexts()).toEqual(recorded);
});
