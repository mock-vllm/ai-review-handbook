# 业务层 vs 契约层：差在哪

## 一句话

**业务层是“意图”，契约层是“编译后的接口”。**  
业务层回答“我们希望什么”，契约层回答“服务如何无歧义地表达、校验、执行，并且可回滚”。

## 对比表

| 维度 | 业务层 | 契约层 |
|---|---|---|
| 回答的问题 | 什么是对的、什么重要、什么可以关 | 服务如何表达、校验、执行这些意图 |
| 所有者 | 业务 owner | 双方共同拥有；服务负责机制 |
| 形态 | 选择题、标签语义、示例、知识文档、人的判断 | JSON / JSON Schema、版本号、哈希、批准记录 |
| 确定性 | 人的意图，允许有歧义 | 机器可校验，运行时必须确定 |
| 变更方式 | 业务决策 | 版本化变更、兼容性评估、灰度、回滚 |
| 运行时 | **不直接读取** | **运行时唯一读取** |
| 失败模式 | 歧义 → 业务评审 | 漂移 → CI / 告警 |
| 范围 | 包含很多不会进入契约的东西：讨论、理由、散文、草稿标签 | 只包含跨边界必需的最小集 |

## 用“编译”理解

```text
业务层（source）
  profile.yaml        选择题：范围 / 映射 / close policy / SLO
  labels.yaml         标签体系：维度 / 语义 / 互斥 / 流转
  knowledge/*.md      知识正文 + frontmatter
  feedback（运行时）  人的 ground truth
        │
        │  服务推导 + 双方批准 + CI 校验
        ▼
契约层（compiled artifact）
  label-contract.json     业务选择 + 服务约束 + 版本 + 哈希
  decision.schema.json    服务拥有的 verdict/evidence 结构
  feedback.schema.json    reason code + 仲裁状态
  metrics-contract.json   指标公式 + 分母 + SLO
  change-request.yaml     变更、兼容、灰度、回滚
```

业务层可以有人话、草稿、讨论；契约层必须是机器可读、可校验、可版本固定的。

## 一个例子

业务层写：

```yaml
review_scope: issues_only
verdict_labels:
  actionable: [type/bug, status/ready]
close_policy: implemented_on_main_only
prompt_note: "Ascend 问题必须带 CANN 版本"
```

契约层不会原样复制，而是编译成：

```json
{
  "contract_version": "label-contract/v3",
  "review_scope": "issues_only",
  "verdict_projection": {
    "actionable": ["type/bug", "status/ready"]
  },
  "close_policy": {
    "mode": "implemented_on_main_only",
    "apply_allowed": true,
    "guards": ["snapshot_unchanged", "protected_labels", "maintainer_authored"]
  },
  "prompt": {
    "note_ref": "profile.yaml#prompt_note",
    "max_chars": 500,
    "policy_precedence": "service"
  },
  "schema_hash": "sha256:...",
  "approved_by": ["vllm-ascend-maintainers", "ai-review-service"]
}
```

差异就在这些新增内容：

- `guards` 是服务加的，业务不能关；
- `policy_precedence: service` 表示 prompt 不能覆盖安全策略；
- `schema_hash` 和 `approved_by` 是契约层的签字与不可变性；
- `contract_version` 让旧决策永远按旧版本解释。

## 三个判断问题

1. **这句话是“我们希望什么”，还是“服务如何执行”？**  
   前者业务层，后者契约层。

2. **它需要机器校验、版本固定、审计吗？**  
   需要 → 契约层。

3. **改它是否影响运行时行为、兼容性或回滚？**  
   影响 → 契约层变更；只是业务选了一个新选项 → 业务层输入，但仍会触发契约重新生成。

## 常见混淆

- `profile.yaml` / `labels.yaml` **不是契约**，它们是业务层输入；契约是服务从它们推导出来、双方批准后的结果。
- 契约层里有一部分是 **业务批准的**（label mapping、close policy、SLO 目标），有一部分是 **服务拥有的**（verdict 枚举、evidence 结构、guard 列表、schema 版本）。
- 业务层包含大量**不会进入契约**的内容：会议结论、理由、草稿、知识正文。契约只保留跨边界必需的最小集。

## 一句话记忆

**业务层说“要什么”，契约层说“怎么锁死、怎么校验、怎么回滚”。**  
业务层是人的语言，契约层是机器和审计的语言。
