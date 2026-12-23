import { Plugin } from 'ckeditor5';

/** The keyboard shortcuts that CKEditor does not have itself. */
export class Shortcuts extends Plugin {
	static get pluginName() {
		return 'Shortcuts';
	}

	init() {
		// See https://ckeditor.com/docs/ckeditor5/latest/api/module_core_editingkeystrokehandler-EditingKeystrokeHandler.html#function-set
		const { editor } = this;
		const set = (keystroke, action) =>
			editor.keystrokes.set(keystroke, (_data, cancel) => {
				action();
				cancel();
			});
		// A command that is not enabled at the cursor does nothing.
		const setCommand = (keystroke, command, options) =>
			set(keystroke, () => editor.execute(command, options));

		setCommand('Tab', 'indent');
		setCommand('Shift+Tab', 'outdent');

		// VS Code has no shortcut for pasting plain text, and a script in the page cannot paste. So the
		// host runs its paste command; CKEditor sees that Shift is pressed and pastes plain text.
		set('Ctrl+Shift+V', () => window.vscode.postMessage({ type: 'plainPaste' }));

		for (const level of [1, 2, 3, 4, 5, 6]) {
			setCommand(`Ctrl+${level}`, 'heading', { value: `heading${level}` });
		}
		setCommand('Ctrl+Shift+1', 'heading', { value: 'paragraph' });

		setCommand('Ctrl+Q', 'bold');
		setCommand('Ctrl+Shift+C', 'code');
		setCommand('Ctrl+Shift+Alt+C', 'codeBlock');
		setCommand('Ctrl+Shift+Alt+B', 'blockQuote');
		setCommand('Ctrl+Shift+B', 'bulletedList');
		setCommand('Ctrl+Shift+N', 'numberedList');
	}
}
