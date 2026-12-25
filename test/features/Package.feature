Feature: Package

  @slow
  Rule: Package.OnlyNeededFiles
    The package contains exactly the files the extension needs.

    # `extension.vsixmanifest` and `[Content_Types].xml` are the two files that vsce adds.
    Scenario: The package built for installing holds no other file
      Given the package built by "npm run package"
      Then it contains exactly these files
        | file                                                   |
        | [Content_Types].xml                                    |
        | extension.vsixmanifest                                 |
        | extension/LICENSE.txt                                  |
        | extension/dist/editor.css                              |
        | extension/dist/editor.js                               |
        | extension/dist/extension.js                            |
        | extension/package.json                                 |
        | extension/readme.md                                    |
        | extension/src/markdownEditorInitScript.js              |

  Rule: Package.VersionFromPr
    The last number of the package version is the highest pull request number in `.version/`.

    # A name that ends with "/" is a folder.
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
    The built package carries that version, and building it does not change `package.json`.

    Scenario: The package built for installing has the number of the newest pull request
      Given the package built by "npm run package"
      And ".version" holds at least one pull request
      Then both version numbers in the package are the one worked out from ".version"
      And building it did not change "package.json"

  Rule: Package.EditorUpToDate
    The editor file is built from its source whenever it is missing or out of date.

    Scenario Outline: The editor is built only when it is needed
      Given an editor that was built
      And since then: "<change>"
      When the editor is built if needed
      Then it was built: "<built>"

      Examples:
        | change                                  | built |
        | no editor file                          | yes   |
        | a source file changed                   | yes   |
        | src/imageAddress.ts changed             | yes   |
        | src/outsideChange.ts changed            | yes   |
        | src/pageText.ts changed                 | yes   |
        | src/textChange.ts changed               | yes   |
        | package-lock.json changed               | yes   |
        | node_modules/.package-lock.json changed | yes   |
        | the last build was interrupted          | yes   |
        | nothing changed                         | no    |

    Scenario: An editor package that does not fit "package.json" stops the build
      Given an editor that was built
      And since then: "another version of an editor package is installed"
      When the editor is built if needed
      Then it was built: "no"
      And the build failed with an error that names "npm ci"

  Rule: Package.PageScriptChecked
    The build stops when the page's script does not fit the messages.

    Scenario Outline: The check of the page's script finds a message that the host does not know
      Given a copy of the page's script that posts "<message>"
      When the page's script is checked
      Then the check passes: "<passes>"

      Examples:
        | message     | passes |
        | initialized | yes    |
        | initialised | no     |

    Scenario: Every build starts with the check
      Given the build commands "webpack, vscode:prepublish"
      Then each of them runs "check:page" before anything else
      And "check:page" is the command "tsc -p tsconfig.page.json"
