import { AstBuilder, GherkinClassicTokenMatcher, Parser } from '@cucumber/gherkin';
import { IdGenerator } from '@cucumber/messages';
import { describe, expect, it } from 'vitest';
import { loadFeatures } from '../catalog/repoFiles';
import { readRecordedEditorTexts } from './records';
import { sampleNames } from './samples';

/** The first cell of every example row in `RoundTrip.feature`, over all rules. */
function roundTripExamples(): string[] {
	const { text } = loadFeatures().find(({ relativePath }) => relativePath === 'RoundTrip.feature')!;
	const parser = new Parser(
		new AstBuilder(IdGenerator.incrementing()),
		new GherkinClassicTokenMatcher(),
	);
	return parser
		.parse(text)
		.feature!.children.flatMap(({ rule }) => rule?.children ?? [])
		.flatMap(({ scenario }) => scenario?.examples ?? [])
		.flatMap(({ tableBody }) => tableBody.map(({ cells }) => cells[0]!.value))
		.sort();
}

describe('the samples in test/samples/roundtrip', () => {
	it('are each an example of exactly one round trip rule', () => {
		expect(roundTripExamples()).toEqual(sampleNames());
	});

	it('each have a recorded text of the editor', () => {
		expect(Object.keys(readRecordedEditorTexts()).sort()).toEqual(sampleNames());
	});
});
