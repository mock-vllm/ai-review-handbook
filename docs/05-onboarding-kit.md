# Onboarding Kit：模板、填写指导、schema、示例、校验器

给业务一个模板的同时，必须给填写指导。正确做法不是两份手写文档，而是一套同源产物：

| 产物 | 回答什么问题 | 谁维护 | 机器校验 |
|---|---|---|---|
| **Schema** | 什么允许、什么必填、范围/枚举 | 服务 | ✅ |
| **Template** | 复制后先填什么 | 服务 | ✅ 必须通过 schema |
| **Guide** | 为什么这么填、选项意味着什么、填错会怎样 | 服务生成，业务阅读 | ✅ 与 schema 同步 |
| **Examples** | 常见社区怎么填 | 服务 + 业务共建 | ✅ 每个 example 都校验 |
| **Validator** | 你现在哪里填错了 | 服务 | ✅ 本地 + PR CI |

**Schema 是唯一事实源，Template / Guide / Examples 都从它派生。**  
Guide 不手写第二份规则，否则半年后一定和 schema 对不上。

## 1. Template 分两层

### Minimal（5 分钟版）

只放必填项和安全默认值：

```yaml
profile_version: 1
community: <your-community>
repos: [<owner>/<repo>]

review_scope: issues_only
close_policy: none
label_actions: suggest_only

verdict_labels:
  actionable: []
  needs_info: []
  needs_maintainer: []
  out_of_scope: []
  likely_duplicate: []

feedback:
  enabled: true

knowledge:
  paths: [docs/]
```

### Full reference

包含所有字段与注释，只在需要自定义标签、SLO、protected labels 时使用。

## 2. Guide 的结构

按“先做决定，再查字段”的顺序：

1. **5 分钟 Quick Start**：复制模板 → 填 8 个决定 → `npm run validate` → 开 PR。
2. **8 个必须做的决定**：范围、标签维度、verdict 映射、close policy、label actions、protected labels、feedback、知识库路径。
3. **字段参考（从 schema 生成）**：每字段的必填/类型/选项/默认/选错影响/owner。
4. **常见配方**：
   - 保守 issue-only：`issues_only` + `close_policy: none` + `suggest_only`
   - 成熟社区：`both` + `implemented_on_main_only` + `add_allowlisted`
   - 安全敏感：`needs_maintainer` 优先 + protected labels + 不自动 close
5. **校验错误与修复**：错误码 → 怎么改。
6. **变更与版本**：改标签升 `taxonomy_version`，改选择升 `profile_version`，改 schema 由服务发版。
7. **FAQ / 反模式**。

字段参考示例：

| 字段 | 必填 | 类型 | 选项 | 默认 | 选错会怎样 | owner |
|---|---|---|---|---|---|---|
| `review_scope` | 是 | enum | `issues_only` / `prs_only` / `both` | `issues_only` | 选 `prs_only` 但没配 PR 证据 → 大量 `needs_info` | 业务 |
| `close_policy` | 是 | enum | `none` / `implemented_on_main_only` / `age_gated` | `none` | 选宽了放大误关风险；仍需确定性守卫 | 业务 + 服务 |
| `label_actions` | 是 | enum | `suggest_only` / `add_allowlisted` | `suggest_only` | 选 add 也只能写白名单标签 | 业务 |

## 3. 校验错误码

| 错误码 | 含义 | 修复 |
|---|---|---|
| `E_LABEL_UNMAPPED` | 某 verdict 未映射标签 | 补映射或显式空数组 |
| `E_LABEL_UNKNOWN` | 映射引用了不存在的标签 | 在 `labels.yaml` 定义或修正 id |
| `E_LABEL_EXCLUSIVE` | 互斥标签被同时映射 | 调整映射或互斥声明 |
| `E_PROTECTED_MUTABLE` | protected 标签被设为 bot_mutable | 改为 false |
| `E_KB_PATH_MISSING` | 知识库路径不存在 | 修正路径或补文件 |
| `E_PROMPT_OVERRIDE` | prompt_note 试图覆盖安全策略 | 删除覆盖性语句 |
| `E_SCOPE_UNSUPPORTED` | review_scope 不在允许枚举 | 从模板选项中选择 |

## 4. 反模式

- 把所有标签都映射到 `actionable`。
- 用 `prompt_note` 写自动关闭规则。
- `close_policy` 选最宽的就省事。
- 标签改名不升 `taxonomy_version`。
- protected 标签设成 bot 可写。
- 知识库路径不存在或长期不更新。

## 5. 目录建议

```text
onboarding/
  README.md
  GUIDE.md                  # 由 schema 生成
  schema/
    profile.schema.json
    labels.schema.json
    knowledge-frontmatter.schema.json
  templates/
    profile.minimal.yaml
    profile.full.yaml
    labels.yaml
    knowledge/EXAMPLE.md
  examples/
    issue-only-conservative/
    issue-and-pr/
    security-sensitive/
  scripts/
    validate.mjs
    build-guide.mjs
  CHANGELOG.md
```

CI 至少跑：

```bash
npm run validate   # 模板 + 示例通过 schema / 不变式
npm run guide:check # 生成的 GUIDE 与提交内容一致
```
