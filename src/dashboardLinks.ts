/**
 * Opens what a link of the Work Dashboard leads to. The page names only the work and the kind of the link, and the target
 * is built here, out of what Graspmark knows of the work. Knows no VS Code.
 */
import { pathToFileURL } from 'url';
import { sessionLink } from './harness';
import type { Work } from './works';

export interface LinkDoors {
	/** Opens a file as a link in the formatted view does. The address can name a line. */
	openFile(address: string): PromiseLike<unknown>;
	/** Gives an address to the system, which knows the program for it. */
	openOutside(address: string): PromiseLike<unknown>;
	openFolder(folder: string): PromiseLike<unknown>;
}

const FAILED_LINE = 'Graspmark: a link of the Work Dashboard could not be opened';

const addressOf = (file: string, line?: number) => `${pathToFileURL(file).href}${line === undefined ? '' : `#L${line}`}`;

/** Nothing if the work has no such target. `what` comes from the page, so it can be anything. */
function stepFor({ questions, harness, tasks, prAddress, folder }: Work, what: unknown, doors: LinkDoors): (() => PromiseLike<unknown>) | undefined {
	switch (what) {
		case 'questions':
			return questions && (() => doors.openFile(addressOf(questions.file)));
		case 'task': {
			const next = tasks && tasks.count !== 'unreadable' ? tasks.count.next : undefined;
			return next && (() => doors.openFile(addressOf(tasks!.file, next.line)));
		}
		case 'session': {
			const address = harness && sessionLink(harness);
			return address === undefined ? undefined : () => doors.openOutside(address);
		}
		case 'pullRequest':
			return prAddress === undefined ? undefined : () => doors.openOutside(prAddress);
		case 'folder':
			return folder === undefined ? undefined : () => doors.openFolder(folder);
		default:
			return undefined;
	}
}

/** Without a `work`, it has left the dashboard, and nothing opens. Never fails: VS Code would log the error with the address in it. */
export async function openDashboardLink(work: Work | undefined, what: unknown, doors: LinkDoors): Promise<void> {
	try {
		await (work && stepFor(work, what, doors))?.();
	} catch {
		console.error(FAILED_LINE);
	}
}
