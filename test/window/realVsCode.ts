/**
 * Installs the package into the empty extension folder of the test copy of VS Code and lets
 * Playwright use it as a person would: open a file, switch the views, type and save.
 */
import { exec, spawn, spawnSync } from 'node:child_process';
import { existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, statSync, utimesSync, writeFileSync, rmSync } from 'node:fs';
import { request } from 'node:http';
import { homedir } from 'node:os';
import { basename, dirname, join, relative } from 'node:path';
import { _electron, type ElectronApplication, type FrameLocator, type Locator, type Page } from 'playwright';
import { addressOf, HOST, keyHeader, type RequestName, WINDOW_FILE_END, type WindowFile, WINDOWS_FOLDER } from '../../src/bridgeMessages.ts';
import { SEND_SIGN } from '../../src/doneBox.ts';
import { diskMemory } from '../../src/questionMemory.ts';
import { PAGE_READY_LINE, SECRET } from '../probe/observations.ts';
import { PACKAGE_PATH, WINDOW_OBSERVATIONS_PATH } from '../support/paths.ts';
import { picture } from '../support/picture.ts';
import { runsOfClaude, writeFalseClaude } from '../support/falseClaude.ts';
import { ROOT } from '../support/paths.ts';
import { graspmarkHome, PORTABLE_VARIABLE, type PortableVsCode, portableVsCode } from '../support/portableVsCode.ts';
import { startBridge } from './realBridge.ts';
import { NEXT_TASK_LINE } from './observations.ts';
import type { CrossedState, GroupState, JoinedFile, LinkState, NewerText, OpenedLink, PageOpened, SavedBy, ScriptRun, SwitchWith, TabsInGroups, ToolbarState, View, WindowObservations } from './observations.ts';

const RUN_LIMIT_MS = 300000;
const START_LIMIT_MS = 60000;
/**
 * A person needs a moment to read a question. After "Cancel" at once VS Code did not give the focus back to the
 * formatted view in 7 of 360 tries, and after this time in none of 360.
 */
const ANSWER_DELAY_MS = 300;
const STEP_LIMIT_MS = 20000;
/** For the answer to one key event; normally a few milliseconds. */
const KEY_LIMIT_MS = 2000;
/** For the Explorer to open and take the focus. */
const EXPLORER_LIMIT_MS = 10000;
/** For the command palette to open, and then to show the command. */
const PALETTE_LIMIT_MS = 10000;

const EXPLORER_FILE = 'a.md';
/** The text of the files that are typed into. */
const OPENED_TEXT = 'alpha';
const FAST_KEYS = 'xyz';

const BEHIND_FILE = 'question-behind.md';

/** For the bell of the extension. Git ignores both files, and `files.exclude` hides the folder of the first. */
const WAITING_FOLDER = 'hidden';
// With capital letters: the search at the start must not mind them.
const HIDDEN_QUESTIONS = join(WAITING_FOLDER, 'Old-Dialogue.md');
const IGNORED_QUESTIONS = 'ignored-dialogue.md';
const BELL_HEADING = '# Round 1';
const BELL_TEXT = `> waiting\n\n${BELL_HEADING}\n\n- [ ] done ${SEND_SIGN}\n`;
/** For the start of the extension and for the second in which a file has to stay the same. */
const BELL_LIMIT_MS = 20000;

const SETTINGS = {
	'chat.disableAIFeatures': true,
	'extensions.autoCheckUpdates': false,
	'extensions.autoUpdate': false,
	'telemetry.telemetryLevel': 'off',
	'update.mode': 'none',
	'window.dialogStyle': 'custom',
	'zenMode.fullScreen': false,
	// Opened at once in the formatted view, its tab is one that the next file replaces.
	'workbench.editorAssociations': { [`*${BEHIND_FILE}`]: 'graspmark.formattedView' },
	'workbench.startupEditor': 'none',
};

function install(executable: string, { args, env }: PortableVsCode): Promise<void> {
	const cli = join(dirname(executable), 'bin', 'code.cmd');
	// One string, because a `.cmd` file needs a shell.
	const command = [cli, ...args, '--install-extension', PACKAGE_PATH]
		.map((part) => `"${part}"`)
		.join(' ');
	return new Promise((resolve, reject) => {
		exec(command, { env, timeout: RUN_LIMIT_MS }, (error, stdout, stderr) => {
			if (error) reject(new Error(`Installing the package failed:\n${stdout}${stderr}`));
			else resolve();
		});
	});
}

const OTHER_LANGUAGE_FILE = 'SKILL.md';
const NOTEBOOK_FILE = 'cells.ipynb';
const CANCELLED = [
	{ file: 'cancel-plain.md', from: 'plain text', using: 'button' },
	{ file: 'cancel-formatted.md', from: 'formatted view', using: 'Shift+Alt+V' },
] as const;
const SWITCH_KEYS = ['Shift', 'Alt', 'V'];
/** VS Code's own keys. */
const EXPLORER_KEYS = ['Control', 'Shift', 'E'];
const OUTPUT_KEYS = ['Control', 'Shift', 'U'];
/** As people write it: "Ctrl+Shift+E". */
const nameOf = (keys: string[]) => keys.join('+').replace('Control', 'Ctrl');

/** The page of the formatted view: VS Code puts it into a frame inside a frame. */
const formatted = (page: Page): FrameLocator =>
	page.frameLocator('iframe.webview:visible').frameLocator('iframe#active-frame');

async function currentView(page: Page): Promise<View> {
	// A view that was left behind may still have its frame, hidden.
	if (await page.locator('iframe.webview:visible').count()) {
		try {
			return (await formatted(page).locator('.cm-content').isVisible()) ? 'formatted view' : 'neither';
		} catch (error) {
			// The view can close between the two questions; only a closed window is a failure.
			if (page.isClosed()) throw error;
			return 'neither';
		}
	}
	const plain = page.locator('.editor-instance .monaco-editor .view-lines').first();
	return (await plain.isVisible()) ? 'plain text' : 'neither';
}

/** Waits for the wanted view and returns what is there, also when it is another one. */
async function viewAfterWaiting(page: Page, wanted: View): Promise<View> {
	const end = Date.now() + STEP_LIMIT_MS;
	let view = await currentView(page);
	while (view !== wanted && Date.now() < end) {
		await page.waitForTimeout(100);
		view = await currentView(page);
	}
	return view;
}

/**
 * Clicks the button and waits for a new page. For a moment VS Code can still show the page of the file
 * before, and the next click would go into that one.
 */
async function openFormattedView(page: Page): Promise<void> {
	const names = (frames: string) =>
		page.locator(frames).evaluateAll((elements) => elements.map((element) => element.getAttribute('name')));
	const before = await names('iframe.webview');
	await page.getByRole('button', { name: /^Open formatted view/ }).click();
	const end = Date.now() + STEP_LIMIT_MS;
	for (;;) {
		const shown = await names('iframe.webview:visible');
		if (shown.length && shown.every((name) => !before.includes(name))) return;
		if (Date.now() > end) throw new Error('The formatted view did not open.');
		await page.waitForTimeout(20);
	}
}

/**
 * The key closes the view that has the focus, and sometimes the answer to a key event is lost with
 * it. Playwright's keyboard has no time limit and would wait for ever, so this waits only a moment.
 * Whether the view was switched is judged by what is there afterwards.
 */
async function pressKeys(page: Page, keys: string[]): Promise<void> {
	const answered = async (event: Promise<void>) => {
		let timer: NodeJS.Timeout | undefined;
		const limit = new Promise<void>((resolve) => {
			timer = setTimeout(resolve, KEY_LIMIT_MS);
		});
		await Promise.race([event, limit]);
		clearTimeout(timer);
	};
	for (const key of keys) await answered(page.keyboard.down(key));
	for (const key of [...keys].reverse()) await answered(page.keyboard.up(key));
}

async function switchView(page: Page, from: View, using: SwitchWith, to: View) {
	// The key goes to the view that has the focus.
	const editor =
		from === 'formatted view'
			? formatted(page).locator('.cm-content')
			: page.locator('.editor-instance .monaco-editor .view-lines').first();
	await editor.click();
	if (using === 'button') {
		const name = to === 'formatted view' ? /^Open formatted view/ : /^Open plain text/;
		await page.getByRole('button', { name }).click();
	} else {
		await pressKeys(page, SWITCH_KEYS);
	}
	const seen = await viewAfterWaiting(page, to);
	const activeFile = await page.locator('.tabs-container .tab.active .label-name').innerText();
	return { from, with: using, to: seen, activeFile };
}

/** The Explorer has only the elements of the files in view, so it is scrolled until this one is there. */
async function explorerItem(page: Page, name: string): Promise<Locator> {
	const item = page.getByRole('treeitem', { name, exact: true });
	if (await item.count()) return item;
	await page.locator('.explorer-folders-view .monaco-list').hover();
	const end = Date.now() + STEP_LIMIT_MS;
	// One turn of the wheel moves the list by about two rows, however large its number is.
	const firstRow = page.locator('.explorer-folders-view .monaco-list-row[data-index="0"]');
	while (!(await firstRow.count()) && Date.now() < end) {
		await page.mouse.wheel(0, -10000);
		await page.waitForTimeout(20);
	}
	while (!(await item.count()) && Date.now() < end) {
		await page.waitForTimeout(100);
		if (!(await item.count())) await page.mouse.wheel(0, 100);
	}
	return item;
}

/**
 * Clicks a file in the Explorer. A file that a script writes at this moment moves the rows, and the click then opens
 * the neighbour. So it clicks again when another file than this one has opened, or none for two seconds: the neighbour
 * can be open already.
 */
async function openFromExplorer(page: Page, name: string): Promise<void> {
	const active = page.locator('.tabs-container .tab.active .label-name');
	const activeNames = async () => (await active.allInnerTexts()).join();
	const end = Date.now() + STEP_LIMIT_MS;
	for (;;) {
		const before = await activeNames();
		await (await explorerItem(page, name)).click();
		const patience = Date.now() + 2000;
		let now = before;
		while (now === before && now !== name && Date.now() < patience) {
			await page.waitForTimeout(20);
			now = await activeNames();
		}
		if (now === name) return;
		if (Date.now() > end) throw new Error(`"${name}" did not open, but "${now}".`);
	}
}

async function switchOtherLanguage(page: Page, seen: WindowObservations): Promise<void> {
	await openFromExplorer(page, OTHER_LANGUAGE_FILE);
	await page.locator('.tabs-container .tab.active').filter({ hasText: OTHER_LANGUAGE_FILE }).waitFor();
	await viewAfterWaiting(page, 'plain text');
	const language = await page.locator('[id="status.editor.mode"]').innerText();
	const switches = [await switchView(page, 'plain text', 'Shift+Alt+V', 'formatted view')];
	// Without the first switch the second would only wait, and end the whole run.
	if (switches[0]!.to === 'formatted view') {
		switches.push(await switchView(page, 'formatted view', 'Shift+Alt+V', 'plain text'));
	}
	seen.otherLanguage = { file: OTHER_LANGUAGE_FILE, language: language.trim(), switches };
}

/**
 * The file is open already: VS Code was started with it. Has to come first, because no Markdown file
 * may be selected in the Explorer. Leaves no tab open.
 */
async function switchFromExplorer(page: Page, seen: WindowObservations): Promise<void> {
	await page.locator('.tabs-container .tab.active').filter({ hasText: OTHER_LANGUAGE_FILE }).waitFor();
	const openedIn = await viewAfterWaiting(page, 'plain text');
	const outside: NonNullable<WindowObservations['outsideFolder']> = { file: OTHER_LANGUAGE_FILE, openedIn, rounds: [] };
	seen.outsideFolder = outside;
	await page.locator('.editor-instance .monaco-editor .view-lines').first().click();
	for (const wanted of ['formatted view', 'plain text'] as const) {
		await pressKeys(page, EXPLORER_KEYS);
		const explorer = page.locator('.explorer-folders-view .monaco-list:focus');
		const explorerHasFocus = await explorer.waitFor({ timeout: EXPLORER_LIMIT_MS }).then(() => true, () => false);
		const chosenInExplorer = await page
			.locator('.explorer-folders-view .monaco-list-row:is(.selected, .focused) .label-name')
			.allInnerTexts();
		const viewBefore = await currentView(page);
		await pressKeys(page, SWITCH_KEYS);
		const viewAfter = await viewAfterWaiting(page, wanted);
		const keys = [nameOf(EXPLORER_KEYS), nameOf(SWITCH_KEYS)];
		outside.rounds.push({ keys, explorerHasFocus, chosenInExplorer, viewBefore, viewAfter });
		// The second round would only wait.
		if (viewAfter !== wanted) break;
	}
	await page.locator('.tabs-container .tab.active').click({ button: 'middle' });
	await page.locator('.tabs-container .tab').waitFor({ state: 'detached' });
}

/** Closes all tabs; none of them may have unsaved changes. */
async function closeTabs(page: Page): Promise<void> {
	await pressKeys(page, ['Control', 'K']);
	await pressKeys(page, ['Control', 'W']);
	await page.locator('.tabs-container .tab').first().waitFor({ state: 'detached' });
}

const tabNames = (page: Page) => page.locator('.tabs-container .tab .label-name').allInnerTexts();

/** Leaves the panel closed and no tab open. */
async function pressElsewhere(page: Page, seen: WindowObservations): Promise<void> {
	const pressed: NonNullable<WindowObservations['pressedElsewhere']> = [];
	seen.pressedElsewhere = pressed;
	const key = nameOf(SWITCH_KEYS);
	await closeTabs(page);

	await openFromExplorer(page, EXPLORER_FILE);
	await viewAfterWaiting(page, 'plain text');
	await pressKeys(page, OUTPUT_KEYS);
	const output = page.locator('.part.panel .monaco-editor');
	await output.locator('.view-lines').click();
	await output.and(page.locator('.focused')).waitFor();
	let tabsBefore = await tabNames(page);
	await pressKeys(page, SWITCH_KEYS);
	let viewAfter = await viewAfterWaiting(page, 'formatted view');
	pressed.push({ file: EXPLORER_FILE, focus: 'Output panel', key, tabsBefore, tabsAfter: await tabNames(page), viewAfter });
	await pressKeys(page, ['Control', 'J']);
	await output.waitFor({ state: 'hidden' });
	await closeTabs(page);

	await openFromExplorer(page, NOTEBOOK_FILE);
	// VS Code draws the cell in a page of its own and hides the row, so the keyboard opens it.
	await page.locator('.notebook-editor .markdown-cell-row.focused').waitFor({ state: 'attached' });
	await pressKeys(page, ['Control', '1']);
	await page.keyboard.press('Enter');
	await page.locator('.notebook-editor .markdown-cell-row .monaco-editor.focused').waitFor();
	tabsBefore = await tabNames(page);
	await pressKeys(page, SWITCH_KEYS);
	// Nothing should happen, so there is nothing to wait for.
	await page.waitForTimeout(3000);
	viewAfter = await currentView(page);
	pressed.push({ file: NOTEBOOK_FILE, focus: 'Markdown cell', key, tabsBefore, tabsAfter: await tabNames(page), viewAfter });
	// Without a key of ours VS Code opens its menu: Alt+V is its access key.
	await page.keyboard.press('Escape');
	await page.keyboard.press('Escape');
	await closeTabs(page);
}

/** Switches the view of a file with unsaved changes and answers "Cancel". Needs no open tab and leaves none. */
async function cancelSwitches(page: Page, work: string, seen: WindowObservations): Promise<void> {
	const cancelled: NonNullable<WindowObservations['cancelled']> = [];
	seen.cancelled = cancelled;
	for (const { file, from, using } of CANCELLED) {
		await openFromExplorer(page, file);
		await viewAfterWaiting(page, 'plain text');
		if (from === 'formatted view') {
			await openFormattedView(page);
			await goToEndOfText(page, formatted(page).locator('.cm-content'));
		} else {
			await page.locator('.editor-instance .monaco-editor .view-lines').first().getByText(OPENED_TEXT).click();
			await page.keyboard.press('End');
		}
		const typedKeys = 'x';
		await page.keyboard.type(typedKeys);
		await page.locator('.tabs-container .tab.active.dirty').waitFor();
		if (using === 'button') {
			const name = from === 'plain text' ? /^Open formatted view/ : /^Open plain text/;
			await page.getByRole('button', { name }).click();
		} else {
			await pressKeys(page, SWITCH_KEYS);
		}
		const dialog = page.locator('.monaco-dialog-box');
		await dialog.getByRole('button', { name: 'Cancel' }).waitFor();
		await page.waitForTimeout(ANSWER_DELAY_MS);
		await dialog.getByRole('button', { name: 'Cancel' }).click();
		await dialog.waitFor({ state: 'detached' });
		// Nothing should happen, so there is nothing to wait for.
		await page.waitForTimeout(3000);
		const view = await currentView(page);
		const shownText = async () => {
			const text =
				view === 'formatted view'
					? await formatted(page).locator('.cm-content').innerText()
					: await page.locator('.editor-instance .monaco-editor .view-lines').first().innerText();
			return text.trim();
		};
		const seenNow = {
			tabsAfter: await tabNames(page),
			unsaved: (await page.locator('.tabs-container .tab.active.dirty').count()) === 1,
			shownText: await shownText(),
			fileText: readFileSync(join(work, file), 'utf8'),
		};
		const laterKeys = 'y';
		await page.keyboard.type(laterKeys);
		await page.waitForTimeout(500);
		cancelled.push({
			from,
			with: using,
			openedText: OPENED_TEXT,
			typedKeys,
			viewAfter: view,
			...seenNow,
			laterKeys,
			textAfterLaterKeys: await shownText(),
		});
		await page.keyboard.press('Control+S');
		await saved(page);
		await closeTabs(page);
	}
}

/** Waits until the active tab has no unsaved changes. */
const saved = (page: Page) => page.locator('.tabs-container .tab.active:not(.dirty)').waitFor();

/** The end of the last line with text; the final newline is a line of its own in the editor. */
async function goToEndOfText(page: Page, content: Locator, line = OPENED_TEXT) {
	await content.getByText(line).click();
	await page.keyboard.press('End');
}

/** Opens a new file in the formatted view, with the cursor at the end of its text, or of this line. */
async function openAtEndOfText(page: Page, name: string, line = OPENED_TEXT): Promise<Locator> {
	await openFromExplorer(page, name);
	await viewAfterWaiting(page, 'plain text');
	await openFormattedView(page);
	const content = formatted(page).locator('.cm-content');
	await goToEndOfText(page, content, line);
	return content;
}

/** Opens a new file in the formatted view and types `FAST_KEYS` at its end without a pause. */
async function openAndType(page: Page, name: string) {
	const content = await openAtEndOfText(page, name);
	await page.keyboard.type(FAST_KEYS);
	return content;
}

/** The texts of these lines, exactly as the editor shows them. The buttons of a code block are no text. */
const lineTexts = (lines: Locator) =>
	lines.evaluateAll((all) =>
		all.map((line) => {
			const copy = line.cloneNode(true) as Element;
			copy.querySelectorAll('.cm-code-buttons').forEach((buttons) => buttons.remove());
			return copy.textContent ?? '';
		}),
	);

/** The text of the view, line by line. */
const viewText = async (content: Locator) => (await lineTexts(content.locator('.cm-line'))).join('\n');

/** The error messages of Graspmark that the window shows. */
const errorMessages = (page: Page) =>
	page.locator('.notifications-toasts .notification-list-item', { hasText: 'Graspmark' }).allInnerTexts();

/** Waits until the last edit had time to reach the document, then saves. */
async function save(page: Page) {
	await page.waitForTimeout(1000);
	await page.keyboard.press('Control+S');
	await saved(page);
}

async function undoAndRedo(page: Page, work: string, seen: WindowObservations): Promise<void> {
	const read = (name: string) => readFileSync(join(work, name)).toString('base64');

	await openAndType(page, 'undo-at-once.md');
	await page.keyboard.press('Control+Z');
	await save(page);
	seen.undoneAtOnce = {
		openedText: OPENED_TEXT,
		typedKeys: FAST_KEYS,
		bytesAfterSaving: read('undo-at-once.md'),
		errorMessages: await errorMessages(page),
	};

	const content = await openAtEndOfText(page, 'undo-after-pause.md');
	const [firstKeys, laterKeys] = [FAST_KEYS.slice(0, 1), FAST_KEYS.slice(1)];
	await page.keyboard.type(firstKeys);
	// Longer than the time within which the editor joins typing into one step.
	await page.waitForTimeout(1500);
	await page.keyboard.type(laterKeys);
	const afterStep = async (key: string) => {
		await page.keyboard.press(key);
		await save(page);
		return {
			openedText: OPENED_TEXT,
			firstKeys,
			laterKeys,
			shownText: await viewText(content),
			bytesAfterSaving: read('undo-after-pause.md'),
			errorMessages: await errorMessages(page),
		};
	};
	seen.undoneAfterPause = await afterStep('Control+Z');
	seen.redone = await afterStep('Control+Y');
}

async function typeFast(page: Page, work: string, seen: WindowObservations): Promise<void> {
	const read = (name: string) => readFileSync(join(work, name)).toString('base64');
	const typed = { openedText: OPENED_TEXT, typedKeys: FAST_KEYS };

	await openAndType(page, 'fast.md');
	await page.waitForTimeout(1000);
	await page.keyboard.press('Control+S');
	await saved(page);
	seen.typedFast = { ...typed, bytesAfterSaving: read('fast.md') };

	const content = await openAndType(page, 'at-once.md');
	await page.keyboard.press('Control+S');
	await page.waitForTimeout(1000);
	const shownText = await content.innerText();
	await page.keyboard.press('Control+S');
	await saved(page);
	// The mark can be gone before the file is written.
	await page.waitForTimeout(500);
	// The file was once read as empty here. Probably VS Code was still writing it: that was not proved.
	for (let wait = 0; wait < 50 && !read('at-once.md'); wait++) await page.waitForTimeout(100);
	seen.savedAtOnce = { ...typed, shownText, bytesAfterSecondSave: read('at-once.md') };
}

/** VS Code has its own Ctrl+B, which would hide the side bar. */
async function pressBold(page: Page, work: string, seen: WindowObservations): Promise<void> {
	await openAtEndOfText(page, 'bold.md');
	await page.keyboard.press('Shift+Home');
	await page.keyboard.press('Control+B');
	await save(page);
	seen.bold = {
		openedText: OPENED_TEXT,
		key: 'Ctrl+B',
		bytesAfterSaving: readFileSync(join(work, 'bold.md')).toString('base64'),
		sideBarVisible: await page.locator('.part.sidebar').isVisible(),
	};
}

/** Another program writes the file while its formatted view is open without unsaved changes. */
async function writeByProgram(page: Page, work: string, seen: WindowObservations): Promise<void> {
	const file = join(work, 'program.md');
	const content = await openAtEndOfText(page, 'program.md');
	const addedLine = 'added outside';
	writeFileSync(file, `${OPENED_TEXT}\n${addedLine}\n`);
	await content.getByText(addedLine).waitFor();
	const shownText = await viewText(content);
	// The cursor is still where it was put before.
	const typedKeys = 'x';
	await page.keyboard.type(typedKeys);
	await save(page);
	seen.writtenByProgram = {
		openedText: OPENED_TEXT,
		typedKeys,
		addedLine,
		shownText,
		bytesAfterSaving: readFileSync(file).toString('base64'),
	};
}

/** Chooses a command in the command palette, as a person does. Returns whether it was offered. */
async function chooseCommand(page: Page, name: string): Promise<boolean> {
	await pressKeys(page, ['F1']);
	const palette = page.locator('.quick-input-widget');
	const input = palette.locator('.quick-input-box input').first();
	const row = palette.locator('.quick-input-list .monaco-list-row').filter({ hasText: name }).first();
	const offered = await input
		.fill(`>${name}`, { timeout: PALETTE_LIMIT_MS })
		.then(() => row.waitFor({ timeout: PALETTE_LIMIT_MS }))
		.then(() => true, () => false);
	if (offered) await row.click();
	else await page.keyboard.press('Escape');
	await palette.waitFor({ state: 'hidden' });
	return offered;
}

const QUESTION_FILES = ['question.md', BEHIND_FILE, 'question-crossed.md', 'question-length.md', 'question-time.md'] as const;
const QUESTION_TEXT = 'question\r\n\r\n- [ ] done <!-- graspmark:send -->\r\n';

const shownMessages = (page: Page) => page.locator('.notifications-toasts .notification-list-item').allInnerTexts();

/** For what may not come: the observation then shows that it is not there. */
const maybe = (waiting: Promise<unknown>) => waiting.catch(() => undefined);

/** What the active formatted view shows after some time in which nothing more should happen. */
async function crossedState(page: Page, path: string): Promise<CrossedState> {
	await page.waitForTimeout(1500);
	const bar = formatted(page).locator('.graspmark-send');
	return {
		file: readFileSync(path, 'utf8'),
		unsaved: (await page.locator('.editor-group-container.active .tab.active.dirty').count()) === 1,
		shownText: await viewText(formatted(page).locator('.cm-content')),
		sendButtons: await formatted(page).getByRole('button', { name: 'Send', exact: true }).count(),
		bar: (await bar.isVisible())
			? {
					text: await bar.locator('span').first().innerText(),
					button: (await bar.getByRole('button').allInnerTexts()).join(),
				}
			: undefined,
		messages: await shownMessages(page),
	};
}

const ANSWER = 'yes ';

/** What a person does with a question file. */
function questionFiles(page: Page, work: string) {
	const fileText = (file: string) => readFileSync(join(work, file), 'utf8');
	const bar = () => formatted(page).locator('.graspmark-send');
	const sendButton = () => formatted(page).getByRole('button', { name: 'Send', exact: true });
	/** Waits and reads in one step, because "Sent" is gone after 3 seconds. */
	const says = (text: string) => bar().filter({ has: page.locator(`:text-is("${text}")`) }).innerText();
	const openToAnswer = async (file: string) => {
		await openFromExplorer(page, file);
		if (file !== BEHIND_FILE) {
			await viewAfterWaiting(page, 'plain text');
			await openFormattedView(page);
		}
		await formatted(page).locator('.cm-content').getByText('question').click();
		await page.keyboard.press('Control+Home');
	};
	return { fileText, bar, sendButton, says, openToAnswer };
}

/** Another program writes the file. */
function writeNewerText(path: string, text: string, how: NewerText): void {
	const { atime, mtimeMs } = statSync(path);
	writeFileSync(path, text);
	if (how === 'older time') utimesSync(path, atime, new Date(mtimeMs - 60000));
}

async function sendQuestions({ page, work, seen }: Window): Promise<void> {
	const [name, behind] = QUESTION_FILES;
	const { fileText, sendButton, says, openToAnswer } = questionFiles(page, work);
	const answer = ANSWER;
	const secondAnswer = 'no ';
	await openToAnswer(name);
	await page.keyboard.type(answer);
	await sendButton().click();
	const first = { bar: await says('Sent'), file: fileText(name) };
	await page.keyboard.type(secondAnswer);
	const changedBar = await says('Changed after sending');
	await sendButton().click();
	await says('Sent');
	const second = { changedBar, file: fileText(name) };

	// Opened with one click and not typed in: without "Send" the next file would replace its tab.
	await openToAnswer(behind);
	// VS Code writes the name of a tab that the next file replaces in italics.
	const wasPreview = (await page.locator('.tabs-container .tab.active .italic').count()) > 0;
	await sendButton().click();
	await openFromExplorer(page, EXPLORER_FILE);
	const end = Date.now() + STEP_LIMIT_MS;
	while (fileText(behind) === QUESTION_TEXT && Date.now() < end) await page.waitForTimeout(100);
	const inBackground = { wasPreview, before: QUESTION_TEXT, after: fileText(behind) };

	seen.sentFile = {
		before: QUESTION_TEXT,
		answer,
		secondAnswer,
		first,
		second,
		inBackground,
	};
}

const STEPS_FILE = 'manual-check.md';
const STEPS_TEXT = ['One', 'Two']
	.map((heading) => `## ${heading}\n\n- [ ] OK <!-- graspmark:ok -->\n- [ ] Something else <!-- graspmark:other -->\n\nRemark:  \n\n`)
	.join('')
	.replaceAll('\n', '\r\n');

/** Answers the first step of a manual check with one click. */
async function answerStep({ page, work, seen }: Window): Promise<void> {
	const fileText = () => readFileSync(join(work, STEPS_FILE), 'utf8');
	await openFromExplorer(page, STEPS_FILE);
	await viewAfterWaiting(page, 'plain text');
	await openFormattedView(page);
	await formatted(page).getByRole('button', { name: 'OK', exact: true }).first().click();
	const end = Date.now() + STEP_LIMIT_MS;
	while (fileText() === STEPS_TEXT && Date.now() < end) await page.waitForTimeout(100);
	// Time for a second change that should not come.
	await page.waitForTimeout(1000);
	const isUnsaved = (await page.locator('.tabs-container .tab.active.dirty').count()) === 1;
	seen.guidedStep = { before: STEPS_TEXT, after: fileText(), isUnsaved };
}

/** Another program writes a question file with an unsaved answer during the countdown. */
async function sendWhileWritten({ page, work, seen }: Window): Promise<void> {
	const [, , anotherLength, sameLength, olderTime] = QUESTION_FILES;
	const { bar, sendButton, openToAnswer } = questionFiles(page, work);
	seen.crossedFiles = [];
	const writeWhileSending = async (file: string, how: NewerText, text: string) => {
		const path = join(work, file);
		await openToAnswer(file);
		await page.keyboard.type(ANSWER);
		await page.locator('.tabs-container .tab.active.dirty').waitFor();
		await sendButton().click();
		await bar().getByText(/^Sending in/).waitFor();
		const written = QUESTION_TEXT.replace('question', text);
		writeNewerText(path, written, how);
		await bar().getByText(/^Sending/).waitFor({ state: 'hidden' });
		seen.crossedFiles!.push({ answer: ANSWER, how, written, after: await crossedState(page, path) });
	};
	await writeWhileSending(anotherLength, 'another length', 'new question');
	await writeWhileSending(sameLength, 'same length', 'QUESTION');
	await writeWhileSending(olderTime, 'older time', 'new question');
}

const JOIN_TEXT = 'one\ntwo\nthree\n';
const JOIN_CASES: { file: string; savedBy: SavedBy; how: NewerText; written: string }[] = [
	{ file: 'join-later.md', savedBy: 'Ctrl+S later', how: 'another length', written: 'one\ntwo\nnew three\n' },
	{ file: 'join-length.md', savedBy: 'Ctrl+S at once', how: 'same length', written: 'one\ntwo\nTHREE\n' },
	{ file: 'join-time.md', savedBy: 'Ctrl+S at once', how: 'older time', written: 'one\ntwo\nnew three\n' },
	{ file: 'join-automatic.md', savedBy: 'automatic saving', how: 'another length', written: 'one\ntwo\nnew three\n' },
	{ file: 'join-closing.md', savedBy: '"Save" at closing the tab', how: 'same length', written: 'one\ntwo\nTHREE\n' },
	{ file: 'join-merge.md', savedBy: '"Merge" and Ctrl+S', how: 'another length', written: 'zero\none\ntwo\nthree\n' },
];
const isAutomatic = ({ savedBy }: { savedBy: SavedBy }) => savedBy === 'automatic saving';
/** For what may not happen; the observation then shows what is there instead. */
const JOIN_LIMIT_MS = 4000;
const REVERTED_FILE = 'reverted.md';
const HELD_FILE = 'held.md';

/**
 * Another program writes files with unsaved changes. Needs no open tab and leaves none. The case "automatic
 * saving" needs a window with `SAVES_BY_ITSELF`.
 */
async function joinUnsaved({ page, work, seen }: Window, cases: typeof JOIN_CASES): Promise<void> {
	seen.joinedFiles = [];
	await chooseCommand(page, 'Notifications: Clear All Notifications');
	const isSaved = () => maybe(page.locator('.editor-group-container.active .tab.active:not(.dirty)').waitFor({ timeout: JOIN_LIMIT_MS }));
	const isUnsaved = () => page.locator('.tabs-container .tab.active.dirty').waitFor();
	const content = formatted(page).locator('.cm-content');

	const typeInFormattedView = async (file: string) => {
		await openFromExplorer(page, file);
		await viewAfterWaiting(page, 'plain text');
		await openFormattedView(page);
		await content.getByText('one').click();
		await page.keyboard.press('End');
		await page.keyboard.type('x');
		await isUnsaved();
	};
	/** The formatted view opens beside a plain-text one that has the unsaved changes already. */
	const typeInPlainText = async (file: string) => {
		await openFromExplorer(page, file);
		await viewAfterWaiting(page, 'plain text');
		await page.locator('.editor-instance .monaco-editor .view-lines').first().getByText('three').click();
		await page.keyboard.press('End');
		await page.keyboard.type('\nuser');
		await isUnsaved();
		await page.getByRole('button', { name: /^Split Editor Right/ }).first().click();
		await expectCount(page.locator('.editor-group-container'), 2);
		await page.locator('.editor-group-container.active').getByRole('button', { name: /^Open formatted view/ }).click();
		await content.getByText('user').waitFor();
	};

	for (const { file, savedBy, how, written } of cases) {
		const path = join(work, file);
		const seenFile: Omit<JoinedFile, 'after'> = { savedBy, how, written, openedText: JOIN_TEXT, unsavedText: '', fileBefore: '' };
		const isMerge = savedBy === '"Merge" and Ctrl+S';
		await (isMerge ? typeInPlainText(file) : typeInFormattedView(file));
		seenFile.unsavedText = await viewText(content);
		const writeByOther = () => {
			seenFile.fileBefore = readFileSync(path, 'utf8');
			writeNewerText(path, written, how);
		};
		if (savedBy === '"Save" at closing the tab') {
			await page.locator('.tabs-container .tab.active').click({ button: 'middle' });
			const save = page.locator('.monaco-dialog-box').getByRole('button', { name: 'Save', exact: true });
			await save.waitFor();
			writeByOther();
			await save.click();
			await maybe(page.locator('.tabs-container .tab').waitFor({ state: 'detached', timeout: JOIN_LIMIT_MS }));
			await page.waitForTimeout(500);
			seen.joinedFiles.push({ ...seenFile, after: { file: readFileSync(path, 'utf8'), messages: await shownMessages(page) } });
		} else {
			writeByOther();
			if (savedBy === 'Ctrl+S later') {
				await maybe(content.getByText('new three').waitFor({ timeout: JOIN_LIMIT_MS }));
				seenFile.before = await crossedState(page, path);
			} else if (isMerge) {
				const merge = formatted(page).getByRole('button', { name: 'Merge', exact: true });
				await maybe(merge.waitFor({ timeout: JOIN_LIMIT_MS }));
				seenFile.before = await crossedState(page, path);
				await maybe(merge.click({ timeout: JOIN_LIMIT_MS }));
				await maybe(content.getByText('zero').waitFor({ timeout: JOIN_LIMIT_MS }));
			}
			if (!isAutomatic({ savedBy })) await page.keyboard.press('Control+S');
			await isSaved();
			seen.joinedFiles.push({ ...seenFile, after: await crossedState(page, path) });
		}
		await chooseCommand(page, 'Notifications: Clear All Notifications');
		await dropTabs(page);
	}
}

async function typeBehindOne(page: Page, file: string): Promise<string> {
	const content = await openAtEndOfText(page, file, 'one');
	await page.keyboard.type('x');
	await page.locator('.tabs-container .tab.active.dirty').waitFor();
	return viewText(content);
}

/** The bar tells the user to do this when the encoding cannot read the newer text. Leaves no tab open. */
async function revertFile({ page, work, seen }: Window): Promise<void> {
	const path = join(work, REVERTED_FILE);
	const unsavedText = await typeBehindOne(page, REVERTED_FILE);
	writeFileSync(path, Buffer.from('one\ntwo\n\xff\xfe three\n', 'latin1'));
	await formatted(page).locator('.graspmark-send').getByText('cannot read').waitFor({ timeout: JOIN_LIMIT_MS }).catch(() => undefined);
	const before = await crossedState(page, path);
	const offered = await chooseCommand(page, 'File: Revert File');
	seen.reverted = { unsavedText, offered, before, after: await crossedState(page, path) };
	await dropTabs(page);
}

/** Lets another program hold the file, so that nobody can write it. Resolves when it does. */
async function hold(path: string): Promise<{ letGo(): void }> {
	const script = "$file = [IO.File]::Open($env:HELD, 'Open', 'Read', 'Read'); 'held'; Start-Sleep 60";
	const program = spawn('powershell', ['-NoProfile', '-Command', script], { env: { ...process.env, HELD: path } });
	await new Promise((resolve, reject) => {
		program.stdout.once('data', resolve);
		program.once('exit', () => reject(new Error('The file could not be held.')));
	});
	return { letGo: () => void program.kill() };
}

/** Closes VS Code, so nothing can come after it. */
async function closeAfterRefusal({ app, page, work, seen }: Window): Promise<void> {
	const path = join(work, HELD_FILE);
	const unsavedText = await typeBehindOne(page, HELD_FILE);
	const written = 'one\ntwo\nnew three\n';
	writeNewerText(path, written, 'another length');
	const timeOf = () => statSync(path).mtimeMs;
	const real = timeOf();
	await formatted(page).locator('.cm-content').getByText('new three').waitFor();
	const { letGo } = await hold(path);
	try {
		await page.keyboard.press('Control+S');
		const end = Date.now() + STEP_LIMIT_MS;
		while (timeOf() === real && Date.now() < end) await page.waitForTimeout(20);
		await page.locator('.notifications-toasts').getByText('Failed to save').waitFor();
		const whileRefused = timeOf();
		await app.close();
		seen.closedAfterRefusal = { written, unsavedText, file: readFileSync(path, 'utf8'), real, whileRefused, afterClosing: timeOf() };
	} finally {
		letGo();
	}
}

/** The pages of the two formatted views that are in view, the left one first. */
async function sideBySide(page: Page): Promise<[FrameLocator, FrameLocator]> {
	await expectCount(page.locator('iframe.webview:visible'), 2);
	const views = await page.locator('iframe.webview:visible').all();
	const boxes = await Promise.all(views.map(async (view) => (await view.boundingBox())!.x));
	return [boxes[0]! < boxes[1]! ? 0 : 1, boxes[0]! < boxes[1]! ? 1 : 0].map((i) =>
		views[i]!.contentFrame().frameLocator('iframe#active-frame'),
	) as [FrameLocator, FrameLocator];
}

async function typeInTwoViews(page: Page, work: string, seen: WindowObservations): Promise<void> {
	const name = 'two-views.md';
	await openAtEndOfText(page, name);
	await page.getByRole('button', { name: /^Split Editor Right/ }).first().click();
	const [first, second] = (await sideBySide(page)).map((view) => view.locator('.cm-content')) as [Locator, Locator];
	const keys: [string, string] = ['L', 'R'];
	// A view that is still opening can take the focus away from the other one.
	await second.getByText(OPENED_TEXT).waitFor();
	const shownWhereTyped: string[] = [];
	const typeAndWait = async (typedIn: Locator, key: string, other: Locator) => {
		await goToEndOfText(page, typedIn);
		await page.keyboard.type(key);
		await page.waitForTimeout(100);
		shownWhereTyped.push(await viewText(typedIn));
		await page.waitForTimeout(900);
		return viewText(other);
	};
	const shownInSecond = await typeAndWait(first, keys[0], second);
	const shownInFirst = await typeAndWait(second, keys[1], first);
	await page.keyboard.press('Control+S');
	await page.waitForTimeout(1000);
	seen.twoViews = {
		openedText: OPENED_TEXT,
		keys,
		shownWhereTyped,
		shownInSecond,
		shownInFirst,
		bytesAfterSaving: readFileSync(join(work, name)).toString('base64'),
	};
}

/** The addresses of `IMAGES_FILE` with the file of each and the width of its picture. */
const IMAGES: { address: string; file: string; width: number }[] = [
	{ address: 'near.png', file: 'docs/near.png', width: 30 },
	{ address: '../up.png', file: 'up.png', width: 31 },
	{ address: '/images/root.png', file: 'images/root.png', width: 32 },
	{ address: '<../images/képem 1.png>', file: 'images/képem 1.png', width: 33 },
	{ address: '../../outside.png', file: '../outside.png', width: 34 },
];
const MISSING_IMAGE = { address: 'later.png', file: 'docs/later.png' };
const IMAGES_FILE = 'pictures.md';
const WEB_IMAGE = 'https://example.com/a.png';
const IMAGE_LIMIT_MS = 5000;

function writeImagesDocument(work: string): void {
	for (const folder of ['docs', 'images']) mkdirSync(join(work, folder));
	for (const { file, width } of IMAGES) writeFileSync(join(work, file), picture(width, 20));
	const addresses = [...IMAGES.map(({ address }) => address), MISSING_IMAGE.address, WEB_IMAGE];
	writeFileSync(join(work, 'docs', IMAGES_FILE), `${OPENED_TEXT}\n\n${addresses.map((address) => `![${address}](${address})\n`).join('\n')}`);
}

async function showImages(page: Page, work: string, seen: WindowObservations): Promise<void> {
	await (await explorerItem(page, 'docs')).click();
	const content = await openAtEndOfText(page, IMAGES_FILE);
	/** The description of each image is its address. */
	const widthOf = (address: string) =>
		content.locator('img.cm-image').evaluateAll(
			(images, wanted) => (images as HTMLImageElement[]).find(({ alt }) => alt === wanted)?.naturalWidth ?? 0,
			address,
		);
	const waitForWidth = async (address: string, width: number) => {
		const start = Date.now();
		let shownWidth = await widthOf(address);
		while (shownWidth !== width && Date.now() - start < IMAGE_LIMIT_MS) {
			await page.waitForTimeout(20);
			shownWidth = await widthOf(address);
		}
		return { width, shownWidth, milliseconds: Date.now() - start };
	};
	// The time for all of them to load or to fail.
	await waitForWidth(IMAGES[0]!.address, IMAGES[0]!.width);
	await page.waitForTimeout(1000);
	const widths: Record<string, number> = {};
	for (const { address } of [...IMAGES, MISSING_IMAGE]) widths[address] = await widthOf(address);
	const text = await viewText(content);
	const asMarkdown = [...IMAGES, MISSING_IMAGE].map(({ address }) => address).filter((address) => text.includes(`](${address})`));
	const webBoxes = await content.locator('.cm-image-box .cm-image-server').allTextContents();
	const written: NonNullable<WindowObservations['images']>['written'] = {};
	for (const [{ address, file }, width] of [[IMAGES[0]!, 50], [MISSING_IMAGE, 51]] as const) {
		writeFileSync(join(work, file), picture(width, 20));
		written[address] = await waitForWidth(address, width);
	}
	seen.images = { widths, asMarkdown, webBoxes, written };
}

const CODE_FILE = 'colours.md';

async function showCode(page: Page, seen: WindowObservations): Promise<void> {
	const content = await openAtEndOfText(page, CODE_FILE);
	const part = content.locator('.cm-code-keyword');
	const colourOf = (element: Locator) => element.evaluate((one) => getComputedStyle(one).color);
	// Playwright waits for the part, because its grammar comes from the package first.
	seen.code = {
		keyword: await part.textContent({ timeout: STEP_LIMIT_MS }).catch(() => null),
		colour: (await part.count()) ? await colourOf(part) : '',
		textColour: await colourOf(content.locator('.cm-line').first()),
	};
}

const KEYWORD_STYLE = 'background';

const SIZED_FILE = 'sized.md';
const USER_SIZE = 16;
const FOLDER_SIZE = 20;
const folderSettings = (work: string) => join(work, '.vscode', 'settings.json');

function writeSizedFolder(work: string): void {
	writeFileSync(join(work, SIZED_FILE), `${OPENED_TEXT}\n`);
	mkdirSync(join(work, '.vscode'));
	writeFileSync(folderSettings(work), JSON.stringify({ 'editor.fontSize': FOLDER_SIZE }));
}

/** Steps the size with "A+", resets it, and then changes the user's size by hand. */
async function changeTextSize(page: Page, work: string, settingsFile: string, seen: WindowObservations): Promise<void> {
	const content = page.locator('iframe.webview:visible').contentFrame().frameLocator('iframe#active-frame').locator('.cm-content');
	await content.waitFor({ timeout: STEP_LIMIT_MS });
	const sizeIn = (file: string) => (JSON.parse(readFileSync(file, 'utf8')) as Record<string, number | undefined>)['editor.fontSize'];
	const textSize = () => content.evaluate((element) => parseFloat(getComputedStyle(element).fontSize));
	seen.textSize = [];
	/** Waits for the expected size, and notes what there is then. */
	const note = async (after: string, expected: number) => {
		const end = Date.now() + STEP_LIMIT_MS;
		while ((await textSize()) !== expected && Date.now() < end) await page.waitForTimeout(100);
		seen.textSize!.push({ after, text: await textSize(), user: sizeIn(settingsFile), workspace: sizeIn(folderSettings(work)) });
	};
	await note('the file is opened', FOLDER_SIZE);
	await page.locator('iframe.webview:visible').contentFrame().frameLocator('iframe#active-frame').getByRole('button', { name: 'A+' }).click();
	await note('"A+"', FOLDER_SIZE + 1);
	await chooseCommand(page, 'Graspmark: Reset text size');
	await note('"Reset text size"', USER_SIZE);
	const changed = { ...(JSON.parse(readFileSync(settingsFile, 'utf8')) as Record<string, unknown>), 'editor.fontSize': USER_SIZE + 3 };
	// eslint-disable-next-line no-restricted-syntax -- the change while VS Code runs is what is observed
	writeFileSync(settingsFile, JSON.stringify(changed, undefined, '\t'));
	await note('a change by hand', USER_SIZE + 3);
}

/** Changes the setting for the keyword style while two views of the file with code are open, and then opens a third one. */
async function changeKeywordStyle(page: Page, settingsFile: string, seen: WindowObservations): Promise<void> {
	const split = () => page.getByRole('button', { name: /^Split Editor Right/ }).last().click();
	await split();
	const views = (await sideBySide(page)).map((view) => view.locator('.cm-content')) as [Locator, Locator];
	const behindOf = async (content: Locator) => {
		const word = content.locator('.cm-code-given');
		// The grammar comes from the package first.
		await word.waitFor({ timeout: STEP_LIMIT_MS });
		return word.evaluate((one) => getComputedStyle(one).backgroundColor);
	};
	const behind = () => Promise.all(views.map(behindOf));
	const before = await behind();
	// A reload would forget this.
	await views[0].evaluate((element) => element.setAttribute('data-before-change', ''));
	const word = await views[0].locator('.cm-code-given').textContent();

	const settings = readFileSync(settingsFile, 'utf8');
	const changed = { ...(JSON.parse(settings) as Record<string, unknown>), 'graspmark.view.keywordStyle': KEYWORD_STYLE };
	// eslint-disable-next-line no-restricted-syntax -- the change while VS Code runs is what is observed
	writeFileSync(settingsFile, JSON.stringify(changed, undefined, '\t'));
	try {
		const end = Date.now() + STEP_LIMIT_MS;
		let after = await behind();
		while (after.some((colour, index) => colour === before[index]) && Date.now() < end) {
			await page.waitForTimeout(100);
			after = await behind();
		}
		const isSamePage = (await views[0].getAttribute('data-before-change')) !== null;

		await split();
		const third = page.locator('iframe.webview:visible');
		await expectCount(third, 3);
		const boxes = await Promise.all((await third.all()).map(async (view) => ({ view, x: (await view.boundingBox())!.x })));
		const rightmost = boxes.sort((a, b) => b.x - a.x)[0]!.view;
		const later = await behindOf(rightmost.contentFrame().frameLocator('iframe#active-frame').locator('.cm-content'));
		seen.keywordStyle = { word: word ?? '', setting: KEYWORD_STYLE, before, after, isSamePage, later };
	} finally {
		// eslint-disable-next-line no-restricted-syntax -- puts the file back
		writeFileSync(settingsFile, settings);
	}
}

/** How every text begins that Graspmark puts on the clipboard. */
const COPIED_START = 'PlantUML error';

/**
 * Uses the real clipboard for a moment and puts back what it held, except copied files. If somebody else has
 * copied something in the meantime, that stays. Returns whether it did: Windows refuses the clipboard while the
 * screen is locked. Two windows must not do this at the same time.
 */
async function useClipboard(app: ElectronApplication, start: { text: string; html?: string }, use: () => Promise<void>): Promise<boolean> {
	// What was there stays in the process of VS Code: it never reaches a file or an output.
	const isWritten = await app.evaluate(async ({ clipboard }, held) => {
		const image = clipboard.readImage();
		(globalThis as unknown as { before: Record<string, unknown> }).before = {
			text: clipboard.readText(),
			html: clipboard.readHTML(),
			rtf: clipboard.readRTF(),
			...(image.isEmpty() ? {} : { image }),
		};
		// Fails without an error, also while another program has the clipboard open for a moment.
		for (let attempt = 0; attempt < 50; attempt++) {
			clipboard.write(held);
			if (clipboard.readText() === held.text) return true;
			await new Promise((resolve) => setTimeout(resolve, 100));
		}
		return false;
	}, start);
	if (!isWritten) return false;
	try {
		await use();
	} finally {
		await app.evaluate(({ clipboard }, { text, copiedStart }) => {
			const now = clipboard.readText();
			if (now !== text && !now.startsWith(copiedStart)) return;
			const { before } = globalThis as unknown as { before: Record<string, unknown> };
			const held = Object.fromEntries(Object.entries(before).filter(([, value]) => value));
			clipboard.clear();
			if (Object.keys(held).length > 0) clipboard.write(held);
		}, { text: start.text, copiedStart: COPIED_START });
	}
	return true;
}

/** Observes nothing if Windows refuses the clipboard. */
async function pastePlain({ app, page, work, seen }: Window): Promise<void> {
	const clipboardText = 'bold text';
	const clipboardHtml = '<b>bold</b> <i>text</i>';
	const key = 'Ctrl+Shift+V';
	const content = await openAtEndOfText(page, 'paste.md');
	const isUsed = await useClipboard(app, { text: clipboardText, html: clipboardHtml }, async () => {
		await page.keyboard.press('Control+Shift+V');
		// VS Code reads the clipboard a moment later. If nothing comes, the observation shows it.
		const end = Date.now() + STEP_LIMIT_MS;
		while ((await viewText(content)).trim() === OPENED_TEXT && Date.now() < end) await page.waitForTimeout(100);
	});
	if (!isUsed) return;
	await save(page);
	seen.pastedPlain = {
		openedText: OPENED_TEXT,
		clipboardText,
		clipboardHtml,
		key,
		bytesAfterSaving: readFileSync(join(work, 'paste.md')).toString('base64'),
	};
}

const DIAGRAMS_FILE = 'diagrams.md';
const ENDLESS_FILE = 'endless.md';
const INCLUDED_FILE = { name: 'style.puml', text: 'participant Ada' };
const DRAWN_SOURCES = ['@startuml\nclass Order\n@enduml', `@startuml\n!include ${INCLUDED_FILE.name}\n@enduml`];
const FAULTY_SOURCE = '@startuml\nAlice -> Bob: ok\nthis is no plantuml\n@enduml';
const ALL_SOURCES = [...DRAWN_SOURCES, FAULTY_SOURCE];
/** Each call makes two more, so the functions would end only after many years. */
const ENDLESS_SOURCES = [
	`@startuml
!function $double($n)
!if ($n == 0)
!return 1
!endif
!return $double($n - 1) + $double($n - 1)
!endfunction
Alice -> Bob: $double(60)
@enduml`,
	'@startuml\nAlice -> Bob: second\n@enduml',
];
/** PlantUML may take this long. */
const DRAWING_LIMIT_MS = 10000;

function writeDiagramDocuments(work: string): void {
	const write = (name: string, sources: string[]) => {
		const blocks = sources.map((source) => `\`\`\`plantuml\n${source}\n\`\`\`\n`);
		writeFileSync(join(work, name), [`${OPENED_TEXT}\n`, ...blocks].join('\n'));
	};
	write(DIAGRAMS_FILE, ALL_SOURCES);
	write(ENDLESS_FILE, ENDLESS_SOURCES);
	writeFileSync(join(work, INCLUDED_FILE.name), `${INCLUDED_FILE.text}\n`);
}

/** The texts of each drawing that the browser shows. */
const drawingTexts = (content: Locator) =>
	content.locator('.cm-diagram img').evaluateAll((images) =>
		(images as HTMLImageElement[])
			.filter(({ naturalWidth }) => naturalWidth > 0)
			.map(({ src }) => {
				const svg = decodeURIComponent(src.slice(src.indexOf(',') + 1));
				const texts = new DOMParser().parseFromString(svg, 'image/svg+xml').querySelectorAll('text');
				return Array.from(texts, ({ textContent }) => textContent).join(' ');
			}),
	);
/** What is wrong with each source that cannot be drawn. */
const diagramMessages = (content: Locator) => content.locator('.cm-diagram-error').allTextContents();

/** Waits for so many drawings and returns what is there, also when it is something else. */
async function drawingsAfterWaiting(page: Page, content: Locator, count: number): Promise<string[]> {
	const end = Date.now() + STEP_LIMIT_MS;
	let texts = await drawingTexts(content);
	while (texts.length !== count && Date.now() < end) {
		await page.waitForTimeout(50);
		texts = await drawingTexts(content);
	}
	return texts;
}

async function drawDiagrams({ page, seen }: Window): Promise<void> {
	const content = await openAtEndOfText(page, DIAGRAMS_FILE);
	const drawn = await drawingsAfterWaiting(page, content, DRAWN_SOURCES.length);
	seen.diagrams = { file: DIAGRAMS_FILE, sources: ALL_SOURCES, includedFile: INCLUDED_FILE, drawn };
}

/** In the document that `drawDiagrams` leaves open. */
/** Opens the clipboard of Windows for half a second, as another program does. Resolves when it has it. */
function holdClipboard(): Promise<void> {
	const script = [
		`Add-Type -Namespace Test -Name Clipboard -MemberDefinition '[DllImport("user32.dll")] public static extern bool OpenClipboard(IntPtr window); [DllImport("user32.dll")] public static extern bool CloseClipboard();'`,
		'while (-not [Test.Clipboard]::OpenClipboard([IntPtr]::Zero)) { Start-Sleep -Milliseconds 20 }',
		"[Console]::Out.WriteLine('held')",
		'Start-Sleep -Milliseconds 500',
		'[void][Test.Clipboard]::CloseClipboard()',
	].join('\n');
	const program = spawn('powershell', ['-NoProfile', '-Command', script], { stdio: ['ignore', 'pipe', 'ignore'], timeout: STEP_LIMIT_MS });
	return new Promise((resolve, reject) => {
		program.stdout.once('data', () => resolve());
		program.once('error', reject);
		program.once('exit', () => reject(new Error('The clipboard could not be held.')));
	});
}

async function copyError(window: Window): Promise<void> {
	window.seen.errorCopied = await copiedError(window);
	window.seen.errorCopiedWhileHeld = await copiedError(window, holdClipboard);
}

async function copiedError({ app, page }: Window, before?: () => Promise<void>): Promise<{ button: string; clipboard: string } | undefined> {
	const button = 'Copy error and source';
	let clipboard = '';
	const isUsed = await useClipboard(app, { text: 'nothing copied yet' }, async () => {
		await before?.();
		await formatted(page).getByRole('button', { name: button, exact: true }).last().click();
		// If nothing comes, the observation shows it. What somebody else copies stays in the process of VS Code.
		const end = Date.now() + STEP_LIMIT_MS;
		while (!clipboard && Date.now() < end) {
			await page.waitForTimeout(50);
			clipboard = await app.evaluate((electron, start) => {
				const text = electron.clipboard.readText();
				return text.startsWith(start) ? text : '';
			}, COPIED_START);
		}
	});
	return isUsed ? { button, clipboard } : undefined;
}

/**
 * Uses a whole processor core until Graspmark stops the diagram. The tab of `drawDiagrams` stays open behind it: VS Code
 * runs the frames of both in one process, so that one of them could keep it alive.
 */
async function drawEndless({ page, seen }: Window): Promise<void> {
	const typedKey = 'x';
	await openFromExplorer(page, ENDLESS_FILE);
	await viewAfterWaiting(page, 'plain text');
	const opened = Date.now();
	await openFormattedView(page);
	const content = formatted(page).locator('.cm-content');
	await goToEndOfText(page, content);
	const firstLine = content.locator('.cm-line').first();
	let typedKeys = '';
	let slowestKeyMs = 0;
	let drawnMeanwhile: string[] = [];
	let messages: string[] = [];
	const end = opened + DRAWING_LIMIT_MS + STEP_LIMIT_MS;
	while (!messages.length && Date.now() < end) {
		drawnMeanwhile = await drawingTexts(content);
		typedKeys += typedKey;
		const start = Date.now();
		await page.keyboard.type(typedKey);
		while ((await lineTexts(firstLine)).join() !== OPENED_TEXT + typedKeys && Date.now() < end) await page.waitForTimeout(10);
		slowestKeyMs = Math.max(slowestKeyMs, Date.now() - start);
		// As a person types.
		await page.waitForTimeout(100);
		messages = await diagramMessages(content);
	}
	const messageAfterMs = Date.now() - opened;
	const drawnLater = await drawingsAfterWaiting(page, content, 1);
	seen.endlessDiagram = {
		tabs: await tabNames(page),
		openedText: OPENED_TEXT,
		firstLine: (await lineTexts(firstLine)).join(),
		typedKeys,
		slowestKeyMs,
		drawnMeanwhile,
		message: messages.join('\n'),
		messageAfterMs,
		drawnLater,
	};
}

const TABLE_TEXT = `${OPENED_TEXT}\n\n| a | b |\n| - | - |\n| quick | brown |\n`;

/** The point in the window in front of a letter of a cell, on that letter. */
async function letterOfCell(content: Locator, cellText: string, letter: number) {
	const cell = content.locator('td').getByText(cellText, { exact: true });
	const box = (await cell.boundingBox())!;
	const offset = await cell.evaluate((element, at) => {
		const range = document.createRange();
		range.setStart(element.firstChild!, at);
		range.setEnd(element.firstChild!, at + 1);
		const [inside, outside] = [range.getBoundingClientRect(), element.getBoundingClientRect()];
		return { x: inside.left + 1 - outside.left, y: inside.top + inside.height / 2 - outside.top };
	}, letter);
	return { x: box.x + offset.x, y: box.y + offset.y };
}

async function clickTable(page: Page, work: string, seen: WindowObservations): Promise<void> {
	const name = 'table.md';
	const content = await openAtEndOfText(page, name);
	const drawn: NonNullable<WindowObservations['tableClicked']>['drawn'] = [];
	const isDrawn = async () => (await content.locator('table').count()) === 1;
	/** Presses at one letter of the cell, releases at another, types and saves. */
	const select = async (cellText: string, from: number, to: number, keys: string) => {
		await content.locator('td').getByText(cellText, { exact: true }).waitFor();
		const [start, end] = [await letterOfCell(content, cellText, from), await letterOfCell(content, cellText, to)];
		const before = await isDrawn();
		await page.mouse.move(start.x, start.y);
		await page.mouse.down();
		// Longer than the editor needs to learn of its focus.
		await page.waitForTimeout(200);
		if (to !== from) await page.mouse.move(end.x, end.y, { steps: 5 });
		drawn.push({ before, pressed: await isDrawn() });
		await page.mouse.up();
		await page.keyboard.type(keys);
		await save(page);
		return readFileSync(join(work, name)).toString('base64');
	};
	const afterClick = await select('quick', 3, 3, 'X');
	await goToEndOfText(page, content);
	const afterDrag = await select('brown', 1, 4, 'Y');
	seen.tableClicked = { openedText: TABLE_TEXT, drawn, bytesAfterSaving: [afterClick, afterDrag] };
}

function writeWaitingQuestions(work: string): void {
	mkdirSync(join(work, WAITING_FOLDER), { recursive: true });
	writeFileSync(join(work, HIDDEN_QUESTIONS), BELL_TEXT);
	writeFileSync(join(work, '.gitignore'), `${WAITING_FOLDER}/\n${IGNORED_QUESTIONS}\n`);
}

/** Question files outside the opened folder: one is opened on a tab, one lies in a project of Claude Code. */
const TAB_QUESTIONS = join('..', 'outside-tab', 'tab-dialogue.md');
const LISTED_PROJECT = join('..', 'listed');
const LISTED_QUESTIONS = join(LISTED_PROJECT, '.doc', 'listed-dialogue.md');
/** Opened after the question file, so that the tab of that file is not the active one, and is not loaded again. */
const IN_FRONT = join('..', 'outside-tab', 'front.txt');
const bellMemory = (folder: string, name: string) =>
	join(folder, 'user-data', 'User', 'globalStorage', 'zzt108.graspmark', name);

function writeOutsideQuestions(work: string): void {
	for (const file of [TAB_QUESTIONS, LISTED_QUESTIONS]) {
		mkdirSync(dirname(join(work, file)), { recursive: true });
		writeFileSync(join(work, file), BELL_TEXT);
	}
	writeFileSync(join(work, IN_FRONT), 'front\n');
	const projects = { [join(work, LISTED_PROJECT).replace(/\\/g, '/')]: { hasTrustDialogAccepted: true } };
	writeFileSync(join(work, '..', 'portable', 'claude', '.claude.json'), JSON.stringify({ projects }));
}

/**
 * Whether the extension remembers the file, so it has a bell for it. Its rounds do not show in the memory: with the
 * sound off, a window keeps a round of a file outside its folders to itself.
 */
async function isRemembered(folder: string, file: string): Promise<boolean> {
	const entries = bellMemory(folder, 'question-files');
	const end = Date.now() + BELL_LIMIT_MS;
	const isThere = () =>
		existsSync(entries) &&
		readdirSync(entries).some((name) => readFileSync(join(entries, name), 'utf8').toLowerCase() === file.toLowerCase());
	while (!isThere()) {
		if (Date.now() > end) return false;
		await new Promise((resolve) => setTimeout(resolve, 100));
	}
	return true;
}

async function ringOutside({ work, folder, seen }: Window): Promise<void> {
	seen.outsideBells = {
		tab: await isRemembered(folder, join(work, TAB_QUESTIONS)),
		listed: await isRemembered(folder, join(work, LISTED_QUESTIONS)),
	};
}

/** Without the remembered files, only the restored tab can lead to the file after the next start. */
function forgetWhileClosed(work: string): void {
	rmSync(bellMemory(join(work, '..', 'portable'), 'question-files'), { recursive: true, force: true });
}

async function ringRestored({ work, folder, seen }: Window): Promise<void> {
	seen.outsideBells!.restored = await isRemembered(folder, join(work, TAB_QUESTIONS));
}

/** No file is opened. The sound is off, so what the bell has done shows in its memory only. */
async function ringForQuestions({ work, folder, seen }: Window): Promise<void> {
	const memory = diskMemory(join(folder, 'user-data', 'User', 'globalStorage', 'zzt108.graspmark', 'questions'));
	const isRemembered = async (file: string) => {
		const end = Date.now() + BELL_LIMIT_MS;
		while (!(await memory.has(join(work, file), BELL_HEADING))) {
			if (Date.now() > end) return false;
			await new Promise((resolve) => setTimeout(resolve, 100));
		}
		return true;
	};
	const waiting = await isRemembered(HIDDEN_QUESTIONS);
	writeFileSync(join(work, IGNORED_QUESTIONS), BELL_TEXT);
	seen.questionBells = { waiting, written: await isRemembered(IGNORED_QUESTIONS) };
}

async function openSettings(page: Page, seen: WindowObservations): Promise<void> {
	await openAtEndOfText(page, 'bold.md');
	await formatted(page).locator('.graspmark-toolbar button[aria-label="Settings"]').click();
	const names = page.locator('.settings-editor .setting-item-contents .setting-item-title');
	await names.first().waitFor();
	// The screen fills in steps: wait until no more names come.
	for (let before = 0, now = await names.count(); before !== now; ) {
		await page.waitForTimeout(1500);
		[before, now] = [now, await names.count()];
	}
	// It has only the elements of the settings in view, so it is scrolled until it stands still.
	const inView = () =>
		names.evaluateAll((titles) =>
			titles.map((title) => ({
				name: ['.setting-item-category', '.setting-item-label']
					.map((part) => title.querySelector(part)?.textContent?.trim())
					.join(' '),
				top: title.getBoundingClientRect().top,
			})),
		);
	const found = new Set<string>();
	await names.first().hover();
	for (let before = '', now = await inView(); JSON.stringify(now) !== before; now = await inView()) {
		for (const { name } of now) found.add(name);
		before = JSON.stringify(now);
		await page.mouse.wheel(0, 200);
		await page.waitForTimeout(500);
	}
	seen.settingsScreen = [...found];
	// VS Code shows the screen in a window of its own above everything else.
	await page.keyboard.press('Escape');
	await names.first().waitFor({ state: 'hidden' });
}

const TOOLBAR_SETTING = 'graspmark.view.toolbar';
const TOOLBAR_COMMAND = 'Graspmark: Show or hide the toolbar';
/** For the message about a setting that was not written. */
const MESSAGE_LIMIT_MS = 10000;

/**
 * Hides and shows the toolbar in two views of one file, also while the settings file of this test copy
 * cannot be written. Needs the two views that `typeInTwoViews` leaves open.
 */
async function hideToolbar(page: Page, settingsFile: string, seen: WindowObservations): Promise<void> {
	const views = await sideBySide(page);
	const setting = (): unknown => {
		try {
			const settings = JSON.parse(readFileSync(settingsFile, 'utf8')) as Record<string, unknown>;
			return settings[TOOLBAR_SETTING] ?? 'not set';
		} catch {
			return 'unreadable';
		}
	};
	const toolbars = () => Promise.all(views.map((view) => view.locator('.graspmark-toolbar').isVisible()));
	const state = async (): Promise<ToolbarState> => ({
		toolbars: await toolbars(),
		showButtons: await Promise.all(views.map((view) => view.getByRole('button', { name: 'Show toolbar' }).count())),
		setting: setting(),
	});
	/** Waits until both views have the toolbar or neither has it, and returns what is there, also when it is not so. */
	const stateAfterWaiting = async (shown: boolean) => {
		const end = Date.now() + STEP_LIMIT_MS;
		while (!(await toolbars()).every((inView) => inView === shown) && Date.now() < end) await page.waitForTimeout(100);
		return state();
	};
	const hide = () => views[0].getByRole('button', { name: 'Hide toolbar' }).click();

	const before = await stateAfterWaiting(true);
	await hide();
	const hidden = await stateAfterWaiting(false);
	const commandOffered = await chooseCommand(page, TOOLBAR_COMMAND);
	const shownAgain = await stateAfterWaiting(true);

	await chooseCommand(page, 'Notifications: Clear All Notifications');
	const settings = readFileSync(settingsFile, 'utf8');
	// Without its last brace the file still gives its values, but VS Code does not write into it.
	const broken = settings.replace(/\}\s*$/, '');
	// eslint-disable-next-line no-restricted-syntax -- needs a broken file while VS Code runs; no value changes
	writeFileSync(settingsFile, broken);
	try {
		// The time for VS Code to notice the change.
		await page.waitForTimeout(2000);
		await hide();
		const message = page.locator('.notifications-toasts .notification-list-item', { hasText: 'could not be written' });
		// Without it the observation shows what is there instead.
		await message.first().waitFor({ timeout: MESSAGE_LIMIT_MS }).catch(() => undefined);
		// Nothing more should happen, so there is nothing to wait for.
		await page.waitForTimeout(1500);
		const refused = {
			...(await state()),
			messages: await errorMessages(page),
			fileUnchanged: readFileSync(settingsFile, 'utf8') === broken,
		};
		seen.toolbar = { before, hidden, commandOffered, shownAgain, refused };
	} finally {
		// eslint-disable-next-line no-restricted-syntax -- puts the file back
		writeFileSync(settingsFile, settings);
	}
}

/** During a switch a view can go between the look for it and the reading of its text. */
async function textIfThere(page: Page, reading: Promise<string>): Promise<string | undefined> {
	const tooLate = page.waitForTimeout(1000).then(() => undefined);
	return Promise.race([reading.catch(() => undefined), tooLate]);
}

/** All tab groups, the left one first. */
async function groupStates(page: Page): Promise<GroupState[]> {
	const groups = await page.locator('.editor-group-container').all();
	const views = page.locator('iframe.webview:visible');
	// All at once: during a switch a view can go, and Playwright would wait for its place.
	const boxes = await views.evaluateAll((frames) =>
		frames.map((frame) => {
			const { x, width } = frame.getBoundingClientRect();
			return { x, width };
		}),
	);
	const states = await Promise.all(
		groups.map(async (group) => {
			const { x, width } = (await group.boundingBox())!;
			const tabs = await group.locator('.tabs-container .tab').evaluateAll((elements) =>
				elements.map((tab) => ({
					name: tab.querySelector('.label-name')?.textContent ?? '',
					unsaved: tab.classList.contains('dirty'),
				})),
			);
			// VS Code lays the page of a view over the group, outside of its elements.
			const frame = boxes.findIndex((box) => box.x + box.width / 2 > x && box.x + box.width / 2 < x + width);
			const plain = group.locator('.monaco-editor .view-lines').first();
			let view: View = 'neither';
			let text: string | undefined;
			if (frame >= 0) {
				const content = views.nth(frame).contentFrame().frameLocator('iframe#active-frame').locator('.cm-content');
				view = 'formatted view';
				text = await textIfThere(page, viewText(content));
			} else if (await plain.isVisible()) {
				view = 'plain text';
				text = await textIfThere(page, plain.innerText());
			}
			if (text === undefined) view = 'neither';
			const active = await group.evaluate((element) => element.classList.contains('active'));
			return { x, state: { active, tabs, view, text: (text ?? '').trimEnd() } };
		}),
	);
	return states.sort((a, b) => a.x - b.x).map(({ state }) => state);
}

/** When nothing changes any more. A busy computer can need longer than one reading waits for a text. */
async function settledGroupStates(page: Page): Promise<GroupState[]> {
	const began = Date.now();
	for (;;) {
		const states = await groupStates(page);
		// If it stays so, the observation shows it.
		const isReadable = states.every(({ tabs, view }) => !tabs.length || view !== 'neither');
		if (isReadable || Date.now() - began > STEP_LIMIT_MS) return states;
		await page.waitForTimeout(100);
	}
}

const LEFT_FILE = 'left.md';
const PALETTE_FILE = 'palette.md';
const ZEN_FILE = 'zen.md';

/** Needs no open tab and leaves none. */
async function switchFromPalette(page: Page, seen: WindowObservations): Promise<void> {
	await openAtEndOfText(page, PALETTE_FILE);
	// Typing would do the same: a tab that was opened with one click is replaced by the next file.
	await page.locator('.tabs-container .tab.active').dblclick();
	await openFromExplorer(page, EXPLORER_FILE);
	await viewAfterWaiting(page, 'plain text');
	const before = await groupStates(page);
	const offered = await chooseCommand(page, 'Open plain text');
	// Nothing should happen but the message, and without it the observation shows what is there instead.
	const messages = page.locator('.notifications-toasts .notification-list-item');
	await messages.first().waitFor({ timeout: 3000 }).catch(() => undefined);
	seen.fromPalette = { offered, before, after: await groupStates(page), messages: await messages.allInnerTexts() };
	await chooseCommand(page, 'Notifications: Clear All Notifications');
	await closeTabs(page);
}

/** Needs no open tab and leaves none. */
async function startZenMode(page: Page, seen: WindowObservations): Promise<void> {
	const content = await openAtEndOfText(page, ZEN_FILE);
	// Zen Mode hides all that is beside the text.
	const isOn = async () => !(await page.locator('.part.statusbar').isVisible());
	const before = await isOn();
	await pressKeys(page, ['Control', 'K']);
	await page.keyboard.press('z');
	await page.locator('.part.statusbar').waitFor({ state: 'hidden' }).catch(() => undefined);
	await page.waitForTimeout(500);
	seen.zenMode = { openedText: OPENED_TEXT, before, after: await isOn(), shownText: (await viewText(content)).trimEnd() };
	seen.focusReturns = {};
	/** Without a click: that would give the focus to the text. */
	const typeAfter = async (event: string) => {
		await page.waitForTimeout(500);
		await page.keyboard.type('x');
		await page.waitForTimeout(500);
		seen.focusReturns![event] = (await viewText(content)).trimEnd();
		// For the next event the text is as before, and it has the focus.
		await content.click();
		await page.keyboard.press('Control+Home');
		await page.keyboard.press('End');
		if (seen.focusReturns![event] !== OPENED_TEXT) await page.keyboard.press('Backspace');
	};
	await typeAfter('Zen Mode starts');
	await pressKeys(page, ['Control', 'K']);
	await page.keyboard.press('z');
	await page.locator('.part.statusbar').waitFor();
	await typeAfter('Zen Mode ends');
	await page.keyboard.press('F1');
	const palette = page.locator('.quick-input-widget');
	await palette.waitFor();
	// As a person does it. After an Escape at once VS Code did not give the focus back in 6 of 432 tries, and
	// the page got no event that it could use. After 300 ms it did in all of 430. The user accepted this.
	await page.waitForTimeout(300);
	await page.keyboard.press('Escape');
	await palette.waitFor({ state: 'hidden' });
	await typeAfter('the command palette is opened and closed');
	await page.keyboard.press('Control+S');
	await saved(page);
	await closeTabs(page);
}

interface GroupCase {
	name: string;
	/** Which view the left group shows and the right one has before its switch. */
	left: View;
	right: View;
	/** Whether the left group is active when the button of the right one is clicked. */
	leftIsActive: boolean;
	/** Typed into the right file, and the answer to the question of VS Code about it. */
	answer?: 'Cancel' | 'Save' | "Don't Save";
	/** Typed into the left file, which then stays unsaved. */
	typeLeft?: boolean;
}

const GROUP_CASES: GroupCase[] = [
	{ name: 'to the formatted view', left: 'plain text', right: 'plain text', leftIsActive: false },
	{ name: 'to the plain text', left: 'plain text', right: 'formatted view', leftIsActive: false },
	{ name: 'left active, same view', left: 'plain text', right: 'plain text', leftIsActive: true },
	{ name: 'left active, other view', left: 'formatted view', right: 'plain text', leftIsActive: true },
	{ name: 'Cancel', left: 'plain text', right: 'plain text', leftIsActive: false, answer: 'Cancel' },
	{ name: 'Save', left: 'plain text', right: 'formatted view', leftIsActive: false, answer: 'Save' },
	{ name: "Don't Save", left: 'plain text', right: 'plain text', leftIsActive: true, answer: "Don't Save", typeLeft: true },
	{ name: 'Cancel in the formatted view', left: 'plain text', right: 'formatted view', leftIsActive: false, answer: 'Cancel' },
];
const rightFile = (index: number) => `right-${index}.md`;

/** Closes all tabs and drops what is unsaved. */
async function dropTabs(page: Page): Promise<void> {
	await pressKeys(page, ['Control', 'K']);
	await pressKeys(page, ['Control', 'W']);
	const dontSave = page.locator('.monaco-dialog-box').getByRole('button', { name: "Don't Save" });
	const end = Date.now() + STEP_LIMIT_MS;
	// No click may wait for a question that does not come: it would answer the next one.
	while (await page.locator('.tabs-container .tab').count()) {
		if (Date.now() > end) throw new Error('A tab stays open.');
		if (await dontSave.isVisible()) await dontSave.click({ force: true, timeout: 1000 }).catch(() => undefined);
		await page.waitForTimeout(50);
	}
	// An empty group closes a moment after its last tab. Until then the next file would open beside it.
	await expectCount(page.locator('.editor-group-container'), 1);
}

/**
 * Clicks the button of the right one of two tab groups, whose only tab it is. Needs the setting that shows
 * the buttons in groups that are not active too. Leaves no tab open.
 */
async function switchInGroups({ page, work, seen }: Window, cases: typeof GROUP_CASES): Promise<void> {
	seen.inGroups = [];
	const group = (at: 0 | 1) => page.locator('.editor-group-container').nth(at);
	const openPinned = async (name: string, view: View, typedKeys: string) => {
		await (await explorerItem(page, name)).dblclick();
		await page.locator('.tabs-container .tab.active').filter({ hasText: name }).waitFor();
		await viewAfterWaiting(page, 'plain text');
		if (view === 'formatted view') {
			await openFormattedView(page);
			await goToEndOfText(page, formatted(page).locator('.cm-content'));
		} else {
			await page.locator('.editor-instance .monaco-editor .view-lines').first().getByText(OPENED_TEXT).click();
			await page.keyboard.press('End');
		}
		if (!typedKeys) return;
		await page.keyboard.type(typedKeys);
		await page.locator('.tabs-container .tab.active.dirty').waitFor();
	};
	for (const [index, { name, left, right, leftIsActive, answer, typeLeft }] of cases.entries()) {
		await openPinned(LEFT_FILE, left, typeLeft ? 'L' : '');
		await openPinned(rightFile(index), right, answer ? 'x' : '');
		await pressKeys(page, ['Control', 'Alt', 'ArrowRight']);
		await expectCount(page.locator('.editor-group-container'), 2);
		if (leftIsActive) await group(0).locator('.tabs-container .tab').click();
		// The buttons follow the active group a moment later.
		await page.waitForTimeout(700);
		const before = await settledGroupStates(page);
		const button = group(1).getByRole('button', { name: /^Open (formatted view|plain text)/ });
		const label = await button.getAttribute('aria-label');
		await button.click();
		const dialog = page.locator('.monaco-dialog-box');
		let asked = false;
		if (answer) {
			asked = await dialog.waitFor({ timeout: 5000 }).then(() => true, () => false);
			await page.waitForTimeout(ANSWER_DELAY_MS);
			// With "force", because the question closes so fast that Playwright would wait for its button again.
			if (asked) await dialog.getByRole('button', { name: answer, exact: true }).click({ force: true });
		}
		if (answer !== 'Cancel') {
			const [, { view }] = before as [GroupState, GroupState];
			const end = Date.now() + STEP_LIMIT_MS;
			const isSwitched = (now: GroupState | undefined) => !!now?.text && now.view !== 'neither' && now.view !== view;
			// If it never switches, the observation shows what is there instead.
			while (!isSwitched((await groupStates(page))[1]) && Date.now() < end) await page.waitForTimeout(100);
		}
		// Long enough for an empty tab to close, and for a change that should not come.
		await page.waitForTimeout(1500);
		const after = await settledGroupStates(page);
		const fileText = readFileSync(join(work, rightFile(index)), 'utf8');
		let textAfterLaterKeys: string | undefined;
		if (answer === 'Cancel' && right === 'formatted view') {
			// Without a click.
			await page.keyboard.type('y');
			await page.waitForTimeout(500);
			textAfterLaterKeys = (await settledGroupStates(page))[1]?.text;
		}
		seen.inGroups.push({ name, before, button: label ?? '', asked, after, fileText, textAfterLaterKeys });
		await dropTabs(page);
	}
}

async function expectCount(elements: Locator, count: number): Promise<void> {
	const end = Date.now() + STEP_LIMIT_MS;
	while ((await elements.count()) !== count) {
		if (Date.now() > end) throw new Error(`Found ${await elements.count()} instead of ${count}.`);
		await elements.page().waitForTimeout(100);
	}
}

/** The first view of a file, both ways to switch it, and a letter typed and saved. */
async function switchAndType(page: Page, work: string, seen: WindowObservations): Promise<void> {
	await openFromExplorer(page, EXPLORER_FILE);
	// The first view that appears counts: a formatted view may take longer than a plain one.
	await page.locator('.tabs-container .tab.active').waitFor();
	await page.waitForTimeout(2000);
	const firstView = await currentView(page);
	seen.openedFromExplorer = { file: EXPLORER_FILE, view: firstView };

	let view = firstView;
	for (const using of ['button', 'button', 'Shift+Alt+V', 'Shift+Alt+V'] as const) {
		const to: View = view === 'plain text' ? 'formatted view' : 'plain text';
		const switched = await switchView(page, view, using, to);
		seen.switches.push(switched);
		view = switched.to;
	}

	const file = join(work, 'alpha.md');
	await openFromExplorer(page, 'alpha.md');
	// With the wrong priority the formatted view is already there.
	if (firstView === 'plain text') {
		await viewAfterWaiting(page, 'plain text');
		await openFormattedView(page);
	}
	const content = formatted(page).locator('.cm-content');
	await content.getByText(OPENED_TEXT).waitFor();
	const shownText = await content.innerText();
	const toolbar = formatted(page).locator('.graspmark-toolbar');
	const toolbarDisplay = (await toolbar.count())
		? await toolbar.evaluate((element) => getComputedStyle(element).display)
		: 'no toolbar';
	await goToEndOfText(page, content);
	const typedKeys = 'x';
	await page.keyboard.type(typedKeys);
	await page.locator('.tabs-container .tab.active.dirty').waitFor();
	await page.keyboard.press('Control+S');
	await page.locator('.tabs-container .tab.active:not(.dirty)').waitFor();
	seen.typed = {
		openedText: OPENED_TEXT,
		typedKeys,
		shownText,
		toolbarDisplay,
		bytesAfterSaving: readFileSync(file).toString('base64'),
	};
}

const LINKS_FILE = 'links.md';
const LINKED_FILE = 'b.md';
const PROGRAM_FILE = 'run.cmd';
const WRITTEN_FILE = 'started.txt';
const HIDDEN_FOLDER = 'hidden';
const SEARCH_KEYS = ['Control', 'Shift', 'F'];

interface LinkCase {
	address: string;
	/** `LINKED_FILE` is open in this view, in a tab of the same group, of the other one, or of both. */
	open?: { as: View; group: 'same' | 'other' | 'both' };
	/** `LINKED_FILE` was open before, so VS Code knows its name. */
	wasOpen?: boolean;
	/** The Search view covers the Explorer. */
	isExplorerCovered?: boolean;
}

const LINK_CASES: LinkCase[] = [
	{ address: 'b.md' },
	{ address: 'b.md', open: { as: 'formatted view', group: 'same' } },
	{ address: 'b.md', open: { as: 'plain text', group: 'same' } },
	{ address: 'b.md', open: { as: 'formatted view', group: 'other' } },
	{ address: 'b.md', open: { as: 'plain text', group: 'other' } },
	{ address: 'b.md', open: { as: 'formatted view', group: 'both' } },
	{ address: 'B.md', open: { as: 'plain text', group: 'same' } },
	{ address: 'notes.txt' },
	{ address: 'sub', isExplorerCovered: true },
	{ address: HIDDEN_FOLDER, isExplorerCovered: true },
	{ address: 'gone.md' },
	{ address: 'https://a.example/x?q=a%26b' },
	{ address: 'notes.txt#L20-L30' },
	{ address: 'b.md#two' },
	{ address: 'b.md#two', open: { as: 'formatted view', group: 'same' } },
	{ address: 'b.md#two', open: { as: 'plain text', group: 'same' } },
	{ address: 'B.md#two', wasOpen: true },
	{ address: 'b.md#gone' },
	{ address: '#gone' },
	{ address: 'command:workbench.action.closeAllEditors' },
	{ address: 'x[y](command:z).md' },
	{ address: PROGRAM_FILE },
];
const LINK_SETTINGS = { 'files.exclude': { [`**/${HIDDEN_FOLDER}`]: true } };

function writeLinkFiles(work: string): void {
	const lines = (named: Record<number, string>) =>
		Array.from({ length: 300 }, (_line, index) => `${named[index + 1] ?? `text ${index + 1}`}\n`).join('');
	const addresses = [...new Set(LINK_CASES.map(({ address }) => address))];
	// An empty line between them, so that a click beside a link hits no other one.
	writeFileSync(join(work, LINKS_FILE), addresses.map((address, index) => `[link ${index}.](<${address}>)\n\n`).join(''));
	writeFileSync(join(work, LINKED_FILE), lines({ 1: '# One', 99: '', 100: '## Two', 101: '' }));
	writeFileSync(join(work, 'notes.txt'), lines({}));
	writeFileSync(join(work, PROGRAM_FILE), `@rem A program\r\n@echo started> "%~dp0${WRITTEN_FILE}"\r\n`);
	for (const folder of ['sub', HIDDEN_FOLDER]) {
		mkdirSync(join(work, folder));
		writeFileSync(join(work, folder, 'in.txt'), 'in\n');
	}
}

/** The first of these lines that is wholly below the top of the text. */
const topLineOf = (lines: Locator, isPlain: boolean) =>
	lines.evaluateAll((elements, plain) => {
		// Headings that VS Code keeps at the top of a plain text cover its lines.
		const cover = plain && elements[0]?.closest('.monaco-editor')?.querySelector('.sticky-widget');
		const area = elements[0]?.closest(plain ? '.monaco-editor' : '.cm-scroller')?.getBoundingClientRect();
		const top = Math.max(area?.top ?? 0, cover ? cover.getBoundingClientRect().bottom : 0) - 1;
		return elements
			.map((element) => {
				const copy = element.cloneNode(true) as Element;
				copy.querySelectorAll('.cm-code-buttons').forEach((buttons) => buttons.remove());
				return { place: element.getBoundingClientRect(), text: copy.textContent ?? '' };
			})
			.filter(({ place, text }) => place.top >= top && place.height > 0 && text.trim() !== '')
			.sort((a, b) => a.place.top - b.place.top)[0]
			?.text.replace(/\u00a0/g, ' ') ?? '';
	}, isPlain);

/** Nothing if the line with the cursor is not in the window. */
const cursorPlaceOf = (group: Locator) =>
	group.evaluate((element) => {
		const window = element.querySelector('.monaco-editor .overflow-guard')?.getBoundingClientRect();
		const cursor = element.querySelector('.monaco-editor .cursors-layer .cursor')?.getBoundingClientRect();
		return window && cursor && cursor.height > 0 ? (cursor.top - window.top) / window.height : undefined;
	});

async function linkState(page: Page, work: string): Promise<LinkState> {
	const states = await groupStates(page);
	const elements = await page.locator('.editor-group-container').all();
	const views = page.locator('iframe.webview:visible');
	const groups = await Promise.all(
		elements.map(async (group) => {
			const { x, width } = (await group.boundingBox())!;
			const tabs = await group.locator('.tabs-container .tab').evaluateAll((all) =>
				all.map((tab) => ({
					name: tab.querySelector('.label-name')?.textContent ?? '',
					inFront: tab.classList.contains('active'),
					// VS Code writes the name of a tab that the next file replaces in italics.
					lasting: !tab.querySelector('.italic'),
				})),
			);
			const frames = await views.evaluateAll((all) => all.map((frame) => frame.getBoundingClientRect().x));
			const frame = frames.findIndex((left) => left >= x - 1 && left < x + width);
			const plain = group.locator('.monaco-editor .view-lines .view-line');
			const lines = frame < 0 ? plain : views.nth(frame).contentFrame().frameLocator('iframe#active-frame').locator('.cm-line');
			return { x, tabs, cursorPlace: frame < 0 ? await cursorPlaceOf(group) : undefined, topLine: (await textIfThere(page, topLineOf(lines, frame < 0))) ?? '' };
		}),
	);
	groups.sort((a, b) => a.x - b.x);
	const explorer = page.locator('.explorer-folders-view');
	const cursor = page.locator('[id="status.editor.selection"]');
	return {
		groups: groups.map(({ tabs, topLine, cursorPlace }, index) => ({
			active: states[index]?.active ?? false,
			tabs,
			view: states[index]?.view ?? 'neither',
			topLine,
			cursorPlace,
		})),
		cursor: (await cursor.count()) ? (await cursor.innerText()).trim() : '',
		messages: await page.locator('.notifications-toasts .notification-list-item-message').evaluateAll((messages) =>
			messages.map((message) => ({ text: message.textContent ?? '', links: message.querySelectorAll('a').length })),
		),
		...((await explorer.isVisible()) && {
			explorer: await explorer.locator('.monaco-list-row.selected .label-name').allInnerTexts(),
		}),
		files: readdirSync(work),
	};
}

/** What is there when nothing has changed for a second. */
async function settledLinkState(page: Page, work: string): Promise<LinkState> {
	const end = Date.now() + STEP_LIMIT_MS;
	let last = '';
	let since = Date.now();
	for (;;) {
		const state = await linkState(page, work);
		const now = JSON.stringify(state);
		if (now !== last) [last, since] = [now, Date.now()];
		if (Date.now() - since > 1000 || Date.now() > end) return state;
		await page.waitForTimeout(100);
	}
}

/** The formatted view that holds the links: there can be another one beside it. */
async function linkInView(page: Page, text: string): Promise<Locator> {
	const views = page.locator('iframe.webview:visible');
	const end = Date.now() + STEP_LIMIT_MS;
	for (;;) {
		for (const view of await views.all()) {
			const link = view.contentFrame().frameLocator('iframe#active-frame').getByText(text, { exact: true });
			if (await link.count().catch(() => 0)) return link;
		}
		if (Date.now() > end) throw new Error(`"${text}" is not in view.`);
		await page.waitForTimeout(50);
	}
}

/**
 * Moves the tab in front into a second group. In two slow runs the first press did nothing, probably because the view
 * was still opening. So the keys are pressed again, but only while there is no second group.
 */
async function moveToNewGroup(page: Page): Promise<void> {
	const second = page.locator('.editor-group-container').nth(1);
	for (let press = 1; press <= 3; press++) {
		await pressKeys(page, ['Control', 'Alt', 'ArrowRight']);
		if (await second.waitFor({ timeout: 5000 }).then(() => true, () => false)) break;
	}
	await expectCount(page.locator('.editor-group-container'), 2);
}

/** Opens links with Ctrl+click. Each case begins with an empty window. */
async function openLinks({ app, page, work, seen }: Window, cases: LinkCase[]): Promise<void> {
	seen.openedLinks = [];
	const addresses = [...new Set(LINK_CASES.map(({ address }) => address))];
	// A second lock: also a wrong answer to the question about a website would reach no browser.
	await app.evaluate(({ shell }) => {
		shell.openExternal = async () => undefined;
	});
	const openIn = async (file: string, view: View) => {
		await (await explorerItem(page, file)).dblclick();
		await page.locator('.editor-group-container.active .tab.active').filter({ hasText: file }).waitFor();
		await viewAfterWaiting(page, 'plain text');
		if (view === 'formatted view') await openFormattedView(page);
	};
	for (const { address, open, wasOpen, isExplorerCovered } of cases) {
		if (wasOpen) {
			await openIn(LINKED_FILE, 'plain text');
			await dropTabs(page);
		}
		if (open && open.group !== 'other') await openIn(LINKED_FILE, open.as);
		if (open?.group === 'both') {
			await page.getByRole('button', { name: /^Split Editor Right/ }).first().click();
			await expectCount(page.locator('.editor-group-container'), 2);
			await expectCount(page.locator('iframe.webview:visible'), 2);
		}
		// `openFormattedView` waits for a new page, and the other group may show an old one.
		if (open?.group === 'both') {
			await (await explorerItem(page, LINKS_FILE)).dblclick();
			await page.locator('.editor-group-container.active').getByRole('button', { name: /^Open formatted view/ }).click();
		} else {
			await openIn(LINKS_FILE, 'formatted view');
		}
		if (open?.group === 'other') {
			await openIn(LINKED_FILE, open.as);
			await moveToNewGroup(page);
			// A view that has just moved can take the focus back a moment later.
			await settledLinkState(page, work);
			// Else the right group would have the focus already, and a host that names no group would seem to work.
			await pressKeys(page, ['Control', '1']);
			await page.locator('.editor-group-container.active .tab.active').filter({ hasText: LINKS_FILE }).waitFor();
		}
		if (isExplorerCovered) {
			await pressKeys(page, SEARCH_KEYS);
			await page.locator('.explorer-folders-view').waitFor({ state: 'hidden' });
		}
		const before = await settledLinkState(page, work);
		const link = await linkInView(page, `link ${addresses.indexOf(address)}.`);
		await link.click({ modifiers: ['Control'] });
		const opened: Omit<OpenedLink, 'after'> = { address, ...(open && { openedAs: open.as }), before };
		if (address.startsWith('https:')) {
			const dialog = page.locator('.monaco-dialog-box');
			await dialog.waitFor();
			opened.question = await dialog.innerText();
			await page.waitForTimeout(ANSWER_DELAY_MS);
			await dialog.getByRole('button', { name: 'Cancel', exact: true }).click();
			await dialog.waitFor({ state: 'detached' });
		}
		// Every link does something. If this one does not, the observation shows it.
		const focus = ({ groups, messages, explorer }: LinkState) => JSON.stringify([groups, messages, explorer]);
		const end = Date.now() + JOIN_LIMIT_MS;
		while (!opened.question && focus(await linkState(page, work)) === focus(before) && Date.now() < end) await page.waitForTimeout(50);
		const after = await settledLinkState(page, work);
		if (address === PROGRAM_FILE) {
			spawnSync('cmd', ['/c', join(work, PROGRAM_FILE)], { windowsHide: true });
			opened.writtenByProgram = readdirSync(work).filter((name) => !after.files.includes(name));
		}
		seen.openedLinks.push({ ...opened, after });
		await chooseCommand(page, 'Notifications: Clear All Notifications');
		if (isExplorerCovered) {
			await pressKeys(page, EXPLORER_KEYS);
			await page.locator('.explorer-folders-view').waitFor();
		}
		await dropTabs(page);
	}
}

/** For the pages that Claude opens. `ASKED_FILE` is the question file. */
const ASKED_FILE = 'questions.md';
/** Another question file, in which the user answers. */
const ANSWERED_FILE = 'questions-2.md';
const NOTES_FILE = 'notes.md';
const PLAIN_NOTES_FILE = 'notes.txt';
const OTHER_FILE = 'other.md';
/** Each Markdown file opens at once in the formatted view, on a tab of its own. */
const PAGE_SETTINGS = {
	'workbench.editor.enablePreview': false,
	'workbench.editorAssociations': { '*.md': 'graspmark.formattedView' },
};
const KEYS_MEANWHILE = 'bcdefghijk';
const KEYS_LATER = 'z';

function writePageFiles(work: string): void {
	writeFileSync(join(work, ASKED_FILE), `# Round 1\n\n- [ ] done ${SEND_SIGN}\n`);
	for (const name of [ANSWERED_FILE, NOTES_FILE, PLAIN_NOTES_FILE, OTHER_FILE]) writeFileSync(join(work, name), `${OPENED_TEXT}\n`);
}

/** The groups, the left one first. */
async function groupsInOrder(page: Page): Promise<Locator[]> {
	const groups = await page.locator('.editor-group-container').all();
	const places = await Promise.all(groups.map(async (group) => ({ group, x: (await group.boundingBox())?.x ?? 0 })));
	return places.sort((one, other) => one.x - other.x).map(({ group }) => group);
}

/** The place of the active group, counted from the left. */
async function activeGroup(page: Page): Promise<number> {
	const groups = await groupsInOrder(page);
	const active = await Promise.all(groups.map((group) => group.evaluate((element) => element.classList.contains('active'))));
	return active.indexOf(true);
}

const frontTab = async (group: Locator) => (await group.locator('.tab.active .label-name').allInnerTexts()).join();

async function tabsInGroups(page: Page): Promise<TabsInGroups> {
	const groups = await Promise.all(
		(await groupsInOrder(page)).map((group) =>
			group.locator('.tabs-container .tab').evaluateAll((tabs) =>
				tabs
					.map((tab) => {
						const name = tab.querySelector('.label-name')?.textContent ?? '';
						return tab.classList.contains('active') ? `[${name}]` : name;
					})
					.join(', '),
			),
		),
	);
	if (groups.length > 2) throw new Error(`There are ${groups.length} groups.`);
	return [groups[0] ?? '', groups[1] ?? ''];
}

/** The text that this group shows. VS Code lays the page of a view over the group, outside of its elements. */
async function textOfGroup(page: Page, at: number): Promise<Locator> {
	const { x, width } = (await (await groupsInOrder(page))[at]!.boundingBox())!;
	const frames = page.locator('iframe.webview:visible');
	const middles = await frames.evaluateAll((all) =>
		all.map((frame) => frame.getBoundingClientRect()).map((box) => box.x + box.width / 2),
	);
	const frame = middles.findIndex((middle) => middle > x && middle < x + width);
	if (frame < 0) return (await groupsInOrder(page))[at]!.locator('.monaco-editor .view-lines').first();
	return frames.nth(frame).contentFrame().frameLocator('iframe#active-frame').locator('.cm-content');
}

/** Clicks into the text of the file that this group has in front, so that the user is there. */
async function goInto(page: Page, at: number): Promise<void> {
	const end = Date.now() + STEP_LIMIT_MS;
	for (;;) {
		// The page of the file before can still be there for a moment.
		const line = (await textOfGroup(page, at)).getByText(OPENED_TEXT);
		if (await line.isVisible().catch(() => false)) {
			await line.click();
			break;
		}
		if (Date.now() > end) throw new Error(`The text of group ${at + 1} did not come.`);
		await page.waitForTimeout(50);
	}
	// VS Code hears of a click in a view about 0.2 seconds later. Until then the next file would open in the other group.
	while ((await activeGroup(page)) !== at) {
		if (Date.now() > end) throw new Error(`Group ${at + 1} did not become the active one.`);
		await page.waitForTimeout(20);
	}
	await page.keyboard.press('End');
}

/** Opens a file in the group that is active, which is this one. */
async function openInGroup(page: Page, at: number, name: string): Promise<void> {
	await (await explorerItem(page, name)).click();
	const end = Date.now() + STEP_LIMIT_MS;
	while ((await frontTab((await groupsInOrder(page))[at]!)) !== name) {
		if (Date.now() > end) throw new Error(`"${name}" did not open in group ${at + 1}.`);
		await page.waitForTimeout(50);
	}
}

/** Two groups, both with `OTHER_FILE`. The right one is active. */
async function openTwoGroups(page: Page): Promise<void> {
	await openInGroup(page, 0, OTHER_FILE);
	await goInto(page, 0);
	await page.getByRole('button', { name: /^Split Editor Right/ }).first().click();
	await expectCount(page.locator('.editor-group-container'), 2);
	await goInto(page, 1);
}

/** What is open before the question comes. The user types in `typedIn`. */
const PAGE_CASES: { typedIn: string; at: 0 | 1; open(page: Page): Promise<void> }[] = [
	...[NOTES_FILE, PLAIN_NOTES_FILE].map((typedIn) => ({
		typedIn,
		at: 0 as const,
		open: (page: Page) => openInGroup(page, 0, typedIn),
	})),
	{
		typedIn: ANSWERED_FILE,
		at: 0,
		async open(page) {
			await openInGroup(page, 0, ASKED_FILE);
			await openInGroup(page, 0, ANSWERED_FILE);
		},
	},
	{
		typedIn: NOTES_FILE,
		at: 0,
		async open(page) {
			await openTwoGroups(page);
			await openInGroup(page, 1, ASKED_FILE);
			await openInGroup(page, 1, OTHER_FILE);
			await goInto(page, 0);
			await openInGroup(page, 0, NOTES_FILE);
		},
	},
	{
		// In plain text VS Code does not give the group back by itself, as it does in a view after about 0.1 seconds.
		typedIn: PLAIN_NOTES_FILE,
		at: 0,
		async open(page) {
			await openTwoGroups(page);
			await goInto(page, 0);
			await openInGroup(page, 0, PLAIN_NOTES_FILE);
		},
	},
	{
		typedIn: NOTES_FILE,
		at: 1,
		async open(page) {
			await openTwoGroups(page);
			await openInGroup(page, 1, NOTES_FILE);
		},
	},
];

/** Asks the window in the way of the bridge, which itself opens only files with the name of a question file. */
function askWindow({ port, token }: WindowFile, name: RequestName, path?: string): Promise<unknown> {
	const body = JSON.stringify({ path });
	const headers = {
		Host: addressOf(port),
		Authorization: keyHeader(token),
		'Content-Type': 'application/json',
		'Content-Length': Buffer.byteLength(body),
	};
	return new Promise((resolve, reject) => {
		const asked = request({ host: HOST, port, path: `/${name}`, method: 'POST', agent: false, headers }, (response) => {
			let text = '';
			response.setEncoding('utf8').on('data', (part: string) => (text += part));
			response.on('error', reject);
			response.on('end', () => resolve(JSON.parse(text)));
		});
		asked.on('error', reject);
		asked.end(body);
	});
}

/** The small file that the window writes for the bridge when it listens. */
async function windowFileOf(page: Page, folder: string): Promise<WindowFile> {
	const windows = join(graspmarkHome(folder), WINDOWS_FOLDER);
	const end = Date.now() + STEP_LIMIT_MS;
	for (;;) {
		const names = existsSync(windows) ? readdirSync(windows).filter((name) => name.endsWith(WINDOW_FILE_END)) : [];
		if (names[0]) return JSON.parse(readFileSync(join(windows, names[0]), 'utf8')) as WindowFile;
		if (Date.now() > end) throw new Error('The window does not listen for the bridge.');
		await page.waitForTimeout(100);
	}
}

/** Lets a question file open in each case while the user types. */
async function openPages({ page, work, folder, seen }: Window): Promise<void> {
	seen.pagesOpened = [];
	const window = await windowFileOf(page, folder);
	for (const { typedIn, at, open } of PAGE_CASES) {
		const path = join(work, typedIn);
		writeFileSync(path, `${OPENED_TEXT}\n`);
		await open(page);
		await goInto(page, at);
		const before = await tabsInGroups(page);
		const { lastFocus } = (await askWindow(window, 'hello')) as { lastFocus: number };
		const hasFocus = Date.now() - lastFocus < 1000;
		const asked = askWindow(window, 'open', join(work, ASKED_FILE));
		await page.keyboard.type(KEYS_MEANWHILE, { delay: 100 });
		const answer = await asked;
		// A page that still loads could take the keyboard a moment later.
		await page.waitForTimeout(2000);
		await page.keyboard.type(KEYS_LATER);
		await page.waitForTimeout(ANSWER_DELAY_MS);
		await page.keyboard.press('Control+S');
		await page.waitForTimeout(1000);
		const after = await tabsInGroups(page);
		seen.pagesOpened.push({
			typedIn,
			group: at === 0 ? 'left' : 'right',
			file: ASKED_FILE,
			hasFocus,
			before,
			after,
			answer,
			activeGroup: (await activeGroup(page)) === 0 ? 'left' : 'right',
			openedText: OPENED_TEXT,
			typedKeys: KEYS_MEANWHILE + KEYS_LATER,
			savedText: readFileSync(path, 'utf8'),
		});
		await dropTabs(page);
	}
}

/** The names of the files below a folder, with size and time. */
function printOf(folder: string): string[] {
	if (!existsSync(folder)) return [];
	return readdirSync(folder).map((name) => {
		const { size, mtimeMs } = statSync(join(folder, name));
		return `${name} ${size} ${mtimeMs}`;
	});
}

const copyFolder = (folder: string) => join(graspmarkHome(folder), 'bridge');

/** The extension copies the bridge at its start, and nothing waits for that. */
async function lookAtBridgeCopy({ page, folder, seen }: Window): Promise<void> {
	const copy = copyFolder(folder);
	const end = Date.now() + STEP_LIMIT_MS;
	while (!existsSync(join(copy, 'bridge.js'))) {
		if (Date.now() > end) throw new Error('The extension has not copied the bridge.');
		await page.waitForTimeout(100);
	}
	const extensions = join(folder, 'extensions');
	const installed = join(extensions, readdirSync(extensions).find((name) => name.startsWith(EXTENSION_ID))!, 'dist');
	const isSame = (name: string) => readFileSync(join(copy, name)).equals(readFileSync(join(installed, name)));
	seen.bridgeCopy = {
		files: readdirSync(copy).sort(),
		isInstalledBridge: isSame('bridge.js'),
		areInstalledLicences: isSame('bridge.LICENSE.txt'),
	};
}

/** Claude asks a round through the copy of the bridge. */
async function handOverByBridge({ page, work, folder, seen }: Window): Promise<void> {
	const claude = await startBridge(join(copyFolder(folder), 'bridge.js'), graspmarkHome(folder));
	try {
		const placed = await claude.call('place', { folder: work, work: 'Icons', headingPattern: '{work}, round {n}' });
		const path = /^file: (.*)$/m.exec(placed)![1]!;
		writeFileSync(path, `# Icons, round 1: the colours\n\n- [ ] yes\n\n- [ ] done ${SEND_SIGN}\n`);
		const [handedOver] = (await claude.call('hand_over', { file: path })).split('\n');
		const view = formatted(page);
		await view.locator('.cm-content').waitFor();
		seen.realBridge = {
			handedOver: /^\w+/.exec(handedOver!)?.[0] ?? '',
			file: basename(path),
			frontTab: await frontTab(page.locator('.editor-group-container')),
			text: await view.locator('.cm-content').innerText(),
			sendButtons: await view.getByRole('button', { name: 'Send', exact: true }).count(),
		};
	} finally {
		await claude.close();
	}
}

const TASKS_FILE = 'work-tasks.md';
const FIRST_STAGE = 'Planning';
const LATER_STAGE = 'Implementation';

function writeTasks(work: string): void {
	const lines = Array.from({ length: 300 }, (_line, index) => `text ${index + 1}`);
	lines[0] = '- [x] One';
	lines[NEXT_TASK_LINE - 1] = '- [ ] Two';
	writeFileSync(join(work, TASKS_FILE), `${lines.join('\n')}\n`);
}

const DASHBOARD = 'Work Dashboard';
const workStatus = (page: Page) => page.locator('.statusbar-item', { hasText: new RegExp(`^${DASHBOARD}$`) });
const dashboardTabs = (page: Page) => page.locator('.tabs-container .tab', { hasText: DASHBOARD }).count();

/** The text of the Work Dashboard in front when it holds this. If it never does, the text that is there. */
async function dashboardWith(page: Page, text: string): Promise<string> {
	const body = formatted(page).locator('body');
	await maybe(body.locator('main').getByText(text).first().waitFor());
	return (await textIfThere(page, body.innerText())) ?? '';
}

/** Whether the search of VS Code finds the text on the page in front. Its button for the next place is grey if not. */
async function isFound(page: Page, text: string, expected: boolean): Promise<boolean> {
	const search = page.locator('.webview-find-widget, .simple-find-part').last();
	await pressKeys(page, ['Control', 'f']);
	await search.locator('input, textarea').first().fill(text);
	const next = search.locator('.codicon-find-next-match');
	const isGrey = () => next.evaluate((button) => button.classList.contains('disabled'));
	// The answer comes a moment after the typing.
	const end = Date.now() + STEP_LIMIT_MS;
	await page.waitForTimeout(1000);
	while ((await isGrey()) === expected && Date.now() < end) await page.waitForTimeout(100);
	const found = !(await isGrey());
	await page.keyboard.press('Escape');
	return found;
}

/** Claude tells how far it is, and the user looks at it on the Work Dashboard. */
async function useWorkDashboard({ page, work, folder, seen }: Window): Promise<void> {
	const program = join(copyFolder(folder), 'bridge.js');
	const end = Date.now() + STEP_LIMIT_MS;
	while (!existsSync(program) && Date.now() < end) await page.waitForTimeout(100);
	const before = await workStatus(page).count();
	const claude = await startBridge(program, graspmarkHome(folder));
	try {
		const tell = (stage: string) => claude.call('progress', { folder: work, work: 'Icons', stage, tasks: join(work, TASKS_FILE) });
		await tell(FIRST_STAGE);
		await workStatus(page).click();
		const text = await dashboardWith(page, FIRST_STAGE);
		const opened = { tab: await frontTab(page.locator('.editor-group-container')), text };

		await tell(LATER_STAGE);
		const later = await dashboardWith(page, LATER_STAGE);

		// The search begins in the page that has the focus.
		await formatted(page).locator('main h2').first().click();
		const search = { there: await isFound(page, 'Two', true), missing: await isFound(page, 'not on this page', false) };

		await formatted(page).getByRole('button', { name: 'Two', exact: true }).click();
		await maybe(page.locator('.tab.active', { hasText: TASKS_FILE }).waitFor());
		const { groups, messages } = await settledLinkState(page, work);
		const link = { tabs: groups.flatMap(({ tabs }) => tabs.map(({ name }) => name)), topLine: groups[0]?.topLine ?? '', messages: messages.map(({ text: message }) => message) };

		const isOffered = await chooseCommand(page, `Graspmark: Show ${DASHBOARD}`);
		const byCommand = { isOffered, text: await dashboardWith(page, LATER_STAGE), tabs: await dashboardTabs(page) };
		// As the scripts do: the bridge knows nothing of it.
		writeFileSync(join(work, 'Colours-dialogue.md'), `> ⏳ **Your turn.**\n\n# Which colour?\n\n- [ ] red\n\n- [ ] done ${SEND_SIGN}\n`);
		const withQuestion = await dashboardWith(page, 'Which colour?');
		seen.workDashboard = { statusBefore: before, opened, later, search, link, byCommand, withQuestion, stages: [FIRST_STAGE, LATER_STAGE] };
	} finally {
		await claude.close();
	}
}

/** The dashboard was in front when VS Code was closed. */
async function seeDashboardAgain({ page, seen }: Window): Promise<void> {
	// The page comes back at once, and the files of the folder are found a little later.
	seen.workDashboardAfterRestart = { text: await dashboardWith(page, 'Which colour?'), tabs: await dashboardTabs(page) };
}

/** The page "Work" of earlier versions was a file in memory with this address. */
const OLD_WORK_PAGE = 'graspmark-work:/Work.md';

async function seeOldPageReplaced({ page, seen }: Window): Promise<void> {
	const text = await dashboardWith(page, 'No work of the opened folder is known.');
	seen.workPageReplaced = { tabs: await tabNames(page), text };
}

const SET_UP_COMMAND = 'Graspmark: Set up Claude Code';
const falseClaudeFolder = (portable: string) => join(portable, 'programs');

/** `cmd` runs no settings of the user, which could put the real Claude Code first. */
const CONNECT_SETTINGS = {
	...{ 'terminal.integrated.tabs.hideCondition': 'never', 'terminal.integrated.gpuAcceleration': 'off' },
	'terminal.integrated.defaultProfile.windows': 'Command Prompt',
};

/** The stand-in is found before the real Claude Code. That one would write into the folder of this test copy too. */
function withFalseClaude(env: Record<string, string>): void {
	const programs = falseClaudeFolder(env[PORTABLE_VARIABLE]!);
	writeFalseClaude(programs);
	const name = Object.keys(env).find((one) => one.toUpperCase() === 'PATH')!;
	env[name] = `${programs};${env[name]}`;
}

const SKILL_OF_REPOSITORY = join(ROOT, 'claude-plugin', 'skills', 'graspmark');

/** The paths of the files in the folder and below, with "/". */
const filesBelow = (folder: string) =>
	readdirSync(folder, { recursive: true, withFileTypes: true })
		.filter((entry) => entry.isFile())
		.map(({ parentPath, name }) => relative(folder, join(parentPath, name)).replaceAll('\\', '/'))
		.sort();

/** Uses the command twice. The stand-in has written the entry then. */
async function setUpClaude({ page, folder, seen }: Window): Promise<void> {
	const runs = () => runsOfClaude(falseClaudeFolder(folder));
	const dialog = page.locator('.monaco-dialog-box');
	await chooseCommand(page, 'Notifications: Clear All Notifications');
	if (!(await chooseCommand(page, SET_UP_COMMAND))) throw new Error(`The command palette does not offer "${SET_UP_COMMAND}".`);
	await dialog.waitFor();
	const asked = await dialog.innerText();
	await page.waitForTimeout(ANSWER_DELAY_MS);
	const runsBefore = runs().length;
	const skillFolder = join(folder, 'claude', 'skills', 'graspmark');
	const hadSkillBefore = existsSync(skillFolder);
	await dialog.getByRole('button', { name: 'Set up', exact: true }).click();
	const end = Date.now() + STEP_LIMIT_MS;
	// The entry comes after the note of the run.
	while (!existsSync(join(folder, 'claude', '.claude.json')) && Date.now() < end) await page.waitForTimeout(50);
	// The terminal opens after the skill is there.
	const skill = {
		files: filesBelow(skillFolder),
		isSkillOfRepository: filesBelow(SKILL_OF_REPOSITORY).every((name) =>
			readFileSync(join(SKILL_OF_REPOSITORY, name)).equals(readFileSync(join(skillFolder, name))),
		),
	};
	const first = {
		...{ bridge: join(copyFolder(folder), 'bridge.js'), asked, runsBefore, runs: runs(), terminals: await terminalNames(page) },
		...{ hadSkillBefore, skillFolder, skill },
	};

	await chooseCommand(page, 'Notifications: Clear All Notifications');
	await chooseCommand(page, SET_UP_COMMAND);
	const message = page.locator('.notifications-toasts .notification-list-item').first();
	await message.or(dialog).waitFor();
	seen.claudeSetUp = { ...first, runsLater: runs(), messages: await shownMessages(page), askedAgain: await dialog.isVisible() };
}

const ACCENTS = 'tűrő';
const SCRIPT_WORD = `${SECRET} ${ACCENTS}`;
/** Each writes the word into a file with accents in its name. The empty line would end the `if` in a terminal. */
const WHOLE_SCRIPTS: Record<string, { file: string; text: string }> = {
	cmd: {
		file: `cmd ${ACCENTS}.txt`,
		text: `set "word=${SCRIPT_WORD}"\nif defined word (\n\n\techo %word%> "cmd ${ACCENTS}.txt"\n)\nexit 3`,
	},
	powershell: {
		file: `powershell ${ACCENTS}.txt`,
		text: `$word = '${SCRIPT_WORD}'\nif ($word) {\n\n\tSet-Content 'powershell ${ACCENTS}.txt' $word\n}\nexit 3`,
	},
	bash: {
		file: `bash ${ACCENTS}.txt`,
		text: `word='${SCRIPT_WORD}'\nif [ -n "$word" ]; then\n\n\techo "$word" > 'bash ${ACCENTS}.txt'\nfi\nexit 3`,
	},
};
const UNSAVED_SCRIPT = { document: `unsaved ${SECRET}.md`, file: 'unsaved.txt', text: `> unsaved.txt echo ${SECRET}` };
const ONCE_SCRIPT = { document: 'once.md', file: 'once.txt', text: 'echo ran>> once.txt' };
const BRACKETS_FOLDER = 'a [b]';
const BRACKETS_SCRIPT = {
	document: 'brackets.md',
	file: 'brackets.txt',
	text: '"PowerShell $($PSVersionTable.PSVersion.Major)" | Out-File -Encoding ascii -LiteralPath brackets.txt',
};
const CHCP_FILE = 'chcp-ran.txt';
const RUN_FOLDER_START = 'graspmark-run-';
/** VS Code writes it into a log when it starts Graspmark. */
const EXTENSION_ID = 'zzt108.graspmark';
/** The list of the terminals always shows, not only when there are two. Without the graphics card, their text is in the page. */
const SCRIPT_SETTINGS = { 'terminal.integrated.tabs.hideCondition': 'never', 'terminal.integrated.gpuAcceleration': 'off' };
/** The end of what a terminal shows when its shell waits for a line again. Only `cmd` does not show the line that starts the script. */
const PROMPT_AFTER_SCRIPT: Record<string, RegExp> = {
	cmd: />$/,
	powershell: /script\.ps1'.*PS .*>$/,
	bash: /script\.sh'.*\$$/,
};

const scriptDocument = (language: string, text: string) => `\`\`\`${language}\n${text}\n\`\`\`\n`;

function writeWholeScripts(work: string): void {
	for (const [language, { text }] of Object.entries(WHOLE_SCRIPTS)) writeFileSync(join(work, `${language}.md`), scriptDocument(language, text));
	writeFileSync(join(work, UNSAVED_SCRIPT.document), scriptDocument('bash', UNSAVED_SCRIPT.text));
	writeFileSync(join(work, 'chcp.cmd'), `@echo ran> "%~dp0${CHCP_FILE}"\r\n`);
}

function writeRestartScripts(work: string): void {
	writeFileSync(join(work, ONCE_SCRIPT.document), scriptDocument('cmd', ONCE_SCRIPT.text));
	writeFileSync(join(work, BRACKETS_SCRIPT.document), scriptDocument('powershell', BRACKETS_SCRIPT.text));
}

/** The text of a file that a script or a terminal writes, as soon as it is there. */
async function writtenText(page: Page, path: string): Promise<string | undefined> {
	const end = Date.now() + STEP_LIMIT_MS;
	for (;;) {
		const text = existsSync(path) ? readFileSync(path, 'utf8') : '';
		// It can be there before its text is.
		if (text.endsWith('\n')) return text.trimEnd().replaceAll('\r', '');
		if (Date.now() > end) return undefined;
		await page.waitForTimeout(50);
	}
}

const terminalNames = async (page: Page) =>
	(await page.locator('.terminal-tabs-entry .label-name').allInnerTexts()).map((name) => name.trim());

/** False if the prompt does not come, for example because the terminal has closed. */
async function promptIsBack(page: Page, language: string): Promise<boolean> {
	const rows = page.locator('.terminal-wrapper.active .xterm-rows > div');
	const end = Date.now() + STEP_LIMIT_MS;
	for (;;) {
		const shown = (await rows.allTextContents()).join('').replaceAll('\u00a0', ' ').trimEnd();
		if (PROMPT_AFTER_SCRIPT[language].test(shown)) return true;
		if (Date.now() > end) return false;
		await page.waitForTimeout(50);
	}
}

/** Clicks twice on "Run" in the open view, and waits for the file that the script writes. */
async function runShownScript(page: Page, work: string, file: string): Promise<ScriptRun> {
	const buttons = formatted(page).locator('.cm-code-buttons');
	await buttons.getByRole('button', { name: 'Run', exact: true }).click();
	// A second click within half a second does not count.
	await page.waitForTimeout(600);
	await buttons.getByRole('button', { name: /^Run .+\?$/ }).click();
	return { file, text: await writtenText(page, join(work, file)), terminals: await terminalNames(page) };
}

async function openAndRun(page: Page, work: string, document: string, file: string): Promise<ScriptRun> {
	await openFromExplorer(page, document);
	await viewAfterWaiting(page, 'plain text');
	await openFormattedView(page);
	return runShownScript(page, work, file);
}

/** Runs a script in each shell. Closes VS Code, so nothing can come after it. */
async function runScripts({ app, page, work, folder, seen }: Window): Promise<void> {
	const consoleLines: string[] = [];
	page.on('console', (message) => consoleLines.push(message.text()));
	seen.wholeScripts = {};
	for (const [language, { file }] of Object.entries(WHOLE_SCRIPTS)) {
		const seenRun = await openAndRun(page, work, `${language}.md`, file);
		// The terminal has the focus. If it closes at the end of the script, nobody carries out this line.
		const later = `later-${language}.txt`;
		// Git Bash mixes up the order of keys that come between the end of a command and its next prompt.
		const isReady = await promptIsBack(page, language);
		if (isReady) await page.keyboard.type(`echo open > ${later}\n`);
		const carriedOutLater = isReady && (await writtenText(page, join(work, later))) !== undefined;
		seen.wholeScripts[language] = { ...seenRun, terminals: await terminalNames(page), carriedOutLater };
	}
	seen.projectChcpRan = existsSync(join(work, CHCP_FILE));

	const { document, file, text } = UNSAVED_SCRIPT;
	await openAtEndOfText(page, document, text);
	const typedKeys = 'x';
	await page.keyboard.type(typedKeys);
	await page.locator('.tabs-container .tab.active.dirty').waitFor();
	const unsavedRun = await runShownScript(page, work, file);
	seen.unsavedScript = {
		...unsavedRun,
		openedText: text,
		typedKeys,
		unsaved: (await page.locator('.tabs-container .tab.active.dirty').count()) === 1,
		fileUnchanged: readFileSync(join(work, document), 'utf8') === scriptDocument('bash', text),
	};

	const scriptFolders = () => readdirSync(join(folder, 'tmp')).filter((name) => name.startsWith(RUN_FOLDER_START)).length;
	const before = scriptFolders();
	await chooseCommand(page, 'Terminal: Kill All Terminals');
	const end = Date.now() + STEP_LIMIT_MS;
	while (scriptFolders() && Date.now() < end) await page.waitForTimeout(50);
	seen.scriptFolders = { before, after: scriptFolders() };

	// Then all of the logs is on the disk.
	await app.close();
	const logs = join(folder, 'user-data', 'logs');
	const logFiles = readdirSync(logs, { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile());
	const fileLines = logFiles.flatMap((entry) => readFileSync(join(entry.parentPath, entry.name), 'utf8').split('\n'));
	// VS Code itself writes with which arguments it has started `cmd`, and the path of the script file is one of them.
	const ofGraspmark = fileLines.filter((line) => !line.includes('Shell integration cannot be enabled for executable'));
	// Counted, because a log can hold the text of a document.
	const count = (lines: string[], part: string) => lines.filter((line) => line.includes(part)).length;
	seen.loggedDuringScripts = {
		harmless: { console: count(consoleLines, PAGE_READY_LINE), files: count(fileLines, EXTENSION_ID) },
		withSecret: count([...consoleLines, ...fileLines], SECRET),
		withScriptFile: count([...consoleLines, ...ofGraspmark], RUN_FOLDER_START),
	};
}

async function runBeforeRestart({ page, work, seen }: Window): Promise<void> {
	const { document, file } = ONCE_SCRIPT;
	seen.afterRestart = { before: (await openAndRun(page, work, document, file)).text, after: undefined, terminals: [] };
	// VS Code notes only after half a second which terminals are open, and nothing shows when it has. Without this note it
	// opens none of them again, and this test would not see that a script runs a second time.
	await page.waitForTimeout(2000);
}

async function runAfterRestart({ page, work, seen }: Window): Promise<void> {
	const { document, file } = BRACKETS_SCRIPT;
	seen.inBrackets = { ...(await openAndRun(page, work, document, file)), folder: basename(work) };
	// VS Code brings the terminals of the last time back before it opens a new one, and this one has already worked.
	const once = join(work, ONCE_SCRIPT.file);
	Object.assign(seen.afterRestart!, { after: await writtenText(page, once), terminals: await terminalNames(page) });
}

/** Then Graspmark finds Git Bash only through the Git extension, and not in the usual folders. */
function withoutUsualFolders(env: Record<string, string>): void {
	for (const name of ['ProgramFiles', 'ProgramW6432', 'ProgramFiles(x86)']) env[name] = 'C:\\none';
}

/** Then Graspmark takes Windows PowerShell. */
function withoutPowerShell7(env: Record<string, string>): void {
	const name = Object.keys(env).find((one) => one.toUpperCase() === 'PATH')!;
	// `lstat`, because only it sees an alias of the Microsoft Store.
	const has = (folder: string) => lstatSync(join(folder, 'pwsh.exe'), { throwIfNoEntry: false }) !== undefined;
	env[name] = env[name]!.split(';').filter((folder) => !has(folder)).join(';');
}

interface Window {
	app: ElectronApplication;
	page: Page;
	work: string;
	settingsFile: string;
	/** The folder of the portable mode. */
	folder: string;
	seen: WindowObservations;
}
type Step = (window: Window) => Promise<void> | void;
interface WindowPlan {
	steps: Step[];
	/** Set before the start: VS Code can miss a change of its settings while it starts. */
	settings?: Record<string, unknown>;
	/** Files that only this window has. */
	prepare?(work: string): void;
	/** The name of the folder that is open in VS Code. */
	project?: string;
	/** Changes the environment of VS Code. */
	changeEnvironment?(env: Record<string, string>): void;
	/** After VS Code was closed and started again. */
	stepsAfterRestart?: Step[];
	/** Files that the first start opens, each on a tab of its own. */
	opened?: string[];
	/** An address that is no file, opened on a tab of its own by the first start. */
	openedAddress?: string;
	betweenStarts?: (work: string) => void;
}
/** Shows the buttons of a tab also in a group that is not active. */
const BUTTONS_EVERYWHERE = { 'workbench.editor.alwaysShowEditorActions': true };
/**
 * Long enough for another program to write before the save, also on a busy computer. Not much longer:
 * `joinUnsaved` reads the file at most 5.5 seconds after the other program wrote it.
 */
const SAVES_BY_ITSELF = { 'files.autoSave': 'afterDelay', 'files.autoSaveDelay': 3000 };
const inHalves = <T>(cases: T[]): T[][] => {
	const half = Math.ceil(cases.length / 2);
	return [cases.slice(0, half), cases.slice(half)];
};
const inQuarters = <T>(cases: T[]): T[][] => inHalves(cases).flatMap(inHalves);

/**
 * Each list has a VS Code of its own, with its own folders, and they run side by side. Within a list the steps
 * build on each other. Every step needs the plain text as the first view of a file; if it is not, `switches` says so.
 */
const WINDOWS: WindowPlan[] = [
	{
		steps: [
			({ page, seen }) => switchFromExplorer(page, seen),
			({ page, work, seen }) => switchAndType(page, work, seen),
			({ page, seen }) => switchOtherLanguage(page, seen),
			({ page, seen }) => pressElsewhere(page, seen),
		],
	},
	{
		steps: [
			({ page, work, seen }) => cancelSwitches(page, work, seen),
			({ page, seen }) => switchFromPalette(page, seen),
			({ page, seen }) => startZenMode(page, seen),
		],
	},
	{
		steps: [
			({ page, work, seen }) => typeFast(page, work, seen),
			({ page, work, seen }) => undoAndRedo(page, work, seen),
			({ page, work, seen }) => pressBold(page, work, seen),
			({ page, work, seen }) => writeByProgram(page, work, seen),
			({ page, work, seen }) => clickTable(page, work, seen),
			({ page, work, seen }) => showImages(page, work, seen),
			({ page, seen }) => showCode(page, seen),
			// Needs the view that `showCode` leaves in front.
			({ page, settingsFile, seen }) => changeKeywordStyle(page, settingsFile, seen),
		],
	},
	{
		steps: [ringOutside],
		stepsAfterRestart: [ringRestored],
		betweenStarts: forgetWhileClosed,
		prepare: writeOutsideQuestions,
		// The formatted view, the one with the Send button: its tab is of another kind than one of plain text.
		settings: { 'workbench.editorAssociations': { '*-dialogue.md': 'graspmark.formattedView' } },
		opened: [TAB_QUESTIONS, IN_FRONT],
	},
	{
		// The bridge steps have nothing to do with the bell. They are here because this window is ready early.
		steps: [ringForQuestions, lookAtBridgeCopy, handOverByBridge, setUpClaude],
		settings: { 'files.exclude': { [WAITING_FOLDER]: true }, ...CONNECT_SETTINGS },
		prepare: writeWaitingQuestions,
		changeEnvironment: withFalseClaude,
	},
	{
		steps: [useWorkDashboard],
		stepsAfterRestart: [seeDashboardAgain],
		prepare: writeTasks,
	},
	{ steps: [seeOldPageReplaced], openedAddress: OLD_WORK_PAGE },
	{
		steps: [({ page, work, settingsFile, seen }) => changeTextSize(page, work, settingsFile, seen)],
		project: 'sized',
		prepare: writeSizedFolder,
		settings: { 'editor.fontSize': USER_SIZE, 'workbench.editorAssociations': { [SIZED_FILE]: 'graspmark.formattedView' } },
		opened: [SIZED_FILE],
	},
	{ steps: [sendQuestions, answerStep] },
	{ steps: [sendWhileWritten, revertFile, closeAfterRefusal] },
	{
		steps: [
			({ page, seen }) => openSettings(page, seen),
			({ page, work, seen }) => typeInTwoViews(page, work, seen),
			({ page, settingsFile, seen }) => hideToolbar(page, settingsFile, seen),
		],
	},
	...inHalves(JOIN_CASES.filter((one) => !isAutomatic(one))).map((cases) => ({
		steps: [(window: Window) => joinUnsaved(window, cases)],
	})),
	{ steps: [(window) => joinUnsaved(window, JOIN_CASES.filter(isAutomatic))], settings: SAVES_BY_ITSELF },
	...inHalves(GROUP_CASES).map((cases) => ({
		steps: [(window: Window) => switchInGroups(window, cases)],
		settings: BUTTONS_EVERYWHERE,
	})),
	...inQuarters(LINK_CASES).map((cases) => ({
		steps: [(window: Window) => openLinks(window, cases)],
		settings: LINK_SETTINGS,
		prepare: writeLinkFiles,
	})),
	{ steps: [runScripts], settings: SCRIPT_SETTINGS, prepare: writeWholeScripts, changeEnvironment: withoutUsualFolders },
	{
		steps: [runBeforeRestart],
		stepsAfterRestart: [runAfterRestart],
		settings: SCRIPT_SETTINGS,
		prepare: writeRestartScripts,
		project: BRACKETS_FOLDER,
		changeEnvironment: withoutPowerShell7,
	},
];

/**
 * They start when the others have ended. PlantUML stops a drawing after 10 seconds, and beside 18 other copies of VS Code
 * the first one took longer now and then. At most 3 copies may run here, with the one of `runProbe.ts`.
 */
const DRAWING_WINDOWS: WindowPlan[] = [
	// The only window that uses the clipboard.
	{ steps: [pastePlain, drawDiagrams, copyError, drawEndless] },
	{ steps: [openPages], settings: PAGE_SETTINGS, prepare: writePageFiles },
];

async function useWindow(executable: string, temporary: string, plan: WindowPlan): Promise<WindowObservations> {
	const seen: WindowObservations = { switches: [] };
	/** Read at the start: Playwright forgets it when a step closes VS Code. */
	let processId: number | undefined;
	let timer: NodeJS.Timeout | undefined;
	// Only the process tree started here. Must not block: the steps of the other windows measure times meanwhile.
	const stop = () =>
		new Promise<void>((resolve) => {
			if (!processId) return resolve();
			const taskkill = spawn('taskkill', ['/pid', String(processId), '/t', '/f'], { stdio: 'ignore' });
			taskkill.on('error', () => resolve());
			taskkill.on('exit', () => resolve());
		});
	try {
		const work = join(temporary, plan.project ?? 'work');
		const folder = join(temporary, 'portable');
		const portable = portableVsCode(folder, { ...SETTINGS, ...plan.settings });
		mkdirSync(work, { recursive: true });
		writeFileSync(join(work, EXPLORER_FILE), 'first\n');
		writeFileSync(join(work, 'table.md'), TABLE_TEXT);
		for (const name of [
			'alpha.md',
			OTHER_LANGUAGE_FILE,
			...CANCELLED.map(({ file }) => file),
			'fast.md',
			'at-once.md',
			'undo-at-once.md',
			'undo-after-pause.md',
			'bold.md',
			'program.md',
			'two-views.md',
			'paste.md',
			PALETTE_FILE,
			ZEN_FILE,
			LEFT_FILE,
			...GROUP_CASES.map((_case, index) => rightFile(index)),
		]) {
			writeFileSync(join(work, name), `${OPENED_TEXT}\n`);
		}
		for (const file of [...JOIN_CASES.map((one) => one.file), REVERTED_FILE, HELD_FILE]) writeFileSync(join(work, file), JOIN_TEXT);
		for (const name of QUESTION_FILES) writeFileSync(join(work, name), QUESTION_TEXT);
		writeFileSync(join(work, STEPS_FILE), STEPS_TEXT);
		writeImagesDocument(work);
		writeDiagramDocuments(work);
		writeFileSync(join(work, CODE_FILE), `${OPENED_TEXT}\n\n\`\`\`csharp\nreturn;\n\`\`\`\n\n\`\`\`gherkin\nGiven a\n\`\`\`\n`);
		const cells = [{ cell_type: 'markdown', metadata: {}, source: [OPENED_TEXT] }];
		writeFileSync(join(work, NOTEBOOK_FILE), JSON.stringify({ cells, metadata: {}, nbformat: 4, nbformat_minor: 5 }));
		const outside = join(temporary, 'outside');
		mkdirSync(outside);
		writeFileSync(join(outside, OTHER_LANGUAGE_FILE), `${OPENED_TEXT}\n`);
		plan.prepare?.(work);
		await install(executable, portable);
		plan.changeEnvironment?.(portable.env);
		const limit = new Promise<never>((_resolve, reject) => {
			timer = setTimeout(
				() => reject(new Error(`VS Code did not finish within ${RUN_LIMIT_MS} ms.`)),
				RUN_LIMIT_MS,
			);
		});
		const run = async (steps: Step[], opened: string[] = [], address?: string) => {
			const app = await _electron.launch({
				executablePath: executable,
				env: portable.env,
				args: [
					work,
					...(plan === WINDOWS[0] ? [join(outside, OTHER_LANGUAGE_FILE)] : []),
					...opened.map((file) => join(work, file)),
					...(address ? ['--file-uri', address] : []),
					...portable.args,
					'--no-sandbox',
					'--disable-gpu-sandbox',
					'--disable-updates',
					'--skip-welcome',
					'--skip-release-notes',
					'--disable-workspace-trust',
				],
			});
			processId = app.process().pid;
			// Windows can give the number to another program then.
			app.process().once('exit', () => (processId = undefined));
			const page = await app.firstWindow();
			page.setDefaultTimeout(STEP_LIMIT_MS);
			// While VS Code is still starting, Playwright can lose the answer to a question to its main process.
			await page.locator('.explorer-folders-view .monaco-list-row').first().waitFor({ timeout: START_LIMIT_MS });
			const portableIn = await app.evaluate((_electronApp, name) => process.env[name], PORTABLE_VARIABLE);
			if (!portableIn) throw new Error('VS Code does not run in portable mode.');
			const settingsFile = join(folder, 'user-data', 'User', 'settings.json');
			for (const step of steps) await step({ app, page, work, settingsFile, folder, seen });
			return app;
		};
		const runAll = async () => {
			const app = await run(plan.steps, plan.opened, plan.openedAddress);
			if (!plan.stepsAfterRestart) return;
			await app.close();
			plan.betweenStarts?.(work);
			await run(plan.stepsAfterRestart);
		};
		await Promise.race([runAll(), limit]);
	} catch (error) {
		seen.harnessError = error instanceof Error ? (error.stack ?? error.message) : String(error);
	} finally {
		clearTimeout(timer);
		await stop();
	}
	return seen;
}

/** Whether a history of commands of the user holds this text. Other terminals of the user can write into it meanwhile. */
function isInHistoryOfUser(text: string): boolean {
	const powerShell = join(process.env.APPDATA ?? '', 'Microsoft', 'Windows', 'PowerShell', 'PSReadLine');
	const files = existsSync(powerShell) ? readdirSync(powerShell).map((name) => join(powerShell, name)) : [];
	return [...files, join(homedir(), '.bash_history')].some((file) => existsSync(file) && readFileSync(file, 'utf8').includes(text));
}

/** With all windows at once, some of them did not react within `STEP_LIMIT_MS`. */
const WINDOWS_AT_ONCE = 10;

/** Starts the next one as soon as one has ended. The results keep the order of the items. */
async function atMost<T, R>(count: number, items: T[], use: (item: T, index: number) => Promise<R>): Promise<R[]> {
	const results: R[] = [];
	const waiting = items.entries();
	const work = async () => {
		for (const [index, item] of waiting) results[index] = await use(item, index);
	};
	await Promise.all(Array.from({ length: count }, work));
	return results;
}

/** Failures are written into the observations; the steps that ask then turn red. */
export async function observeRealVsCode(executable: string, temporary: string): Promise<void> {
	const bridgeOfUser = join(homedir(), '.graspmark', 'bridge');
	const before = printOf(bridgeOfUser);
	const skillOfUser = join(homedir(), '.claude', 'skills', 'graspmark');
	const printOfSkill = () => [...printOf(skillOfUser), ...printOf(join(skillOfUser, 'scripts'))];
	const skillBefore = printOfSkill();
	const useAtOnce = (plans: WindowPlan[], kind: string) =>
		atMost(WINDOWS_AT_ONCE, plans, async (plan, index) => {
			const name = `${kind}-${index + 1}`;
			const seen = await useWindow(executable, join(temporary, name), plan);
			if (seen.harnessError) seen.harnessError = `${name}: ${seen.harnessError}`;
			return seen;
		});
	const all = [...(await useAtOnce(WINDOWS, 'window')), ...(await useAtOnce(DRAWING_WINDOWS, 'drawing'))];
	const errors = all.flatMap(({ harnessError }) => (harnessError ? [harnessError] : []));
	if (isInHistoryOfUser(basename(temporary))) errors.push('A terminal of the tests wrote into the history of the user.');
	const seen: WindowObservations = Object.assign({}, ...all, {
		switches: all.flatMap(({ switches }) => switches),
		joinedFiles: all.flatMap(({ joinedFiles }) => joinedFiles ?? []),
		inGroups: all.flatMap(({ inGroups }) => inGroups ?? []),
		openedLinks: all.flatMap(({ openedLinks }) => openedLinks ?? []),
		bridgeOfUser: { before, after: printOf(bridgeOfUser) },
		skillOfUser: { before: skillBefore, after: printOfSkill() },
		...(errors.length ? { harnessError: errors.join('\n') } : {}),
	});
	writeFileSync(WINDOW_OBSERVATIONS_PATH, JSON.stringify(seen, null, '\t'));
}
