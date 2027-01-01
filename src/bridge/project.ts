/** The question files of one project: their folder, their names, and what Git may see of them. */
import { basename, dirname, join, resolve } from 'path';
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
