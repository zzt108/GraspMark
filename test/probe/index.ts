import * as fs from 'fs';
import * as path from 'path';
import { changeOutside, editThroughHost, logActions } from './hostCode';
import { captureConsole, logLines } from './logCapture';
import {
	Observations,
	OBSERVATIONS_PATH_VARIABLE,
	RoundTripInputs,
	WORK_FOLDER_VARIABLE,
} from './observations';
import { openAndClose } from './realWindow';

function requiredVariable(name: string): string {
	const value = process.env[name];
	if (!value) {
		throw new Error(`${name} is not set; start the probe through runProbe.ts.`);
	}
	return value;
}

async function act(workFolder: string, observations: Observations): Promise<void> {
	const openedFolder = path.join(workFolder, 'opened');
	for (const name of fs.readdirSync(openedFolder)) {
		observations.openedAndClosed[name] = await openAndClose(path.join(openedFolder, name));
	}

	const editedFolder = path.join(workFolder, 'edited');
	fs.mkdirSync(editedFolder);
	const withAddedLine = 'first\n\nsecond\n\nadded line';
	for (const [name, contentBefore, postedText] of [
		['two-lines-LF.md', 'first\n\nsecond\n', withAddedLine],
		['two-lines-CRLF.md', 'first\r\n\r\nsecond\r\n', withAddedLine],
		['alpha-LF.md', 'alpha\n', 'alphax'],
	]) {
		observations.editedThroughHost[name] = await editThroughHost(
			path.join(editedFolder, name),
			contentBefore,
			postedText,
		);
	}

	const roundTripFolder = path.join(workFolder, 'round-trips');
	fs.mkdirSync(roundTripFolder);
	const inputs = JSON.parse(
		fs.readFileSync(path.join(workFolder, 'round-trips.json'), 'utf8'),
	) as RoundTripInputs;
	for (const [name, { contentBefore, postedText }] of Object.entries(inputs)) {
		observations.roundTrips[name] = await editThroughHost(
			path.join(roundTripFolder, `${name}.md`),
			contentBefore,
			postedText,
		);
	}

	observations.changedOutside = await changeOutside(
		path.join(editedFolder, 'outside.md'),
		'first\n',
		'added outside\n',
	);
	observations.loggedActions = await logActions(
		path.join(editedFolder, 'secret.md'),
		'secret-4711\n',
		'secret-4711x',
	);
}

/** Entry point called by VS Code (`--extensionTestsPath`). */
export async function run(): Promise<void> {
	// Before the first action, which is what activates the extension.
	captureConsole();
	const observations: Observations = {
		logLines,
		openedAndClosed: {},
		editedThroughHost: {},
		roundTrips: {},
	};
	try {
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
