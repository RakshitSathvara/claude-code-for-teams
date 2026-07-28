import type { Metadata } from "next";
import Link from "next/link";
import {
  PageHeader, Section, SubHeading, Prose, Callout, Steps, Step, Table, Checklist, Card, Grid,
  Quote, PromptBox, FileTree, Takeaways, Sources, PageNav,
} from "@/components/ui";
import { CodeBlock, Transcript } from "@/components/CodeBlock";
import { Figure } from "@/components/diagrams";

export const metadata: Metadata = {
  title: "Data & DevOps",
  description:
    "Terraform, Kubernetes, SQL and pipelines with an agent that can read everything and change nothing — the Bash allowlist, the RBAC that actually holds, a nightly drift check, and where the blast radius really is.",
};

/* -------------------------------------------------------------------------- */

const SETTINGS = `{
  "$schema": "https://json.schemastore.org/claude-code-settings.json",

  "permissions": {
    "defaultMode": "default",

    "deny": [
      "Read(.env)", "Read(.env.*)", "Read(*.tfstate)", "Read(*.tfstate.backup)",
      "Read(~/.aws/credentials)", "Read(~/.kube/config)", "Read(~/.config/gcloud/**)",

      "Bash(terraform apply)", "Bash(terraform apply *)", "Bash(terraform destroy)",
      "Bash(terraform destroy *)", "Bash(terraform state rm *)",
      "Bash(terraform state push *)", "Bash(terraform import *)",
      "Bash(terraform force-unlock *)",

      "Bash(kubectl delete *)", "Bash(kubectl exec *)", "Bash(kubectl drain *)",
      "Bash(kubectl port-forward *)", "Bash(kubectl get secret*)",
      "Bash(kubectl get secrets*)", "Bash(helm uninstall *)", "Bash(helm rollback *)",

      "Bash(aws * delete-*)", "Bash(aws s3 rm *)", "Bash(gcloud * delete *)",
      "Bash(psql *)", "Bash(mysql *)", "Bash(curl *)", "Bash(wget *)"
    ],

    "ask": [
      "Bash(terraform init *)", "Bash(kubectl apply *)", "Bash(kubectl scale *)",
      "Bash(kubectl rollout *)", "Bash(kubectl patch *)", "Bash(kubectl cordon *)",
      "Bash(helm upgrade *)", "Bash(helm install *)", "Bash(dbt run *)",
      "Bash(dbt build *)", "Bash(gh workflow run *)",

      "Edit(/infra/**)", "Edit(/k8s/**)", "Edit(/.github/workflows/**)"
    ],

    "allow": [
      "Bash(terraform fmt *)", "Bash(terraform validate *)", "Bash(terraform plan *)",
      "Bash(terraform show *)", "Bash(terraform output *)", "Bash(tflint *)",

      "Bash(kubectl get *)", "Bash(kubectl describe *)", "Bash(kubectl logs *)",
      "Bash(kubectl events *)", "Bash(kubectl top *)", "Bash(kubectl explain *)",
      "Bash(kubectl auth can-i *)", "Bash(kubectl config current-context)",
      "Bash(kubectl config get-contexts *)", "Bash(helm list *)",
      "Bash(helm status *)", "Bash(helm get values *)",

      "Bash(aws sts get-caller-identity)", "Bash(aws logs filter-log-events *)",
      "Bash(gh run list *)", "Bash(gh run view *)", "Bash(dbt compile *)",
      "Bash(dbt parse)", "Bash(jq *)", "Bash(yq *)",

      "WebFetch(domain:registry.terraform.io)"
    ]
  },

  "hooks": {
    "PreToolUse": [
      {
        "matcher": "Bash",
        "hooks": [{
          "type": "command",
          "command": "\${CLAUDE_PROJECT_DIR}/.claude/hooks/block-prod-context.sh",
          "timeout": 10
        }]
      }
    ]
  }
}`;

const PROD_HOOK = `#!/usr/bin/env bash
# .claude/hooks/block-prod-context.sh
# PreToolUse on Bash. Exit 2 blocks the call and hands stderr back to Claude;
# exit 1 would just be a non-blocking error, which is not what we want here.
set -uo pipefail

payload=$(cat)
cmd=$(printf '%s' "$payload" | jq -r '.tool_input.command // ""')

# Never interpolate model-controlled text into a command. Pattern-match it.
case "$cmd" in
  *kubectl*|*helm*|*kustomize*) ;;
  *) exit 0 ;;
esac

ctx=$(kubectl config current-context 2>/dev/null || echo "unknown")

case "$ctx" in
  *prod*|*production*|*-live)
    echo "Blocked: current kubectl context is '$ctx'." >&2
    echo "Read-only investigation belongs on the prod-ro context." >&2
    echo "Anything mutating on production is run by a human, in their own shell." >&2
    exit 2
    ;;
esac

exit 0`;

const CLAUDE_MD = `## Infrastructure

    infra/envs/{dev,staging,prod} -> accounts 1111 / 2222 / 3333, eu-west-1
    kubectl contexts: dev, staging, prod-ro (read-only SA), prod (human-only)

- You never run \`terraform apply\`, \`destroy\` or \`state\`. Produce a plan and
  explain it. A human applies.
- Default to \`prod-ro\` for anything touching production.
- A change to \`infra/envs/prod\` needs the same change in \`staging\` in the
  same PR, and staging ships first.
- Every S3 bucket gets \`prevent_destroy = true\` unless named \`*-scratch\`.
- No \`local-exec\` provisioners. If you think you need one, say so and stop.
- Runbooks are \`docs/runbooks/<alert-name>.md\`. Read the runbook before
  proposing anything during an incident.
- \`transform/target/manifest.json\` has compiled dbt lineage. Read it rather
  than guessing which model feeds which dashboard.`;

const TF_LOOP = `# 1. You generate the plan. Claude never holds the credential that does it.
terraform -chdir=infra/envs/prod plan -lock=false -out=tfplan.binary

# 2. Convert it to something an agent can reason over precisely. The terminal
#    scroll is for humans; this is the machine-readable version of the same run.
terraform -chdir=infra/envs/prod show -json tfplan.binary > plan.json

# 3. The destructive summary, before anyone reads a word of prose about it.
jq -r '.resource_changes[]
       | select(.change.actions | index("delete"))
       | "\\(.change.actions | join("+"))  \\(.address)"' plan.json

# 4. Now hand plan.json to the session. It is a few hundred KB of JSON, so let
#    a subagent read it and report, rather than pasting it into your context.`;

const TF_SKILL = `---
name: plan-review
description: Reviews a Terraform plan JSON file for destructive or risky changes before a human applies it. Use when the user has produced a plan.json, mentions terraform plan output, or asks whether a plan is safe to apply.
---

# Terraform plan review

You are reading \`terraform show -json\` output. It is a plan, not a diff of
HCL — read \`.resource_changes[]\`, not the source files, for what will happen.

## Report, in this order

1. **Destroys and replaces.** Every entry whose \`.change.actions\` contains
   \`delete\`. Give the address, why Terraform is replacing it (read
   \`.change.replace_paths\` and the before/after values), and what depends on
   it. A replace of an RDS instance, an EBS volume, a PVC or anything else
   holding data is a stop-the-line finding, not a note.
2. **IAM and network widening.** Any policy document, security group rule,
   bucket policy or network policy whose \`after\` is more permissive than its
   \`before\`. Quote both sides. "Permissions changed" is not a finding; the
   principal and the action are.
3. **Silent data-lifecycle changes.** Lifecycle rules, retention days,
   \`deletion_protection\`, \`prevent_destroy\`, \`skip_final_snapshot\`,
   backup windows. These pass \`terraform validate\` and lose data anyway.
4. **Unknowns.** \`(known after apply)\` on an attribute another resource
   depends on. Say plainly that the plan does not determine the outcome there.

## Rules

- Cite the resource address for every claim. No address, no finding.
- Do not comment on formatting, naming or module structure. Not your job.
- State the create/update/delete totals first, so the reader can compare them
  against what their terminal said.
- If the plan is only creates and in-place updates on stateless resources, say
  "No destructive changes." and stop. That is a normal outcome.`;

const RBAC = `# infra/k8s/rbac-claude-readonly.yaml
#
# The Bash allowlist stops Claude from *typing* a dangerous command. This stops
# the API server from *answering* one. Only the second is a boundary.
apiVersion: v1
kind: ServiceAccount
metadata:
  name: claude-readonly
  namespace: platform
---
apiVersion: rbac.authorization.k8s.io/v1
kind: ClusterRole
metadata:
  name: claude-readonly
rules:
  # RBAC has no "everything except secrets", so you enumerate. The enumerating
  # is the exercise: you are deciding what an agent may see.
  - apiGroups: [""]
    resources: ["pods", "pods/log", "nodes", "services", "endpoints",
                "events", "namespaces", "persistentvolumeclaims"]
    verbs: ["get", "list", "watch"]
  - apiGroups: ["apps", "batch"]
    resources: ["deployments", "replicasets", "statefulsets", "daemonsets",
                "jobs", "cronjobs"]
    verbs: ["get", "list", "watch"]
  - apiGroups: ["networking.k8s.io"]
    resources: ["ingresses", "networkpolicies"]
    verbs: ["get", "list", "watch"]
  - apiGroups: ["metrics.k8s.io"]
    resources: ["pods", "nodes"]
    verbs: ["get", "list"]
  # Deliberately absent: secrets, pods/exec, pods/portforward, pods/attach,
  # serviceaccounts/token. pods/exec alone is arbitrary code execution inside
  # your cluster's network, which makes every other rule here decorative.
---
apiVersion: rbac.authorization.k8s.io/v1
kind: ClusterRoleBinding
metadata:
  name: claude-readonly
roleRef: { apiGroup: rbac.authorization.k8s.io, kind: ClusterRole, name: claude-readonly }
subjects:
  - kind: ServiceAccount
    name: claude-readonly
    namespace: platform`;

const RBAC_VERIFY = `# Verify the boundary rather than trusting the YAML you just wrote.
kubectl --context prod-ro auth can-i list pods -n checkout         # yes
kubectl --context prod-ro auth can-i get secrets -A                # no
kubectl --context prod-ro auth can-i create pods/exec -n checkout  # no
kubectl --context prod-ro auth can-i --list   # the whole picture, for review`;

const SQL_BAD = `-- The first thing the agent wrote. Valid SQL. Runs fine. Wrong.
select
  o.customer_id,
  count(*)           as orders,
  sum(o.total_cents) as revenue_cents
from orders o
left join order_items oi on oi.order_id = o.id
where o.created_at >= now() - interval '30 days'
group by 1
order by revenue_cents desc
limit 50;`;

const SQL_GOOD = `-- The join was never needed. It fanned each order out to one row per line
-- item, so orders counted line items and revenue was multiplied by basket
-- size. Both numbers were high, plausible, and up week over week.
select
  o.customer_id,
  count(*)           as orders,
  sum(o.total_cents) as revenue_cents
from orders o
where o.created_at >= now() - interval '30 days'
  and o.deleted_at is null          -- soft deletes are still rows
  and o.status <> 'cancelled'       -- cancelled orders are still orders
group by 1
order by revenue_cents desc
limit 50;

-- Sanity check a human can actually evaluate. If the grouped totals above do
-- not sum to these, the query is lying:
--   select count(*), sum(total_cents) from orders
--   where created_at >= now() - interval '30 days'
--     and deleted_at is null and status <> 'cancelled';`;

const LOG_AGENT = `---
name: log-triage
description: Reads large log files, CI job output or kubectl logs and returns only the distinct failure signatures with counts and first/last timestamps. Use when a log is too big to read in the main conversation, or when the user asks what is failing in a noisy log.
tools: Read, Grep, Glob, Bash
model: haiku
---

You compress logs. You are called because the raw material is too large for the
caller's context window, so handing a lot of it back defeats your purpose.

## Method

1. Find the distinct error *shapes*, not the instances. Normalize away UUIDs,
   timestamps, ports, IPs and request IDs before you group.
2. Count each shape. Record its first and last timestamp.
3. Order by whether a shape explains the others. A connection-pool exhaustion
   at 14:02 that produces nine hundred downstream timeouts is one finding, and
   the timeouts are its symptom — not nine hundred findings.

## Output

At most eight entries, each exactly this shape:

    <count>x  <first ts> .. <last ts>
    <one-line normalized signature>
    <log source of one representative instance>

Then one line: "Most likely root cause: <signature>, because <reason>."
If nothing in the log is an error, say "No errors in range." and stop.

## Never

- Never quote more than one representative line per shape.
- Never include anything resembling a token, key, credential, email address or
  account number, even if the log does. Write \`<redacted>\` and say the log
  contains it.
- Never speculate about a fix. You report what the log says.`;

const DRIFT_WORKFLOW = `name: Nightly infra drift

on:
  schedule:
    # 06:17 UTC on weekdays. Not :00 — every cron on earth fires at :00.
    - cron: "17 6 * * 1-5"
  workflow_dispatch:

# The job can file an issue. It cannot push, and it cannot merge. That asymmetry
# is the entire safety design; everything else is convenience.
permissions:
  contents: read
  issues: write
  id-token: write

jobs:
  drift:
    runs-on: ubuntu-latest
    timeout-minutes: 20
    steps:
      - uses: actions/checkout@v6

      - uses: aws-actions/configure-aws-credentials@v4
        with:
          # OIDC. No long-lived key in repo secrets. The role is plan-only:
          # read on everything, write on nothing.
          role-to-assume: arn:aws:iam::333333333333:role/terraform-plan-readonly
          aws-region: eu-west-1

      - uses: hashicorp/setup-terraform@v3

      - name: Plan against prod
        run: |
          terraform -chdir=infra/envs/prod init -input=false
          terraform -chdir=infra/envs/prod plan -input=false -lock=false \\
            -out=tfplan.binary -detailed-exitcode || true
          terraform -chdir=infra/envs/prod show -json tfplan.binary > plan.json

      - uses: anthropics/claude-code-action@v1
        with:
          anthropic_api_key: \${{ secrets.ANTHROPIC_API_KEY }}
          prompt: |
            Read plan.json at the repo root. It is \`terraform show -json\`
            output from a plan against production with no code changes, so
            every change in it is drift: something was altered outside
            Terraform, or a provider changed a default.

            Report only drift a human must act on tonight: deletes, replaces,
            IAM or security-group widening, and changes to retention or
            deletion-protection settings. Ignore tag churn and metadata.

            If nothing is actionable, do nothing at all and say so. Otherwise
            open exactly one issue titled "Infra drift <today's date>", one
            bullet per finding, each naming its resource address. If an open
            issue with that title prefix exists from the last 7 days, comment
            on it instead of opening a second one.
          claude_args: |
            --max-turns 8
            --allowedTools "Read,Grep,Glob,Bash(jq *),Bash(gh issue *)"`;

const WORKFLOW_SKILL = `---
name: monthly-usage-report
description: Produces the monthly usage report for the finance team. Use when someone asks for the monthly usage numbers, the month-end usage report, or the finance usage extract.
allowed-tools: Read, Write, Bash(python3 scripts/*), mcp__warehouse__*
---

# Monthly usage report

## What this produces

One file: \`reports/usage-<YYYY>-<MM>.xlsx\`, with three sheets — Summary,
By plan, By region. Nothing is emailed, uploaded or posted. A human takes the
file from here.

## Steps

1. Ask which month, unless it was given. Never assume "last month".
2. Query the warehouse through the \`warehouse\` MCP server, running the
   queries in \`reports/queries/monthly-usage.sql\`. Do not write new ones. If
   one fails, stop and say which. Do not repair it yourself.
3. Print three headline numbers to the chat before writing any file: active
   accounts, billable units, month-over-month change.
4. Compare each against last month's file in \`reports/\`. If any moved more
   than 20%, say so in bold and ask the human to confirm before continuing.
   Large moves are usually a broken query, not a business event.
5. Write the workbook with \`python3 scripts/build_usage_workbook.py\`.

## Never

- Never invent a number. No rows means "no rows", not zero.
- Never change the SQL in \`reports/queries/\`. It is reviewed by the data
  team, and changing it silently is the failure this skill exists to prevent.
- Never write outside \`reports/\`.`;

const TIERS = [
  {
    tier: "Observe",
    rule: "allow",
    what: "kubectl get / describe / logs / top, terraform plan and show, dbt compile, gh run view",
    why: "Zero prompts here or people learn to approve without reading. This tier is where almost all the value is.",
    tone: "var(--ok)",
  },
  {
    tier: "Propose",
    rule: "ask",
    what: "kubectl apply / scale / rollout, helm upgrade, edits under infra/, dbt run",
    why: "Recoverable, but you want to see the exact command. One prompt, one decision, no habit forming.",
    tone: "var(--warn)",
  },
  {
    tier: "Mutate",
    rule: "deny",
    what: "terraform apply / destroy / state, kubectl delete / exec / drain, aws delete-*",
    why: "Not a prompt. Denied outright, so the human runs it in their own shell with their own credentials.",
    tone: "var(--danger)",
  },
];

export default function Page() {
  return (
    <>
      <PageHeader
        eyebrow="Use case"
        title="Data &amp; DevOps"
        minutes={18}
        accent="command"
        tags={["Terraform", "Kubernetes", "SQL", "headless"]}
        lede={
          <>
            Infrastructure work has an asymmetry application code does not: reading is free and
            writing can page someone. Every recipe on this page is built on that one fact — the agent
            gets extremely broad read access and an unusually narrow write path, and{" "}
            <code>apply</code> stays a human action.
          </>
        }
      />

      <div className="space-y-12">
        <Section id="the-job" title="The job" kicker="WHY INFRA IS DIFFERENT">
          <Prose>
            <p>
              In application code the feedback loop is cheap and symmetric. You are wrong, a test
              goes red, you fix it, nobody notices. In infrastructure it is expensive and lopsided:
              the verification for &ldquo;did this Terraform change work&rdquo; is sometimes an
              outage, and the undo for a deleted RDS instance is a restore window and an incident
              review.
            </p>
            <p>
              That asymmetry, not the technology, should shape your setup. The valuable thing an
              agent does here is <strong>read an amount of state no human would bother to
              read</strong> — every pod event, the whole plan JSON, four hundred lines of CI log, the
              actual schema rather than the one in the wiki — and tell you what it found. The
              dangerous thing is acting on it. So you widen one and close the other, hard.
            </p>
          </Prose>

          <SubHeading id="anthropic">What Anthropic&rsquo;s own infra team actually did</SubHeading>
          <Prose>
            <p>
              The most useful published account is short and specific enough to quote rather than
              paraphrase. Anthropic&rsquo;s Data Infrastructure team hit a cluster that had stopped
              scheduling pods:
            </p>
          </Prose>

          <Quote
            author="How Anthropic teams use Claude Code"
            role="Anthropic"
            href="https://claude.com/blog/how-anthropic-teams-use-claude-code"
          >
            When Kubernetes clusters stopped scheduling pods, the Data Infrastructure team used
            Claude Code to diagnose the issue. They fed it dashboard screenshots, and Claude guided
            them menu-by-menu through Google Cloud&rsquo;s UI until they found pod IP address
            exhaustion.
          </Quote>

          <Prose>
            <p>
              Three things in that story are worth stealing, and one is worth noticing because it is
              absent.
            </p>
            <ul>
              <li>
                <strong>The input was a screenshot.</strong> Not a log export, not a paste of{" "}
                <code>kubectl describe</code>. During an incident the fastest thing you have is the
                dashboard already on your screen. Drag it into the window, paste it with{" "}
                <code>Ctrl+V</code> (<code>Cmd+V</code> in iTerm2 on macOS), or give the file path.
              </li>
              <li>
                <strong>The output was navigation, then commands.</strong> It walked them through the
                console menu by menu, and only then produced the commands to create a new IP pool.
                Pod IP exhaustion is not something you grep for; it is something you find by being
                told where to look.
              </li>
              <li>
                <strong>The same team taught non-engineers to write plain-text workflow files.</strong>{" "}
                Anthropic&rsquo;s team-by-team report describes them showing finance colleagues how
                to describe a data workflow in a text file — query this dashboard, run these queries,
                produce an Excel output — and letting Claude Code execute it. There is a whole{" "}
                <a href="#non-engineers">section below</a> on what that needs to not go wrong.
              </li>
              <li>
                <strong>Claude did not run the fix.</strong> It produced the commands; humans ran
                them. That is not an accident of the retelling, and it is the line this page draws in{" "}
                <a href="#terraform">Terraform</a> too.
              </li>
            </ul>
          </Prose>

          <Figure
            title="Three tiers, and the rule that belongs to each"
            caption="If you write only one config file after reading this page, write the one that puts every infra command into one of these three buckets. Everything else here is elaboration on it."
          >
            <div className="grid min-w-[680px] grid-cols-3 gap-3">
              {TIERS.map((t) => (
                <div key={t.tier} className="rounded-lg border border-line bg-surface p-4">
                  <div className="flex items-baseline gap-2">
                    <p
                      className="font-mono text-[10.5px] uppercase tracking-[0.12em]"
                      style={{ color: t.tone }}
                    >
                      {t.tier}
                    </p>
                    <code className="text-[11px] text-faint">{t.rule}</code>
                  </div>
                  <p className="mt-2 font-mono text-[11.5px] leading-snug text-fg">{t.what}</p>
                  <p className="mt-3 border-t border-line pt-2.5 text-[12px] leading-snug text-faint">
                    {t.why}
                  </p>
                </div>
              ))}
            </div>
          </Figure>
        </Section>

        <Section id="setup" title="The setup" kicker="FILES YOU ACTUALLY WRITE">
          <FileTree
            nodes={[
              { name: ".claude/settings.json", accent: "command", note: "the three-tier allowlist — the load-bearing file" },
              { name: ".claude/hooks/block-prod-context.sh", accent: "hook", note: "refuses to touch a production kubectl context" },
              { name: ".claude/skills/plan-review/SKILL.md", accent: "skill", note: "/plan-review — reads a terraform plan JSON" },
              { name: ".claude/agents/log-triage.md", accent: "agent", note: "compresses a 40 MB log into eight lines" },
              { name: ".mcp.json", accent: "mcp", note: "the warehouse, through a read-only role" },
              { name: "CLAUDE.md", accent: "context", note: "the environment inventory Claude cannot infer" },
              { name: "infra/k8s/rbac-claude-readonly.yaml", note: "the boundary that is actually enforced" },
            ]}
            caption="Seven files. Six of them are read by Claude Code; the seventh is read by your API server, and it is the only one on this list that an attacker cannot argue with."
          />

          <SubHeading id="allowlist">The Bash allowlist</SubHeading>
          <Prose>
            <p>
              This is the file. It is long because infrastructure tooling is long, and there is no
              shortcut that is also honest. Commit it as <code>.claude/settings.json</code> so
              everyone on the team gets the same boundaries, and read{" "}
              <Link href="/foundations/permissions">Permissions &amp; safety</Link> for the rule
              syntax — the anchoring rules for paths and the wrapper-stripping rules for Bash both
              matter here.
            </p>
          </Prose>

          <CodeBlock
            lang="json"
            code={SETTINGS}
            filename=".claude/settings.json"
            tone="good"
            label="The three tiers"
            numbered
            caption="Note the doubled entries for terraform apply and destroy: a wildcard rule is about arguments, and a bare invocation is a different string. Two lines each, no ambiguity. Note also that deny beats ask beats allow with no regard for specificity, so Bash(kubectl get secret*) in deny survives Bash(kubectl get *) in allow."
          />

          <Callout variant="danger" title="Bash(kubectl get *) hands over every secret in the cluster">
            <p>
              <code>kubectl get secret -A -o yaml</code> is a read. It matches your read-only allow
              rule. It returns every credential in the cluster, base64-encoded, straight into the
              context window and from there into a transcript on disk and a request to the model
              provider. This is the single most common self-inflicted wound in this playbook.
            </p>
            <p>
              The deny rules above catch the obvious spellings, and they are prefix matching, so they
              are not a boundary — <code>kubectl get -n checkout secret</code> moves the word and
              slips past. The fix is not a cleverer glob. The fix is that the context Claude uses is
              bound to a ServiceAccount with no <code>get</code> on <code>secrets</code>, so the API
              server returns 403 however the command is spelled.
            </p>
          </Callout>

          <SubHeading id="rbac">The boundary that actually holds</SubHeading>
          <Prose>
            <p>
              Permission rules gate what Claude Code is willing to run. RBAC gates what the cluster
              is willing to answer, and only the second survives a command you did not anticipate.
            </p>
          </Prose>

          <CodeBlock
            lang="yaml"
            code={RBAC}
            filename="infra/k8s/rbac-claude-readonly.yaml"
            tone="good"
            label="Read-only context"
            caption="pods/log is in the list and it is a real trade-off — application logs routinely contain tokens and email addresses. If your logs are not scrubbed, drop pods/log and make log access go through a pipeline that redacts, not through kubectl."
          />

          <CodeBlock
            lang="bash"
            code={RBAC_VERIFY}
            caption="Verify, do not assume. kubectl auth can-i --list is also the artifact to paste into a security review — it is the cluster's own account of what this identity can do, not your description of it."
          />

          <SubHeading id="hook">A hook for the mistake nobody plans for</SubHeading>
          <Prose>
            <p>
              The realistic accident is not Claude deciding to destroy production. It is you
              switching contexts to debug something at 6pm, forgetting, and asking for a rollout
              restart an hour later. A <code>PreToolUse</code> hook is the right primitive here
              because the answer is conditional on machine state, which is logic, and logic wants
              code. See <Link href="/building/hooks">Hooks</Link> for the full event list.
            </p>
          </Prose>

          <CodeBlock
            lang="bash"
            code={PROD_HOOK}
            filename=".claude/hooks/block-prod-context.sh"
            tone="good"
            label="Exit 2 blocks"
            caption="Exit code 2 is the only code that blocks a tool call; exit 1 is a non-blocking error and the command runs anyway. Note the pattern match rather than string interpolation — the command in tool_input is model-generated text, and a hook that pastes it into a shell is a command-injection hole you built yourself."
          />

          <SubHeading id="claude-md">The inventory Claude cannot infer</SubHeading>
          <Prose>
            <p>
              An agent can read your Terraform. It cannot know which AWS account{" "}
              <code>infra/envs/prod</code> points at, that <code>prod-ro</code> is the context you
              want it on, or that <code>events-archive</code> is the bucket legal cares about. Infra
              teams get more out of <code>CLAUDE.md</code> than most, because the density of tacit
              knowledge is so high.
            </p>
          </Prose>

          <CodeBlock
            lang="markdown"
            code={CLAUDE_MD}
            filename="CLAUDE.md"
            caption="The Data Infrastructure team's own reported takeaway was that the more thoroughly they documented workflows, tools and expectations in CLAUDE.md, the better Claude Code performed on routine work like standing up a new pipeline. Keep it short anyway — it is in context on every single turn."
          />
        </Section>

        <Section id="loop" title="The loop">
          <Steps>
            <Step n={1} title="Start in plan mode, always">
              <p>
                <code>claude --permission-mode plan</code>, or <code>Shift+Tab</code> to cycle in.
                Reads and read-only shell, no edits. For infra work that is not a safety belt, it is
                the correct default posture: you are almost never in a hurry to write HCL, you are in
                a hurry to understand something.
              </p>
            </Step>
            <Step n={2} title="Make it read state, not source">
              <p>
                The most common failure is an agent reasoning about production from the{" "}
                <code>.tf</code> files. Those describe intent. Give it{" "}
                <code>terraform show -json</code>, <code>kubectl get -o yaml</code>,{" "}
                <code>kubectl events</code>, the dbt <code>manifest.json</code> — the artifacts that
                describe reality.
              </p>
            </Step>
            <Step n={3} title="Ask for the diagnosis before the change">
              <p>
                Two separate turns, deliberately. &ldquo;What is wrong and how do you know&rdquo;
                first; &ldquo;propose the smallest change&rdquo; second. Merged, a confident wrong
                theory arrives carrying a confident wrong patch, and you will review the patch
                instead of the theory.
              </p>
            </Step>
            <Step n={4} title="You apply, and it names the check first">
              <p>
                Claude produces the command; you run it in your own shell with your own credentials.
                Before that, make it commit to the verification: &ldquo;what exact command shows this
                worked, and what output means it did not?&rdquo; A check chosen afterwards is a check
                chosen to pass.
              </p>
            </Step>
            <Step n={5} title="Write the finding into the runbook">
              <p>
                The pod-IP-exhaustion class of problem recurs, always at a worse hour. Ten lines
                appended to <code>docs/runbooks/</code> before you close the session is the
                highest-value artifact of the exercise, and the one everyone skips.
              </p>
            </Step>
          </Steps>

          <PromptBox label="Prompts that get infra work right">
            <p>
              Pods in checkout are Pending on prod-ro. Read the pod events and node conditions before
              theorizing. Tell me what is wrong and the evidence for it. Do not propose a fix yet.
            </p>
            <p>
              Read plan.json — terraform show -json output. List every resource being destroyed or
              replaced, and for each, what depends on it and whether it holds data.
            </p>
            <p>
              This DAG has failed since Tuesday. Delegate the log to a subagent, then give me the
              distinct failure signatures with counts. I do not want the log back.
            </p>
            <p>
              Here is the Grafana panel [screenshot]. Latency stepped up at 14:05 and stayed. What
              deployed or changed in that window, and what read-only command would confirm it?
            </p>
          </PromptBox>
        </Section>

        <Section id="terraform" title="Terraform: the plan is the artifact">
          <Prose>
            <p>
              Terraform is the best-shaped infrastructure work for an agent, because it has something
              most infra work lacks: a machine-readable statement of exactly what will happen, produced
              before anything happens. Use it. <code>terraform show -json</code> turns a plan into
              structured data, and reasoning over that is a completely different activity from
              reasoning over terminal scroll-back.
            </p>
          </Prose>

          <CodeBlock
            lang="bash"
            code={TF_LOOP}
            caption="-lock=false on a read-only plan so a long agent session does not hold your state lock while somebody else is trying to ship. Do not use it on a plan you intend to apply."
          />

          <CodeBlock
            lang="markdown"
            code={TF_SKILL}
            filename=".claude/skills/plan-review/SKILL.md"
            tone="good"
            label="/plan-review"
            caption="A file at .claude/skills/plan-review/SKILL.md gives you /plan-review, and Claude can also invoke it on its own when the description matches. Custom commands and skills have converged — .claude/commands/plan-review.md would give you the same slash command without the model-invocation half."
          />

          <Callout variant="danger" title="terraform apply is a human action, and the config says so">
            <p>
              <code>Bash(terraform apply *)</code> lives in <strong>deny</strong>, not{" "}
              <strong>ask</strong>. That is a deliberate and slightly inconvenient choice. An{" "}
              <code>ask</code> rule produces a prompt, and prompts get approved: after the fortieth
              one on a Thursday afternoon nobody reads the command any more, they read the shape of
              the dialog. A deny rule cannot be clicked through. The apply happens in your terminal,
              with your credentials, with the plan output in front of you.
            </p>
            <p>
              Be honest about the cost, because someone will raise it: this is slower, and the agent
              cannot close the loop on its own work. That is the trade. If the answer is &ldquo;but
              we want autonomous infra changes,&rdquo; what makes that defensible is not a looser
              permission rule — it is a pipeline where the agent opens a PR and the merge triggers
              the apply, so the gate is a human approving a diff with branch protection enforcing it.
              See <Link href="/building/orchestration">Orchestration &amp; automation</Link>.
            </p>
          </Callout>

          <Callout variant="warn" title="terraform plan is not as read-only as your allowlist implies">
            <p>
              It authenticates with real credentials, refreshes state against the live API, and on
              most backends takes a state lock. An <code>external</code> data source executes a
              program during plan; an <code>http</code> data source makes a request. Putting{" "}
              <code>Bash(terraform plan *)</code> in <code>allow</code> is the right call for
              productivity, and it is a grant of broad read access to your cloud account, not a
              no-op. Give the plan credentials a genuinely read-only role rather than inheriting
              whatever you already had.
            </p>
          </Callout>

          <SubHeading id="tf-limits">What a clean plan does not tell you</SubHeading>
          <Prose>
            <p>
              This is the honest limit of the Terraform story. A plan shows the diff between intent
              and state. It cannot show you that the intent is wrong. All of these plan clean, and
              all of them are a bad afternoon: an IAM policy widened to{" "}
              <code>s3:*</code> on <code>*</code> because the narrow version threw an error the agent
              could not reproduce; a security group opened to <code>0.0.0.0/0</code> to make a health
              check pass; an S3 lifecycle rule with a shorter expiration than the retention your
              compliance team signed off on; <code>skip_final_snapshot = true</code> on an RDS
              instance because a <code>destroy</code> in a test workspace was slow.
            </p>
            <p>
              The <code>plan-review</code> skill is aimed squarely at that class, which is why it
              demands the <em>before and after</em> of every policy document rather than a summary.
              It is still not sufficient. A human who owns the account reads the plan.
            </p>
          </Prose>
        </Section>

        <Section id="kubernetes" title="Kubernetes: a worked example">
          <Prose>
            <p>
              Same shape as the Anthropic story, on a cluster you might actually have. Note what the
              agent is doing: reading a lot of state, none of it changing anything, and converging on
              a cause that is two hops away from the symptom. Note also where it stops.
            </p>
          </Prose>

          <Transcript
            title="claude — plan mode, context prod-ro"
            lines={[
              { kind: "user", text: "Checkout pods Pending for 20 min on prod. Grafana panel attached. [Image #1]" },
              { kind: "claude", text: "Ready replicas drop at 13:52 with no matching CPU or memory spike, so this is" },
              { kind: "claude", text: "a scheduling failure, not a crash loop. Checking the events." },
              { kind: "cmd", text: "kubectl --context prod-ro get pods -n checkout --field-selector status.phase=Pending" },
              { kind: "note", text: "11 pods Pending, oldest 21m" },
              { kind: "cmd", text: "kubectl --context prod-ro describe pod checkout-api-7d9f4-x2klm -n checkout" },
              { kind: "note", text: "Warning FailedScheduling  0/6 nodes are available: 6 Insufficient pods" },
              { kind: "claude", text: '"Insufficient pods" is a per-node pod-count ceiling, not CPU or memory.' },
              { kind: "cmd", text: "kubectl --context prod-ro get nodes -o custom-columns=NAME:.metadata.name,MAX:.status.allocatable.pods" },
              { kind: "note", text: "allocatable says 110 per node; every node is stuck at 60" },
              { kind: "claude", text: "That gap points at the CNI, not the kubelet. On GKE the real per-node pod" },
              { kind: "claude", text: "ceiling comes from the secondary IP range for pods — exhaust it and nodes" },
              { kind: "claude", text: "stop accepting pods with exactly this message." },
              { kind: "claude", text: "" },
              { kind: "claude", text: "I cannot confirm from kubectl: the pod CIDR is a cluster property, not a" },
              { kind: "claude", text: "Kubernetes object. Open Kubernetes Engine > your cluster > Networking >" },
              { kind: "claude", text: "Pod address range and screenshot it." },
              { kind: "user", text: "[screenshot of the Networking panel]" },
              { kind: "claude", text: "A /20 with 6 nodes at /24 each — room for 16 nodes' worth of pod IPs, and" },
              { kind: "claude", text: "the autoscaler has been trying to add a seventh since 13:51. Confirmed." },
              { kind: "claude", text: "" },
              { kind: "claude", text: "The fix is an additional pod IP range. That is on your deny list, so here" },
              { kind: "claude", text: "is the command for you to read and run:" },
              { kind: "claude", text: "  gcloud container clusters update prod-eu \\" },
              { kind: "claude", text: "    --additional-pod-ipv4-ranges=pods-2 --region europe-west1" },
              { kind: "claude", text: "" },
              { kind: "claude", text: "Verify with the same kubectl get nodes command. It worked if Pending goes" },
              { kind: "claude", text: "to zero within ~2 min. It did not work if pods stay Pending with the same" },
              { kind: "claude", text: "FailedScheduling message." },
            ]}
            caption="Two things to copy: it named the verification command and the failure signal before you ran anything, and it stopped at a denied command rather than negotiating for permission. The screenshot round trip is the part people find surprising and is genuinely how the original incident went."
          />

          <Callout variant="tip" title="The screenshot is not a novelty, it is a shortcut past a search">
            <p>
              A dashboard panel encodes a time window, a set of series and a shape all at once. Typing
              that out is slow and lossy; pasting it is instant. Drag the image into the window, paste
              with <code>Ctrl+V</code> (<code>Cmd+V</code> works in iTerm2 on macOS), or just give a
              path: <code>Analyze this image: /tmp/grafana.png</code>. This is also the only practical
              way to get a managed console&rsquo;s state into the session, since there is no{" "}
              <code>kubectl</code> for a cloud provider&rsquo;s UI.
            </p>
          </Callout>
        </Section>

        <Section id="sql" title="SQL against a real schema">
          <Prose>
            <p>
              Writing SQL without the schema is the biggest waste of time in data work: the agent
              invents a plausible column, you correct it, it invents another. Give it the real schema
              and the failure mode changes character entirely — which is both the good news and the
              bad news.
            </p>
            <p>
              Two ways in. A stdio MCP server such as <code>@bytebase/dbhub</code>, launched with a{" "}
              <code>--dsn</code> that resolves to a <code>SELECT</code>-only role on a replica, puts
              live schema and results in reach — see <Link href="/building/mcp">MCP servers</Link>{" "}
              for the token and security cost of adding one at all. The read-only-ness has to be a
              property of the database role, not of your intentions or of the word{" "}
              <code>readonly</code> in the variable name. Or, on dbt, point the agent at{" "}
              <code>target/manifest.json</code> and skip the server entirely: lineage and
              column-level metadata, no live connection, no per-tool token cost.
            </p>
          </Prose>

          <SubHeading id="sql-fails">The failure that gets past everyone</SubHeading>
          <Prose>
            <p>
              Generated SQL rarely errors. It runs, returns a number, and the number is wrong in a
              way that looks right — materially more dangerous than a syntax error, because a syntax
              error stops and a wrong number goes into a deck.
            </p>
          </Prose>

          <CodeBlock
            lang="sql"
            code={SQL_BAD}
            tone="bad"
            label="Ships a wrong number"
            caption="The join fans each order out to one row per line item. Orders now counts line items, and revenue is multiplied by average basket size. Both numbers are high, plausible, and up week over week — which is exactly why nobody questions them."
          />

          <CodeBlock
            lang="sql"
            code={SQL_GOOD}
            tone="good"
            label="Correct, and checkable"
            caption="The fix is not count(distinct) — it is noticing the join was never needed. The commented sanity check is the part that generalizes: make the agent produce a second query whose result you can compare, at a grain a human can reason about."
          />

          <Table
            head={["Failure", "What it looks like", "Guardrail"]}
            rows={[
              [<>Join fan-out</>, <>Totals inflated by a roughly fixed multiple, trend shape intact</>,
                <>Require a grain statement in a comment &mdash; &ldquo;one row per X&rdquo; &mdash; and cross-check against an unjoined aggregate</>],
              [<>Soft deletes ignored</>, <>Counts a few percent high, never reconciles with the app</>,
                <>Put the tenancy and soft-delete predicates in <code>CLAUDE.md</code> as a rule, not a hope</>],
              [<>Unbounded scan</>, <>A query that would have finished eventually, at some cost</>,
                <>Replica plus <code>statement_timeout</code>. Ask for <code>explain</code> before running anything new.</>],
              [<>Confident invention</>, <>A column that should exist and does not, or did last quarter</>,
                <>Give it the real schema. Half of this class disappears the moment it can read the catalog.</>],
            ]}
            dense
            caption="Only the last row is fixed by better tooling. The rest are fixed by making the agent state its assumptions where you can see them."
          />

          <Callout variant="warn" title="Ask for the assumptions, in writing, before the query">
            <p>
              The single highest-yield prompt in data work is not about SQL at all:{" "}
              <em>
                before you write anything, list the assumptions this query depends on — the grain,
                the deduplication, which rows count as active, and the time boundary.
              </em>{" "}
              Assumptions you can read are assumptions you can reject. Assumptions buried in a{" "}
              <code>left join</code> are not.
            </p>
          </Callout>
        </Section>

        <Section id="pipelines" title="Pipelines and logs">
          <Prose>
            <p>
              Pipeline debugging is mostly log reading, and log reading is mostly a context-window
              problem: a failing Airflow task emits tens of thousands of tokens of which nine lines
              matter. Two documented mechanisms fix this and they compose.
            </p>
            <p>
              <strong>Delegate to a subagent.</strong> It reads the log in its own context window and
              returns a summary, so your main thread pays for the conclusion rather than the search.
              Frontmatter needs only <code>name</code> and <code>description</code>; the rest is
              tuning, and <code>model: haiku</code> fits because compressing a log is not
              reasoning-hard.
            </p>
          </Prose>

          <CodeBlock
            lang="markdown"
            code={LOG_AGENT}
            filename=".claude/agents/log-triage.md"
            tone="good"
            label="Log compressor"
            caption="The normalize-then-group instruction is what makes this work. Without it you get a list of nine hundred timeouts; with it you get one connection-pool exhaustion and a note that it produced nine hundred timeouts."
          />

          <Prose>
            <p>
              <strong>Or filter before Claude ever sees it.</strong> The costs documentation gives the
              pattern directly: instead of Claude reading a 10,000-line log file to find errors, a
              hook can grep for <code>ERROR</code> and return only matching lines, reducing context
              from tens of thousands of tokens to hundreds. A <code>PreToolUse</code> hook on{" "}
              <code>Bash</code> can rewrite the command before it runs. Use the subagent when you do
              not know what you are looking for; use the hook when you always know.
            </p>
          </Prose>

          <Grid cols={2}>
            <Card eyebrow="Works well" title="Bounded, artifact-shaped" accent="command">
              <ul>
                <li>Why a dbt model is stale, from the manifest lineage</li>
                <li>A failing task log turned into a root cause and a runbook entry</li>
                <li>The backfill script, including the idempotency you forgot</li>
                <li>Naming the CI step that actually failed, not the one that reported</li>
                <li>&ldquo;What feeds this dashboard&rdquo; with no data catalog</li>
              </ul>
            </Card>
            <Card eyebrow="Works badly" title="Anything needing tribal state" accent="command">
              <ul>
                <li>&ldquo;Is this number right?&rdquo; — no ground truth to check against</li>
                <li>Schema changes with consumers it cannot enumerate</li>
                <li>Anything whose real constraint is a contract or a compliance rule</li>
                <li>Cost estimates on a warehouse whose pricing it is guessing</li>
                <li>Deciding whether a backfill is safe to run twice</li>
              </ul>
            </Card>
          </Grid>
        </Section>

        <Section id="scheduled" title="A nightly drift check">
          <Prose>
            <p>
              Infrastructure drifts. Someone fixes something in the console at 2am, it never makes it
              back into Terraform, and six weeks later an unrelated apply reverts it mid-release. A
              nightly plan that reports only actionable drift is one of the few genuinely{" "}
              <em>additive</em> automations here: it produces no code to review, and its worst case
              is a wrong issue nobody has to act on. Pick where it runs first — Claude Code documents
              four options with genuinely different properties.
            </p>
          </Prose>

          <Table
            head={["Option", "Runs on", "Reach for it when"]}
            rows={[
              [<>GitHub Actions</>, <>Your CI</>,
                <>The task belongs next to the repo it acts on and should live in version control. The default answer for drift checks.</>],
              [<>Routines</>, <>Anthropic-managed infrastructure</>,
                <>It must run whether or not any machine of yours is on. Configured at claude.ai/code/routines; no access to local files, it works from a fresh clone.</>],
              [<>Desktop scheduled tasks</>, <>Your machine, via the desktop app</>,
                <>It needs local files, local tools or uncommitted work.</>],
              [<><code>/loop</code></>, <>The current CLI session</>,
                <>Polling something while you sit there. Session-scoped, expires after seven days, and gone when you start a new conversation.</>],
            ]}
            caption="/loop is not an automation mechanism, and treating it as one is a recurring disappointment: tasks fire only while the session is running and idle, there is no catch-up for missed fires, and the whole list is cleared by starting a fresh conversation."
          />

          <CodeBlock
            lang="yaml"
            code={DRIFT_WORKFLOW}
            filename=".github/workflows/infra-drift.yml"
            tone="good"
            label="Nightly, additive"
            numbered
            caption="The prompt does three things worth copying: it says what counts as actionable, it explicitly permits doing nothing, and it handles the duplicate-issue case. A scheduled prompt runs unattended and cannot ask a clarifying question, so anything ambiguous gets resolved by guessing."
          />

          <Prose>
            <p>
              Without CI, the same job is a shell script: produce <code>plan.json</code>, then{" "}
              <code>claude --bare -p</code> with <code>--permission-mode dontAsk</code>,{" "}
              <code>--allowedTools &quot;Read,Bash(jq *)&quot;</code> and a{" "}
              <code>--json-schema</code> carrying an <code>actionable</code> boolean, and exit
              non-zero when it is true. A scheduler can page on an exit code; it cannot page on a
              paragraph. <Link href="/building/orchestration">Orchestration &amp; automation</Link>{" "}
              has the full script shape and the <code>--bare</code> trade-offs.
            </p>
          </Prose>

          <Callout variant="danger" title="The blast radius is the credential, not the agent">
            <p>
              Every safeguard on this page — the allowlist, the hook, plan mode, the deny on{" "}
              <code>apply</code> — is a property of Claude Code&rsquo;s configuration. The credential
              sitting in the environment is a property of your cloud. If an unattended job holds a
              role that can write, then a prompt injection in a Terraform module&rsquo;s README, a
              hostile issue title the job reads, or a plain bug in your workflow file has that role
              too. Permission rules do not exist inside the AWS API.
            </p>
            <p>
              So: OIDC rather than a long-lived key, so the credential expires in minutes and cannot
              be usefully exfiltrated. A separate plan-only role, read on everything and write on
              nothing. <code>permissions:</code> at the job level with <code>contents: read</code> —
              a job that can file an issue and cannot push is a fundamentally different risk object
              from one that can do both. And no scheduled job anywhere runs with{" "}
              <code>--dangerously-skip-permissions</code>, which in the docs&rsquo; own words offers
              no protection against prompt injection or unintended actions. Finally, and easily
              missed: anyone who can merge a change to <code>.github/workflows/</code> can change
              what that role gets used for. Put it in <code>ask</code>, and CODEOWNERS on the
              directory.
            </p>
          </Callout>
        </Section>

        <Section id="non-engineers" title="The non-engineer angle, honestly">
          <Prose>
            <p>
              This is the part of the Anthropic story people quote most and think through least. The
              Data Infrastructure team taught finance colleagues to write plain-text files describing
              their data workflows — query this dashboard, get this information, run these queries,
              produce an Excel output — and Claude Code executed the whole thing. People with no
              coding experience got working automation out of a text file.
            </p>
            <p>
              That is real and valuable, and the honest version has a caveat that matters more here
              than anywhere else on this site. When an engineer&rsquo;s agent gets something wrong, a
              test fails or a build breaks or a reviewer notices. When an analyst&rsquo;s workflow
              gets something wrong, <strong>it produces a number</strong>. There is no red X. The
              number goes into a deck, the deck goes into a meeting, and the first person capable of
              noticing the error is three steps downstream and does not have the query.
            </p>
            <p>
              So the guardrails here are not about protecting infrastructure from non-engineers. They
              are about making a wrong answer visible, which is a different design problem and wants
              different mechanisms.
            </p>
          </Prose>

          <CodeBlock
            lang="markdown"
            code={WORKFLOW_SKILL}
            filename=".claude/skills/monthly-usage-report/SKILL.md"
            tone="good"
            label="A workflow file with brakes"
            caption="This is the plain-text workflow file, upgraded into a skill so it lives in a repo, is reviewed like code, and gives the analyst /monthly-usage-report. Step 4 is the whole design: a check the human can actually evaluate, on numbers they have intuition about, before anything is written."
          />

          <Checklist
            title="Guardrails for people who do not write code"
            items={[
              <><strong>The workflow file is owned and reviewed by someone technical.</strong> The
                analyst writes the first draft — they know the process — and it lands via PR.
                The failure mode of an unreviewed file is that it slowly becomes wrong and nobody
                can tell.</>,
              <><strong>The queries are checked in, not generated per run.</strong> A reviewed{" "}
                <code>.sql</code> file the skill executes beats a query the model writes fresh each
                month. Same output, and the diff is reviewable.</>,
              <><strong>Read-only credentials, with no exception path.</strong> A{" "}
                <code>SELECT</code>-only role against a replica, not a role that could write and is
                asked not to. And no infrastructure credentials on the machine at all — no
                kubeconfig, no cloud CLI logged in, no production DSN.</>,
              <><strong>The skill produces a file and a human moves it.</strong> Nothing emails,
                uploads or posts to Slack on its own. The last step before distribution is a person.</>,
              <><strong>Headline numbers are printed before anything is written</strong>, and
                compared against last period. A 20% move is a suspected broken query until someone
                says otherwise.</>,
              <><strong>Someone downstream knows the number was produced this way</strong> — not for
                ceremony, but so that when it looks odd they know what to ask and who to ask.</>,
            ]}
          />

          <Callout variant="warn" title="The thing that actually breaks">
            <p>
              Not a catastrophe. Drift. The workflow file was correct in March; in June a column was
              renamed upstream, the query now silently excludes a segment, and the number has been
              4% low for two quarters. Nobody wrote the file, nobody owns it, and the person who
              runs it monthly has no way to know. This is why &ldquo;a technical owner and a PR&rdquo;
              is the first item on that list rather than a nice-to-have — it is the only item that
              catches slow wrongness.
            </p>
          </Callout>
        </Section>

        <Section id="humans" title="Where humans stay in the loop">
          <Checklist
            title="Non-negotiable, whatever else you automate"
            items={[
              <><strong>Apply is a person.</strong> <code>terraform apply</code>,{" "}
                <code>kubectl delete</code>, anything that removes or replaces a stateful resource.
                Denied in config, run in a human&rsquo;s shell, with the plan in front of them.</>,
              <><strong>A human reads the plan, not the summary of the plan.</strong> The summary is
                an excellent way to decide <em>where</em> to read carefully. It is not the reading.</>,
              <><strong>Production credentials are read-only by default</strong>, and the write path
                is a separate identity a person assumes deliberately.</>,
              <><strong>Nothing schedules its way into production.</strong> Scheduled jobs may
                observe, report and open a PR or an issue. The merge is human, and branch protection
                is what makes that true rather than customary.</>,
              <><strong>Every incident finding gets written down</strong> before the session closes.
                Ten lines in <code>docs/runbooks/</code> beats a perfect diagnosis nobody can find in
                November.</>,
              <><strong>Numbers that leave the team have a named human who checked them</strong>, and
                that person knows how they were produced.</>,
            ]}
          />

          <Callout variant="key" title="The one-line policy">
            <p>
              The agent may read anything it has been granted and change nothing that is hard to
              undo. If you find yourself arguing about a specific command, the question to ask is not
              &ldquo;is this dangerous&rdquo; but &ldquo;what does undoing it look like at 3am with
              one person awake.&rdquo;
            </p>
          </Callout>
        </Section>

        <Section id="fails" title="How this fails">
          <Table
            head={["Failure", "What you see", "Fix"]}
            rows={[
              [<>Secrets pulled into context</>,
                <><code>kubectl get secret -A -o yaml</code> matched your read-only allow rule and every credential is now in a transcript</>,
                <>A read-only ServiceAccount with no <code>get</code> on <code>secrets</code>. Deny rules help; RBAC is the boundary.</>],
              [<>Wrong context, right command</>,
                <>A rollout restart lands on production because you switched contexts an hour ago and forgot</>,
                <>A <code>PreToolUse</code> hook that reads <code>kubectl config current-context</code> and exits 2</>],
              [<>Plan clean, outcome wrong</>,
                <>A widened IAM policy or a shortened retention rule that Terraform is perfectly happy with</>,
                <>Make the review skill quote before/after on every policy document; a human who owns the account reads the plan</>],
              [<>Confidently wrong SQL</>,
                <>A number that is high, plausible, and up week over week — from a join fan-out</>,
                <>Demand the grain and assumptions in writing first; require a cross-check query at a grain a human can evaluate</>],
              [<>Log floods the context</>,
                <>One <code>kubectl logs</code> and the session is compacting, having learned nothing</>,
                <>A <code>log-triage</code> subagent, or a <code>PreToolUse</code> hook that filters before Claude sees it</>],
              [<>Nightly job nobody reads</>,
                <>An issue opened every morning, resolved unread by Thursday of week two</>,
                <>Report only actionable drift, permit doing nothing, and deduplicate against the last 7 days&rsquo; issue</>],
              [<>Analyst workflow drifts</>,
                <>A monthly number quietly 4% low since a rename upstream two quarters ago</>,
                <>Checked-in queries, a technical owner, a PR for every change, and a period-over-period sanity check in the skill</>],
            ]}
            caption="The first two are configuration mistakes and are cheap to fix. The middle three are properties of the technology, managed rather than solved. The last two are organizational, and they are the ones that actually end programs."
          />

          <Prose>
            <p>
              And the honest one that does not fit in a table: infra work has a{" "}
              <strong>much worse ratio of reading to writing</strong> than application development,
              and the agent&rsquo;s advantage is almost entirely on the reading side. If your
              team&rsquo;s pitch for adopting this is &ldquo;Claude writes our Terraform,&rdquo;
              expect a disappointing quarter. If it is &ldquo;Claude reads the plan, the events, the
              logs and the schema, and tells us what we would have missed,&rdquo; expect it to hold
              up. The second framing is less exciting on a slide and is the one that survives contact
              with an on-call rotation.
            </p>
          </Prose>
        </Section>
      </div>

      <Takeaways
        items={[
          <>Split every infra command into three tiers and put them in{" "}
            <code>.claude/settings.json</code>: read-only in <code>allow</code>, mutating-and-
            recoverable in <code>ask</code>, destructive in <code>deny</code>. Deny beats ask beats
            allow regardless of specificity.</>,
          <><code>terraform apply</code> belongs in <code>deny</code>, not <code>ask</code>. Prompts
            get clicked through; a deny rule cannot be. The agent produces the plan, a human runs
            the apply.</>,
          <>A Bash allowlist stops a command from being typed. RBAC stops it from being answered.
            Give the agent a read-only Kubernetes context with no access to <code>secrets</code> and
            no <code>pods/exec</code>, and verify it with <code>kubectl auth can-i --list</code>.</>,
          <>Feed it artifacts, not source: <code>terraform show -json</code>, pod events, the dbt
            manifest, a dashboard screenshot. Reality lives in state; the <code>.tf</code> files are
            only intent.</>,
          <>Generated SQL fails by returning a wrong number, not an error. Demand the grain and the
            assumptions in writing before the query, and a cross-check a human can evaluate after
            it.</>,
          <>Scheduled jobs may observe and report; they may not change production. The blast radius
            is the credential in the environment, so use OIDC, a plan-only role and{" "}
            <code>contents: read</code>.</>,
          <>Non-engineers automating their own work is real and it works. The guardrails aim at
            making a wrong <em>answer</em> visible, not at protecting infrastructure — checked-in
            queries, a technical owner, and a sanity check before anything is written.</>,
        ]}
      />

      <Sources
        sources={[
          { title: "How Anthropic teams use Claude Code", href: "https://claude.com/blog/how-anthropic-teams-use-claude-code",
            note: "the Data Infrastructure team's Kubernetes diagnosis from dashboard screenshots, and the team-by-team report's account of teaching finance colleagues to write plain-text workflow files" },
          { title: "Claude Code docs — Configure permissions", href: "https://code.claude.com/docs/en/permissions",
            note: "allow/ask/deny evaluation order, Bash glob semantics and their limits, gitignore path anchoring — the basis for the settings.json on this page" },
          { title: "Claude Code docs — Choose a permission mode", href: "https://code.claude.com/docs/en/permission-modes",
            note: "plan mode, dontAsk for unattended runs, and what bypassPermissions does and does not protect against" },
          { title: "Claude Code docs — Hooks", href: "https://code.claude.com/docs/en/hooks",
            note: "the PreToolUse matcher-group shape, exit code 2 as the only blocking code, and the warning that hook input is model-controlled text" },
          { title: "Claude Code docs — Run prompts on a schedule", href: "https://code.claude.com/docs/en/scheduled-tasks",
            note: "the four scheduling options compared, /loop's session scope and seven-day expiry, cron semantics and jitter" },
          { title: "Claude Code docs — Common workflows", href: "https://code.claude.com/docs/en/common-workflows",
            note: "adding images by drag-and-drop, Ctrl+V or path; the scheduling comparison table; and the advice to be explicit about success for unattended prompts" },
          { title: "Claude Code docs — Run Claude Code programmatically", href: "https://code.claude.com/docs/en/headless",
            note: "claude -p, --bare, --json-schema and structured_output — the substrate for the drift-check script" },
          { title: "Claude Code docs — GitHub Actions", href: "https://code.claude.com/docs/en/github-actions",
            note: "claude-code-action@v1 inputs, OIDC on cloud providers, job-level permissions and cost controls" },
          { title: "Claude Code docs — Manage costs", href: "https://code.claude.com/docs/en/costs",
            note: "the hook-filters-logs pattern, delegating verbose operations to subagents, and per-developer cost baselines" },
          { title: "Claude Code docs — Subagents", href: "https://code.claude.com/docs/en/sub-agents",
            note: "frontmatter reference and isolating high-volume operations in a separate context window" },
          { title: "Claude Code docs — Agent Skills", href: "https://code.claude.com/docs/en/skills",
            note: "SKILL.md frontmatter, allowed-tools, and controlling who may invoke a skill" },
          { title: "Kubernetes docs — Using RBAC Authorization", href: "https://kubernetes.io/docs/reference/access-authn-authz/rbac/",
            note: "ClusterRole and ClusterRoleBinding semantics, and why subresources like pods/exec are granted separately" },
          { title: "Terraform docs — terraform show", href: "https://developer.hashicorp.com/terraform/cli/commands/show",
            note: "the -json output format this page hands to the reviewer, and its resource_changes structure" },
        ]}
      />

      <PageNav href="/use-cases/data-devops" />
    </>
  );
}
