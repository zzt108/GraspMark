/**
 * Plays the signal for a new question with the voice or the player of Windows. Knows no VS Code.
 * The scripts of the skill do the same for their own sounds.
 */
import { spawn } from 'child_process';
import { win32 } from 'path';

/** How many sounds a new question has. */
export type Sounds = 'once' | 'twice' | 'off';

/** The sound that says "look here", and the short one before it. */
export type Place = 'signal' | 'wake';

/** The computer of the user. */
export interface SoundSystem {
	platform: string;
	environment: NodeJS.ProcessEnv;
	/** VS Code works on another computer, so the sound would come from there. */
	isRemote: boolean;
	/** Runs a program to its end. It never fails. */
	run(program: string, args: string[], options: { env: NodeJS.ProcessEnv; windowsHide: true }): Promise<void>;
}

const USUAL: Record<Place, string> = { signal: 'Ring01.wav', wake: 'chimes.wav' };

/** A `.wav` file on a drive of the computer. A server that does not answer would hold up the signal. */
const OWN_FILE = /^[a-z]:[\\/][^\0\r\n]*\.wav$/i;

/**
 * The spoken text and the path of a sound are never a part of the command, so neither can become a command.
 * The voice is made first, so that it speaks right after the sound. Without a voice, only the sound is heard.
 */
const PLAY = `$voice = $null
if ($env:SPOKEN_TEXT) {
	try {
		Add-Type -AssemblyName System.Speech
		$voice = New-Object System.Speech.Synthesis.SpeechSynthesizer
		$voice.Volume = [int]$env:VOICE_VOLUME
	} catch { }
}
foreach ($path in $env:OWN_SOUND, ($env:SystemRoot + '\\Media\\' + $env:USUAL_SOUND)) {
	if (-not $path) { continue }
	try { (New-Object Media.SoundPlayer $path).PlaySync(); break } catch { }
}
if ($voice) { try { $voice.Speak($env:SPOKEN_TEXT) } catch { } }`;

/** From the end of the wake-up sound to the signal. */
export const DELAY_MS = 12_000;

/** A sound that lasts longer is stopped, and with it the voice after it. */
const LONGEST_MS = 60_000;

/** A value that does not exist counts as `once`. */
export function soundsOf(value: unknown): Sounds {
	return value === 'twice' || value === 'off' ? value : 'once';
}

/** The voice of Windows takes 0 to 100. A value that is none of them counts as 100, so that no question is missed. */
function volumeOf(value: unknown): number {
	return typeof value === 'number' && value >= 0 && value <= 100 ? Math.round(value) : 100;
}

/** What the voice says after the signal, and how loud: 0 to 100. */
export interface Speech {
	text: string;
	volume: unknown;
}

/**
 * Plays the file of the user, else the sound of Windows, to its end. After the signal, the voice says its text.
 * Silence outside of Windows.
 */
export async function playSound(system: SoundSystem, place: Place, ownFile: unknown, speech?: Speech): Promise<void> {
	const { platform, environment, isRemote } = system;
	const windows = environment.SystemRoot;
	if (platform !== 'win32' || isRemote || !windows) return;
	// With its full path, so that no program in a project can take its place.
	const powershell = win32.join(windows, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
	const own = typeof ownFile === 'string' && OWN_FILE.test(ownFile) ? ownFile : '';
	await system.run(powershell, ['-NoProfile', '-NonInteractive', '-Command', PLAY], {
		env: {
			...environment,
			SPOKEN_TEXT: place === 'signal' && speech ? speech.text : '',
			VOICE_VOLUME: String(volumeOf(speech?.volume)),
			OWN_SOUND: own,
			USUAL_SOUND: USUAL[place],
		},
		windowsHide: true,
	});
}

export function thisSoundSystem(isRemote: boolean, longestMs = LONGEST_MS): SoundSystem {
	return {
		platform: process.platform,
		environment: process.env,
		isRemote,
		run: (program, args, options) =>
			new Promise((resolve) => {
				try {
					const child = spawn(program, args, { ...options, stdio: 'ignore', timeout: longestMs });
					child.on('error', () => resolve());
					child.on('close', () => resolve());
				} catch {
					// Some errors are thrown at once, such as a sign that no program takes.
					resolve();
				}
			}),
	};
}
