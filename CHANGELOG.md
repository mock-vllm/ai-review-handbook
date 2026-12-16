# Changelog

## 0.5.0 — 2026-12-16

- Adopted official **`infra-sieve`** bot brand (`infra-sieve[bot]`) and **`/sieve`** Maintainer negative feedback command loop.
- Added comprehensive business onboarding & operations guide [`docs/GUIDE.md`](docs/GUIDE.md) covering:
  - The 4 declarative community configuration files (`profile.json`, `labels.json`, `prechecks.json`, and target-repo `.github/agent-review/` soft rules + `context/issue-triage.md`) enabling zero-code onboarding for additional communities (e.g. PyTorch).
  - Default English output (`language: en | zh`), label quick reference, rule authoring/lifecycle governance, and `/sieve wrong|partial [category] <reason>` two-stage Maintainer authorization + zero-spam receipt (`👀` -> `🚀`).
- Synced `README.md`, `docs/00-one-page.md`, `docs/07-faq.md`, `docs/08-workflow-labels.md`, and `docs/09-vllm-ascend-community-briefing-and-onboarding.md` with the latest 263-item real-repo evaluation (192 Open Issues + 71 Open PRs), Corporate Clean dashboard, and unified `👍 / 👀 / 👎` + `/sieve` feedback conventions.

## 0.4.0 — 2026-12-14

- Business-ready cleanup for `vllm-ascend` community review:
  - Removed legacy upstream architecture references and broken asset links.
  - Replaced legacy draft notes with a business-facing FAQ (`docs/07-faq.md`).
  - Updated `docs/08-workflow-labels.md` to drop unused reserved labels and
    document PR review card fields (`overallCorrectness`, `prRating`,
    `matchedDomains`, `.github/agent-review` `ruleId` links, and deterministic
    static precheck signals).
  - Refreshed `docs/09-vllm-ascend-community-briefing-and-onboarding.md` with
    live full-repo results (29 published items across 26 real Open Issues and 3
    real Open PRs, 94.7% evidence retention, native `.github/agent-review`
    integration, PR write permission details, and Emoji Reaction scoring guide).
  - Synced `examples/mock-vllm-ascend/` (`profile.yaml` & `labels.yaml`) with
    live `ai-review:*` / `impact:*` / `priority:*` conventions and reorganized
    `README.md` by reader role.

## 0.3.0 — 2026-12-13

- Added [`docs/09-vllm-ascend-community-briefing-and-onboarding.md`](docs/09-vllm-ascend-community-briefing-and-onboarding.md):
  community briefing and step-by-step onboarding tutorial for
  `vllm-project/vllm-ascend`, linking the 90-day 722-closed-issue baseline,
  live smoke test results, the 4-page GitHub Pages dashboard, three-phase
  rollout gates, and 5-step minimal-permission onboarding instructions.

## 0.2.0 — 2026-12-13

- Added [`docs/08-workflow-labels.md`](docs/08-workflow-labels.md): complete
  reference of all labels used in the `vllm-ascend` AI review workflow
  (`ai-review:*`, `P0`-`P3`, `impact:*`, `merge-risk: 🚨 *`, protected/control
  labels, target repo native labels, deterministic projection rules, and review
  card field definitions).

## 0.1.0 — 2026-11-30

- Initial handbook: three-layer model, business vs contract, business inputs,
  contract file fields, onboarding kit, boundary rules.
- Templates: minimal/full profile, label taxonomy, knowledge frontmatter.
- Example: `mock-vllm-ascend`.
- Validator: `npm run validate`.
- Assets: one-page three-layer boundary PPT.
