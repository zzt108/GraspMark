/**
 * One dialogue: the questions and answers of one piece of work, in one question file. Only facts about its text are
 * kept, never the text. Knows neither the disk nor Git.
 */
import { createHash } from 'crypto';
import { findDoneBox } from '../doneBox';
import type { NewEntries } from '../harness';
import { plainText } from '../headings';
import { headingOf, type RoundToCheck } from '../questionRound';
import { hasStateLine, PAUSED, stateLineOf } from '../stateLine';

/** The number for the form of `Dialogue` on the disk. A change that an older bridge cannot read needs a new one. */
export const FORM = 1;

/** How the state line begins while the user has the turn. */
const FOR_USER = '> ⏳';

/** So long a file stays taken that was given to Claude and is not written yet. */
const GIVEN_MS = 60 * 60 * 1000;

/** What the bridge remembers of a text. */
export interface TextFacts {
	heading?: string;
	box: 'none' | 'empty' | 'ticked';
	/** Of the text without its state line. */
	checksum: string;
}

export interface Round {
	number: number;
	pr?: number;
	/** How the heading has to begin. */
	beginning: string;
}

export interface Dialogue extends NewEntries {
	/** The path of the question file. */
	file: string;
	work: string;
	pr?: number;
	/**
	 * `new`: no round was handed over yet. `waiting`: the last round was handed over, and its answers were not read.
	 * `read`: they were read. `finished`: the file holds the closing page.
	 */
	state: 'new' | 'waiting' | 'read' | 'finished';
	/** The last round that was handed over or read. */
	round?: Round;
	/** The round that `place` has given last, and the time. It is not handed over yet. */
	next?: Round & { given: number };
	/** The text of the file when the bridge wrote or read it last. In the state `new`, what the file held before. */
	known?: TextFacts;
	/** The last rounds of the pull requests, or of the work without one, that this dialogue had before. */
	earlier: { number: number; pr?: number }[];
	/** The time at which Claude has read the answers last. */
	readAt?: number;
	/** The time of the last change of this memory. */
	changed: number;
}

/** What a dialogue says about its file, seen together with the text that is there now. */
export type Look =
	/** The next round can be written. */
	| 'due'
	| 'waiting'
	/** A round is in the file that was not handed over. */
	| 'written'
	| 'answered'
	| 'paused'
	/** The file does not belong to the dialogue any more. */
	| 'over';

export function factsOf(text: string): TextFacts {
	const plain = plainText(text);
	// Without the empty lines too: one can come with a state line that is put in front.
	const own = (hasStateLine(plain) ? plain.replace(/^.*/, '') : plain).replace(/^\n+/, '');
	const box = findDoneBox(plain);
	return {
		heading: headingOf(plain),
		box: !box ? 'none' : box.ticked ? 'ticked' : 'empty',
		checksum: createHash('sha256').update(own).digest('hex'),
	};
}

const isOf = (round: Round | undefined, { heading }: TextFacts) =>
	round !== undefined && heading !== undefined && heading.startsWith(round.beginning);

/** Whether the file holds what `place` has found there, and Claude has written nothing. */
function lookAtNew({ known, next }: Dialogue, now: TextFacts | undefined, isFresh: boolean): Look | undefined {
	if (!now || now.checksum === known?.checksum) return isFresh ? 'due' : 'over';
	// The user has written into the text that was there before.
	const isOldText = known && !isOf(next, now) && (now.heading === known.heading || now.box === 'none');
	return isOldText ? 'over' : undefined;
}

function lookAtRound({ state, round, known }: Dialogue, now: TextFacts | undefined): Look | undefined {
	if (!now) return 'over';
	const isRead = state === 'read';
	if (now.checksum === known?.checksum) return isRead ? 'due' : 'waiting';
	// The user can have changed the topic too.
	const isSameRound = isOf(round, now) || now.heading === known?.heading;
	if (isSameRound && now.box !== 'ticked') return isRead ? 'paused' : 'waiting';
	return undefined;
}

/** `now` is what the file holds; nothing when it was deleted. */
export function lookAt(dialogue: Dialogue, now: TextFacts | undefined, time: number): Look {
	if (dialogue.state === 'finished') return 'over';
	const isFresh = time - (dialogue.next?.given ?? 0) < GIVEN_MS;
	const look = dialogue.state === 'new' ? lookAtNew(dialogue, now, isFresh) : lookAtRound(dialogue, now);
	if (look) return look;
	// Another round, or an answer that nobody has read.
	return now!.box === 'ticked' ? 'answered' : now!.box === 'empty' ? 'written' : 'due';
}

/** Who has to do something for a dialogue, as the Work Dashboard shows it. */
export type Stand =
	/** The user: has emptied the done box after sending. */
	| 'paused'
	/** The user: has a round that was not sent. */
	| 'waiting'
	/** The user: has something to do in another place, which the first line names. */
	| 'elsewhere'
	/** Claude: has not read the answers that were sent. */
	| 'answered'
	/** Claude: has written a round and not handed it over. */
	| 'written'
	/** Claude: a round was handed over before, and nothing waits. */
	| 'read'
	/** The question file says nothing about the work. */
	| 'none';

/** Whose turn each of them is. A new one does not compile without an entry. */
export const TURN: Record<Stand, 'user' | 'claude' | undefined> = {
	...{ paused: 'user', waiting: 'user', elsewhere: 'user' },
	...{ answered: 'claude', written: 'claude', read: 'claude' },
	none: undefined,
};

/** What a question file says by itself, also without a memory: whether the user has the turn in it. */
export function standInText(text: string): 'paused' | 'waiting' | undefined {
	const line = stateLineOf(text);
	if (!line?.startsWith(FOR_USER) || factsOf(text).box !== 'empty') return undefined;
	return line.startsWith(PAUSED) ? 'paused' : 'waiting';
}

/** `text` is what the question file holds now; nothing when it was deleted. The first line that fits counts. */
export function standOf(dialogue: Dialogue, text: string | undefined, time: number): Stand {
	const look = lookAt(dialogue, text === undefined ? undefined : factsOf(text), time);
	const inText = text === undefined ? undefined : standInText(text);
	if (look === 'paused' || inText === 'paused') return 'paused';
	if (inText || look === 'waiting') return 'waiting';
	if (look === 'answered' || look === 'written') return look;
	if (look !== 'due') return 'none';
	if (dialogue.state === 'read' && stateLineOf(text!)?.startsWith(FOR_USER)) return 'elsewhere';
	return dialogue.round ? 'read' : 'none';
}

/**
 * What `hand_over` has to know of the round that Claude has written. `now` is what the file holds. While it holds the round
 * before, whose answers were read, Claude must not repair it, because the user may be changing them.
 */
export function roundToCheck(dialogue: Dialogue, now: TextFacts): RoundToCheck {
	const { state, round, next, known } = dialogue;
	const isRoundBefore = !next || (!isOf(next, now) && lookAtRound(dialogue, now) !== undefined);
	const isCorrection = now.box === 'ticked' && now.checksum !== known?.checksum;
	return { beginning: (next ?? round)!.beginning, isRead: state === 'read' && isRoundBefore && !isCorrection };
}

/** Whether the file names another round than these. A file without a heading names none, so it is no other round. */
export const isOtherRound = (now: TextFacts, rounds: (Round | undefined)[]) =>
	now.heading !== undefined && !rounds.some((round) => isOf(round, now));

/** What the file says when Claude wants to finish the work. */
export type EndLook =
	/** The text is the one that Claude has read, or a round that was handed over and that nobody has touched. */
	| 'due'
	| 'answered'
	| 'paused'
	/** No round was handed over, or a newer one is in the file. */
	| 'written'
	| 'replaced';

export function lookAtEnd({ state, round, next, known }: Dialogue, now: TextFacts): EndLook {
	const isSent = now.box === 'ticked';
	// The known text is an older one then, so nothing says whether the user has touched the file.
	if (state === 'new') return isSent && isOf(next, now) ? 'answered' : 'written';
	if (now.checksum === known?.checksum) return 'due';
	if (isOtherRound(now, [round, next])) return 'replaced';
	if (isSent) return 'answered';
	return isOf(next, now) ? 'written' : 'paused';
}

/** What one look of the command `wait` gives. */
export type Glance = 'waiting' | 'answered' | 'paused' | 'otherRound';

/**
 * `now` is what the file holds; nothing when it cannot be read. After a pause every ticked box is an answer, also one
 * with the same text as before, and the same pause is not told again.
 */
export function glanceAt({ round, known }: Dialogue, now: TextFacts | undefined, isAfterPause: boolean): Glance {
	if (!now) return 'waiting';
	// First, because the empty box of another round is no pause.
	if (isOtherRound(now, [round])) return 'otherRound';
	if (now.box === 'ticked') return isAfterPause || now.checksum !== known?.checksum ? 'answered' : 'waiting';
	return known?.box === 'ticked' && !isAfterPause ? 'paused' : 'waiting';
}

/** The round that is in the file. */
export function roundIn({ round, next }: Dialogue, now: TextFacts | undefined): Round | undefined {
	return now && isOf(next, now) ? next : (round ?? next);
}

function withText(dialogue: Dialogue, state: Dialogue['state'], text: string): Dialogue {
	const known = factsOf(text);
	const { round: before, next, earlier } = dialogue;
	if (!next || !isOf(next, known)) return { ...dialogue, state, known };
	const { given: _given, ...round } = next;
	const isOtherPr = before !== undefined && before.pr !== round.pr;
	return {
		...dialogue,
		...{ state, known, round, next: undefined },
		earlier: isOtherPr ? [...earlier, { number: before.number, pr: before.pr }] : earlier,
	};
}

/**
 * After `hand_over`. `text` is what the file holds then. If this round waits already, the text from before stays the
 * known one: the user can have changed the file since, and `finish` must not take that for a text of Claude.
 * The time since when the user has the turn stays then too.
 */
export function handedOver(dialogue: Dialogue, text: string, time: number): Dialogue {
	const isAgain = dialogue.state === 'waiting' && !isOf(dialogue.next, factsOf(text));
	return isAgain ? dialogue : { ...withText(dialogue, 'waiting', text), asked: time };
}

/** After `take`, also for a round that was never handed over. */
export const answersRead = (dialogue: Dialogue, text: string, time: number): Dialogue => ({
	...withText(dialogue, 'read', text),
	readAt: time,
});

/** With the time at which the user has sent the last round for the first time. A correction does not change it. */
export function withSent(dialogue: Dialogue, at: number): Dialogue {
	const { round, sent } = dialogue;
	if (!round || (sent && sent.round === round.number && sent.pr === round.pr)) return dialogue;
	return { ...dialogue, sent: { round: round.number, pr: round.pr, at } };
}

/** With the minutes that Claude needs after the answers of the last round. Without `minutes`, an older number goes too. */
export function withNeeds(dialogue: Dialogue, minutes: number | undefined): Dialogue {
	const { round } = dialogue;
	return { ...dialogue, needs: round && minutes !== undefined ? { round: round.number, pr: round.pr, minutes } : undefined };
}

/** After `finish`. `text` is the closing page. */
export const finished = (dialogue: Dialogue, text: string): Dialogue => ({
	...dialogue,
	...{ state: 'finished', known: factsOf(text), next: undefined },
});

/**
 * After the end of a work whose question file is deleted. Without the known text, so that a file that comes back counts as
 * one that somebody can still need.
 */
export const endedWithoutFile = (dialogue: Dialogue): Dialogue => ({ ...dialogue, state: 'finished', known: undefined, next: undefined });

/** Names of works are the same without large and small letters and without spaces at the ends. */
export const isSameWork = (one: string, other: string) => one.trim().toLowerCase() === other.trim().toLowerCase();

/**
 * Out of these dialogues of one project, those of a piece of work, which can have several names. The first one counts: the
 * pull request comes before the name.
 */
export function dialoguesOfWork<T extends { dialogue: Dialogue }>(ofProject: T[], { names, pr }: { names: string[]; pr?: number }): T[] {
	const isOfPr = ({ dialogue }: T) => pr !== undefined && dialogue.pr === pr;
	return ofProject
		.filter((one) => isOfPr(one) || names.some((name) => isSameWork(name, one.dialogue.work)))
		.sort((a, b) => Number(isOfPr(b)) - Number(isOfPr(a)));
}

/**
 * What a new dialogue takes over from the last one of the same work, because deleting a question file ends no work.
 * Nothing if there is none, or if it was finished. An old dialogue has no start, and the new one then gets none either.
 */
export function takenOver(dialogues: Dialogue[], { work, pr }: { work: string; pr?: number }): Pick<Dialogue, 'started' | 'sent'> | undefined {
	const isOtherPr = (one: Dialogue) => pr !== undefined && one.pr !== undefined && one.pr !== pr;
	const ofWork = dialoguesOfWork(dialogues.map((dialogue) => ({ dialogue })), { names: [work], pr });
	const [last] = ofWork.filter(({ dialogue }) => !isOtherPr(dialogue)).sort((a, b) => b.dialogue.changed - a.dialogue.changed);
	if (!last || last.dialogue.state === 'finished') return undefined;
	const { started, sent } = last.dialogue;
	return { started, sent };
}

/** The rounds of a dialogue that count, the newest last. A round whose answers were not read can come again. */
function countedRounds({ work, state, round, earlier }: Dialogue) {
	const last = round && { ...round, number: state === 'waiting' ? round.number - 1 : round.number };
	return [...earlier, ...(last ? [last] : [])].map(({ number, pr }) => ({ work, number, pr }));
}

/** The number of the next round. `dialogues` are all of the project, also the finished ones. */
export function nextNumber(dialogues: Dialogue[], { work, pr }: { work: string; pr?: number }): number {
	const rounds = [...dialogues].sort((a, b) => a.changed - b.changed).flatMap(countedRounds);
	const ofPr = rounds.filter((round) => pr !== undefined && round.pr === pr);
	// The count goes on when the pull request is opened, but not from one pull request to another.
	const ofWork = rounds.filter((round) => isSameWork(round.work, work)).slice(-1);
	const goesOn = ofWork.filter((round) => pr === undefined || round.pr === undefined || round.pr === pr);
	return Math.max(0, ...[...ofPr, ...goesOn].map(({ number }) => number)) + 1;
}
