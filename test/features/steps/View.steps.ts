import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { expect } from 'vitest';
import type { ChangedOutside, OpenedAndClosed } from '../../probe/observations';
import { registerAllScenarios } from '../../support/allScenarios';
import { expectOrKnownFailure } from '../../support/knownFailures';
import { readObservations } from '../../support/observed';

const feature = await loadFeature('features/View.feature');

let fileName: string;
let opened: OpenedAndClosed;
let changed: ChangedOutside;

describeFeature(feature, ({ Rule, defineSteps }) => {
	defineSteps(({ Given, When, Then, And }) => {
		Given('the sample {string} with {string} line endings', (_ctx, sample: string, eol: string) => {
			fileName = `${sample}-${eol}.md`;
		});
		When('it is opened in the formatted view', () => {
			opened = readObservations().openedAndClosed[fileName]!;
			expect(opened, `observation of ${fileName}`).toBeDefined();
		});
		Then('the tab of the formatted view is open', () => {
			expect(opened.formattedViewOpen).toBe(true);
		});
		And('the page has reported ready', () => {
			expect(opened.pageReady).toBe(true);
		});

		Given('a document with the line {string}, open in the formatted view', (_ctx, line: string) => {
			changed = readObservations().changedOutside!;
			expect(changed.textsWhenOpened).toEqual([`${line}\n`]);
		});
		When('the line {string} is added to the document without saving', (_ctx, line: string) => {
			expect(changed.documentText).toBe(`${changed.textsWhenOpened[0]}${line}\n`);
		});
		Then('the page receives the new text within one second', () => {
			expectOrKnownFailure(
				'View.OutsideChangeShown',
				'a line is added without saving',
				changed.textsAfterChange.at(-1) ?? 'no message',
				changed.documentText,
			);
		});
	});

	registerAllScenarios(feature, Rule);
});
