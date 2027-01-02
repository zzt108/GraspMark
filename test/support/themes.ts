/**
 * The themes that come with VS Code 1.151.1, with the colours that the Work Dashboard uses. What a theme does not set has
 * the value that VS Code takes then.
 */
import type { DashboardTheme } from '../browser/dashboardPage.ts';

const DARK = { 'textLink-foreground': '#3794FF', errorForeground: '#F48771', 'button-background': '#0E639C', 'button-foreground': '#FFFFFF', 'charts-yellow': '#CCA700', 'charts-blue': '#3794FF', 'charts-green': '#89D185' };
const LIGHT = { 'textLink-foreground': '#006AB1', errorForeground: '#A1260D', 'button-background': '#007ACC', 'button-foreground': '#FFFFFF', 'charts-yellow': '#BF8803', 'charts-blue': '#1A85FF', 'charts-green': '#388A34' };
const CONTRAST = { 'textLink-foreground': '#21A6FF', errorForeground: '#F48771', 'button-foreground': '#FFFFFF', contrastBorder: '#6FC3DF', 'charts-yellow': '#FFD370', 'charts-blue': '#3794FF', 'charts-green': '#89D185' };
const CONTRAST_LIGHT = { 'textLink-foreground': '#0F4A85', errorForeground: '#B5200D', 'button-background': '#0F4A85', 'button-foreground': '#FFFFFF', contrastBorder: '#0F4A85', 'charts-yellow': '#895503', 'charts-blue': '#1A85FF', 'charts-green': '#374E06' };

const theme = (kind: DashboardTheme['kind'], defaults: Record<string, string>, background: string, text: string, own = {}): DashboardTheme => ({
	kind,
	colours: { ...defaults, 'editor-background': background, 'editor-foreground': text, ...own },
});
const dark = (background: string, text: string, own = {}) => theme('vscode-dark', DARK, background, text, own);
const light = (background: string, text: string, own = {}) => theme('vscode-light', LIGHT, background, text, own);

export const THEMES: Record<string, DashboardTheme> = {
	'Dark Modern': dark('#1F1F1F', '#CCCCCC', { 'textLink-foreground': '#4daafc', errorForeground: '#F85149', 'button-background': '#0078D4' }),
	'Dark 2026': dark('#121314', '#BBBEBF', { 'textLink-foreground': '#48A0C7', 'charts-yellow': '#E0B97F', 'charts-blue': '#57A3F8', 'charts-green': '#86CF86' }),
	'Dark+': dark('#1E1E1E', '#D4D4D4'),
	Abyss: dark('#000c18', '#6688cc'),
	'Kimbie Dark': dark('#221a0f', '#d3af86'),
	Monokai: dark('#272822', '#f8f8f2'),
	'Monokai Dimmed': dark('#1e1e1e', '#c5c8c6'),
	Red: dark('#390000', '#F8F8F8', { errorForeground: '#ffeaea' }),
	'Solarized Dark': dark('#002B36', '#839496', { errorForeground: '#ffeaea' }),
	'Tomorrow Night Blue': dark('#002451', '#ffffff', { errorForeground: '#a92049' }),
	'Light Modern': light('#FFFFFF', '#3B3B3B', { 'textLink-foreground': '#005FB8', errorForeground: '#F85149', 'button-background': '#005FB8' }),
	'Light 2026': light('#FFFFFF', '#202020', { 'textLink-foreground': '#0069CC', errorForeground: '#ad0707', 'charts-yellow': '#667309', 'charts-blue': '#1A5CFF' }),
	'Light+': light('#FFFFFF', '#000000'),
	'Quiet Light': light('#F5F5F5', '#333333', { errorForeground: '#f1897f' }),
	'Solarized Light': light('#FDF6E3', '#657B83'),
	'Default High Contrast': theme('vscode-high-contrast', CONTRAST, '#000000', '#FFFFFF'),
	'Default High Contrast Light': theme('vscode-high-contrast vscode-high-contrast-light', CONTRAST_LIGHT, '#FFFFFF', '#292929'),
};
