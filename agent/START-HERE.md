# Start here · Income OS

**Resuming this build?** Start from the latest remote head of `build/income-pilot`. Read the [current checkpoint](HANDOFF.md) first. Every checkpoint must update that note and `agent/progress.json` with evidence, gaps and the next action.

Give the coding agent the whole folder, or just the standalone brief. The first message below works in a fresh chat. The brief is the product authority. This folder contains instructions and local tracking tools. It does not run a background service or grant any system access.

## Paste this to the coding agent

> Work on the existing private project https://github.com/Ashrith333/income-os. Read Income-OS-Agent-Brief.md first. This is the final product priority order and replaces older drafts. Keep the existing placeholder name, logo and CareAhead colors. Your first response must be one consolidated setup request, including what already works, direct login links for outstanding services, the minimum permissions, and which items can wait. Do a read-only inventory first. Ask me to sign into providers securely. Never ask for passwords, codes, tokens or admin keys in chat.
>
> After I confirm the setup, verify repository access, dev-only Supabase capability, a bounded hosted run and checkpoint recovery. Tell me explicitly what will keep working after I log off. Use GitHub for code, small commits, a review branch, tests and a private APK. Use Supabase locally first and only the approved development project. Respect the confirmed runtime and spending cap. Do not merge, release, buy services, contact partners or touch production without separate authorization.
>
> Implement the working driver journey first. Select registered platforms, grade one ride, compare simultaneous valid offers, estimate destination wait, check whether A can actually connect to B and revalidate at drop. Then show eligibility gaps and rental or EV economics. Start the Android visibility test and the local backend in parallel. If one input is blocked, record it and continue with the highest-priority independent requirement. Keep real data, manual entries, replay and estimates distinct. Do not call a feature live based on examples. Continue across checkpoints until work is complete, only blocked items remain, or the authorized runtime ends.

## Files

- `Income-OS-Agent-Brief.md` is self-contained. Section 1 covers access. Section 4 lists all 52 requirements. Section 5 defines the examples. Sections 6–8 govern implementation, resuming work and release decisions.
- `backlog.json` contains the same ordered tasks, dependencies and tests for tools that prefer JSON.
- `decision-cases.json` contains synthetic expected results. Port them into the app's own test suite. They contain no real platform data.
- `preflight.mjs` lists local tool and file availability. It does not request credentials or test cloud authorization.
- `queue.mjs` validates the queue and writes local progress only on request. It cannot start an agent or approve deployment. It needs Node 22+ and no packages.

## Resume after a time limit

After access approval, place this directory at `agent/` inside the working branch, preserving existing project instructions and any progress file. Run these commands from the app root.

```bash
node agent/preflight.mjs
node agent/queue.mjs check
node agent/queue.mjs next
node agent/queue.mjs show R01
```

Use `start ID` to claim a ready task and `note ID "current progress"` to checkpoint. Use `done ID "tested code commit, actual command and evidence link"` only after the test passes. Use `block ID "reason and retry condition"` then `next` if a dependency is unavailable. Use `unblock ID "what changed"` when resolved. Use `reopen ID "reason"` for a regression after handling active dependent tasks. Keep release gates and evidence in the work branch separately. A completed code item cannot turn on a live integration.

Keep one writer for `progress.json`. Review its contents for confidential information and commit it with the checkpoint. On reconnect, pull the current work branch, read existing progress and test evidence, then run `next` again. If the host cannot persist a workspace, use the remote branch for recovery. If only the Markdown file is provided, follow the plain-text checkpoint procedure in section 7.
