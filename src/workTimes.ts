/**
 * The times of a work, out of its memories and its record: since when it waits for the user, which reports are new, and
 * when its harness expects to end. Knows no disk.
 */
import { type Dialogue, factsOf, isOtherRound, type Round, roundIn, type Stand, TURN } from './bridge/dialogue';
import type { WorkRecord } from './workRecord';

const MINUTE_MS = 60_000;

/** A memory together with its question file. */
export interface SeenDialogue {
	dialogue: Dialogue;
	stand: Stand;
	/** What the question file holds; nothing when it is deleted. */
	text?: string;
	/** The time of its last change, if it is known. */
	time?: number;
}

/** How long the harness needs, or when it expects to end. */
export type Estimate =
	/** `afterAnswers`: the user has the turn. `unread`: the answers are sent, and the harness has not read them. */
	| { is: 'afterAnswers' | 'unread'; minutes: number }
	| { is: 'end'; at: number };

/** The round in the question file, if the bridge knows it. A script, for example, can have written another one. */
function heldRound({ dialogue, text }: SeenDialogue): Round | undefined {
	if (text === undefined) return dialogue.round;
	const facts = factsOf(text);
	const round = roundIn(dialogue, facts);
	return isOtherRound(facts, [round]) ? undefined : round;
}

/** Whether the user has sent the answers of a round for the first time, and the harness has not read them. */
function isFirstSend(seen: SeenDialogue): boolean {
	const { dialogue, stand } = seen;
	return stand === 'answered' && !(dialogue.state === 'read' && heldRound(seen) === dialogue.round);
}

/** Since when the work waits for the user. Nothing when this is not known. */
export function waitingSince(seen: SeenDialogue): number | undefined {
	const { dialogue, stand } = seen;
	const { asked, readAt, round, state } = dialogue;
	const isOfRound = stand === 'elsewhere' || (stand === 'waiting' && state === 'waiting' && heldRound(seen) === round);
	// An older bridge keeps the time of a round before when it hands over the next one.
	return isOfRound && asked !== undefined && (readAt === undefined || asked > readAt) ? asked : undefined;
}

/** The first Send of the last round that was read. */
function lastSend({ sent, readAt, state, round, earlier }: Dialogue): number | undefined {
	if (!sent) return readAt;
	const isRead = state === 'read';
	const last = isRead || !round ? round : round.number > 1 ? { number: round.number - 1, pr: round.pr } : earlier[earlier.length - 1];
	// The rounds go on counting when the pull request is opened.
	const isOfPr = sent.pr === last?.pr || (!isRead && sent.pr === undefined);
	// Else an older bridge has read a later round.
	return sent.round === last?.number && isOfPr ? sent.at : (readAt ?? sent.at);
}

function shownSince(seen: SeenDialogue): number | undefined {
	const { dialogue, time } = seen;
	// `take` stores the same time, so the list stays when the harness reads the answers.
	if (isFirstSend(seen) && time !== undefined) return Math.max(Math.round(time), dialogue.asked ?? 0);
	return lastSend(dialogue);
}

/** The reports since the user first answered the latest round. `dialogues` are all memories of the work. */
export function newReports(record: WorkRecord | undefined, dialogues: SeenDialogue[]): WorkRecord['reports'] {
	const since = Math.max(...dialogues.map((seen) => shownSince(seen) ?? -Infinity));
	return record?.reports?.filter(({ told }) => told > since);
}

/** How many minutes the harness needs after the answers of this round. */
function minutesAfter({ needs }: Dialogue, round: Round | undefined): number | undefined {
	return needs && round && needs.round === round.number && needs.pr === round.pr ? needs.minutes : undefined;
}

/** The first that fits counts. */
export function estimateOf(record: WorkRecord | undefined, dialogues: SeenDialogue[]): Estimate | undefined {
	for (const seen of dialogues) {
		const isForUser = TURN[seen.stand] === 'user';
		if (!isForUser && !isFirstSend(seen)) continue;
		const minutes = minutesAfter(seen.dialogue, heldRound(seen));
		// Any other estimate is older than these answers.
		return minutes === undefined ? undefined : { is: isForUser ? 'afterAnswers' : 'unread', minutes };
	}
	const readAt = Math.max(...dialogues.map(({ dialogue }) => dialogue.readAt ?? -Infinity));
	const end = record?.end;
	if (end && end.told >= readAt) return { is: 'end', at: end.at };
	const last = dialogues.find(({ dialogue }) => dialogue.state === 'read' && dialogue.readAt === readAt)?.dialogue;
	const minutes = last && minutesAfter(last, last.round);
	return minutes === undefined ? undefined : { is: 'end', at: readAt + minutes * MINUTE_MS };
}
