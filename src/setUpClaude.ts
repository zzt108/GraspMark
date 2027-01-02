/**
 * The steps of the command "Set up Claude Code": copy the bridge, look what Claude Code has already, ask the user, install
 * the skill and the check of diagrams, and run the line that adds the bridge in a terminal. Also what happens with the
 * skill when VS Code starts. Knows no VS Code: an interface carries out what only VS Code can do.
 */
import { promises } from 'fs';
import { dirname, join } from 'path';
import { pathForShells } from './bridge/command';
import { fullError, ifThere } from './bridge/outside';
import { installHook, isBlank, isHookThere, UnusableSettings } from './claudeHook';
import { claudeFolder, claudeListFile, keyOf } from './questionPlaces';
import { type RunTerminal, sendLine, type UsualTerminalStart } from './runScript';
import type { InstalledSkill, SkillLook, SkillState } from './skillCopy';

/** The name of the bridge in Claude Code, and the one of the plugin. */
const NAME = 'graspmark';

const SET_UP = 'Set up';
const REPLACE = 'Replace the skill';
const KEEP = 'Keep my skill';
const SET_UP_REPLACE = 'Set up, replace the skill';
const SET_UP_KEEP = 'Set up, keep my skill';

export interface Question {
	text: string;
	/** Shown below the text, in a dialog that waits for the answer. Without it, the question is a message. */
	detail?: string;
	buttons: string[];
}

/** What VS Code does for the command. */
export interface SetUpWindow {
	/** Gives the button that the user has pressed, or nothing. */
	ask(question: Question): Promise<string | undefined>;
	openTerminal(start: UsualTerminalStart): RunTerminal;
	tell(message: string): void;
	warn(message: string): void;
}

export interface Computer {
	environment: NodeJS.ProcessEnv;
	home: string;
}

/** The line reads the same in Bash, PowerShell and cmd. Nothing if a shell would change the path. */
export function connectLine(bridge: string): string | undefined {
	const path = pathForShells(bridge);
	return path && `claude mcp add --scope user ${NAME} -- node ${path}`;
}

/**
 * Whether the settings of Claude Code, as text, have the entry with this path. Not when the text is not whole, as while it
 * is being written: Claude Code itself refuses a second entry of the same name.
 */
export function hasEntry(settings: string, bridge: string): boolean {
	try {
		const args: unknown = JSON.parse(settings)?.mcpServers?.[NAME]?.args;
		return Array.isArray(args) && args.some((arg) => typeof arg === 'string' && keyOf(arg) === keyOf(bridge));
	} catch {
		return false;
	}
}

const settingsFile = ({ environment, home }: Computer) => join(claudeFolder(environment, home), 'settings.json');

/** Whether the user has turned on the skill as a plugin, for all projects. Nothing if the settings cannot be read. */
async function hasPlugin(computer: Computer): Promise<boolean | undefined> {
	try {
		const text = await ifThere(promises.readFile(settingsFile(computer), 'utf8'));
		const plugins: Record<string, unknown> = (text === undefined || isBlank(text) ? {} : JSON.parse(text.replace(/^\uFEFF/, ''))).enabledPlugins ?? {};
		return Object.entries(plugins).some(([id, isOn]) => id.startsWith(`${NAME}@`) && isOn === true);
	} catch {
		return undefined;
	}
}

/** What the command does with the skill after the user agrees, for the dialog. Nothing if there is nothing to do. */
function skillStep({ state, isAgreed }: SkillLook, folder: string): string | undefined {
	const teaches = 'The skill teaches Claude to talk with you through a file. When you press "Send" in that file, Claude gets your answers. When you update Graspmark, it updates the skill too.';
	const steps: Record<SkillState, string | undefined> = {
		missing: `It installs a skill (instructions for Claude) into this folder:\n\n${folder}\n\n${teaches}`,
		older: `It updates the skill (instructions for Claude) in this folder:\n\n${folder}\n\n${teaches}`,
		current: isAgreed ? undefined : `It keeps the skill (instructions for Claude) in this folder up to date from now on:\n\n${folder}\n\n${teaches}`,
		changed: `The skill in this folder is not the one of this Graspmark. You have changed it, or it comes from another place:\n\n${folder}\n\nIf you replace it, your changes are lost. If you keep it, it may not fit this Graspmark.`,
		newer: undefined,
	};
	return steps[state];
}

const warnOfHook = (window: SetUpWindow, file: string, error: unknown) =>
	window.warn(
		`Graspmark did not add the check of diagrams to the settings of Claude Code, and this file is as it was: ${file}. ${error instanceof UnusableSettings ? error.message : fullError(error)}`,
	);

/** `copyBridge` gives the path of the copy. It never fails. */
export async function setUpClaude(
	window: SetUpWindow,
	copyBridge: () => Promise<string>,
	skill: InstalledSkill,
	computer: Computer,
): Promise<void> {
	let bridge: string;
	try {
		bridge = await copyBridge();
	} catch (error) {
		return window.warn(`Graspmark could not put the bridge into your home folder. ${fullError(error)}`);
	}
	let look: SkillLook;
	try {
		look = await skill.look();
	} catch (error) {
		return window.warn(`Graspmark could not read the skill. ${fullError(error)}`);
	}
	const settings = await promises.readFile(claudeListFile(computer.environment, computer.home), 'utf8').catch(() => '');
	const isConnected = hasEntry(settings, bridge);
	const line = isConnected ? undefined : connectLine(bridge);
	if (!isConnected && !line) window.warn(`Graspmark cannot connect Claude Code, because a terminal would change this path: ${bridge}`);

	const claudeSettings = settingsFile(computer);
	/** Nothing if the settings cannot be used. The other steps still run. */
	const hasHook = await isHookThere(claudeSettings, bridge).catch((error: unknown) => warnOfHook(window, claudeSettings, error));

	const isPlugin = await hasPlugin(computer);
	const forSkill = isPlugin ? undefined : skillStep(look, skill.folder);
	const items = [
		line && `It connects Claude Code to Graspmark, so Claude can ask you questions there and show where its work stands. It runs this line in a terminal:\n\n${line}`,
		forSkill,
		// What the connection gives the user. Other assistants than Claude Code can connect too, so it names none.
		line && 'The page "Work" then shows where each work of your AI assistant stands, in all your projects: which works wait for you, and which are the assistant\'s turn. Open it with "Graspmark: Show work". The status bar says how many wait for you.',
	].filter((part): part is string => !!part);
	const check =
		hasHook === false
			? `it adds a check of diagrams to ${claudeSettings} (Claude Code 2.1.139 or newer). Your other settings do not change.`
			: undefined;
	const parts = [
		...(items.length > 1 ? items.map((part, at) => `${at + 1}. ${part}`) : items),
		...(check ? [items.length ? `Also: ${check}` : `It${check.slice(2)}`] : []),
	];
	const notes = [
		isPlugin && 'You have the skill as a plugin of Claude Code, so Graspmark does not install it a second time.',
		!isPlugin && look.state === 'newer' && 'The skill comes from a newer Graspmark, so it stays as it is.',
		forSkill &&
			isPlugin === undefined &&
			`Graspmark could not read ${claudeSettings}, so it does not know whether you have the skill as a plugin too. If you have, press Cancel, or Claude sees the skill twice.`,
	].filter((note): note is string => !!note);

	if (!parts.length) {
		if (isConnected && hasHook) {
			const isSetUp = 'Claude Code is set up already: it is connected to Graspmark, and it has the skill. The check of diagrams is there too.';
			window.tell([isSetUp, ...notes].join(' '));
		}
		return;
	}
	const isChanged = forSkill !== undefined && look.state === 'changed';
	const answer = await window.ask({
		text: 'Set up Claude Code to work with Graspmark?',
		detail: [
			`${isChanged ? 'Graspmark' : '"Set up"'} does this for you, for all your projects:`,
			...parts,
			...notes,
			'Then start a new Claude Code session.',
		].join('\n\n'),
		buttons: !isChanged ? [SET_UP] : parts.length > 1 ? [SET_UP_REPLACE, SET_UP_KEEP] : [REPLACE],
	});
	if (!answer) return;
	if (forSkill) await changeSkill(window, skill, answer === SET_UP_KEEP);
	if (hasHook === false) await addHook(window, claudeSettings, bridge);
	if (!line) return;
	// Not in the project: `cmd` would first look there for a program with the name "claude".
	const terminal = window.openTerminal({ name: 'Graspmark: Claude Code', folder: dirname(bridge), isTransient: true });
	terminal.show(true);
	sendLine(terminal, line);
}

async function addHook(window: SetUpWindow, file: string, bridge: string): Promise<void> {
	try {
		await installHook(file, bridge);
		window.tell('The check of diagrams is in the settings of Claude Code. Start a new Claude Code session.');
	} catch (error) {
		warnOfHook(window, file, error);
	}
}

async function changeSkill(window: SetUpWindow, skill: InstalledSkill, isKept: boolean): Promise<void> {
	try {
		if (isKept) return await skill.keep();
		await skill.install();
		window.tell('The skill of Graspmark is installed. Start a new Claude Code session.');
	} catch (error) {
		window.warn(`Graspmark could not install the skill. ${fullError(error)}`);
	}
}

/** When VS Code starts: updates the skill if the user has agreed before. If the user has changed it, asks until there is an answer. */
export async function updateSkill(window: SetUpWindow, skill: InstalledSkill, computer: Computer): Promise<void> {
	const { state, isAgreed, isNews } = await skill.look();
	if (!isAgreed || (await hasPlugin(computer))) return;
	if (state === 'older') return skill.install();
	if (state !== 'changed' || !isNews) return;
	const answer = await window.ask({
		text: `This Graspmark has a newer skill for Claude Code, but you have changed yours in ${skill.folder}. If you replace it, your changes are lost. You can also do it later with "Graspmark: Set up Claude Code".`,
		buttons: [REPLACE, KEEP],
	});
	if (answer) await changeSkill(window, skill, answer === KEEP);
}
