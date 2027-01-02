/** What Graspmark would start for the folder of a project (Work.FolderOpened). No test starts a program. */
import { EventEmitter } from 'node:events';
import type { spawn } from 'node:child_process';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { type FolderWindow, openFolder, startProgram } from '../../src/openFolder.ts';

const FOLDER = 'C:\\Git\\My Shop, new';
const PROGRAM = 'C:\\Tools\\x.exe';

/** A computer that only notes what it is asked. */
function standIn({ program, files = [PROGRAM], folders = [FOLDER], isBroken = false }: { program?: unknown; files?: string[]; folders?: string[]; isBroken?: boolean }) {
	const done: unknown[][] = [];
	const asked: string[] = [];
	const window: FolderWindow = {
		program: () => program,
		async kindOf(path) {
			asked.push(path);
			return folders.includes(path) ? 'folder' : files.includes(path) ? 'file' : undefined;
		},
		async start(...call) {
			if (isBroken) throw new Error('spawn UNKNOWN');
			done.push(['start', ...call]);
		},
		async openOutside(folder) {
			if (!isBroken) done.push(['file manager', folder]);
			return !isBroken;
		},
		warn: (message) => void done.push(['message', message]),
	};
	return { done, asked, open: (folder = FOLDER, platform = 'win32') => openFolder(window, folder, platform) };
}

const message = (reason: string) => [['message', `Graspmark cannot open the folder, because ${reason}.`]];
const WRONG_SETTING = 'the setting "graspmark.work.folderProgram" has to be the full path of an .exe file on this computer';

describe('the folder opens', () => {
	it.each([undefined, null, '', '  '])('in the file manager if the setting is %j', async (program) => {
		const { done, open } = standIn({ program });
		await open();
		expect(done).toEqual([['file manager', FOLDER]]);
	});

	it.each([PROGRAM, ` ${PROGRAM} `])('in the program %j, as one argument', async (program) => {
		const { done, open } = standIn({ program });
		await open();
		expect(done).toEqual([['start', PROGRAM, [FOLDER]]]);
	});

	it.each(['C:\\Tools\\TOTALCMD.EXE', 'C:/Tools/TotalCmd64.exe'])('in a tab of %s', async (program) => {
		const { done, open } = standIn({ program, files: [program] });
		await open();
		expect(done).toEqual([['start', program, ['/O', '/T', FOLDER]]]);
	});
});

describe('nothing opens, and a message says why', () => {
	it.each(['x.exe', 'C:x.exe', '\\x.exe', 'C:\\x.cmd', 'C:\\x.exe /s', '\\\\server\\x.exe', '//server/x.exe', '\\\\?\\C:\\x.exe', 5, ['C:\\x.exe']])(
		'the program is %j, and the disk is not asked',
		async (program) => {
			const { done, asked, open } = standIn({ program, files: [String(program)] });
			await open();
			expect(done).toEqual(message(WRONG_SETTING));
			expect(asked).toEqual([]);
		},
	);

	it.each([undefined, PROGRAM])('the folder is on a server or has no full path, with the program %j, and the disk is not asked', async (program) => {
		for (const folder of ['\\\\server\\Shop', '//server/Shop', 'Shop', '\\Shop', 'C:Shop']) {
			const { done, asked, open } = standIn({ program, folders: [folder] });
			await open(folder);
			expect(done).toEqual(message(`it is not a folder on this computer: ${folder}`));
			expect(asked).toEqual([]);
		}
	});

	it('the folder is on a server, also on Linux', async () => {
		const { done, asked, open } = standIn({ folders: ['//server/Shop', '/home/shop'] });
		await open('//server/Shop', 'linux');
		await open('/home/shop', 'linux');
		expect(done).toEqual([...message('it is not a folder on this computer: //server/Shop'), ['file manager', '/home/shop']]);
		expect(asked).toEqual(['/home/shop']);
	});

	it.each([undefined, PROGRAM])('the folder is deleted, or a file is in its place, with the program %j', async (program) => {
		for (const files of [[PROGRAM], [PROGRAM, FOLDER]]) {
			const { done, open } = standIn({ program, files, folders: [] });
			await open();
			expect(done).toEqual(message(`there is no folder at ${FOLDER}`));
		}
	});

	it('the program is missing, or is a folder', async () => {
		for (const folders of [[FOLDER], [FOLDER, PROGRAM]]) {
			const { done, open } = standIn({ program: PROGRAM, files: [], folders });
			await open();
			expect(done).toEqual(message(`there is no program at ${PROGRAM}`));
		}
	});

	it('the program or the file manager does not start', async () => {
		const own = standIn({ program: PROGRAM, isBroken: true });
		await own.open();
		expect(own.done).toEqual(message(`this program did not start: ${PROGRAM}`));
		const ofSystem = standIn({ isBroken: true });
		await ofSystem.open();
		expect(ofSystem.done).toEqual(message(`the file manager did not open ${FOLDER}`));
	});

	it('the path of the folder makes no link in the message', async () => {
		const { done, open } = standIn({});
		await open('C:\\[x](command:y)');
		expect(done).toEqual(message('there is no folder at C:\\%5Bx%5D(command:y)'));
	});
});

describe('the start of a program', () => {
	afterEach(() => void vi.unstubAllEnvs());

	/** In the place of the function that starts programs. */
	function falseStart(event: 'spawn' | 'error') {
		const calls: unknown[][] = [];
		const unref = vi.fn();
		const start = ((...call: unknown[]) => {
			calls.push(call);
			const program = Object.assign(new EventEmitter(), { unref });
			setImmediate(() => program.emit(event, new Error('ENOENT')));
			return program;
		}) as unknown as typeof spawn;
		return { calls, unref, start };
	}

	it('needs no shell, and does not hold VS Code', async () => {
		vi.stubEnv('ELECTRON_RUN_AS_NODE', '1');
		const { calls, unref, start } = falseStart('spawn');
		await startProgram(PROGRAM, ['/O', FOLDER], start);
		const [[program, args, options]] = calls as [[string, string[], { env: object }]];
		expect([program, args]).toEqual([PROGRAM, ['/O', FOLDER]]);
		expect(options).toMatchObject({ cwd: 'C:\\Tools', detached: true, shell: false, stdio: 'ignore' });
		expect(options.env).not.toHaveProperty('ELECTRON_RUN_AS_NODE');
		expect(unref).toHaveBeenCalledOnce();
	});

	it('fails if the system cannot start it', async () => {
		await expect(startProgram(PROGRAM, [FOLDER], falseStart('error').start)).rejects.toThrow('ENOENT');
	});
});

it('the setting is one of the user and of this computer', async () => {
	const { default: manifest } = await import('../../package.json', { with: { type: 'json' } });
	const { properties } = manifest.contributes.configuration;
	expect(properties['graspmark.work.folderProgram']).toMatchObject({ type: 'string', default: '', scope: 'machine' });
});
