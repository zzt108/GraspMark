/** What the check of a file has found, as lines for Claude. A line can quote a piece of a diagram, so it never goes into a log. */
import { shownMessage } from '../../diagramResult';
import type { CheckedDiagrams } from './checkFile';

/** More would only cost tokens. After a repair, the next check names the others. */
const MOST_FAULTS = 10;

/** One line for each fault, in the order of the file. */
export function faultLines({ faults }: CheckedDiagrams): string[] {
	const lines = faults.slice(0, MOST_FAULTS).map((fault) => shownMessage(fault).replace(/\s+/g, ' '));
	const left = faults.length - lines.length;
	return left > 0 ? [...lines, `and ${left} more`] : lines;
}

/** One line for each reason. */
export function notCheckedLines({ notChecked }: CheckedDiagrams): string[] {
	const reasons = [...new Set(notChecked.map(({ reason }) => reason))];
	return reasons.map((reason) => {
		const lines = notChecked.filter((one) => one.reason === reason).map(({ line }) => line);
		const which = lines.length === 1 ? `The diagram in line ${lines[0]} was` : `The diagrams in lines ${lines.join(', ')} were`;
		return `${which} not checked: ${reason}`;
	});
}
