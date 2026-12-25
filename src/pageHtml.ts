/** The HTML of the formatted view's page. Only this file knows the page's policy. */

export interface PageSources {
	/** The address that VS Code allows the files of the page to come from. */
	cspSource: string;
	editorScriptUri: string;
	editorStyleUri: string;
	initScriptUri: string;
	/** Where the images of the document are, with a `/` at the end; `undefined` when it has no folder. */
	documentFolderUri?: string;
	/** The same for images whose address begins with `/`. */
	workspaceFolderUri?: string;
	/** Only scripts with this value run. */
	nonce: string;
}

/** One attribute of an element, or nothing without a value. */
const attribute = (name: string, value: string | undefined): string =>
	value === undefined ? '' : ` ${name}="${value.replace(/&/g, '&amp;').replace(/"/g, '&quot;')}"`;

export function pageHtml({
	cspSource,
	editorScriptUri,
	editorStyleUri,
	initScriptUri,
	documentFolderUri,
	workspaceFolderUri,
	nonce,
}: PageSources): string {
	// Nothing from the network but images. The editor sets inline styles while it runs, so they are allowed.
	const policy = [
		"default-src 'none'",
		`script-src 'nonce-${nonce}'`,
		`style-src ${cspSource} 'unsafe-inline'`,
		`font-src ${cspSource}`,
		// `https:` holds the files of the computer, as VS Code gives them, and the web. A page cannot
		// loosen its policy later, so `src/editor/images.js` keeps the web back until the user clicks.
		'img-src data: https:',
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
				<div id="editor"${attribute('data-document-folder', documentFolderUri)}${attribute(
					'data-workspace-folder',
					workspaceFolderUri
				)}></div>

				<script nonce="${nonce}" src="${editorScriptUri}"></script>
				<script nonce="${nonce}" src="${initScriptUri}"></script>
			</body>
		</html> `;
}
