/**
 * The skill of Graspmark in the folder of Claude Code. Graspmark keeps it up to date only after the user has agreed, and
 * never replaces what the user has changed without asking. Knows no VS Code.
 */
import { createHash } from 'crypto';
import { promises } from 'fs';
import { dirname, join, relative } from 'path';
import { ifThere, isRefused, withPatience } from './bridge/outside';
import { isNewer, removeAside, replaceWhole, writeAside } from './wholeFile';

/** Claude Code finds a skill by this file. */
const SKILL = 'SKILL.md';
const NOTE = 'skill.json';

/** Texts or checksums by the name of the file in the folder of the skill. */
type Files = Record<string, string>;

/** What Graspmark has written, or offered if the user has kept another skill. It is there only after the user has agreed. */
interface Note {
	/** The version of Graspmark. */
	version: string;
	/** Checksums. */
	files: Files;
	/** The checksums of the files that were there before. Only while Graspmark is at work, or if that was interrupted. */
	replaces?: Files;
}

export type SkillState =
	| 'missing'
	/** The files of this package. */
	| 'current'
	/** The files of an older Graspmark, or the work was interrupted. */
	| 'older'
	| 'newer'
	/** Changed by the user, or from elsewhere. */
	| 'changed';

export interface SkillLook {
	state: SkillState;
	/** Whether the user has agreed that Graspmark looks after the skill. */
	isAgreed: boolean;
	/** Whether the skill of this package is another one than Graspmark has installed or offered before. */
	isNews: boolean;
}

/** Git Bash does not run a script with "\r\n", and a checkout of the repository can have them. */
const withPlainLineEnds = (text: string) => text.replace(/\r\n/g, '\n');

const sumOf = (text: string) => createHash('sha256').update(withPlainLineEnds(text)).digest('hex');
const sumsOf = (texts: Files): Files => Object.fromEntries(Object.entries(texts).map(([name, text]) => [name, sumOf(text)]));

/** The running script stays as it is, because Git Bash still has the old file. */
async function moveTo(temporary: string, path: string): Promise<void> {
	try {
		await promises.rename(temporary, path);
	} catch (error) {
		if (!isRefused(error)) throw error;
		// Windows does not replace a script that runs in Git Bash, but it deletes one.
		await ifThere(promises.unlink(path));
		await promises.rename(temporary, path);
	}
}

export class InstalledSkill {
	/**
	 * `packageFolder` has the skill of this Graspmark, `folder` is its place in Claude Code, and `bridgeFolder` is
	 * `~/.graspmark`.
	 */
	constructor(
		private readonly packageFolder: string,
		readonly folder: string,
		private readonly bridgeFolder: string,
		private readonly version: string,
	) {}

	async look(): Promise<SkillLook> {
		const own = await this.own();
		const [there, note] = [await this.there(own), await this.note()];
		const isSameAs = (files: Files | undefined) => Object.entries(sumsOf(own)).every(([name, sum]) => files?.[name] === sum);
		const isNews = !isSameAs(note?.files);
		const look = (state: SkillState): SkillLook => ({ state, isAgreed: note !== undefined, isNews });

		if (!Object.keys(there).length && !note?.replaces) return look('missing');
		if (isNewer(note?.version, this.version)) return look('newer');
		if (Object.entries(own).every(([name, text]) => there[name] === text)) return look(note && (isNews || note.replaces) ? 'older' : 'current');
		const sums = sumsOf(there);
		const isKnown = (name: string) => {
			const sum = sums[name];
			if (sum !== undefined) return [sumOf(own[name]!), note?.files[name], note?.replaces?.[name]].includes(sum);
			// Not there yet: the work was interrupted, or the file is new in this Graspmark. Else the user has deleted it.
			return note !== undefined && (note.replaces !== undefined || !(name in note.files));
		};
		return look(Object.keys(own).every(isKnown) ? 'older' : 'changed');
	}

	/** Writes the skill of this package, and remembers that the user has agreed. Call it only then. */
	async install(): Promise<void> {
		const own = await this.own();
		const there = await this.there(own);
		await this.remember({ replaces: sumsOf(there) }, own);
		if (Object.entries(own).some(([name, text]) => there[name] !== text)) await this.write(own);
		await this.remember({}, own);
	}

	/** The user keeps the skill that is there. This one is not offered again when VS Code starts. */
	async keep(): Promise<void> {
		await this.remember({}, await this.own());
	}

	/** While the files go to their places there is no `SKILL.md`, so Claude Code never finds half a skill. */
	private async write(own: Files): Promise<void> {
		const written: { temporary: string; path: string; text: string }[] = [];
		try {
			for (const [name, text] of Object.entries(own)) {
				const path = join(this.folder, name);
				await promises.mkdir(dirname(path), { recursive: true });
				written.push({ temporary: await writeAside(path, text), path, text });
			}
			await withPatience(() => ifThere(promises.unlink(join(this.folder, SKILL))));
			for (const { temporary, path, text } of written) {
				await withPatience(async () => {
					// Another window can have been faster, and then its `SKILL.md` can be there already.
					if ((await ifThere(promises.readFile(path, 'utf8'))) !== text) await moveTo(temporary, path);
				});
			}
		} finally {
			for (const { temporary } of written) await removeAside(temporary);
		}
	}

	/** The files of the package, `SKILL.md` as the last one. */
	private async own(): Promise<Files> {
		const entries = await promises.readdir(this.packageFolder, { recursive: true, withFileTypes: true });
		const names = entries
			.filter((entry) => entry.isFile())
			.map((entry) => relative(this.packageFolder, join(entry.parentPath, entry.name)).replace(/\\/g, '/'));
		const files: Files = {};
		for (const name of [...names.filter((one) => one !== SKILL), SKILL]) {
			files[name] = withPlainLineEnds(await promises.readFile(join(this.packageFolder, name), 'utf8'));
		}
		return files;
	}

	/** Those files of the package that are in Claude Code too. Other files there belong to the user. */
	private async there(own: Files): Promise<Files> {
		const files: Files = {};
		for (const name of Object.keys(own)) {
			const text = await withPatience(() => ifThere(promises.readFile(join(this.folder, name), 'utf8')));
			if (text !== undefined) files[name] = text;
		}
		return files;
	}

	/** Nothing also if it cannot be read as a note: then the user is asked again. */
	private async note(): Promise<Note | undefined> {
		const text = await withPatience(() => ifThere(promises.readFile(join(this.bridgeFolder, NOTE), 'utf8')));
		try {
			const note = JSON.parse(text ?? '') as Note | null;
			return typeof note?.files === 'object' && note.files ? note : undefined;
		} catch {
			return undefined;
		}
	}

	private async remember(note: Pick<Note, 'replaces'>, own: Files): Promise<void> {
		await promises.mkdir(this.bridgeFolder, { recursive: true, mode: 0o700 });
		const whole: Note = { version: this.version, files: sumsOf(own), ...note };
		await replaceWhole(join(this.bridgeFolder, NOTE), `${JSON.stringify(whole, null, '\t')}\n`);
	}
}
