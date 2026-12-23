import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { expect, type TestContext } from 'vitest';
import { closeBrowser, type EditorPage, openEditorPage } from '../../browser/editorPage';
import { registerAllScenarios } from '../../support/allScenarios';
import { expectOrKnownFailure } from '../../support/knownFailures';
import { readObservations } from '../../support/observed';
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
let writtenBack: string | undefined;

describeFeature(feature, ({ Rule, defineSteps, AfterEachScenario, AfterAllScenarios }) => {
	AfterEachScenario(async () => {
		await page?.close();
		page = undefined;
		// A failed step must not leave the result of its sample to the next one.
		writtenBack = undefined;
	});
	AfterAllScenarios(closeBrowser);

	defineSteps(({ Given, When, Then }) => {
		Given('the sample {string}', (_ctx, name: string) => {
			sample = name;
		});
		When('the formatted view writes it back', async () => {
			const { pageHtml, roundTrips, textsWhenOpened } = readObservations();
			const observed = roundTrips[sample]!;
			expect(observed, `observation of ${sample}`).toBeDefined();
			expect(textsWhenOpened[sample], `${sample}: texts the host sends to the page`).toEqual([
				pageTextOf(sample),
			]);

			page = await openEditorPage(pageHtml);
			await page.receive(pageTextOf(sample));
			// VS Code was given the text collected before, so its result counts only for the same text.
			expect(await page.editorText(), `${sample}: the editor's text`).toBe(observed.postedText);
			await page.type('x');
			const posted = (await page.postedMessages()).at(-1);
			expect(posted, `${sample}: the page posts what the editor holds`).toEqual({
				type: 'webviewChanged',
				text: await page.editorText(),
				edit: 1,
			});

			expect(observed.documentChanged, `${sample}: the document changed`).toBe(true);
			const saved = exactText(Buffer.from(observed.bytesAfterSaving, 'base64'));
			expect(saved, sample).not.toContain(PLACEHOLDER);
			writtenBack = saved;
		});
		Then('the file has the same bytes as the sample', (ctx: TestContext) => {
			expectOrKnownFailure(ruleIdOf(ctx), sample, writtenBack!, exactText(sampleBytes(sample, 'LF')));
		});
	});

	registerAllScenarios(feature, Rule);
});
