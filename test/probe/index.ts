import * as fs from 'fs';
import * as path from 'path';
import {
	answerEdits,
	changeEachImageFile,
	changeImageFiles,
	coverView,
	listReadableFolders,
	changeOutside,
	changeWhileSaving,
	editInTwoViews,
	editThroughHost,
	editUnaware,
	loadAgain,
	logActions,
	openAgain,
	openThroughHost,
	postEqual,
	postTogether,
	writeByProgram,
} from './hostCode';
import { captureConsole, logLines } from './logCapture';
import {
	EditTiming,
	Observations,
	OBSERVATIONS_PATH_VARIABLE,
	PAGE_HTML_FILE,
	answersKey,
	ROUND_TRIPS_FILE,
	SECRET,
	RoundTripInputs,
	WORK_FOLDER_VARIABLE,
} from './observations';
import { openAndClose } from './realWindow';
import { waitUntil } from './wait';

/** `runProbe.ts` sends every sample through the browser in this time. */
const ROUND_TRIPS_LIMIT_MS = 60000;

function requiredVariable(name: string): string {
	const value = process.env[name];
	if (!value) {
		throw new Error(`${name} is not set; start the probe through runProbe.ts.`);
	}
	return value;
}

/** Under its final name the file is never seen half written. */
function writeWhole(file: string, text: string): void {
	fs.writeFileSync(`${file}.part`, text);
	fs.renameSync(`${file}.part`, file);
}

async function act(workFolder: string, observations: Observations): Promise<void> {
	const samplesFolder = path.join(workFolder, 'samples');
	for (const file of fs.readdirSync(samplesFolder)) {
		const { html, texts } = await openThroughHost(path.join(samplesFolder, file));
		if (observations.pageHtml === '') {
			observations.pageHtml = html;
			writeWhole(path.join(workFolder, PAGE_HTML_FILE), html);
		}
		observations.textsWhenOpened[path.basename(file, '.md')] = texts;
	}

	const openedFolder = path.join(workFolder, 'opened');
	for (const name of fs.readdirSync(openedFolder)) {
		observations.openedAndClosed[name] = await openAndClose(path.join(openedFolder, name));
	}

	const editedFolder = path.join(workFolder, 'edited');
	fs.mkdirSync(editedFolder);
	// Like the page, every posted text ends with the document's final newline.
	const withAddedLine = 'first\n\nsecond\n\nadded line\n';
	for (const [name, contentBefore, postedText] of [
		['two-lines-LF.md', 'first\n\nsecond\n', withAddedLine],
		['two-lines-CRLF.md', 'first\r\n\r\nsecond\r\n', withAddedLine],
		['alpha-LF.md', 'alpha\n', 'alphax\n'],
		['list-LF.md', '* a\n* b\n* c\n', '* a\n* bx\n* c\n'],
		['list-CRLF.md', '* a\r\n* b\r\n* c\r\n', '* a\n* bx\n* c\n'],
	]) {
		observations.editedThroughHost[name] = await editThroughHost(
			path.join(editedFolder, name),
			contentBefore,
			postedText,
		);
	}

	const roundTripFolder = path.join(workFolder, 'round-trips');
	fs.mkdirSync(roundTripFolder);
	const inputsFile = path.join(workFolder, ROUND_TRIPS_FILE);
	if (!(await waitUntil(() => fs.existsSync(inputsFile), ROUND_TRIPS_LIMIT_MS))) {
		throw new Error("The editor's texts did not arrive in time.");
	}
	const inputs = JSON.parse(fs.readFileSync(inputsFile, 'utf8')) as RoundTripInputs;
	for (const [name, { contentBefore, postedText }] of Object.entries(inputs)) {
		observations.roundTrips[name] = await editThroughHost(
			path.join(roundTripFolder, `${name}.md`),
			contentBefore,
			postedText,
		);
	}

	observations.postedTogether = await postTogether(
		path.join(editedFolder, 'together.md'),
		'alpha\n',
		['alphax\n', 'alphaxy\n'],
	);
	const answered: [string, EditTiming][] = [
		['refused', 'one after the other'],
		['refused, accepted', 'while the first one runs'],
		['refused, refused, refused', 'one after the other'],
		['refused, accepted, refused', 'one after the other'],
		['accepted', 'one after the other'],
		['accepted, accepted', 'one after the other'],
		['accepted, refused', 'one after the other'],
		['out of date', 'one after the other'],
	];
	for (const [i, [answers, timing]] of answered.entries()) {
		observations.answeredEdits[answersKey(answers, timing)] = await answerEdits(
			path.join(editedFolder, `answered-${SECRET}-${i}.md`),
			answers.split(', '),
			timing,
		);
	}
	observations.loadedAgain = await loadAgain(
		path.join(editedFolder, 'again.md'),
		'alpha\n',
		'alphax\n',
		'new\n',
	);
	observations.postedEqual = await postEqual(path.join(editedFolder, 'equal.md'), 'alpha\n');
	observations.changedOutside = await changeOutside(
		path.join(editedFolder, 'outside.md'),
		'first\n',
		'added outside\n',
	);
	for (const [name, contentBefore, contentWritten] of [
		['LF', 'first\n', 'first\nadded outside\n'],
		['CRLF', 'first\r\n', 'first\r\nadded outside\r\n'],
	] as const) {
		observations.writtenByProgram[name] = await writeByProgram(
			path.join(editedFolder, `program-${name}.md`),
			contentBefore,
			contentWritten,
		);
	}
	observations.changedWhileSaving = await changeWhileSaving(
		path.join(editedFolder, 'saving.md'),
		'first\n\n- [x] done <!-- graspmark:send -->\n',
	);
	observations.twoViews = await editInTwoViews(path.join(editedFolder, 'two-views.md'), 'alpha\n', ['L', 'R']);
	observations.openedAgain = await openAgain(path.join(editedFolder, 'opened-again.md'), 'first\n', 'added outside\n');
	observations.editedUnaware = await editUnaware(
		path.join(editedFolder, 'unaware.md'),
		'first\n',
		'firstx\n',
		'added outside\n',
	);
	observations.coveredView = await coverView(path.join(editedFolder, 'covered.md'));
	observations.imageFilesChanged = await changeImageFiles(path.join(editedFolder, 'with-images.md'));
	// Beside the workspace folder, so outside of the workspace.
	const outsideFolder = path.join(path.dirname(workFolder), 'outside-workspace');
	fs.mkdirSync(outsideFolder);
	observations.imageFilesChangedOutside = await changeImageFiles(path.join(outsideFolder, 'with-images.md'));
	observations.imageFilesOutside = await changeEachImageFile(path.join(outsideFolder, 'with-each-kind.md'));
	observations.readableFolders = await listReadableFolders(
		path.join(editedFolder, 'readable.md'),
		path.join(outsideFolder, 'readable.md'),
	);
	observations.loggedActions = await logActions(
		path.join(editedFolder, `${SECRET}.md`),
		`${SECRET}\n`,
		`${SECRET}x\n`,
	);
}

/** Entry point called by VS Code (`--extensionTestsPath`). */
export async function run(): Promise<void> {
	// Before the first action. The extension can be active already (`onStartupFinished`), but logs nothing at its start.
	captureConsole();
	const observations: Observations = {
		logLines,
		pageHtml: '',
		textsWhenOpened: {},
		openedAndClosed: {},
		editedThroughHost: {},
		roundTrips: {},
		answeredEdits: {},
		writtenByProgram: {},
	};
	try {
		// VS Code deletes the variable when it is not portable. Then it takes over the `vscode://` links.
		if (!process.env.VSCODE_PORTABLE) throw new Error('VS Code does not run in portable mode.');
		await act(requiredVariable(WORK_FOLDER_VARIABLE), observations);
	} catch (error) {
		observations.harnessError = error instanceof Error ? error.message : String(error);
	}
	fs.writeFileSync(
		requiredVariable(OBSERVATIONS_PATH_VARIABLE),
		JSON.stringify(observations, null, '\t'),
		'utf8',
	);
}
