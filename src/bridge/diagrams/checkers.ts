/** Which diagrams can be checked, and by what. Another language needs only a checker and a line in the table. */
import type { DiagramError } from '../../diagramResult';
import type { IncludedFile } from '../../includeFiles';
import { plantUml } from './plantUml';

export type Verdict =
	/** An empty list for a correct diagram. */
	| { faults: DiagramError[]; notChecked?: undefined }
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
