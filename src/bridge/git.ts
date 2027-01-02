/** What the bridge asks Git: the main folder of a project, and whether Git sees a question file. */
import { execFile } from 'child_process';
import { promises } from 'fs';
import { dirname, join, relative } from 'path';
import { ifThere, type Outside, Refusal } from './outside';

export interface Repository {
	/** The folder of the main working tree, also when the session works in a linked one. */
	main: string;
	/** The folders of all working trees: the main one and the linked ones. */
	trees(): Promise<string[]>;
	isTracked(file: string): Promise<boolean>;
	/** Whether Git ignores each of these files, also one that it tracks. */
	ignoresAll(files: string[]): Promise<boolean>;
	/** Adds a line to `info/exclude`, which belongs to this computer and never gets into a commit. */
	exclude(line: string): Promise<void>;
}

type Git = (...args: string[]) => Promise<{ code: number; out: string }>;

/** A hook of Git sets these variables, and then Git would answer for the repository of the hook. */
const OTHER_REPOSITORY = ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_COMMON_DIR', 'GIT_INDEX_FILE', 'GIT_PREFIX'];

/** Runs Git in a folder. The code is -1 when Git is not there. */
function gitIn(folder: string, { environment }: Outside): Git {
	const env = Object.fromEntries(Object.entries(environment).filter(([name]) => !OTHER_REPOSITORY.includes(name)));
	// Windows looks for the program in the current folder first, and that can be a project of a stranger.
	const options = { env, cwd: dirname(process.execPath), windowsHide: true };
	return (...args) =>
		new Promise((resolve) => {
			execFile('git', ['-C', folder, ...args], options, (error, out) => {
				resolve({ code: !error ? 0 : typeof error.code === 'number' ? error.code : -1, out });
			});
		});
}

const linesOf = (out: string) => out.split(/\r?\n/).filter((line) => line);

/** The nearest folder from this one upwards that has `.git`, which is a file in a linked working tree. Does not start Git. */
export async function folderWithGit(folder: string): Promise<string | undefined> {
	if (await ifThere(promises.stat(join(folder, '.git')))) return folder;
	const parent = dirname(folder);
	return parent === folder ? undefined : folderWithGit(parent);
}

/** The working trees in the list of Git. The main one is the first. A bare repository has none, so there the first linked one counts. */
async function treesOf(git: Git): Promise<string[]> {
	const { out } = await git('worktree', 'list', '--porcelain');
	const trees = out.split(/\r?\n\r?\n/).map(linesOf);
	return trees.flatMap(([first, ...lines]) => (first && !lines.includes('bare') ? [first.replace(/^worktree /, '')] : []));
}

/** The repository that holds a folder; nothing when none does. */
export async function repositoryOf(folder: string, outside: Outside): Promise<Repository | undefined> {
	const gitHere = gitIn(folder, outside);
	const places = ['--show-toplevel', '--git-dir', '--git-common-dir', '--git-path', 'info/exclude'];
	const { code, out } = await gitHere('rev-parse', '--path-format=absolute', ...places);
	const [top, own, common, excludeFile] = linesOf(out);
	const main = code === 0 ? (own === common ? top : (await treesOf(gitHere))[0]) : undefined;
	if (!main || !excludeFile) {
		if (!(await folderWithGit(folder))) return undefined;
		throw new Refusal('Git does not answer for this project, so the bridge cannot keep the question file out of Git.');
	}
	const git = gitIn(main, outside);
	return {
		main,
		trees: () => treesOf(git),
		async isTracked(file) {
			const path = relative(main, file).replace(/\\/g, '/');
			const found = await git('ls-files', '--', `:(literal,icase)${path}`);
			if (found.code !== 0) throw new Refusal('Git does not say whether it tracks the question file.');
			return found.out !== '';
		},
		async ignoresAll(files) {
			const ignored = await git('check-ignore', '--no-index', '--', ...files);
			return linesOf(ignored.out).length === files.length;
		},
		async exclude(line) {
			await promises.mkdir(dirname(excludeFile), { recursive: true });
			const text = (await ifThere(promises.readFile(excludeFile, 'utf8'))) ?? '';
			await promises.appendFile(excludeFile, `${text === '' || text.endsWith('\n') ? '' : '\n'}${line}\n`);
		},
	};
}
