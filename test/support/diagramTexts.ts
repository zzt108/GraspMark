/** Diagrams for the tests of the check. */

/** A code block with PlantUML. */
export const block = (...lines: string[]) => ['```plantuml', ...lines, '```', ''].join('\n');

/** It would take longer than anybody waits. PlantUML stops a simple loop itself. */
export const ENDLESS = ['@startuml', '!function $f($n)', '!if $n < 1', '!return 1', '!endif', '!return $f($n - 1) + $f($n - 1)', '!endfunction', '!$x = $f(99)', '@enduml'];
