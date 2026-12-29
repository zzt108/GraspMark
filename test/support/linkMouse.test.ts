import { expect, it } from 'vitest';
// @ts-expect-error The editor's own script, without types.
import { linkMouse } from '../../src/editor/linkMouse.js';

/** Stands for the window or the editor, and keeps the listeners that nobody has removed. */
function listening() {
	const left: unknown[][] = [];
	const same = (a: unknown[]) => (b: unknown[]) => a.every((part, i) => part === b[i]);
	return {
		left,
		addEventListener: (...listener: unknown[]) => void left.push([listener[0], listener[1], !!listener[2]]),
		removeEventListener: (...listener: unknown[]) => {
			const at = left.findIndex(same([listener[0], listener[1], !!listener[2]]));
			if (at >= 0) left.splice(at, 1);
		},
	};
}

// Nothing in the view shows a listener that stays, so no rule can have it as an example.
it('leaves no listener and no hand behind when the editor gets a new state', () => {
	const page = listening();
	const attributes = new Set(['data-opens-links']);
	const dom = {
		...listening(),
		ownerDocument: { defaultView: page },
		removeAttribute: (name: string) => attributes.delete(name),
	};
	const plugin = linkMouse(() => undefined).create({ dom });
	expect(page.left.length).toBeGreaterThan(0);
	plugin.destroy();
	expect([...page.left, ...dom.left, ...attributes]).toEqual([]);
});
