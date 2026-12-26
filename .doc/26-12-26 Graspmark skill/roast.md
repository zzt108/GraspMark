# Critique: how the `graspmark` skill reaches Claude

2026-12-26, one critic (Sonnet) for each of B and C, chosen by the user. No fatal flaw in either. The ways are described in [facts.md](facts.md). The critics' claims about the documentation were not all checked again.

## B, plugin

| Flaw | Severity | Answer |
| --- | --- | --- |
| The desktop app has no documented way to add a marketplace; updates need the command line | serious | Stays. The user guide names both ways: the commands, and copying the folder. The author's copy is made by Claude after each merge |
| The author uses a copied skill, so a broken plugin goes unnoticed; a forgotten version number leaves users with the old skill | serious | No version number: then every commit on `main` counts as a new version (tried). A fast test checks that the plugin files are valid and name existing folders. One manual check of the installation from GitHub |
| `dev-workflow` needs a skill that may be missing or not be loaded | serious | `dev-workflow` keeps its own rules about approvals (what a yes covers) and names the skill; without the skill it asks in the chat |
| The done box is defined three times (extension, bash, PowerShell), and they arrive separately | serious | The same examples test all three. Versions that differ on one computer remain possible; the sign itself is not to change |
| The whole repository is cloned for a few files | minor | Stays: about 4 MB |
| The path of the script changes with each version; not in cloud or WSL sessions; copied by hand it does not update; both copies are listed when both are installed | minor | Stays, the user guide says to use only one of the two |

The fixes were tried or can be tested, so no second critic was asked.

## C, the extension installs it

| Flaw | Severity |
| --- | --- |
| Needs the extension, although a question file works without it | serious |
| The extension starts only with the formatted view, so others get no update | serious |
| Beside a plugin there would be two skills, perhaps of different versions | serious |
| A second program writes into the author's skill folder | serious |
| The tests in VS Code would write into the real `~/.claude`, unless redirected | serious |
| `CLAUDE_CONFIG_DIR`, WSL and SSH: "installed", where Claude does not look | serious |
| Finding the user's own changes needs stored checksums and many slow tests; two VS Codes can overwrite each other's version | minor |

These can be fixed only with much more code. It can still be built on top of B later.

## Recommendation

B with the fixes.

## Sketches not criticised

A (copying by hand) is part of B. D (a copy in every project): many copies to update. E (a tool for Claude, MCP): many times the work, belongs to the long-term goals.
