# Tasks: exact and simple wording of the rules

- [x] **1. First portion, `Send` and `QuestionFile`:** apply the texts that the user approved.
  - **Verification:** `git diff` shows only approved texts; IDs, tags and table values are unchanged; the overview is generated again; fast tests, lint and type check are green.
- [x] **2. `Package`, `Privacy` and `RoundTrip`.**
- [x] **3. `Meta` and the first part of `File`.**
- [x] **4. The rest of `File`.**
- [x] **5. `View`, in portions of about 10 rules.**
  - **Verification** of tasks 2 to 5: as in task 1, and the commit names the texts that say more or less than before.
- [ ] **6. Slow tests** before the PR is marked ready; then set the `vscode://` links back to the user's own VS Code.
