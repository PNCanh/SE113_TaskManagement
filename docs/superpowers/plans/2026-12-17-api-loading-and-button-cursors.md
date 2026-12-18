# API Loading and Button Cursors Implementation Plan

> **For agentic workers:** Use Superpowers `executing-plans` to follow the checklist. Work through the steps in order.

**Goal** Give users clear feedback while TaskFlow waits for API responses and show a pointer on enabled buttons.

**Architecture** Keep request state in the component that owns the request. Reuse existing loading flags and feedback components, with a small shared loading indicator if several screens need the same markup. Define the cursor default in the global Tailwind base layer.

**Tech stack** React, TypeScript, Vite and Tailwind CSS.

**Spec** The user requested loading states while waiting for API responses and a pointer when a button can be clicked.

## Global constraints

- Keep the implementation in `fe/src` and preserve the existing Vietnamese UI copy and styling conventions.
- Keep API endpoints, payloads, permissions and the Google callback error display in `fe/src/App.tsx` intact.
- Use existing dependencies. Keep previously loaded content usable when background polling runs.
- Use an accessible status or `aria-busy` for waiting feedback. Preserve keyboard focus and native disabled behavior.

## Review focus

- An initial slow fetch shows loading before it shows an empty state.
- Success and failure both clear the state and allow another action.
- Clicking an in-flight action again does not send a duplicate mutation.
- A task search response from an older filter cannot clear the current loading status or replace current results.
- Enabled buttons show a pointer. Disabled buttons retain a disabled cursor.

### Task 1 · Button cursor

- [ ] Inspect `fe/src/index.css` and existing cursor modifiers. Add a Tailwind base rule for enabled native buttons and a disabled cursor rule. Preserve explicit component overrides.
- [ ] Confirm an enabled navigation or form button and a disabled pagination or submit button have distinct cursor states.

### Task 2 · Initial fetches

- [ ] In `Home.tsx`, distinguish initial project, task and notification loads from empty results. Keep existing content visible during notification polling and background refresh.
- [ ] In `UserManagement.tsx`, `FeatureFlags.tsx`, `ProjectDetail.tsx`, `TaskDetailModal.tsx` and `TaskManagement.tsx`, check initial and changing requests. Reuse existing pending UI where present. Prevent stale task responses from changing current results or their loading status.
- [ ] Verify loading, empty and failure feedback are mutually consistent on a slow and a rejected request.

### Task 3 · Submit and mutation feedback

- [ ] In `Login.tsx`, `Register.tsx`, `ResetPassword.tsx`, `GoogleAuthButton.tsx` and `App.tsx`, confirm only the pending action announces its status. Distinguish continuing to Google from submitting an email form, and retain callback error handling.
- [ ] In project, task, notification, account and admin screens, reuse existing `busy` and `saving` flags and fill missing feedback for user-triggered API writes. Prioritize project save/archive/delete, inline task status changes, checklist actions, notification read actions and forms that currently disable controls without indicating progress. Keep already adequate feedback.
- [ ] Verify success and rejection restore the relevant controls. Check that pending buttons cannot submit the same action twice.
- [ ] Run `npm run build` and `npm run lint` in `fe` and `git diff --check` at the root. Report what was checked, any warnings and any interactive cases that could not be exercised.
