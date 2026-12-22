# Income OS development handoff

**Resuming this build?** Start from the latest remote head of `build/income-pilot`. Read the [current checkpoint](agent/HANDOFF.md) first. Every checkpoint must update that note and `agent/progress.json` with evidence, gaps and the next action.

Read [START-HERE](agent/START-HERE.md) and the [product and engineering brief](agent/Income-OS-Agent-Brief.md). The kit already lives in `agent/`. The README distinguishes the working prototype from planned features.

## New build or resumed work

- For a fresh build, inventory access without modifying the project. Use section 1 of the brief to request outstanding access, scope and runtime in one message. Reuse existing authorizations on resume. Never request credentials in chat.
- For a resumed build, inspect the active development branch, PR, test evidence and `agent/progress.json` if present. Do not reset existing progress. Use `node agent/queue.mjs check` and `node agent/queue.mjs next` from the project root.
- Work through the [backlog](agent/backlog.json) in dependency order. Run the Android feasibility test early. If a dependency blocks one task, capture the reason and retry condition, then continue independent work. Use local Supabase first and only the approved development project for hosted tests.
- Keep the first use case usable without a login. Distinguish manual, simulated, estimated and verified inputs in the UI and evidence. Require a separate live-source check for each platform. Keep the driver in control of ride acceptance.
- Run `node tests/logic-test.cjs` and the tests relevant to each change. Port the [decision examples](agent/decision-cases.json) to automated tests as the features land. Record actual results, including untested device behavior.
- Save non-sensitive progress in the working branch and verify the remote commit at each checkpoint. Follow sections 7 and 8 for stop conditions and release gates. Preserve separate authorization for production, external contact, paid usage or release.
