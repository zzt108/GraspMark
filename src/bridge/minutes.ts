/** The estimates that Claude tells, in whole minutes. */
import { isMinutes, MOST_MINUTES } from '../harness';
import { Refusal } from './outside';

/** `name` is the name of the parameter. Call it before anything changes. */
export function checkedMinutes(name: 'minutesLeft' | 'minutesAfter', minutes: number): number {
	if (isMinutes(minutes)) return minutes;
	throw new Refusal(`"${name}" has to be a whole number from 1 to ${MOST_MINUTES}. Nothing has changed.`);
}
