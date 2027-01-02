/** The skill in a folder that stands for the one of Claude Code, and a Graspmark of any version that looks after it. */
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { ifThere, withPatience } from '../../src/bridge/outside';
import { type Question, setUpClaude, type SetUpWindow, updateSkill } from '../../src/setUpClaude';
import { InstalledSkill } from '../../src/skillCopy';
import type { BridgeOnDisk } from './bridgeOnDisk';
import { standInWindow } from './runWindow';

type Files = Record<string, string>;

const SCRIPT = 'scripts/ask.sh';
/** The script says that it runs, and waits for a line. */
const skillOf = (version: string): Files => ({
	'SKILL.md': `---\nname: graspmark\n---\n\nThe skill of ${version}.\n`,
	[SCRIPT]: `echo "runs"\nread -r line\necho "the end of ${version}"\n`,
	'scripts/ask.ps1': `"the end of ${version}"\n`,
});

const CHANGE = '\nMy own rule: ask me in verse.\n';

/** The files for a name such as "the skill of 0.5.9, changed by the user". */
export function namedSkill(name: string): Files {
	if (name.startsWith('no skill')) return {};
	const [, version, how] = /^the skill of (\d+\.\d+\.\d+)(.*)$/.exec(name)!;
	const files = skillOf(version!);
	if (how === ', changed by the user') files['SKILL.md'] += CHANGE;
	else if (how === ' with Windows line ends') for (const file of Object.keys(files)) files[file] = files[file]!.replaceAll('\n', '\r\n');
	else if (how) throw new Error(`There is no "${name}".`);
	return files;
}

function writeFiles(folder: string, files: Files): void {
	for (const [name, text] of Object.entries(files)) {
		mkdirSync(dirname(join(folder, name)), { recursive: true });
		writeFileSync(join(folder, name), text);
	}
}

export class SkillOnDisk {
	/** The folder of Claude Code. */
	readonly claude: string;
	readonly folder: string;
	/** The settings of Claude Code. */
	readonly settings: string;
	readonly script: string;
	readonly questions: Question[] = [];
	readonly told: string[] = [];
	readonly noted = standInWindow();
	/** The button that the user presses. */
	answer: string | undefined;

	constructor(private readonly disk: BridgeOnDisk) {
		this.claude = join(disk.home, '.claude');
		this.folder = join(this.claude, 'skills', 'graspmark');
		this.settings = join(this.claude, 'settings.json');
		this.script = join(this.folder, SCRIPT);
	}

	private get computer() {
		return { environment: {}, home: this.disk.home };
	}

	readonly window: SetUpWindow = {
		...this.noted.window,
		ask: async (question) => {
			this.questions.push(question);
			if (this.answer !== undefined && !question.buttons.includes(this.answer)) {
				throw new Error(`There is no button "${this.answer}", only ${question.buttons.join(' / ')}.`);
			}
			return this.answer;
		},
		tell: (message) => void this.told.push(message),
	};

	graspmark(version: string): InstalledSkill {
		const folder = join(this.disk.home, 'packages', version);
		writeFiles(folder, skillOf(version));
		return new InstalledSkill(folder, this.folder, this.disk.bridgeFolder, version);
	}

	/** Puts the files there without Graspmark. */
	copy(files: Files): void {
		rmSync(this.folder, { recursive: true, force: true });
		writeFiles(this.folder, files);
	}

	/** Nothing if the file is not there. Windows refuses the reading for a moment while a file is being renamed. */
	read(name: string): Promise<string | undefined> {
		return withPatience(() => ifThere(readFile(join(this.folder, name), 'utf8')));
	}

	/** The files that Claude Code has now. */
	files(): Files {
		if (!existsSync(this.folder)) return {};
		const names = readdirSync(this.folder, { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile());
		return Object.fromEntries(
			names.map(({ parentPath, name }) => {
				const path = join(parentPath, name);
				return [path.slice(this.folder.length + 1).replaceAll('\\', '/'), readFileSync(path, 'utf8')];
			}),
		);
	}

	/** Writes the settings of Claude Code. */
	setSettings(text: string): void {
		mkdirSync(this.claude, { recursive: true });
		writeFileSync(this.settings, text);
	}

	/** Claude Code is connected to the bridge. */
	connect(): void {
		const servers = { graspmark: { type: 'stdio', command: 'node', args: [this.bridge], env: {} } };
		writeFileSync(join(this.disk.home, '.claude.json'), JSON.stringify({ projects: {}, mcpServers: servers }));
	}

	start = (version: string) => updateSkill(this.window, this.graspmark(version), this.computer);

	runCommand = (version: string, copyBridge = async () => this.bridge) =>
		setUpClaude(this.window, copyBridge, this.graspmark(version), this.computer);

	get bridge(): string {
		return join(this.disk.home, 'bridge', 'bridge.js');
	}
}
