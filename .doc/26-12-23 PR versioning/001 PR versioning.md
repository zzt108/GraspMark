# PR versioning

User's request, 2026-12-23: "I need versioning", then "0.1.<N> it should be", where `<N>` is the number of the pull request.

The project got its private GitHub repository on the same day, so pull request numbers now exist. The spec of Milestone 0b already planned this version format.

## Decisions

- 2026-12-23, user: the version is `0.1.<N>`, with the highest `pr-<N>` file in `.version/` as `<N>`.
- 2026-12-23, user: without such a file the version stays 0.1.0, and the build does not change `package.json`.
- 2026-12-23, user: a wrongly named file in `.version/` stops the packaging with an error that names the file.
- 2026-12-23, user: the feature uses Example Mapping, with the rules `Package.VersionFromPr` and `Package.CarriesVersion`.
- 2026-12-23: the version number leaves `README.md`, because it would be out of date after every pull request.
- 2026-12-23: no manual check, the slow test looks at the real package.
- 2026-12-23, user: all eight findings of the spec review (F1 to F8) are accepted, with their new examples.
