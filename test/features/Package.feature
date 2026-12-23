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
        | extension/ckeditor5-build-markdown/build/ckeditor.js   |
        | extension/dist/extension.js                            |
        | extension/package.json                                 |
        | extension/readme.md                                    |
        | extension/src/markdownEditorInitScript.js              |
