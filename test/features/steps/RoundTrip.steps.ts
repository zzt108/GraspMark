import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { expect, vi } from 'vitest';
import { closeBrowser, openEditorPage } from '../../browser/editorPage';
import { registerAllScenarios } from '../../support/allScenarios';
import { builtPageHtml } from '../../support/builtPage';
import { readObservations } from '../../support/observed';
import { ROOT } from '../../support/paths';
import { exactText, type LineEndings, pageTextOf, roundTripCases, sampleBytes } from '../../support/samples';

const feature = await loadFeature('features/RoundTrip.feature');

// One step opens a page for every document, which takes a few seconds under load.
vi.setConfig({ testTimeout: 30_000 });

const TYPED = 'x';

let sample: { name: string; lineEndings: LineEndings };
let saved: string;
let documents: number;
let changedDocuments: string[];

/** As the host would send it: no byte order mark, line ends as `\n`. */
const asPageText = (text: string) => text.replace(/^\uFEFF/, '').replace(/\r\n|\r/g, '\n');

describeFeature(feature, ({ Rule, defineSteps, AfterAllScenarios }) => {
	AfterAllScenarios(closeBrowser);

	defineSteps(({ Given, When, Then, And }) => {
		Given('the sample {string} with {string} line endings', (_ctx, name: string, lineEndings: LineEndings) => {
			sample = { name, lineEndings };
		});
		When('a letter is typed at its end in the formatted view and saved', () => {
			const { roundTrips, textsWhenOpened } = readObservations();
			const { key } = roundTripCases().find(
				({ name, lineEndings }) => name === sample.name && lineEndings === sample.lineEndings,
			)!;
			const observed = roundTrips[key]!;
			expect(observed, `observation of ${key}`).toBeDefined();
			expect(textsWhenOpened[sample.name], `${key}: texts the host sends to the page`).toEqual([
				pageTextOf(sample.name),
			]);
			expect(observed.postedText, `${key}: what the page posted`).toBe(pageTextOf(sample.name) + TYPED);
			expect(observed.documentChanged, `${key}: the document changed`).toBe(true);
			saved = exactText(Buffer.from(observed.bytesAfterSaving, 'base64'));
		});
		Then("the file holds the sample's bytes and that letter", () => {
			expect(saved, sample.name).toBe(exactText(sampleBytes(sample.name, sample.lineEndings)) + TYPED);
		});

		When('every Markdown file under {string} goes into the formatted view', async (_ctx, folder: string) => {
			const files = readdirSync(join(ROOT, folder), { recursive: true, withFileTypes: true })
				.filter((entry) => entry.isFile() && entry.name.endsWith('.md'))
				.map((entry) => join(entry.parentPath, entry.name));
			documents = files.length;
			changedDocuments = [];
			const check = async (file: string) => {
				const text = asPageText(readFileSync(file, 'utf8'));
				const page = await openEditorPage(builtPageHtml());
				await page.receive(text);
				// The very end of the document, behind its last line end.
				await page.press('Control+End');
				await page.type(TYPED);
				if ((await page.editorText()) !== text + TYPED) changedDocuments.push(relative(ROOT, file));
				await page.close();
			};
			// A few at a time: the documents become more with every feature.
			const waiting = [...files];
			const work = async () => {
				for (let file = waiting.shift(); file; file = waiting.shift()) await check(file);
			};
			await Promise.all(Array.from({ length: 4 }, work));
		});
		Then('at least {number} documents went through it', (_ctx, count: number) => {
			expect(documents).toBeGreaterThanOrEqual(count);
		});
		And('every one came out with only a letter typed at its end', () => {
			expect(changedDocuments).toEqual([]);
		});
	});

	registerAllScenarios(feature, Rule);
});
