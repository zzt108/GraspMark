import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { expect, type TestContext } from 'vitest';
import { closeBrowser, type EditorPage, openEditorPage } from '../../browser/editorPage';
import { registerAllScenarios } from '../../support/allScenarios';
import { expectOrKnownFailure } from '../../support/knownFailures';
import { readObservations } from '../../support/observed';
import { readEditorTexts } from '../../support/records';
import { exactText, pageTextOf, PLACEHOLDER, sampleBytes } from '../../support/samples';

const feature = await loadFeature('features/RoundTrip.feature');

/** The rule that the running step belongs to; both rules use the same steps. */
function ruleIdOf(ctx: TestContext): string {
	for (let suite = ctx.task.suite; suite; suite = suite.suite) {
		const rule = feature.rules.find(({ name }) => suite!.name === `Rule: ${name}`);
		if (rule) return rule.name;
	}
	throw new Error('The step is not inside a rule.');
}

let sample: string;
let page: EditorPage | undefined;
let writtenBack: string;

describeFeature(feature, ({ Rule, defineSteps, AfterEachScenario, AfterAllScenarios }) => {
	AfterEachScenario(async () => {
		await page?.close();
		page = undefined;
	});
	AfterAllScenarios(closeBrowser);

	defineSteps(({ Given, When, Then }) => {
		Given('the sample {string}', (_ctx, name: string) => {
			sample = name;
		});
		When('the formatted view writes it back', async () => {
			page = await openEditorPage();
			await page.receive(pageTextOf(sample));
			// VS Code was given the recorded text, so its result counts only for the same text.
			expect(await page.editorText(), 'the text of editor-text.json').toBe(
				readEditorTexts()[sample],
			);

			const observed = readObservations().roundTrips[sample]!;
			expect(observed, `observation of ${sample}`).toBeDefined();
			expect(observed.documentChanged, 'the document changed').toBe(true);
			writtenBack = exactText(Buffer.from(observed.bytesAfterSaving, 'base64'));
			expect(writtenBack).not.toContain(PLACEHOLDER);
		});
		Then('the file has the same bytes as the sample', (ctx: TestContext) => {
			expectOrKnownFailure(ruleIdOf(ctx), sample, writtenBack, exactText(sampleBytes(sample, 'LF')));
		});
	});

	registerAllScenarios(feature, Rule);
});
