/** The question files of one project: their folder, their names, and what Git may see of them. */
import { promises } from 'fs';
import { basename, dirname, join, resolve, sep } from 'path';
import { keyOf } from '../questionPlaces';
import { type Repository, repositoryOf } from './git';
import { type Outside, Refusal } from './outside';
import { checkFolder, folderSetting, isFolder } from './settings';

export class Project {
	private constructor(
		readonly main: string,
		private readonly repository: Repository | undefined,
		private readonly folder: string,
	) {}

	static async of(folder: string, outside: Outside): Promise<Project> {
		await checkFolder(folder);
		const repository = await repositoryOf(folder, outside);
		const main = resolve(repository?.main ?? folder);
		const usual = join(main, '.doc');
		const inProject = await folderSetting(main, outside);
		const place = inProject !== undefined ? join(main, inProject) : (await isFolder(usual)) ? usual : main;
		return new Project(main, repository, place);
	}

	private get name(): string {
		return `${basename(this.main)}-dialogue`;
	}

	/** The question file with this number. */
	fileOf(number: number, folder = this.folder): string {
		return join(folder, `${this.name}${number === 1 ? '' : `-${number}`}.md`);
	}

	/** The question files with a lower number than this one, the lowest first. */
	filesBelow(file: string): string[] {
		const number = Number(/-dialogue-(\d+)\.md$/i.exec(file)?.[1] ?? 1);
		return Array.from({ length: number - 1 }, (_file, index) => this.fileOf(index + 1, dirname(file)));
	}

	/** Whether a file that exists lies in the main folder or in one of the linked working trees. */
	async holds(file: string): Promise<boolean> {
		const folders = [this.main, ...((await this.repository?.trees()) ?? [])].map(keyOf);
		// Git names the real folder, and the session can know it by a link.
		const paths = [resolve(file), await promises.realpath(file)].map(keyOf);
		return paths.some((path) => folders.some((folder) => path.startsWith(folder.endsWith(sep) ? folder : folder + sep)));
	}

	async isTracked(file: string): Promise<boolean> {
		return (await this.repository?.isTracked(file)) ?? false;
	}

	/** Git must see neither the file, nor its images, nor the files of the other dialogues. */
	async keepOutOfGit(file: string): Promise<void> {
		if (!this.repository) return;
		const folder = dirname(file);
		const files = [file, this.fileOf(1, folder), this.fileOf(2, folder), join(folder, `${this.name}-images`, 'a.png')];
		if (await this.repository.ignoresAll(files)) return;
		// The name of a folder can hold signs that mean something in a pattern.
		await this.repository.exclude(`${this.name.replace(/[\\*?[\]#!]/g, '\\$&')}*`);
		if (await this.repository.ignoresAll(files)) return;
		throw new Refusal('Git does not ignore the question file, because a .gitignore of the project says so. Ask the user.');
	}
}
