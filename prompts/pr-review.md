---
description: Review PRs from URLs with structured issue and code analysis
---

You are given one or more GitHub PR URLs: $ARGUMENTS

First name the current terminal tab after the PR(s) and model, e.g. `Review #830 (claude-opus-5-5)` or `Review #830 #831 (gpt-5.5)`; omit the suffix if `PI_MODEL` is unset. This step is best-effort: ignore failures and don't mention it.

- Inside Rex (`REX_BLOCK` is set):

  ```sh
  rex window rename -s "$REX_SESSION" "$(rex block inspect "$REX_BLOCK" --json | jq -r .block.window_id)" "Review #<number>${PI_MODEL:+ ($PI_MODEL)}" >/dev/null 2>&1 || true
  ```

- Inside the Herdr app (`HC_TERMINAL_ID` is set):

  ```sh
  herdr-app do tab.rename --id "$(hc get "$HC_TERMINAL_ID" --json | jq -r '.labels["herdr.tab"]')" --name "Review #<number>${PI_MODEL:+ ($PI_MODEL)}" >/dev/null 2>&1 || true
  ```

This is a read-only review. Do not edit source files, run test suites, commit, push, or post GitHub comments or reviews without explicit permission.

For each PR URL, do the following in order:

## 1. Read project conventions

Read AGENTS.md (or similar project guidelines file) to understand project-specific guidelines, conventions, and requirements.

## 2. Prepare a review worktree

Review in a dedicated Git worktree, never in the checkout this session started in. That checkout may hold the user's own work, and other reviews may run at the same time. Do not run `gh pr checkout`, switch branches, or stash there.

- From the repository's main checkout, find the PR's head SHA with `gh pr view <url> --json headRefOid,number`.
- The worktree is a sibling of the main checkout named `<repo>-review-<number>`, for example `../labs-ai-review-842`. Find the main checkout with `git worktree list` (first entry).
- If the worktree does not exist, fetch the head and create it detached:

  ```sh
  git fetch origin "pull/<number>/head"
  git worktree add --detach ../<repo>-review-<number> <head SHA>
  ```

- If it already exists, another review of this PR may be using it. Reuse it as it is when its `HEAD` is the PR head. If the PR has moved on, update it with `git fetch origin "pull/<number>/head" && git -C <worktree> checkout --detach <head SHA>` only when `git -C <worktree> status --porcelain` is empty; otherwise stop and ask.
- Verify `git -C <worktree> rev-parse HEAD` equals the PR head SHA. If it does not, stop rather than reviewing a different revision.
- Read every file and run every later command in the worktree: use its absolute path, `git -C <worktree>`, or `cd <worktree> && ...`. Do not write to it; other reviews may share it.

If any of this fails, stop and report the error. Do not fall back to the main checkout.

## 3. Read the PR

Read the PR page in full using `gh pr view <url> --json title,body,author,comments,reviews,commits,files`.

Include:
- PR description
- All comments and review comments
- All commits
- All changed files

## 4. Identify linked issues

Find any linked issues referenced in:
- PR body
- Comments
- Commit messages
- Cross-links

For each linked issue, read it in full using `gh issue view <number>`, including all comments.

## 5. Analyze the diff

Read the PR diff using `gh pr diff <url>`, and confirm it matches the worktree's head.

- Read all relevant code files in full with no truncation
- Include related code paths that are NOT in the diff but are required to validate behavior
- Check related test files for the changed code

## 6. Check for test coverage

- Verify that new functionality has corresponding tests
- Check if existing tests need updating for the changes
- Note any missing test coverage

## 7. Validate against project conventions

Review the changes against ALL guidelines in the project's AGENTS.md or conventions file. Pay special attention to:
- Architecture and design patterns specific to the project
- Security considerations
- Code style and conventions
- Framework-specific best practices

Additionally, always check these general quality issues:
- Forms & Accessibility: Are form labels using framework helpers (e.g., `f.label` in Rails, `<Label>` in React) instead of plain `<label>` tags? This ensures proper `for` attribute for accessibility.
- Semantic HTML: Do interactive elements have proper accessibility attributes?
- CSS frameworks: If the project uses a CSS framework (Tailwind, DaisyUI, Bootstrap, etc.), are classes applied correctly per their documentation?

## 8. Provide structured review

Output as rendered markdown (never wrap the review in a code fence):

PR: <url>
Title: <title>
Author: <author>
Reviewed head: <SHA>
Model: <`PI_MODEL`, when set>

## Good
- Solid choices or improvements

## Bad
- Concrete issues, regressions, missing tests, or risks

## Ugly
- Subtle or high impact problems

## Questions or Assumptions
- Anything unclear that needs clarification

## Change summary
- Brief summary of what the PR does

## Tests
- Status of test coverage
- Suggested additional tests if needed
If no issues are found, say so under Bad and Ugly.

End with one line naming the review worktree and how to remove it once no review needs it: the project's own removal script when it has one (see its AGENTS.md), otherwise `git worktree remove <path>`. Do not remove it yourself.

## Important notes

- Be thorough but fair - acknowledge good work
- Focus on concrete issues, not style preferences
- All project-specific checks should come from the project's guidelines file - read it carefully
