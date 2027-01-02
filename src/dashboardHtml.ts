/** The HTML of the Work Dashboard. Only this file knows the policy of that page. */

export interface DashboardSources {
	/** `dist/dashboard.js` and `dist/dashboard.css`, as addresses for the webview. */
	scriptUri: string;
	styleUri: string;
	/** Only the script and the style file with this value count. */
	nonce: string;
}

export function dashboardHtml({ scriptUri, styleUri, nonce }: DashboardSources): string {
	// No images and no network. The last two are not part of `default-src`.
	const policy = ["default-src 'none'", `script-src 'nonce-${nonce}'`, `style-src 'nonce-${nonce}'`, "base-uri 'none'", "form-action 'none'"].join('; ');
	const html = String.raw;
	return html/* html */ `<!DOCTYPE html>
		<html lang="en">
			<head>
				<meta http-equiv="Content-Security-Policy" content="${policy}" />
				<meta charset="UTF-8" />
				<meta name="viewport" content="width=device-width, initial-scale=1.0" />
				<title>Work Dashboard</title>
				<link rel="stylesheet" nonce="${nonce}" href="${styleUri}" />
			</head>
			<body>
				<main id="dashboard"><p class="note">Looking for works...</p></main>
				<script nonce="${nonce}" src="${scriptUri}"></script>
			</body>
		</html> `;
}
