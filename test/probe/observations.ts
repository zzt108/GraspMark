/** What the probe saw in one VS Code run, as written to the JSON file. It holds no judgement. */
export interface Observations {
	/** Every `console` call of the extension host, with the full values of all arguments. */
	logLines: string[];
	/** Set when the probe itself failed; never a result of the code under test. */
	harnessError?: string;
}

/** Environment variables that `runProbe.ts` uses to talk to the probe. */
export const OBSERVATIONS_PATH_VARIABLE = 'GRASPMARK_OBSERVATIONS';
export const WORK_FOLDER_VARIABLE = 'GRASPMARK_WORK_FOLDER';
