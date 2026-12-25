import { describe, expect, it } from 'vitest';
import { EditQueue, type WriteResult } from '../../src/editQueue.ts';

/** A queue whose changes finish only when the test says so. The views are "A" and "B". */
function controlledQueue() {
	const started: string[] = [];
	const refusals: number[] = [];
	const open: { resolve: (result: WriteResult) => void; reject: (error: Error) => void }[] = [];
	const queue = new EditQueue<string, string>(
		(view, text) => {
			started.push(`${view} ${text}`);
			return new Promise((resolve, reject) => open.push({ resolve, reject }));
		},
		() => refusals.push(started.length),
	);
	const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
	return {
		queue,
		started,
		refusals,
		async finish(result: WriteResult = 'written') {
			open.shift()!.resolve(result);
			await settle();
		},
		async fail() {
			open.shift()!.reject(new Error('failed'));
			await settle();
		},
	};
}

describe('EditQueue', () => {
	it('runs one change at a time, in order', async () => {
		const { queue, started, finish } = controlledQueue();
		queue.write('A', 'a');
		queue.write('A', 'ab');
		expect(started).toEqual(['A a']);
		await finish();
		expect(started).toEqual(['A a', 'A ab']);
	});

	it('lets only the newest text of a view wait', async () => {
		const { queue, started, finish } = controlledQueue();
		queue.write('A', 'a');
		queue.write('A', 'ab');
		queue.write('A', 'abc');
		await finish();
		await finish();
		expect(started).toEqual(['A a', 'A abc']);
	});

	it('lets one text of each view wait', async () => {
		const { queue, started, finish } = controlledQueue();
		queue.write('A', 'a');
		queue.write('A', 'ab');
		queue.write('B', 'b');
		queue.write('A', 'abc');
		await finish();
		await finish();
		await finish();
		expect(started).toEqual(['A a', 'A abc', 'B b']);
	});

	it('knows whether it holds a text of a view', async () => {
		const { queue, finish } = controlledQueue();
		queue.write('A', 'a');
		queue.write('B', 'b');
		expect([queue.holds('A'), queue.holds('B')]).toEqual([true, true]);
		await finish();
		expect([queue.holds('A'), queue.holds('B')]).toEqual([false, true]);
		await finish();
		expect([queue.holds('A'), queue.holds('B')]).toEqual([false, false]);
	});

	it('reports a refusal when no newer text of the view waits', async () => {
		const { queue, refusals, finish } = controlledQueue();
		queue.write('A', 'a');
		queue.write('B', 'b');
		await finish('refused');
		expect(refusals).toEqual([1]);
	});

	it('tries the waiting text first and reports nothing when it is accepted', async () => {
		const { queue, refusals, finish } = controlledQueue();
		queue.write('A', 'a');
		queue.write('A', 'ab');
		await finish('refused');
		await finish();
		expect(refusals).toEqual([]);
	});

	it('reports nothing for a text that is out of date, and goes on', async () => {
		const { queue, started, refusals, finish } = controlledQueue();
		queue.write('A', 'a');
		queue.write('B', 'b');
		await finish('out of date');
		expect(refusals).toEqual([]);
		expect(started).toEqual(['A a', 'B b']);
	});

	it('counts an exception as refused', async () => {
		const { queue, refusals, fail } = controlledQueue();
		queue.write('A', 'a');
		await fail();
		expect(refusals).toEqual([1]);
	});

	it('reports once until a change succeeds', async () => {
		const { queue, refusals, finish } = controlledQueue();
		for (const result of ['refused', 'out of date', 'refused', 'written', 'refused'] as const) {
			queue.write('A', 'a');
			await finish(result);
		}
		expect(refusals).toEqual([1, 5]);
	});

	it('is empty only when nothing runs and nothing waits', async () => {
		const { queue, finish } = controlledQueue();
		await queue.whenEmpty();
		queue.write('A', 'a');
		queue.write('A', 'ab');
		let empty = false;
		void queue.whenEmpty().then(() => (empty = true));
		await finish();
		expect(empty).toBe(false);
		await finish();
		expect(empty).toBe(true);
	});

	it('runs a lone task after the edits that waited before it, and before later ones', async () => {
		const { queue, started, finish } = controlledQueue();
		queue.write('A', 'a');
		queue.write('A', 'ab');
		let endTask!: () => void;
		const task = queue.alone(() => {
			started.push('task');
			return new Promise<string>((resolve) => (endTask = () => resolve('result')));
		});
		queue.write('B', 'b');
		await finish();
		expect(started).toEqual(['A a', 'A ab']);
		await finish();
		expect(started).toEqual(['A a', 'A ab', 'task']);
		endTask();
		expect(await task).toBe('result');
		await new Promise((resolve) => setTimeout(resolve, 0));
		expect(started).toEqual(['A a', 'A ab', 'task', 'B b']);
	});

	it('runs two lone tasks one after the other and goes on after one that fails', async () => {
		const { queue, started, finish } = controlledQueue();
		queue.write('A', 'a');
		const first = queue.alone(async () => Promise.reject(new Error('failed')));
		const second = queue.alone(async () => 'second');
		const failed = expect(first).rejects.toThrow('failed');
		queue.write('B', 'b');
		await finish();
		await failed;
		expect(await second).toBe('second');
		expect(started).toEqual(['A a', 'B b']);
	});

	it('is not empty while a lone task runs', async () => {
		const { queue } = controlledQueue();
		let endTask!: () => void;
		const order: string[] = [];
		const task = queue.alone(() => new Promise<void>((resolve) => (endTask = resolve))).then(() => order.push('task'));
		const empty = queue.whenEmpty().then(() => order.push('empty'));
		endTask();
		await Promise.all([task, empty]);
		expect(order).toEqual(['task', 'empty']);
	});
});
