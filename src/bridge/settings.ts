/**
 * The settings for questions. They come from the same files as in the script of the skill, and hold under the same
 * conditions: a value of the project comes before the one of the user, and a value that is not allowed gives the default.
 */
import { promises } from 'fs';
import { join } from 'path';
import { folderInProject } from '../questionPlaces';
import { ifThere, type Outside, Refusal } from './outside';

/** The first value is the default. */
const CHOICES = {
	askInFile: ['whenUseful', 'always', 'onlyWhenAsked'],
	diagrams: ['plantuml', 'images', 'none'],
} as const;

export interface QuestionSettings {
	askInFile: (typeof CHOICES.askInFile)[number];
	diagrams: (typeof CHOICES.diagrams)[number];
}

function settingsFileOfUser({ environment, home }: Outside): string {
	const folders: Partial<Record<NodeJS.Platform, string>> = {
		win32: environment.APPDATA || join(home, 'AppData', 'Roaming'),
		darwin: join(home, 'Library', 'Application Support'),
	};
	return join(folders[process.platform] ?? join(home, '.config'), 'Code', 'User', 'settings.json');
}

/**
 * The value of a setting as it is written in the file; nothing when the file does not have it. A value that is no text
 * gives an empty one, which is never allowed.
 */
function valueIn(text: string, name: string): string | undefined {
	let value: string | undefined;
	// Line by line, because the file can have comments, which JSON does not know.
	for (const line of text.split('\n')) {
		const [, rest] = /^[ \t]*"graspmark\.questions\.(.*)$/.exec(line.replace(/\r/g, '')) ?? [];
		if (!rest?.startsWith(`${name}"`)) continue;
		const [, written] = /^[ \t]*:[ \t]*(.*)$/.exec(rest.slice(name.length + 1)) ?? [];
		if (written !== undefined) value = /^"([^"]*)"/.exec(written)?.[1] ?? '';
	}
	return value;
}

/** Gives the written value of a setting, from the project or else from the user. */
async function settingsReader(project: string, outside: Outside): Promise<(name: string) => string | undefined> {
	const files = [join(project, '.vscode', 'settings.json'), settingsFileOfUser(outside)];
	const texts = await Promise.all(files.map((file) => ifThere(promises.readFile(file, 'utf8'))));
	return (name) => texts.map((text) => valueIn(text ?? '', name)).find((value) => value !== undefined);
}

export async function settings(folder: string, outside: Outside): Promise<QuestionSettings> {
	await checkFolder(folder);
	const written = await settingsReader(folder, outside);
	const choice = <T extends string>(name: string, [usual, ...others]: readonly [T, ...T[]]): T =>
		others.find((value) => value === written(name)) ?? usual;
	return { askInFile: choice('askInFile', CHOICES.askInFile), diagrams: choice('diagrams', CHOICES.diagrams) };
}

/** The folder inside the project that the settings name for question files; nothing when none holds. */
export async function folderSetting(project: string, outside: Outside): Promise<string | undefined> {
	const folder = (await settingsReader(project, outside))('folder')?.replace(/\\\\/g, '/');
	// A single backslash begins a sign such as `\u00e1`, which nobody reads here.
	return folder?.includes('\\') ? undefined : folderInProject(folder);
}

export async function isFolder(path: string): Promise<boolean> {
	return promises.stat(path).then((is) => is.isDirectory(), () => false);
}

export async function checkFolder(folder: string): Promise<void> {
	if (!(await isFolder(folder))) throw new Refusal('The folder of the project does not exist.');
}
