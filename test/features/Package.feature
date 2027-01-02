Feature: Package
  # - Package: the `.vsix` file with which the user installs Graspmark into VS Code. `npm run package` builds it.
  # - Pull request: a change of Graspmark on GitHub, with a number. For each one the folder `.version/` holds an
  #   empty file with this number in its name, for example `pr-9`.
  # - Editor file: the part of Graspmark in which the user types, built from many source files.
  # - Work Dashboard: the page that shows the works of all projects, built together with the editor file.
  # - Diagram files: the program that draws PlantUML diagrams and its emoji pictures. Both come from the library
  #   `@plantuml/core`, and are built together with the editor file.
  # - Grammar: a file with the patterns by which Graspmark reads the code of one language. The package has one script
  #   for each, in the folder `dist/code/`. They come from the library `tm-grammars`.
  # - Licence text: the terms under which the author of a library or of a grammar allows its use.
  # - Licence file: `dist/editor.LICENSE.txt`, with the licence texts of the editor file and of the grammars.
  # - Bridge: `dist/bridge.js`, the small program through which Claude reaches Graspmark. Its licence file is
  #   `dist/bridge.LICENSE.txt`.
  # - Skill: the files in `claude-plugin/skills/graspmark/`, which teach Claude to ask the user in a file.
  # - Page: the formatted view, which is a web page inside VS Code. Host: the part of Graspmark that saves the text
  #   and talks to VS Code. The two send messages to each other.
  # - Page's script: `src/markdownEditorInitScript.js`, the small script that starts the page. The editor file is not
  #   part of it.

  @slow
  Rule: Package.OnlyNeededFiles
    The package holds exactly the files that VS Code needs to install and run Graspmark, with its licence and its readme. So no test, note or private file of the author gets to the users.

    # `extension.vsixmanifest` and `[Content_Types].xml` are the two files that vsce adds. The row that ends with "/"
    # stands for all files of this folder.
    Scenario: The package built for installing holds no other file
      Given the package built by "npm run package"
      Then it contains exactly these files
        | file                                                   |
        | [Content_Types].xml                                    |
        | extension.vsixmanifest                                 |
        | extension/LICENSE.txt                                  |
        | extension/claude-plugin/skills/graspmark/SKILL.md      |
        | extension/claude-plugin/skills/graspmark/references/scripts.md |
        | extension/claude-plugin/skills/graspmark/scripts/question-file.ps1 |
        | extension/claude-plugin/skills/graspmark/scripts/question-file.sh |
        | extension/dist/bridge.LICENSE.txt                      |
        | extension/dist/bridge.js                               |
        | extension/dist/code/                                   |
        | extension/dist/dashboard.css                           |
        | extension/dist/dashboard.js                            |
        | extension/dist/diagramEmoji.js                         |
        | extension/dist/diagramEngine.LICENSE.txt               |
        | extension/dist/diagramEngine.js                        |
        | extension/dist/editor.LICENSE.txt                      |
        | extension/dist/editor.css                              |
        | extension/dist/editor.js                               |
        | extension/dist/extension.js                            |
        | extension/package.json                                 |
        | extension/readme.md                                    |
        | extension/src/markdownEditorInitScript.js              |
      And "extension/dist/code/" holds exactly one script for each grammar that the build names

    # Nobody may pass on the grammars of these languages, or it is not clear. "verse" cannot be read.
    Scenario: The package holds no grammar that has to stay out
      Given the package built by "npm run package"
      Then it holds no grammar of these languages: "dax, dream-maker, kusto, sparql, tcl, turtle, ts-tags, tsx-tags, v, verse"

  Rule: Package.LicencesIncluded
    The package holds the full licence text of each library and of each grammar in it. If one is missing, `npm run package` builds no package, and the error names the library or the grammar. So nobody gets a part of Graspmark without the terms of its author.

    # CodeMirror and Lezer are the libraries of the editor. The diagram files have a licence file of their own.
    @slow
    Scenario: The licence file in the package names all parts
      Given the package built by "npm run package"
      Then its licence file has a text for each of the libraries "@codemirror/state, @codemirror/view, @lezer/common, @lezer/markdown, @shikijs/primitive"
      And its licence file has a text for each grammar in the package, with the address of its source

    # The first one speaks the protocol between Claude and the bridge. It brings the others along, but not the last one,
    # which finds the headings of a text.
    @slow
    Scenario: The licence file of the bridge names its libraries
      Given the package built by "npm run package"
      Then the licence file of the bridge has a text for each of the libraries "@modelcontextprotocol/sdk, zod, ajv, ajv-formats, fast-uri, @lezer/markdown"

    Scenario Outline: A missing licence text stops the build
      Given an editor with the library "some-library" and the grammar "some-grammar"
      And the licence text of "<part>" is missing
      When the licence file is made
      Then there is no licence file, and the error names "<part>"

      Examples:
        | part         |
        | some-library |
        | some-grammar |

    Scenario: A missing licence text of a library in the bridge stops the build
      Given a bridge with the library "some-library"
      And the licence text of "some-library" is missing
      When the licence file of the bridge is made
      Then there is no licence file, and the error names "some-library"

  Rule: Package.VersionFromPr
    The last number of the version of Graspmark is the highest pull request number in the folder `.version/`, so that a package with a newer pull request has a higher version. If a name in the folder or the version in `package.json` does not have the expected form, no package is built, and the error names what is wrong.

    # The expected form of a name is "pr-" and a number that does not begin with 0. It has to be a file: a name that
    # ends with "/" is a folder.
    Scenario Outline: The highest number becomes the last number of the version
      Given "package.json" says version "<base version>"
      And ".version" is "<entries>"
      When the package version is worked out
      Then the version is "<version>"

      Examples:
        | base version | entries      | version |
        | 0.1.0        | no folder    | 0.1.0   |
        | 0.1.0        | empty folder | 0.1.0   |
        | 0.1.0        | pr-1         | 0.1.1   |
        | 0.1.0        | pr-9, pr-10  | 0.1.10  |
        | 0.2.0        | pr-40        | 0.2.40  |

    Scenario Outline: Anything unexpected stops the packaging
      Given "package.json" says version "<base version>"
      And ".version" is "<entries>"
      When the package version is worked out
      Then there is no version, and the error names each of "<named>"

      Examples:
        | base version | entries    | named      |
        | 0.1.0        | pr-7, pr7  | pr7        |
        | 0.1.0        | pr7, pr-07 | pr7, pr-07 |
        | 0.1.0        | PR-7       | PR-7       |
        | 0.1.0        | xpr-7      | xpr-7      |
        | 0.1.0        | pr-07      | pr-07      |
        | 0.1.0        | pr-0       | pr-0       |
        | 0.1.0        | pr-9/      | pr-9/      |
        | 0.1.0-beta   | pr-7       | 0.1.0-beta |
        | 0.1.0        | a file     | .version   |

  @slow
  Rule: Package.CarriesVersion
    The package that was built has the version number that comes from the highest pull request number in `.version/`, so that VS Code shows which version is installed. Building it does not change `package.json`.

    # Two files in the package hold the version: `extension/package.json` and `extension.vsixmanifest`.
    Scenario: The package built for installing has the number of the newest pull request
      Given the package built by "npm run package"
      And ".version" holds at least one pull request
      Then both version numbers in the package are the one worked out from ".version"
      And building it did not change "package.json"

  Rule: Package.EditorUpToDate
    The build for trying out Graspmark (`npm run webpack`) makes the editor file, the files of the Work Dashboard, the diagram files, the grammars and the licence file only if one of them is missing, if their last build was interrupted, or if anything that they are made from has changed. So the developer does not try out an old editor, and does not wait for a build that is not needed. If the files have to be made and an installed library of the editor or of the diagrams is not the version that `package.json` names, the build stops, and the error names the command `npm ci`, which installs the right one.

    # `npm run package` makes these files every time.

    Scenario Outline: The editor is built only when it is needed
      Given an editor that was built
      And since then: "<change>"
      When the editor is built if needed
      Then it was built: "<built>"

      Examples:
        | change                                  | built |
        | no editor file                          | yes   |
        | no script of the Work Dashboard         | yes   |
        | no style file of the Work Dashboard     | yes   |
        | no diagram engine file                  | yes   |
        | no diagram emoji file                   | yes   |
        | no grammar                              | yes   |
        | no licence file                         | yes   |
        | a source file changed                   | yes   |
        | src/dashboard/page.js changed           | yes   |
        | src/outsideChange.ts changed            | yes   |
        | src/textChange.ts changed               | yes   |
        | src/headings.ts changed                 | yes   |
        | src/shownAddress.ts changed             | yes   |
        | src/script.ts changed                   | yes   |
        | src/guidedSteps.ts changed              | yes   |
        | src/stateLine.ts changed                | yes   |
        | src/diagramResult.ts changed            | yes   |
        | a file in scripts/licences/ changed     | yes   |
        | package-lock.json changed               | yes   |
        | node_modules/.package-lock.json changed | yes   |
        | the last build was interrupted          | yes   |
        | nothing changed                         | no    |

    Scenario Outline: A library that does not fit "package.json" stops the build
      Given an editor that was built
      And since then: "another version of <library> is installed"
      When the editor is built if needed
      Then it was built: "no"
      And the build failed with an error that names "npm ci"

      Examples:
        | library           |
        | an editor library |
        | @plantuml/core    |
        | tm-grammars       |

  Rule: Package.PageScriptChecked
    The commands `npm run webpack` and `npm run package` first check the messages that the page's script sends to the host. If the host does not know one of them, the build stops. So a mistyped name of a message in this script is found before the package reaches a user.

    Scenario Outline: The check of the page's script finds a message that the host does not know
      Given a copy of the page's script that posts "<message>"
      When the page's script is checked
      Then the check passes: "<passes>"

      Examples:
        | message     | passes |
        | initialized | yes    |
        | initialised | no     |

    # `npm run package` runs "vscode:prepublish".
    Scenario: Every build starts with the check
      Given the build commands "webpack, vscode:prepublish"
      Then each of them runs "check:page" before anything else
      And "check:page" is the command "tsc -p tsconfig.page.json"
