# 契约文件字段设计

契约层由服务从业务输入推导，双方批准后生效。所有契约都带版本、哈希和批准记录。

## 1. `label-contract.json`

业务选择 + 服务约束的编译结果。

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `contract_version` | string | 是 | 如 `label-contract/v3` |
| `community` | string | 是 | 社区标识 |
| `taxonomy_version` | string | 是 | 对应 `labels.yaml` 的版本 |
| `source_hash` | string | 是 | 业务输入文件的哈希 |
| `dimensions` | string[] | 是 | 维度 id |
| `labels` | object[] | 是 | 规范化后的标签定义 |
| `verdict_projection` | map | 是 | 5 个 verdict → 标签 id[] |
| `label_actions` | object | 是 | `add` / `remove` / `protected` |
| `unknown_label_policy` | enum | 是 | `ignore_and_alert` / `reject` |
| `approved_by` | string[] | 是 | 业务 + 服务批准人 |
| `effective_at` | string | 是 | ISO 时间 |

```json
{
  "contract_version": "label-contract/v3",
  "community": "vllm-ascend",
  "taxonomy_version": "2026-11-30",
  "source_hash": "sha256:...",
  "dimensions": ["type", "priority", "status"],
  "verdict_projection": {
    "actionable": ["type/bug", "status/ready"],
    "needs_info": ["status/needs-info"],
    "needs_maintainer": ["priority/p0"],
    "out_of_scope": ["type/docs"],
    "likely_duplicate": []
  },
  "label_actions": {
    "add": ["type/bug", "status/needs-info"],
    "remove": [],
    "protected": ["status/blocked"]
  },
  "unknown_label_policy": "ignore_and_alert",
  "approved_by": ["vllm-ascend-maintainers", "ai-review-service"],
  "effective_at": "2026-11-30T00:00:00Z"
}
```

## 2. `decision.schema.json`

服务拥有结构，业务不能扩展 verdict 或 evidence 形状。

| 字段 | 类型 | 约束 |
|---|---|---|
| `verdict` | enum | `actionable` / `needs_info` / `likely_duplicate` / `needs_maintainer` / `out_of_scope` |
| `confidence` | number | 0..1 |
| `summary` | string | ≤ 500 |
| `findings` | array | ≤ 8；每条含 `claim` / `severity` / `evidence` |
| `findings[].severity` | enum | `high` / `medium` / `low` |
| `findings[].evidence` | array | ≤ 3；每条含 `path` / `line` / `quote` |
| `missing_info` | string[] | 受限长度 |
| `suggested_labels` | string[] | 必须在 label contract 中 |
| `proposed_comment` | string | ≤ 20,000；去 marker；mention 策略 |
| `next_step` | string | ≤ 500 |

```json
{
  "$id": "ai-review/decision/v2",
  "type": "object",
  "additionalProperties": false,
  "required": ["verdict", "confidence", "summary", "findings", "proposed_comment"],
  "properties": {
    "verdict": { "enum": ["actionable", "needs_info", "likely_duplicate", "needs_maintainer", "out_of_scope"] },
    "confidence": { "type": "number", "minimum": 0, "maximum": 1 },
    "summary": { "type": "string", "maxLength": 500 },
    "findings": { "type": "array", "maxItems": 8 },
    "missing_info": { "type": "array", "items": { "type": "string" } },
    "suggested_labels": { "type": "array", "items": { "type": "string" } },
    "proposed_comment": { "type": "string", "maxLength": 20000 },
    "next_step": { "type": "string", "maxLength": 500 }
  }
}
```

## 3. `feedback.schema.json`

业务提交反馈，服务采集；业务负责仲裁。

| 字段 | 类型 | 说明 |
|---|---|---|
| `review_id` | string | 一次 review 的 id |
| `decision_id` | string | 对应决策 |
| `community` | string | 社区 |
| `error_type` | enum | `false_positive` / `false_negative` / `severity_over` / `severity_under` / `evidence_invalid` / `not_actionable` / `other` |
| `reason_code` | string | 受控 reason code |
| `expected_verdict` | string | 期望结论 |
| `actual_verdict` | string | 实际结论 |
| `evidence` | string[] | 证据 / 链接 |
| `reporter` | string | 反馈人 |
| `reporter_role` | enum | `maintainer` / `reviewer` / `author` / `bot` |
| `adjudication` | enum | `pending` / `accepted` / `rejected` |
| `created_at` | string | ISO 时间 |

`adjudication` 是关键：`accepted` 之前只能进观察池，不能进校准集。

## 4. `metrics-contract.json`

服务定义指标；业务选择维度与 SLO 目标（在允许范围内）。

| 字段 | 类型 | 说明 |
|---|---|---|
| `metrics_version` | string | 版本 |
| `community` | string | 社区 |
| `definitions[]` | array | `id` / `formula` / `dimensions` / `sampling` / `retention_days` |
| `slos[]` | array | `metric_id` / `target` / `window` |
| `views[]` | array | dashboard 视图与维度 |

```json
{
  "metrics_version": "v1",
  "community": "vllm-ascend",
  "definitions": [
    {
      "id": "review_latency_p95",
      "formula": "p95(completed_at - enqueued_at)",
      "dimensions": ["repo", "kind", "verdict"],
      "sampling": "all",
      "retention_days": 90
    },
    {
      "id": "human_override_rate",
      "formula": "overridden_decisions / reviewed_items",
      "dimensions": ["repo", "verdict"],
      "sampling": "all",
      "retention_days": 90
    }
  ],
  "slos": [
    { "metric_id": "review_latency_p95", "target": "<= 30m", "window": "7d" }
  ]
}
```

## 5. `change-request.yaml`

| 字段 | 类型 | 说明 |
|---|---|---|
| `change_id` | string | 唯一 id |
| `type` | enum | `taxonomy` / `schema` / `model` / `policy` / `metric` |
| `from_version` | string | 旧版本 |
| `to_version` | string | 新版本 |
| `compatibility` | enum | `backward` / `breaking` |
| `canary` | object | 范围 / 时长 / 指标 |
| `rollback` | string | 回滚步骤 |
| `approvals` | string[] | 业务 + 服务 |

## 6. 版本规则

- `taxonomy_version`：标签增删改、互斥/流转变化。
- `schema_version`：decision/feedback/metrics 结构变化。
- `contract_version`：任一契约内容变化。
- 旧决策永远按产生时的版本解释；不拿新 schema 回写旧结论。
- breaking change 必须走 `change-request.yaml`，灰度 + 回滚。
