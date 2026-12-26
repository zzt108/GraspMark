# Specification: exact and simple wording of the rules

Status: the first portion was decided by the user on 2026-12-26. Input: the entry "Exact and simple wording of all rules (2026-12-26)" in `.doc/plans-issues.md`.

## 1. Context & Goal

The feature files are the rule catalog of Graspmark, but the user understands only a small part of them. Goal: each rule says exactly what the tests check, in words that need no knowledge of the inside of the program, and says why it matters.

The work goes in small portions, one area after the other. The first portion is `Send` and `QuestionFile`. The user said that the direction is right (2026-12-26), and that Claude applies the rest without a question for each rule.

## 2. Affected Files

- `test/features/*.feature`: the text at the head, the descriptions of the rules, and some titles and steps.
- `test/features/steps/*.steps.ts`: only the phrases of the changed steps.
- `.doc/rules-overview.md`: generated again.

## 3. Architecture & Data Flow

No code of the program changes. For each portion:

1. Review with the BDD Simple English review of the `test-review` skill, with its reader subagents.
2. Claude applies the texts itself, with what the user's remarks have taught (below). In the first portion the user decided on each text.
3. Only what stays unclear becomes a question: a rule whose behaviour is not certain, or a text that says more or less than the tests check. The user approves each commit.

What the remarks of the first portion have taught:

- If something stops an action, say what happens to the action: whether it is aborted, what is sent and what is not, and which message the user sees.
- Explain a small word such as "tick" too, or use the verb.
- Do not use a word such as "damaged" without saying what it looks like. Say the result that the user sees.
- A title names the action of the user, not a time inside the program: "after a click on "Send"", not "after the 5 seconds".

Words that a rule needs are explained once, at the head of its feature file.

## 4. Edge Cases & Risks

- Rule IDs, tags, values in tables, quoted texts and the behaviour of the tests stay.
- A changed step phrase changes in every place that uses it.
- No line of a rule's description may begin with a word of the Gherkin language, such as "When": the test runner takes it for a step and stops.
- An AI reader who understands a text does not prove that the user does. The user's marks win.

## 5. Verification Strategy — Rules & Examples

No new rule and no new example. The fast tests, lint and the type check are green, and the generated overview holds the new texts. The slow tests run before the PR is marked ready.

Manual check: none, because the program does not change.

## 6. Diagrams

None: nothing in the program changes.
