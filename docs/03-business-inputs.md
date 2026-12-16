# 业务输入：选择题 + 有限填空

> **实操提示**：本文阐述业务侧的受控配置设计原则；如需直接查看 `vllm-ascend`（以及新社区如 PyTorch）**当前线上的 4 份真实配置格式与示例**（`profile.json`、`labels.json`、`prechecks.json`、`.github/agent-review/`），请直接查阅 **[docs/GUIDE.md](GUIDE.md)**。

业务侧不写自由散文，而是在一个受控框架里做选择。原则：

- **能做成选择题的，不做填空题**；
- **只能有限填空的，给长度和内容限制**；
- **不能选的，由服务固定**（verdict 枚举、证据结构、安全边界、确定性守卫）。

业务输入固定为三类文件：

```text
profile.yaml      选择题主文件
labels.yaml       标签体系（只在需要自定义时提供）
knowledge/*.md    知识库正文 + frontmatter
```

## 1. `profile.yaml`：8 个决定

| # | 决定 | 类型 | 选项 / 约束 | 默认 |
|---|---|---|---|---|
| 1 | review 范围 | enum | `issues_only` / `prs_only` / `both` | `issues_only` |
| 2 | 标签维度 | map | type / priority / status / area ... | 由 labels 定义 |
| 3 | verdict → label 映射 | map | 5 个 verdict，每个映射 0..N 个标签 | 空 |
| 4 | close policy | enum | `none` / `implemented_on_main_only` / `age_gated_mostly_implemented` | `none` |
| 5 | label actions | enum | `suggest_only` / `add_allowlisted` / `add_and_remove_allowlisted` | `suggest_only` |
| 6 | protected labels | array | 标签 id | `[]` |
| 7 | feedback | object | `enabled` + `reason_codes` | 开启，默认 codes |
| 8 | knowledge | object | `paths` + `freshness_days` | `docs/`, 90 天 |

完整示例：

```yaml
profile_version: 1
community: vllm-ascend
repos: [vllm-project/vllm-ascend]

review_scope: issues_only

label_dimensions:
  type: [bug, feature, docs, perf]
  priority: [p0, p1, p2]
  status: [needs-info, ready, blocked]

verdict_labels:
  actionable:       [type/bug, status/ready]
  needs_info:       [status/needs-info]
  needs_maintainer: [priority/p0]
  out_of_scope:     [type/docs]
  likely_duplicate: []

close_policy: implemented_on_main_only
label_actions: add_allowlisted
protected_labels: [status/blocked]

feedback:
  enabled: true
  reason_codes: [false_positive, false_negative, severity_mismatch, evidence_invalid]

knowledge:
  paths: [docs/, AGENTS.md, CODEOWNERS]
  freshness_days: 90

dashboard:
  dimensions: [repo, verdict, label, week]
  slo:
    review_latency_p95_minutes: 30
    human_override_rate_max: 0.20

prompt_note: |
  Ascend 相关问题必须给出 CANN / torch_npu 版本；没有版本信息时优先 needs_info。
```

约束：

- `verdict_labels` 的 key 只能是服务定义的 5 个 verdict；业务不能发明 verdict。
- `prompt_note` 最多 500 字，不能覆盖安全策略、不能写自动 close 规则。
- `close_policy`、`label_actions` 是服务提供的安全选项，业务只能选，不能扩展。
- `protected_labels` 中的标签，bot 只能建议、不能写。

## 2. `labels.yaml`：标签体系

```yaml
taxonomy_version: "2026-11-30"
dimensions:
  - id: type
    name: 类型
    required: true
  - id: priority
    name: 优先级
    required: false
  - id: status
    name: 状态
    required: true

labels:
  - id: type/bug
    dimension: type
    name: Bug
    meaning: 可复现的功能缺陷
    examples: ["启动崩溃", "结果错误"]
    aliases: [bug]
    exclusive_with: [type/feature, type/docs]
    transitions: [status/needs-info -> status/ready]
    protected: false
    bot_mutable: true
```

校验规则：

- `id` 必须匹配 `^[a-z0-9-]+/[a-z0-9-]+$`。
- `dimension` 必须存在于 `dimensions`。
- `exclusive_with` 必须引用存在的标签。
- `protected: true` 时 `bot_mutable` 必须为 `false`。
- 标签改名 / 删除必须升 `taxonomy_version`。

## 3. `knowledge/*.md`：知识正文

Markdown 适合知识正文，但必须带 YAML frontmatter：

```markdown
---
title: Ascend 910B 常见报错
owner: vllm-ascend-maintainers
tags: [ascend, cann, torch-npu]
scope: issue            # issue | pr | both
freshness_days: 90
last_verified: 2026-11-20
priority: high
---

## CANN 版本不匹配
...
```

服务只解析 frontmatter 做索引、权限、新鲜度；正文作为检索上下文，不参与确定性决策。

## 4. 为什么不用 Markdown 写契约

| 用途 | 格式 | 原因 |
|---|---|---|
| 业务选择题 | YAML | 人类可读、可注释、适合 enum/数组 |
| schema / 派生契约 | JSON / JSON Schema | 机器校验、版本化、CI 友好 |
| 知识库正文 | Markdown + frontmatter | 正文给人/模型读；frontmatter 给机器索引 |
| 反馈数据 | JSON | 结构化、可聚合、可审计 |
| 变更申请 | YAML | enum、批准人、回滚计划 |

Markdown 没有稳定 schema，无法可靠做 enum / 范围 / 互斥校验，diff 噪音大，模型也可能把正文里的“建议”误当成策略。所以：

- **契约字段用 YAML / JSON**；
- **Markdown 只用于知识正文和有限填空**；
- **YAML 是 source of truth，表单只是编辑器**。

## 5. 安全选项设计

业务的选择题必须“安全 by construction”：

| 字段 | 允许的选项 | 不允许的选项 |
|---|---|---|
| close policy | `none` / `implemented_on_main_only` / `age_gated_mostly_implemented` | “全部自动 close” |
| label actions | `suggest_only` / `add_allowlisted` / `add_and_remove_allowlisted` | “删除任意标签” |
| AI 动作 | `propose_only` / `comment_only` / `guarded_apply` | “AI approve / merge” |
| protected labels | 业务维护的标签集合 | bot 可写 protected |
| feedback | 受控 reason codes + 仲裁 | 未仲裁直接进校准 |

## 6. 继承与覆盖

```text
base（服务默认）
  └── community（业务选择）
        └── repo（仓库覆盖）
              └── item kind（issue / pr 覆盖）
```

只有白名单字段允许覆盖；`verdict` 枚举、evidence 结构、guard 列表、安全边界不可覆盖。
