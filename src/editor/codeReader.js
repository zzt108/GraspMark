/** Reads a code with a grammar, line by line. Knows no editor. */
import { INITIAL } from '@shikijs/vscode-textmate';

/** A line with more signs stays plain. */
const LONGEST_LINE = 5000;
/** A line that takes longer stays plain. */
const LINE_LIMIT_MS = 100;

export class CodeReader {
	/**
	 * `grammar` is one of the engine. `roleOf` gets the names that it gives to a part, and the text of the part, and
	 * returns the role, or nothing for a plain part.
	 */
	constructor(grammar, roleOf) {
		this.grammar = grammar;
		this.roleOf = roleOf;
		this.lines = [];
		/**
		 * For each line that was ever read with the text that it has now: the states of the grammar in front of it and
		 * behind it, and its parts. It counts only if the state in front of it is still the same.
		 */
		this.records = [];
		/** So many lines from the start have a record that counts. */
		this.done = 0;
	}
	/** Takes the text of all lines. What was read stays for the unchanged ones at the start and at the end. */
	setLines(lines) {
		const old = this.lines;
		const shorter = Math.min(old.length, lines.length);
		let start = 0;
		while (start < shorter && old[start] === lines[start]) start++;
		let end = 0;
		while (end < shorter - start && old.at(-1 - end) === lines.at(-1 - end)) end++;
		this.records = [
			...this.records.slice(0, start),
			...Array(lines.length - start - end),
			...this.records.slice(old.length - end),
		];
		this.lines = lines;
		this.done = Math.min(this.done, start);
	}
	/**
	 * Goes on until so many lines from the start are read, or until `hasTime` says no. Reads one line at least. Returns
	 * whether it has come to the end.
	 */
	read(count, hasTime) {
		const end = Math.min(count, this.lines.length);
		let before = this.done ? this.records[this.done - 1].after : INITIAL;
		let hasRead = false;
		for (; this.done < end; this.done++) {
			if (!this.records[this.done]?.before.equals(before)) {
				if (hasRead && !hasTime()) return false;
				this.records[this.done] = this.readLine(this.lines[this.done], before);
				hasRead = true;
			}
			before = this.records[this.done].after;
		}
		return true;
	}
	readLine(text, before) {
		// A half-read line would leave a wrong state, so the next one starts as this one did.
		const plain = { before, after: before, parts: [] };
		if (text.length > LONGEST_LINE) return plain;
		const { tokens, ruleStack, stoppedEarly } = this.grammar.tokenizeLine(text, before, LINE_LIMIT_MS);
		if (stoppedEarly) return plain;
		const parts = [];
		for (const { startIndex, endIndex, scopes } of tokens) {
			// The engine counts the line end too.
			const to = Math.min(endIndex, text.length);
			const role = this.roleOf(scopes, text.slice(startIndex, to));
			if (!role || to <= startIndex) continue;
			const last = parts.at(-1);
			if (last?.role === role && last.to === startIndex) last.to = to;
			else parts.push({ from: startIndex, to, role });
		}
		return { before, after: ruleStack, parts };
	}
	/** The parts of a line that have a role, each with its place in the line; nothing while the line is not read. */
	partsOf(index) {
		return index < this.done ? this.records[index].parts : undefined;
	}
}
