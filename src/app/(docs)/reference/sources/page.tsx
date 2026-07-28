import type { Metadata } from "next";
import { PageHeader, Section, Prose, Callout, Table, PageNav, StatGrid } from "@/components/ui";

export const metadata: Metadata = {
  title: "Sources",
  description:
    "Every source this site was built from — primary Claude Code documentation, Anthropic engineering writing, official repositories, community collections and the skeptical reporting.",
};

type Ref = { title: string; href: string; note: string };

const PRIMARY: Ref[] = [
  {
    title: "Claude Code docs — Subagents",
    href: "https://code.claude.com/docs/en/sub-agents",
    note: "The complete frontmatter reference, scope precedence, tool filtering and delegation behavior.",
  },
  {
    title: "Claude Code docs — Skills",
    href: "https://code.claude.com/docs/en/skills",
    note: "SKILL.md frontmatter, invocation control, command-name derivation, and the note that custom commands were merged into skills.",
  },
  {
    title: "Claude Code docs — Hooks",
    href: "https://code.claude.com/docs/en/hooks",
    note: "The full lifecycle event table, matcher semantics, the stdin JSON contract and the exit-code rules.",
  },
  {
    title: "Claude Code docs — Hooks guide",
    href: "https://code.claude.com/docs/en/hooks-guide",
    note: "The gentler introduction, with worked examples.",
  },
  {
    title: "Claude Code docs — Best practices",
    href: "https://code.claude.com/docs/en/best-practices",
    note: "The maintained successor to the original engineering essay. Verification loops, explore-plan-code, failure patterns.",
  },
  {
    title: "Claude Code docs — Settings",
    href: "https://code.claude.com/docs/en/settings",
    note: "Every settings.json key, the precedence chain, and the JSON schema URL for editor autocomplete.",
  },
  {
    title: "Claude Code docs — Permissions",
    href: "https://code.claude.com/docs/en/permissions",
    note: "Rule syntax per tool, and what a rule does and does not guarantee.",
  },
  {
    title: "Claude Code docs — Permission modes",
    href: "https://code.claude.com/docs/en/permission-modes",
    note: "default, acceptEdits, plan, bypassPermissions and friends.",
  },
  {
    title: "Claude Code docs — Memory",
    href: "https://code.claude.com/docs/en/memory",
    note: "The CLAUDE.md hierarchy, imports and the # shortcut.",
  },
  {
    title: "Claude Code docs — MCP",
    href: "https://code.claude.com/docs/en/mcp",
    note: "Transports, scopes, .mcp.json and how MCP tools are named and permissioned.",
  },
  {
    title: "Claude Code docs — Plugins & plugins reference",
    href: "https://code.claude.com/docs/en/plugins-reference",
    note: "Manifest fields, directory layout and marketplace structure.",
  },
  {
    title: "Claude Code docs — Commands",
    href: "https://code.claude.com/docs/en/commands",
    note: "The built-in slash command list, including the bundled skills.",
  },
  {
    title: "Claude Code docs — Headless mode",
    href: "https://code.claude.com/docs/en/headless",
    note: "claude -p, output formats and scripting.",
  },
  {
    title: "Claude Code docs — GitHub Actions",
    href: "https://code.claude.com/docs/en/github-actions",
    note: "The official action, @claude mentions and CI setup.",
  },
  {
    title: "Claude Code docs — Costs & monitoring usage",
    href: "https://code.claude.com/docs/en/costs",
    note: "What drives spend, and what /cost and /usage report.",
  },
  {
    title: "Claude Code docs — Admin setup",
    href: "https://code.claude.com/docs/en/admin-setup",
    note: "Managed settings, enterprise controls and deployment.",
  },
  {
    title: "Claude Code docs — Worktrees",
    href: "https://code.claude.com/docs/en/worktrees",
    note: "Isolated parallel sessions, and the isolation: worktree option.",
  },
  {
    title: "Claude Code docs — Context window",
    href: "https://code.claude.com/docs/en/context-window",
    note: "What occupies context and what compaction does.",
  },
  {
    title: "Claude Code docs — Tools reference",
    href: "https://code.claude.com/docs/en/tools-reference",
    note: "The authoritative list of built-in tool names, which you need to write tools: lines correctly.",
  },
  {
    title: "Claude Code docs — CLI reference & env vars",
    href: "https://code.claude.com/docs/en/cli-reference",
    note: "Flags, and the environment variables that change agent limits.",
  },
  {
    title: "Claude Code CHANGELOG",
    href: "https://github.com/anthropics/claude-code/blob/main/CHANGELOG.md",
    note: "The single most useful page on this list. The docs lag the binary; the changelog does not.",
  },
  {
    title: "Agent Skills specification",
    href: "https://agentskills.io/specification",
    note: "The open standard behind SKILL.md — the part of your work that is portable to other agents.",
  },
];

const ANTHROPIC: Ref[] = [
  {
    title: "How Anthropic teams use Claude Code",
    href: "https://claude.com/blog/how-anthropic-teams-use-claude-code",
    note: "Team-by-team accounts from Data Infrastructure, Security, Inference, Growth Marketing, Product Design, Legal and more. The best single source of concrete workflows.",
  },
  {
    title: "Claude Code: Best practices for agentic coding",
    href: "https://www.anthropic.com/engineering/claude-code-best-practices",
    note: "The original April 2025 essay. Superseded by the docs page above, but still the clearest statement of the core loop.",
  },
  {
    title: "Steering Claude Code: skills, hooks, rules, subagents and more",
    href: "https://claude.com/blog/steering-claude-code-skills-hooks-rules-subagents-and-more",
    note: "Anthropic's own framing of which primitive to reach for.",
  },
  {
    title: "Lessons from building Claude Code: how we use skills",
    href: "https://claude.com/blog/lessons-from-building-claude-code-how-we-use-skills",
    note: "How the team that builds the tool actually authors skills.",
  },
  {
    title: "Skills explained",
    href: "https://claude.com/blog/skills-explained",
    note: "The official comparison of skills, prompts, projects, subagents and MCP.",
  },
  {
    title: "Equipping agents for the real world with Agent Skills",
    href: "https://www.anthropic.com/engineering/equipping-agents-for-the-real-world-with-agent-skills",
    note: "The design rationale for progressive disclosure.",
  },
  {
    title: "Building effective agents",
    href: "https://www.anthropic.com/engineering/building-effective-agents",
    note: "Workflow patterns versus agents, and when each is appropriate. Predates Claude Code but shapes it.",
  },
  {
    title: "Effective context engineering for AI agents",
    href: "https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents",
    note: "Why context is a finite resource to be curated rather than filled.",
  },
  {
    title: "Writing effective tools for AI agents",
    href: "https://www.anthropic.com/engineering/writing-tools-for-agents",
    note: "Applies directly to authoring skills, subagent descriptions and MCP tools.",
  },
  {
    title: "How we built our multi-agent research system",
    href: "https://www.anthropic.com/engineering/multi-agent-research-system",
    note: "The orchestrator-worker pattern, its measured gains, and its roughly 15x token cost. Read before you build a fleet.",
  },
  {
    title: "How AI is transforming work at Anthropic",
    href: "https://www.anthropic.com/research/how-ai-is-transforming-work-at-anthropic",
    note: "Broader adoption context beyond engineering.",
  },
  {
    title: "Agent Skills — platform docs and best practices",
    href: "https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices",
    note: "The API-side view of skills, including the description-writing guidance.",
  },
];

const REPOS: Ref[] = [
  {
    title: "anthropics/skills",
    href: "https://github.com/anthropics/skills",
    note: "Anthropic's own skills — pdf, xlsx, docx, pptx, mcp-builder, skill-creator. Read these before writing your first skill.",
  },
  {
    title: "anthropics/claude-plugins-official",
    href: "https://github.com/anthropics/claude-plugins-official",
    note: "Official plugins, including security-guidance whose hooks.json is a production hook example.",
  },
  {
    title: "anthropics/claude-plugins-community",
    href: "https://github.com/anthropics/claude-plugins-community",
    note: "The community marketplace.",
  },
  {
    title: "anthropics/claude-code-action",
    href: "https://github.com/anthropics/claude-code-action",
    note: "The GitHub Action source, which is the real documentation for CI usage.",
  },
  {
    title: "anthropics/claude-code — example settings",
    href: "https://github.com/anthropics/claude-code/tree/main/examples/settings",
    note: "Working settings.json examples straight from the source repo.",
  },
];

const COMMUNITY: Ref[] = [
  {
    title: "hesreallyhim/awesome-claude-code",
    href: "https://github.com/hesreallyhim/awesome-claude-code",
    note: "The main index of community commands, agents, hooks and workflows. Start here when looking for prior art.",
  },
  {
    title: "wshobson/agents",
    href: "https://github.com/wshobson/agents",
    note: "A large subagent collection organized by domain, with deliberate model tiering. Steal the patterns, not all 80 agents.",
  },
  {
    title: "disler/claude-code-hooks-mastery",
    href: "https://github.com/disler/claude-code-hooks-mastery",
    note: "The most-referenced hooks example repository.",
  },
  {
    title: "obra/superpowers",
    href: "https://github.com/obra/superpowers",
    note: "A large, opinionated skills-and-workflow plugin. Useful as a study in how far this can be pushed.",
  },
  {
    title: "centminmod/my-claude-code-setup",
    href: "https://github.com/centminmod/my-claude-code-setup",
    note: "One practitioner's complete, documented configuration.",
  },
  {
    title: "humanlayer — advanced context engineering for coding agents",
    href: "https://github.com/humanlayer/advanced-context-engineering-for-coding-agents/blob/main/ace-fca.md",
    note: "A rigorous treatment of research-plan-implement as a context strategy.",
  },
];

const PRACTITIONERS: Ref[] = [
  {
    title: "Simon Willison — Claude Skills",
    href: "https://simonwillison.net/2025/Oct/16/claude-skills/",
    note: "The clearest public argument for why skills often beat MCP servers on cost and simplicity.",
  },
  {
    title: "Steve Kinney — subagent anti-patterns",
    href: "https://stevekinney.com/courses/ai-development/subagent-anti-patterns",
    note: "The failure modes of delegation, written by someone who teaches this.",
  },
  {
    title: "Jesse Vincent — why your skills are not triggering",
    href: "https://blog.fsck.com/2025/12/17/claude-code-skills-not-triggering/",
    note: "The single most common skills problem, diagnosed properly.",
  },
  {
    title: "Builder.io — how to use Claude Code",
    href: "https://www.builder.io/blog/claude-code",
    note: "A widely-read practical guide with concrete workflow advice.",
  },
  {
    title: "Sid Bharath — the complete guide",
    href: "https://sidbharath.com/blog/claude-code-the-complete-guide/",
    note: "Long-form practitioner walkthrough.",
  },
  {
    title: "Hedgineer — skills as a knowledge layer",
    href: "https://www.hedgineer.io/content/claude-skills-knowledge-layer",
    note: "The model-invoked framing, and why that changes how you write descriptions.",
  },
  {
    title: "JD Hodges — MCP server token costs",
    href: "https://www.jdhodges.com/blog/claude-code-mcp-server-token-costs/",
    note: "Reported per-server context overhead. Second-hand figures, but the right thing to measure.",
  },
  {
    title: "Chroma — context rot",
    href: "https://www.trychroma.com/research/context-rot",
    note: "Empirical work on model performance degrading as context grows. The evidence behind /clear discipline.",
  },
];

const COURSES: Ref[] = [
  {
    title: "Anthropic Academy — Claude Code in Action",
    href: "https://anthropic.skilljar.com/claude-code-in-action",
    note: "Anthropic's own free course. Worth reviewing before you design your syllabus.",
  },
  {
    title: "Anthropic Academy — Claude 101",
    href: "https://anthropic.skilljar.com/claude-101",
    note: "The prerequisite for a non-engineering audience.",
  },
];

const SKEPTICAL: Ref[] = [
  {
    title: "METR — measuring the impact of AI on experienced developer productivity",
    href: "https://metr.org/blog/2025-07-10-early-2025-ai-experienced-os-dev-study/",
    note: "The randomized trial where experienced developers were slower with AI assistance while believing they were faster. Raise this yourself before a senior engineer does.",
  },
  {
    title: "METR — uplift update (February 2026)",
    href: "https://metr.org/blog/2026-02-24-uplift-update/",
    note: "The follow-up. Cite it alongside the original rather than instead of it — presenting only whichever result suits your argument is exactly what a skeptical audience is watching for.",
  },
  {
    title: "Trend Micro — slopsquatting",
    href: "https://www.trendmicro.com/vinfo/us/security/news/cybercrime-and-digital-threats/slopsquatting-when-ai-agents-hallucinate-malicious-packages",
    note: "Hallucinated package names as a supply-chain attack surface. Directly relevant to letting an agent install dependencies.",
  },
];

function RefList({ refs }: { refs: Ref[] }) {
  return (
    <ul className="my-5 space-y-3.5">
      {refs.map((r) => (
        <li key={r.href} className="border-l-2 border-line pl-4">
          <a
            href={r.href}
            target="_blank"
            rel="noreferrer"
            className="text-[14.5px] font-medium text-fg underline decoration-line-strong underline-offset-4 hover:text-accent hover:decoration-accent"
          >
            {r.title}
          </a>
          <p className="mt-1 text-[13.5px] leading-relaxed text-muted">{r.note}</p>
        </li>
      ))}
    </ul>
  );
}

export default function Page() {
  return (
    <>
      <PageHeader
        eyebrow="Reference"
        title="Sources"
        minutes={5}
        accent="accent"
        lede={
          <>
            This site was assembled by reading primary documentation rather than summarizing other
            summaries. Everything below was fetched and checked in July 2026. Where a claim could not
            be traced to a source, it was cut.
          </>
        }
      />

      <div className="space-y-12">
        <Section id="how" title="How this site was researched">
          <Prose>
            <p>
              Nine parallel research passes were run over the official documentation, Anthropic&rsquo;s
              engineering writing, the Claude Code changelog, official repositories and practitioner
              material. Each produced a dossier with an inline source URL on every non-obvious claim.
              A second adversarial pass then re-fetched the primary docs and tried to falsify the
              risky claims — particularly frontmatter field names, hook event names and CLI flags,
              since those are what readers copy and paste.
            </p>
            <p>
              That pass earned its keep. It caught, among other things, a matcher example built
              around a tool name that no longer exists, and a changelog entry attributed to the wrong
              version. Both would have shipped as confident, wrong teaching material.
            </p>
          </Prose>

          <StatGrid
            stats={[
              { value: "9", label: "Research dossiers", note: "one per subject area" },
              { value: "439", label: "Unique sources cited", note: "across all dossiers" },
              { value: "~24k", label: "Lines of research notes", note: "behind ~30 pages of site" },
              { value: "Jul 2026", label: "Verified as of", note: "re-check before teaching" },
            ]}
          />

          <Callout variant="warn" title="This will go stale, and faster than you expect">
            <p>
              Claude Code ships continuously and the documentation lags the binary. During this
              research the docs and the changelog disagreed about whether nested subagents are
              enabled by default — the docs said off, the changelog said depth 3. Neither was lying;
              the docs had not caught up.
            </p>
            <p>
              The practical rule for an instructor: teach the mechanism, not the default. Mechanisms
              are stable. Defaults, limits and flags move. And check{" "}
              <a
                href="https://github.com/anthropics/claude-code/blob/main/CHANGELOG.md"
                target="_blank"
                rel="noreferrer"
              >
                the changelog
              </a>{" "}
              the week you teach.
            </p>
          </Callout>
        </Section>

        <Section id="primary" title="Primary documentation">
          <Prose>
            <p>
              If you only bookmark one thing, make it the changelog. If you bookmark two, add the
              hooks reference — it is the page most often quoted incorrectly elsewhere.
            </p>
          </Prose>
          <RefList refs={PRIMARY} />
        </Section>

        <Section id="anthropic" title="Anthropic engineering & blog">
          <Prose>
            <p>
              These carry the reasoning behind the features, which is what you actually need to teach
              judgment rather than syntax.
            </p>
          </Prose>
          <RefList refs={ANTHROPIC} />
        </Section>

        <Section id="repos" title="Official repositories">
          <Prose>
            <p>
              Reading real, shipped configuration beats reading documentation about configuration.
              These are the best examples that exist.
            </p>
          </Prose>
          <RefList refs={REPOS} />
        </Section>

        <Section id="community" title="Community collections">
          <Prose>
            <p>
              Useful as prior art and as a source of ideas. Treat them as a parts bin, not a
              shopping list — installing a large agent collection wholesale is a documented
              anti-pattern, not a shortcut.
            </p>
          </Prose>
          <RefList refs={COMMUNITY} />
        </Section>

        <Section id="practitioners" title="Practitioner writing">
          <RefList refs={PRACTITIONERS} />
        </Section>

        <Section id="courses" title="Existing courses">
          <Prose>
            <p>
              Worth reviewing before designing your own syllabus, if only to decide what you will do
              differently for your team.
            </p>
          </Prose>
          <RefList refs={COURSES} />
        </Section>

        <Section id="skeptical" title="The skeptical reading">
          <Prose>
            <p>
              A class that presents only the upside loses the room. These are the sources a senior
              engineer is most likely to already know, so bring them up first.
            </p>
          </Prose>
          <RefList refs={SKEPTICAL} />
        </Section>

        <Section id="claims" title="Claims we deliberately did not make">
          <Prose>
            <p>
              Several impressive-sounding statistics circulate about Claude Code adoption and
              productivity. During research these could not be traced to a primary source, so they do
              not appear anywhere on this site. If you have seen them in someone else&rsquo;s deck,
              that is where they came from.
            </p>
          </Prose>

          <Table
            head={["Circulating claim", "Status"]}
            rows={[
              [<>&ldquo;X% of Anthropic&rsquo;s production code is written by Claude&rdquo;</>, <>No primary source found. Not used.</>],
              [<>Specific revenue or ARR figures attributed to Claude Code</>, <>No primary source found. Not used.</>],
              [<>&ldquo;Saves N hours per developer per week&rdquo; benchmarks</>, <>No primary source found. Not used.</>],
              [<>Per-server MCP token overhead figures</>, <>Reported second-hand by practitioners. Cited as such, never as measurement.</>],
            ]}
            caption="If you need numbers for a business case, measure your own pilot. Borrowed numbers do not survive a follow-up question."
          />
        </Section>
      </div>

      <PageNav href="/reference/sources" />
    </>
  );
}
