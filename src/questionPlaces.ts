/**
 * Where question files are, outside of the opened folders: on a tab, among the files that had a bell before, and in the
 * projects of Claude Code. Knows no VS Code. It looks into the folders and does not watch them, because on Windows a
 * watcher on a folder such as `.doc` stops the user from renaming the project.
 */
import { createHash } from 'crypto';
import { promises } from 'fs';
import { dirname, join, normalize, parse, sep } from 'path';
import { isQuestionFile } from './questionBell';

/** From the end of one look to the next. */
export const LOOK_MS = 3000;

/** A server that does not answer would hold up the look, and a list must not make Graspmark contact one. */
export const isNetworkPath = (path: string) => /^[\\/]{2}/.test(path);

/** The form in which VS Code gives a path, so that one file has one name. */
export function pathForm(path: string): string {
	const whole = normalize(path).replace(/(?<=[^:\\/])[\\/]+$/, '');
	return whole.replace(/^[A-Z](?=:)/, (drive) => drive.toLowerCase());
}

/** The form in which two paths are compared. */
export const keyOf = (path: string) => pathForm(path).toLowerCase();

/** Whether a path is this folder or lies in it. */
export function liesIn(path: string, folder: string): boolean {
	const [inner, outer] = [keyOf(path), keyOf(folder)];
	// The folder of a drive ends with the sign.
	return inner === outer || inner.startsWith(outer.endsWith(sep) ? outer : outer + sep);
}

export function claudeListFile(environment: NodeJS.ProcessEnv, home: string): string {
	return join(environment.CLAUDE_CONFIG_DIR || home, '.claude.json');
}

/** The folder in which Claude Code keeps the settings and the skills of the user. */
export function claudeFolder(environment: NodeJS.ProcessEnv, home: string): string {
	return environment.CLAUDE_CONFIG_DIR || join(home, '.claude');
}

/**
 * The folders that the user trusts in Claude Code; nothing when the text is not whole, as while it is being written.
 * Only the paths are taken from the file.
 */
export function trustedProjects(text: string): string[] | undefined {
	let list: unknown;
	try {
		list = JSON.parse(text);
	} catch {
		return undefined;
	}
	const projects = (list as { projects?: unknown } | null)?.projects;
	if (typeof projects !== 'object' || !projects) return [];
	return Object.entries(projects)
		.filter(([path, project]) => !isNetworkPath(path) && (project as any)?.hasTrustDialogAccepted === true)
		.map(([path]) => pathForm(path));
}

/** The folder of the setting `folder`, under the same conditions as in the skill; nothing for any other value. */
export function folderInProject(value: unknown): string | undefined {
	if (typeof value !== 'string') return undefined;
	const folder = value.replace(/\\/g, '/');
	const isHarmless = !/[^A-Za-z0-9 ._/\-\u0080-\uffff]|[\u2000-\u203f]/.test(folder);
	return folder && isHarmless && !folder.startsWith('/') && !folder.split('/').includes('..') ? folder : undefined;
}

/**
 * The value of the setting `sound` that counts for a file, and whether a round that stays silent is kept from the
 * other windows. For a file outside the opened folders only the value of the user counts: the other one belongs to the
 * project of this window, and this window must not silence the one that has the project of the file open.
 */
export function soundChoice(isOutside: boolean, here: unknown, ofUser: unknown) {
	return { sound: isOutside ? ofUser : here, remembersSilent: !isOutside };
}

/**
 * The address of the file of a tab: of a text, of a view such as the formatted one, and of the changed side of a
 * comparison. Nothing for a tab without a file.
 */
export function addressOfTab<Address>(input: unknown): Address | undefined {
	const { uri, modified } = (input ?? {}) as { uri?: Address; modified?: Address };
	return uri ?? modified;
}

/** Whether a folder is gone for good: a drive that is not connected may come back. */
async function isGone(folder: string): Promise<boolean> {
	const code = await promises.stat(folder).then(
		() => undefined,
		(error: NodeJS.ErrnoException) => error.code,
	);
	return code === 'ENOENT' && (await promises.stat(parse(folder).root).then(() => true, () => false));
}

/** One small file for each question file that had a bell, with its path. All windows share them. */
export function rememberedFiles(folder: string) {
	const entryOf = (file: string) => join(folder, createHash('sha256').update(keyOf(file)).digest('hex').slice(0, 32));

	return {
		async add(file: string): Promise<void> {
			if (isNetworkPath(file)) return;
			try {
				await promises.mkdir(folder, { recursive: true });
				const entry = entryOf(file);
				const there = await promises.readFile(entry, 'utf8').catch(() => undefined);
				if (there === undefined || keyOf(there) !== keyOf(file)) await promises.writeFile(entry, pathForm(file));
			} catch {
				// The file rings while it is in an opened folder or on a tab.
			}
		},

		/** With `forget`, the entries of files whose folder is gone are deleted. */
		async list(forget: boolean): Promise<string[]> {
			const files: string[] = [];
			for (const name of await promises.readdir(folder).catch(() => [])) {
				const entry = join(folder, name);
				const file = await promises.readFile(entry, 'utf8').catch(() => '');
				if (!isQuestionFile(file) || isNetworkPath(file)) continue;
				if (forget && (await isGone(dirname(file)))) {
					await promises.unlink(entry).catch(() => undefined);
				} else {
					files.push(file);
				}
			}
			return files;
		},
	};
}

/** What the look needs from VS Code. */
export interface Places {
	/** The files that are on a tab. */
	tabs(): string[];
	/** Whether the file lies in an opened folder, where a watcher of VS Code reports it. */
	isOpened(file: string): boolean;
	/** The user's value of the setting `folder`. */
	folder(): unknown;
}

export class Look {
	/** Every project that the list has named since the start. */
	private readonly projects = new Map<string, string>();
	/** Time and size of each found file. */
	private readonly found = new Map<string, string>();
	private listStamp: string | undefined;
	private isFirst = true;

	constructor(
		private readonly listFile: string,
		private readonly remembered: ReturnType<typeof rememberedFiles>,
		private readonly places: Places,
		/** `atStart`: found for the first time, so nobody has seen it change. */
		private readonly report: (file: string, atStart: boolean) => void,
	) {}

	async look(): Promise<void> {
		await this.readList();
		const files = new Map<string, string>();
		const add = (file: string) => {
			if (isQuestionFile(file) && !this.places.isOpened(file)) files.set(keyOf(file), pathForm(file));
		};
		this.places.tabs().forEach(add);
		(await this.remembered.list(this.isFirst)).forEach(add);
		this.isFirst = false;
		const inProject = folderInProject(this.places.folder());
		for (const project of this.projects.values()) {
			for (const folder of [project, join(project, '.doc'), ...(inProject ? [join(project, inProject)] : [])]) {
				const names = await promises.readdir(folder).catch(() => []);
				names.forEach((name) => add(join(folder, name)));
			}
		}
		for (const [key, file] of files) {
			const is = await promises.stat(file).catch(() => undefined);
			if (!is?.isFile()) continue;
			const stamp = `${is.mtimeMs} ${is.size}`;
			const before = this.found.get(key);
			if (before === stamp) continue;
			this.found.set(key, stamp);
			this.report(file, before === undefined);
		}
	}

	/** A list that cannot be read, or is not whole, leaves the projects as they are, and is read again. */
	private async readList(): Promise<void> {
		try {
			const is = await promises.stat(this.listFile);
			const stamp = `${is.mtimeMs} ${is.size}`;
			if (stamp === this.listStamp) return;
			const projects = trustedProjects(await promises.readFile(this.listFile, 'utf8'));
			if (!projects) return;
			this.listStamp = stamp;
			for (const project of projects) this.projects.set(keyOf(project), project);
		} catch {
			// No Claude Code on this computer, or the file is held for a moment.
		}
	}
}
