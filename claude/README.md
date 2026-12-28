# Pathmode for Claude Code

A ticket rarely settles every product decision, and a coding agent can fill the gaps with guesses. With this plugin, Claude writes what it is about to build into an [`intent.md`](https://intentspec.org/intent-md) in your repository and names the product choices the request left open. A preflight reports the spec as not ready while any of them is unanswered. You answer them, or send them to the product owner or teammate who knows.

It is free and works locally, with no account or key. Type `/preflight`, or ask Claude to run a preflight. If there is no spec yet, it drafts one from your conversation, marks its assumptions, and checks that.

## See it work

[Fieldnote](https://github.com/pathmodeio/fieldnote) is a small fictional billing app whose ticket
FN-412 asks for a `Cancel plan` button. Given one instruction, `implement FN-412`, Claude Code with
this plugin changed no product code. It drafted an `intent.md` and stopped:

> FN-412 reads like a one-button change, but it leaves one billing decision open that I don't
> think I should make for you.
>
> **The catch:** the only code that cancels a subscription today is `revokeAccess`
> (`src/billing/access.ts:13`). It was written for refunds, and it ends access the moment it's
> called. If the new button calls it, anyone who cancels loses the rest of a month they've already
> paid for, with no refund.

The preflight on the file it wrote:

```text
✓ Preflight passed. 6/6 checks.
⛔ Not ready to hand to an agent: 4 product choices still unresolved in Pathmode.
  ⛔ When a customer cancels, does access end immediately or at the end of the period they have already paid for?
  ⛔ Does cancelling refund any unused part of the current period?
  ⛔ Can a customer undo a scheduled cancellation before the period ends?
  ⛔ What happens when a past-due (payment failed) customer cancels?
```

Recorded 2026-09-25 with plugin 0.1.35 and server 1.34.0, no API key, in 61 seconds. Another run
may word it differently or find different choices; [RUN.md](https://github.com/pathmodeio/fieldnote/blob/run-4/fn-412-keyless-proposal/RUN.md)
lists every tool call. The verdict is deterministic, so running `npx -y @pathmode/cli preflight` on
that branch reproduces it.

**What a pass means.** The six checks read your text against a fixed vocabulary: a specific
title, an objective with an actor and a concrete problem, observable outcomes, a hard constraint,
an edge case with its expected behavior, and a runnable check. A pass says the spec is complete
enough to build from. It cannot say the decision is right, and an open product choice still blocks
it, because a recommendation is an assumption until a person decides. Without a workspace, Claude
records each explicit answer you give with `answer_product_choice`: your words for that choice, the
claims it adds written into the spec, marked answered locally (unverified). That is a faithful record
of the conversation, not verified approval; nobody else has seen or signed it. Your answers are also
listed in `intent/decisions.md`, so later changes in the repository start from them.

## Install

```
/plugin install pathmode --marketplace pathmodeio/claude-plugin
```

## Where it works

- **Claude Code:** everything below.
- **claude.ai, including Cowork tasks that run in the cloud:** the skills and `/preflight` load, but the local server does not start. Where Claude can run code, `/preflight` downloads the same check from npm and runs it as a command. Saving a spec and recording your answers need the server, so use Claude Code for those. To save a proposal for your team from a chat, use the [Pathmode connector](https://pathmode.io/integrations).
- **Cowork sessions that run on your own computer:** not tested yet.

## What it adds

**Local MCP server:** `@pathmode/mcp-server`, at the exact version in `.mcp.json`. Claude Code starts it with `npx`, and the first start downloads it from npm. Without a workspace it has 10 tools, including `check_intent_readiness`, which is the preflight. The preflight runs six fixed checks with no model call.

**Command:** `/preflight`.

**Skills:** Claude picks them up from what you ask.

| Skill | Use when |
|-------|----------|
| `setup-pathmode-workflow` | First-time setup: test commands, issue tracker, status conventions |
| `compile-intent` | Building a structured spec for what to ship |
| `preflight` | Deterministic readiness verdict before an agent builds: six gates, exact blockers |
| `implement-intent` | Implementing the repository intent only after Preflight and required human authorization |
| `verify-intent` | Designing the executable feedback loop for a spec |
| `grill-intent` | Stress-testing a spec for weaknesses before code is written |
| `split-intent-to-issues` | Breaking a spec into paste-ready Linear / Jira / GitHub tickets |
| `review-against-intent` | Checking code changes against the intent's outcomes and constraints |
| `handoff-intent` | Capturing decisions and discoveries at the end of a session |

**Session hook:** when a session starts in a repo that has an `intent.md` (at the root, in an
`intent/` folder as Anthropic's AI-native SDLC playbook lays it out, or in `.pathmode/intents/`),
one line of state is added to Claude's context: the intent's title, its status, and how far it
has drifted from the work (days since it was edited, commits since). When `intent/` holds several,
the line names them and picks none. The
same line is given to every subagent Claude delegates to, because a subagent starts from its own
context and never sees what the parent session was told. That is all it does. It reads the file
and your git log locally, never sends anything anywhere, works without an API key, and stays
completely silent in repos with no intent.

## Connect a workspace

You need this only when a teammate should answer or approve. Leave the API key empty and ask Claude to send your `intent.md` for team review. Claude gives you a link and a code. You sign in, choose a workspace and approve in the browser, and no spec is uploaded before that. Your teammates can then answer the open choices in Pathmode.

## Privacy and support

Without a workspace, the server makes no network request and sends no usage data. Your specs stay in
your repository. The first start downloads the server package from npm. Where the server does not start,
`/preflight` downloads `@pathmode/cli` from npm instead, and that check makes no network request either.

With a workspace connected, the server reads and writes that workspace through the Pathmode API and
reports which tools ran and whether they succeeded, never your prompts, files or specs as usage data.
The server's [privacy section](https://github.com/pathmodeio/mcp-server/blob/main/packages/mcp-server/README.md#privacy-policy)
lists every signal.

- [Privacy policy](https://pathmode.io/privacy)
- [Terms of service](https://pathmode.io/terms)
- Support: [support@pathmode.io](mailto:support@pathmode.io), or
  [open an issue](https://github.com/pathmodeio/claude-plugin/issues)
