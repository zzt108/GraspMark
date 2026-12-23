# Brief: a version number that tells packages apart

## What is the problem?

You install Graspmark in VS Code from one file. A week later you get a newer file and install that too. Both call themselves 0.1.0. If something goes wrong, neither you nor the developer can tell which one you are using.

## What changes?

Every change to the program goes through a numbered proposal on GitHub, called a pull request. The last number of the version is now the number of the newest pull request in the package.

| Before | After |
| --- | --- |
| Every package is version 0.1.0 | The package with pull request 7 is version 0.1.7 |
| The file is always called `graspmark-0.1.0.vsix` | The file is called `graspmark-0.1.7.vsix` |

VS Code shows this number on the page of the installed extension.

## What does not change?

The program looks and works as before, and you install it in the same way. The developer builds the package with the same command.

## What does it cost, and what can go wrong?

- Two packages built from the same pull request have the same number.
- Numbers can be skipped: after 0.1.7 the next one may be 0.1.9. Nothing is missing then.
- The number comes from a small file that the developer adds for each pull request. If the name of that file is mistyped, no package is made, and an error message names the file.

## What do we need from you?

Nothing, for information.
