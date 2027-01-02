/**
 * Which diagrams can be checked, and by what. Another language needs a checker, a line in the table, and its engine in the
 * list `BESIDE` of `bridgeCopy.ts`. The texts in `checkFile.ts` and `editHook.ts` still name PlantUML for every language.
 */
import type { DiagramError } from '../../diagramResult';
import type { IncludedFile } from '../../includeFiles';
import { plantUml } from './plantUml';

export interface Fault extends DiagramError {
	/** The diagram can be correct: this engine lacks something that other programs have, such as a library or the network. */
	onlyHere?: true;
}

export type Verdict =
	/** An empty list for a correct diagram. */
	| { faults: Fault[]; notChecked?: undefined }
	/** The check itself did not work, which says nothing about the diagram. The text says why. */
	| { faults?: undefined; notChecked: string };

export interface CheckerNeeds {
	/** The folder with the engines. */
	engines: string;
	/** Nothing for a file that may not or cannot be read. `from` is the `file` that holds the include. */
	readInclude(path: string, from?: string): Promise<IncludedFile | undefined>;
}

export interface DiagramChecker {
	check(source: string, needs: CheckerNeeds): Promise<Verdict>;
}

/** By the word behind the fence. */
export const CHECKERS: Record<string, DiagramChecker> = { plantuml: plantUml, puml: plantUml };
