# Harness and loop engineering

A coding agent can write good code and still not finish the job. Two things decide whether it does.

- **The harness** is everything around the agent: what it can see, touch and remember.
- **The loop** is how it repeats the work until there is proof.

The rule that joins them: **a command says "done", not the agent.** "It should pass" is not proof. The output of a test is.

**In Jayverse this is a written policy that has not been tried on a full build yet.** The scenarios are on the [map's Harness · Loop tab](/live/stack?s=jayverse&tab=harness-loop).

## The harness: what surrounds the agent

| Part | Question it answers | Example |
|---|---|---|
| **Instructions** | What are the rules here? | A short rules file in the repository |
| **Tools and permissions** | What may it touch? | It can run tests, but it can't deploy |
| **Memory** | What did earlier sessions learn? | A plan file that says what comes next |
| **Checks** | How do we know it works? | Tests, a type check, a page check |

When an agent fails, look here first. A missing check or a vague rule causes more trouble than a weak model, and it's cheaper to fix.

## The loop: how the work repeats

1. **Agree on the step.** One goal, the files it owns, and the commands that prove it.
2. **See the check fail.** Run it before the change. A check that never failed proves nothing.
3. **Build.** Change only the step's own files.
4. **Run the check.** Keep the output.
5. **Stop.** Stop on success, after three attempts, or when the same failure comes back twice.

In code, the loop is small:

```ts
for (let attempt = 1; attempt <= 3; attempt++) {
  await agent.build(step);
  const proof = await run(step.doneWhen);      // a command, not the agent's word
  if (proof.ok) return report("done", proof);
  if (proof.output === last) break;            // the same failure twice: stop
  last = proof.output;
}
return report("needs a person", last);
```

## The contract for one step

```text
step:        S3, a new page
goal:        /live/example answers in both languages
output:      changes inside this step's own files only
constraints: owns app/live/example/ and nothing else
done_when:   1. the page check fails before the change
             2. the same check passes after the change
             3. the type check reports zero errors
undo price:  A
```

## Who signs what

The gate follows the price of undoing, not how hard the work was.

| Class | What is in it | Who lets it through |
|---|---|---|
| **A**, undone in one step | Docs, tests, a new page | The command's proof |
| **B**, undone with cleanup | Shared files, a database change, a test-chain contract | The proof, then a second look |
| **C**, can't be undone | A real chain, a deploy, a merge, lost data | A person signs |

## Rules that keep a loop honest

- **Nobody loosens a check to pass it.** No skipped tests, no added retries, no longer timeouts.
- **One owner per file.** Two loops that edit the same file undo each other's work.
- **Two finished steps at most wait for review.** After that the agent stops, because unread work piles up.
- **A real failure becomes a check,** not one more sentence in a document.
- **Rules expire.** When the model or the tools change, delete the rules that no longer catch anything.

## Where it shows in Jayverse

- [Agent Office](/office): several agents talk a question through and stop at a conclusion.
- [Trading Agent](/live/trader): the chain enforces the limit, so the agent can't spend more even when it is wrong.
- [Chainlink CRE, in code](/live/docs/cre): simulating before deploying is the same idea.

## Read more

- [Principles of Loop Engineering](https://jonathannen.com/principles-of-loop-engineering/), Jonathan Nen
- [How we made our CI 3x faster](https://glass.ramp.com/news/how-we-made-our-ci-3x-faster), Ramp
- [Claude Code docs](https://code.claude.com/docs), the tool that builds most of Jayverse
