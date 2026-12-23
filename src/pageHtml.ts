/** The HTML of the formatted view's page. Only this file knows the page's policy. */

export interface PageSources {
	/** The address that VS Code allows the files of the page to come from. */
	cspSource: string;
	editorScriptUri: string;
	editorStyleUri: string;
	initScriptUri: string;
	/** Only scripts with this value run. */
	nonce: string;
}

export function pageHtml({
	cspSource,
	editorScriptUri,
	editorStyleUri,
	initScriptUri,
	nonce,
}: PageSources): string {
	// Nothing from the network. CKEditor sets inline styles while it runs, so they are allowed.
	const policy = [
		"default-src 'none'",
		`script-src 'nonce-${nonce}'`,
		`style-src ${cspSource} 'unsafe-inline'`,
		`font-src ${cspSource}`,
		// Not the source of the files: in VS Code it includes a public domain.
		'img-src data:',
	].join('; ');

	const html = String.raw; // https://prettier.io/docs/en/options.html#embedded-language-formatting
	return html/* html */ `<!DOCTYPE html>
		<html lang="en">
			<head>
				<meta http-equiv="Content-Security-Policy" content="${policy}" />

				<meta charset="UTF-8" />
				<meta name="viewport" content="width=device-width, initial-scale=1.0" />
				<title>Graspmark</title>
				<link rel="stylesheet" href="${editorStyleUri}" />
			</head>
			<body>
				<div id="editor"></div>

				<script nonce="${nonce}" src="${editorScriptUri}"></script>
				<script nonce="${nonce}">
					MarkdownEditor.create(document.querySelector('#editor'))
						.then((editor) => {
							window.editor = editor;
						})
						.catch(() => {
							// Without the error object: it can hold document text.
							console.error('Graspmark: the editor failed to start');
						});
				</script>
				<script nonce="${nonce}" src="${initScriptUri}"></script>
			</body>
		</html> `;
}
