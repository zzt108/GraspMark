import { describe, expect, it } from 'vitest';
import { EditQueue } from '../../src/editQueue.ts';

/** A queue whose changes finish only when the test says so. */
function controlledQueue() {
	const started: string[] = [];
	const refusals: number[] = [];
	const open: { resolve: (written: boolean) => void; reject: (error: Error) => void }[] = [];
	const queue = new EditQueue(
		(text) => {
			started.push(text);
			return new Promise((resolve, reject) => open.push({ resolve, reject }));
		},
		() => refusals.push(started.length),
	);
	const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
	return {
		queue,
		started,
		refusals,
		async finish(written = true) {
			open.shift()!.resolve(written);
			await settle();
		},
		async fail() {
			open.shift()!.reject(new Error('formatter'));
			await settle();
		},
	};
}

describe('EditQueue', () => {
	it('runs one change at a time, in order', async () => {
		const { queue, started, finish } = controlledQueue();
		const first = queue.write('a');
		const second = queue.write('ab');
		expect(started).toEqual(['a']);
		await finish();
		expect(started).toEqual(['a', 'ab']);
		await finish();
		expect(await Promise.all([first, second])).toEqual([true, true]);
	});

	it('lets only the newest text wait', async () => {
		const { queue, started, finish } = controlledQueue();
		queue.write('a');
		const replaced = queue.write('ab');
		queue.write('abc');
		await finish();
		await finish(false);
		expect(started).toEqual(['a', 'abc']);
		expect(await replaced).toBe(false);
	});

	it('reports a refusal when no newer text waits', async () => {
		const { queue, refusals, finish } = controlledQueue();
		const written = queue.write('a');
		await finish(false);
		expect(await written).toBe(false);
		expect(refusals).toEqual([1]);
	});

	it('tries the waiting text first and reports nothing when it is accepted', async () => {
		const { queue, refusals, finish } = controlledQueue();
		const first = queue.write('a');
		queue.write('ab');
		await finish(false);
		await finish(true);
		expect(await first).toBe(true);
		expect(refusals).toEqual([]);
	});

	it('counts an exception as refused', async () => {
		const { queue, refusals, fail } = controlledQueue();
		const written = queue.write('a');
		await fail();
		expect(await written).toBe(false);
		expect(refusals).toEqual([1]);
	});

	it('reports once until a change succeeds', async () => {
		const { queue, refusals, finish } = controlledQueue();
		for (const written of [false, false, false, true, false]) {
			queue.write('a');
			await finish(written);
		}
		expect(refusals).toEqual([1, 5]);
	});

	it('is empty only when nothing runs and nothing waits', async () => {
		const { queue, finish } = controlledQueue();
		await queue.whenEmpty();
		queue.write('a');
		queue.write('ab');
		let empty = false;
		void queue.whenEmpty().then(() => (empty = true));
		await finish();
		expect(empty).toBe(false);
		await finish();
		expect(empty).toBe(true);
	});
});
