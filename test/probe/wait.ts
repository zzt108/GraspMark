export const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Waits until the condition holds; `false` when the time limit passed first. */
export async function waitUntil(condition: () => boolean, limitMs: number): Promise<boolean> {
	const end = Date.now() + limitMs;
	while (!condition()) {
		if (Date.now() >= end) {
			return false;
		}
		await sleep(20);
	}
	return true;
}
