/** Plays the sounds as the settings of the user say. Knows no VS Code. */
import { DELAY_MS, type Place, playSound, type Sounds, type SoundSystem } from './questionSound';
import { spokenSignal } from './spokenSignal';

/** Gives the value of a setting of `graspmark.questions`. Asked each time: the user can change it at any moment. */
export type ReadSetting = (name: 'signal' | 'soundFile' | 'wakeSoundFile') => unknown;

/** `new`: questions wait in the file. `finished`: the work is done, and the voice would say that questions wait. */
export type News = 'new' | 'finished';

export function playPlace(system: SoundSystem, read: ReadSetting, file: string, place: Place, news: News = 'new'): Promise<void> {
	const spoken = news === 'new' ? spokenSignal(read('signal'), file) : '';
	return playSound(system, place, read(place === 'wake' ? 'wakeSoundFile' : 'soundFile'), spoken);
}

/** Gives all sounds at once, because Claude asks for them. A new round in a file has its bell, which also waits for the user. */
export async function giveSounds(
	sounds: Sounds,
	play: (place: Place) => Promise<void>,
	wait: (milliseconds: number) => Promise<void>,
): Promise<void> {
	if (sounds === 'off') return;
	if (sounds === 'twice') {
		await play('wake');
		await wait(DELAY_MS);
	}
	await play('signal');
}
