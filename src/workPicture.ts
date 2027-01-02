/** Writes the picture at the top of the page "Work" as PlantUML. Knows neither VS Code nor the disk. */
import type { Work } from './works';

/** More would make the picture too long. */
const MOST_WORKS = 12;
const LONGEST_NAME = 40;
const SQUARES = 10;

/** From `.doc/style.puml`: a page in memory can include no file. */
const LOOK = `skinparam defaultFontName Arial
skinparam defaultFontSize 12
skinparam shadowing false
hide stereotype
<style>
.inProgress {
  BackgroundColor #fff9c4
  LineColor #8a4500
  FontColor #8a4500
  LineThickness 2
}
.planning {
  BackgroundColor #e1f5ff
  LineColor #01579b
  FontColor #01579b
  LineThickness 2
}
.info {
  BackgroundColor #e0e0e0
  LineColor #212121
  FontColor #212121
  LineThickness 2
}
</style>`;

/** PlantUML draws the last box of a column at the top. */
const SECTIONS: { section: Work['section']; title: string; style: string }[] = [
	{ section: 'stopped', title: 'No progress', style: 'info' },
	{ section: 'claude', title: "Claude's turn", style: 'planning' },
	{ section: 'you', title: 'Waiting for you', style: 'inProgress' },
];

/** A text from a file or from Claude, without line ends and other signs that only control something. */
export const onOneLine = (text: string) => text.replace(/[\p{Cc}\u2028\u2029]+/gu, ' ').trim();

/** How many squares of the bar are full. All of them only when every task is ticked. */
export const fullSquares = ({ ticked, all }: { ticked: number; all: number }) => Math.floor((ticked * SQUARES) / all);
export const bar = (full: number, fullSquare: string, emptySquare: string) => fullSquare.repeat(full) + emptySquare.repeat(SQUARES - full);

export const cut = (text: string) => {
	const signs = Array.from(text);
	return signs.length > LONGEST_NAME ? `${signs.slice(0, LONGEST_NAME).join('').trimEnd()}…` : text;
};

const numberOf = (unit: string) => `<U+${unit.charCodeAt(0).toString(16).toUpperCase().padStart(4, '0')}>`;

/**
 * So that PlantUML draws a foreign text letter by letter: only letters, digits and spaces stay as they are. PlantUML
 * knows numbers of four and five digits, so a sign beyond U+FFFF is written as its two halves. U+E100 to U+E1FF mean
 * something to PlantUML also as numbers, and U+FFFE and U+FFFF would break the drawing.
 */
const escaped = (text: string) =>
	cut(onOneLine(text))
		.replace(/[\uE100-\uE1FF\uFFFE\uFFFF]/g, '\uFFFD')
		.replace(/[^\p{L}\p{N} ]/gu, (sign) => sign.split('').map(numberOf).join(''));

function textOfTasks({ tasks }: Work): string {
	if (!tasks || tasks.count === 'unreadable') return '';
	const { ticked, all } = tasks.count;
	const full = fullSquares(tasks.count);
	// The formatted view would make a lighter grey black, because it could not be read as a text.
	const squares = [
		['#1b5e20', full],
		['#6b6b6b', SQUARES - full],
	] as const;
	const drawn = squares.map(([colour, count]) => (count > 0 ? `<color:${colour}>${'■'.repeat(count)}</color>` : '')).join('');
	return `${drawn} ${ticked} of ${all}`;
}

function textOfWork(work: Work): string {
	const { project, name, number, stage, pr } = work;
	// The number comes after the cut, so that a long name of a project keeps it.
	const numbered = number === undefined ? escaped(project) : `${escaped(project)}-${number}`;
	const state = [stage && escaped(stage.text), pr !== undefined && `PR ${pr}`].filter(Boolean).join(', ');
	return [`**${numbered}: ${escaped(name)}**`, state, textOfTasks(work)].filter(Boolean).join('\\n');
}

const box = (text: string, style: string, id: string) => `rectangle "${text}" <<${style}>> as ${id}`;

/** A block of Markdown, or nothing when no work waits for the user or for Claude. */
export function workPicture(works: Work[]): string {
	const of = (section: Work['section']) => works.filter((work) => work.section === section);
	const all = [...of('you'), ...of('claude')];
	if (all.length === 0) return '';
	const left = all.slice(MOST_WORKS);
	const styleOf = (work: Work) => SECTIONS.find(({ section }) => section === work.section)!.style;
	return [
		'```plantuml',
		'@startuml',
		LOOK,
		'left to right direction',
		...SECTIONS.filter(({ section }) => of(section).length > 0).map(({ section, title, style }) =>
			box(`**${title}: ${of(section).length}**`, style, section),
		),
		...all.slice(0, MOST_WORKS).map((work, index) => box(textOfWork(work), styleOf(work), `work${index + 1}`)),
		...(left.length > 0 ? [box(`and ${left.length} more`, 'info', 'more')] : []),
		...all.slice(0, MOST_WORKS).map(({ section }, index) => `${section} --> work${index + 1}`),
		...[...new Set(left.map(({ section }) => section))].map((section) => `${section} --> more`),
		'@enduml',
		'```',
	].join('\n');
}
