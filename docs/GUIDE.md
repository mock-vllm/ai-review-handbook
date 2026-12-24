# `infra-sieve` 业务使用与社区接入指南（Guidance）

> **面向读者**：社区 Maintainer、模块 Owner、准备接入 `infra-sieve` 的开源社区负责人  
> **在线实时看板**：**[https://mock-vllm.github.io/ai-review-dashboard/](https://mock-vllm.github.io/ai-review-dashboard/)**（每 4 小时自动刷新）  
> **定位一句话**：**`infra-sieve`**（GitHub 评论署名 `infra-sieve[bot]`）是面向开源社区的确定性 AI 分诊与 PR 代码预审引擎——先替 Maintainer 钻进源码取证、查重、按规则预审并分层打标，**只建言、永不自动关单或合入**，把最终拍板权 100% 留给人。

---

## 一、快速了解：系统做什么、绝不做什么

### 1.1 核心能力（Issue + PR 双覆盖）
- **Issue 智能分诊**：在只读沙箱内检出完整仓库代码，自动识别重复单/关联 RFC、检查必备环境信息（如昇腾芯片代际、CANN、`torch_npu`）、给出经本地源码行号核验的根因定位与 `CODEOWNERS` / `git blame` 推荐跟进人。
- **PR 规则预审**：原生从受信任基线（`origin/main`）编译社区自维护的规则库（如 `.github/agent-review/`），先跑声明式静态预检，再做多轮源码取证，输出带精确代码行号与社区规则 ID 直链的评审意见与合入风险标签。
- **语言默认英文、支持中英切换**：默认使用英文模板与英文回答（适配国际化社区），可在仓库 Profile 中一键配置 `"language": "en"` 或 `"zh"`。

### 1.2 三条硬安全边界（代码层强制执行，不依赖模型自觉）
1. **绝不越权处置**：没有关闭 Issue/PR 或合入代码的写路径；即便提出 `close` 建议，也只是附带证据的提案。
2. **绝不碰人工标签**：Bot 仅同步配置白名单内的托管标签（如 `ai-review:*`、`P0`–`P3`、`impact:*`、`merge-risk: 🚨 *`），永远不删改社区人工标签及 `protected_labels`。
3. **防 Prompt 注入**：评审任意 PR 时，规则与配置**只从受信任基线 `origin/main` 读取**，绝不加载当前 PR 自己改动过的规则文件；Agent 沙箱无外网、无密钥、只读工作区。

---

## 二、怎么配置：4 份声明式社区配置包

为了让同一套 `infra-sieve` 无需改服务代码即可接入 `vllm-ascend`、PyTorch 等不同社区，所有社区差异均抽离为 **4 份声明式配置**：

| # | 配置文件 | 存放位置 & 生效优先级 | 负责定义什么 |
|---|---|---|---|
| **1** | **`profile.json`** | 服务仓 `config/profiles/<repo>.json` | 作用范围（`issue`/`pr`）、输出语言（`en`/`zh`）、跳审标签、Bot 署名、`rules_dir` 路径、`/sieve` 权限门禁 |
| **2** | **`labels.json`** | **优先**：目标仓 `origin/main` `<rules_dir>/labels.json`<br>**兜底**：服务仓 `config/communities/<community>/labels.json` | 5 个分流标签、优先级、Issue 影响面、PR 合入风险标签、受保护标签、以及**路径/领域 → 风险标签自动映射** |
| **3** | **`prechecks.json`** | **优先**：目标仓 `origin/main` `<rules_dir>/prechecks.json`<br>**兜底**：服务仓 `config/communities/<community>/prechecks.json` | 声明式确定性静态预检（新增行正则、敏感目录触碰、伴随文件缺失检查），模型运行前先扫一遍防漏报 |
| **4** | **软规则与领域知识**<br>`domains.yaml` + `L0/` `L1/` `L2/` + `context/` | **目标仓 `origin/main` `<rules_dir>/`**（社区 PR 自治，合入即生效） | PR 代码审查规则（`L0`/`L1`/`L2`）、路径路由（`domains.yaml`）、架构说明（`context/architecture.md`）与 Issue 分诊知识（`context/issue-triage.md`） |

### 2.1 配置 1：`profile.json`（运行开关与权限）

以 `vllm-project/vllm-ascend` 真实配置为例（位于服务仓 `config/profiles/vllm-ascend.json`）：

```json
{
  "repo": "vllm-project/vllm-ascend",
  "community": "vllm-ascend",
  "language": "en",
  "bot_brand": "infra-sieve",
  "command_prefix": "/sieve",
  "rules_dir": ".github/agent-review",
  "labels_config": "config/communities/vllm-ascend/labels.json",
  "prechecks_config": "config/communities/vllm-ascend/prechecks.json",
  "knowledge_dir": "config/communities/vllm-ascend/context",
  "feedback": {
    "enabled": true,
    "allowed_permissions": ["admin", "maintain", "write"],
    "allowed_users": [],
    "issue_repo": "mock-vllm/ai-review-service"
  },
  "kinds": ["issue", "pr"],
  "skip_labels": ["ai-review:skip"],
  "relevant_paths": ["vllm_ascend/", "csrc/", "tests/", "docs/", "release_notes/"],
  "max_related_issues": 50,
  "verdict_labels": {
    "actionable": "ai-review:actionable",
    "needs_info": "ai-review:needs-info",
    "likely_duplicate": "ai-review:likely-duplicate",
    "needs_maintainer": "ai-review:maintainer",
    "out_of_scope": "ai-review:out-of-scope"
  }
}
```

**常用业务可调项速查**：
- **切语言**：改 `"language": "en"` 或 `"zh"`（Workflow 手动触发时也可临时覆盖，默认 `en`）。
- **只审 Issue 或只审 PR**：改 `"kinds": ["issue"]` / `["pr"]` / `["issue", "pr"]`。
- **单条豁免标签**：改 `"skip_labels"`（默认打上 `ai-review:skip` 即永久跳过）。
- **负反馈权限**：`feedback.allowed_permissions` 默认仅允许仓库 `admin` / `maintain` / `write` 触发 `/sieve`；如需临时授权特邀评审人，加入 `feedback.allowed_users`。

### 2.2 配置 2：`labels.json`（标签词典与路径风险路由）

运行时，`infra-sieve` 会将 `labels.json` 中的标签动态注入 JSON Schema 枚举，模型只能从合法清单中选，无法自造标签；同时按 `deterministic_merge_risks` 自动为命中高危目录的 PR 附加风险标签（且受 `protected_labels` 保护的标签绝不会被 Bot 写入或删除）。

```json
{
  "community": "vllm-ascend",
  "version": "1",
  "managed_prefixes": ["ai-review:", "impact:", "merge-risk:"],
  "protected_labels": [],
  "priority_labels": [
    { "name": "P0", "color": "b60205", "description": "Emergency: accuracy corruption, security bypass, or core crash/hang" },
    { "name": "P1", "color": "d93f0b", "description": "Urgent regression or major serving/accuracy defect" }
  ],
  "impact_labels": [
    { "name": "impact:accuracy", "color": "b60205", "description": "Output accuracy, numerical divergence, or quantization error" },
    { "name": "impact:crash-hang", "color": "d93f0b", "description": "NPU/HCCL/aclnn crash, hang, or startup failure" }
  ],
  "merge_risk_labels": [
    { "name": "merge-risk: 🚨 custom-op", "color": "b60205", "description": "PR modifies custom ops, Triton, TileLang, or csrc kernels" },
    { "name": "merge-risk: 🚨 aclgraph", "color": "d93f0b", "description": "PR modifies ACLGraph / torch compilation capture paths" }
  ],
  "deterministic_merge_risks": [
    {
      "label": "merge-risk: 🚨 custom-op",
      "domains": ["triton", "tilelang"],
      "file_globs": ["csrc/**", "vllm_ascend/_cann_ops_custom/**", "vllm_ascend/ops/**"]
    },
    {
      "label": "merge-risk: 🚨 aclgraph",
      "file_globs": ["vllm_ascend/compilation/**"]
    }
  ]
}
```

> **新社区扩展示例（如 PyTorch）**：只需把 `priority_labels` 换成 `high priority`、`impact_labels` 换成 `module: dynamo` / `module: cuda`、`deterministic_merge_risks` 换成 `torch/_dynamo/** -> oncall: pt2`、`protected_labels` 设为 `["ciflow/trunk"]`，无需修改任何服务代码。

---

## 三、标签含义速查（`vllm-ascend` 当前口径）

详细定义、配色与边界案例见 [08-workflow-labels.md](08-workflow-labels.md)，日常看下面这张速查表即可：

### 3.1 分流路由标签（`ai-review:*`，单选互斥，共 9 类）
| 标签 | 业务含义 | Maintainer 下一步动作 |
|---|---|---|
| `ai-review:actionable` | 证据充分、源码定位明确的真实缺陷或明确文档缺漏 | 直接派单给评论推荐的模块 Owner 修复 |
| `ai-review:needs-npu-repro` | 提单人步骤/版本/日志已齐全，需 Ascend NPU 真机复现 | 不再反问提单人，排期上真机定位根因 |
| `ai-review:needs-info` | 缺少芯片型号 / CANN / `torch_npu` / 启动命令或报错栈 | 等待作者按缺失清单补齐，超时走 Stale 清理 |
| `ai-review:fixed-on-main` | 当前 `main` 已有经核验的 `fixedSha` 修复且无需 backport | 免排查，告知用户升级版本后直接关单 |
| `ai-review:has-open-pr` | 已有在途修复/回溯 PR 覆盖本单 | 直接跳去审阅关联 PR 合并后关单（无需另提新 PR） |
| `ai-review:likely-duplicate` | 与仓内已有 Issue/PR 同根因重复或已被取代 | 10 秒核对主单链接后直接关联关闭 |
| `ai-review:needs-product-decision` | RFC 方案、新特性或新增配置方向讨论 | 与 Bug 队列隔离，转架构师 / TC 做范围拍板 |
| `ai-review:maintainer` | **安全漏洞**、高优疑难单、未验证在途 PR 或人工裁决单 | 由核心 Maintainer 人工裁决（安全单强制走此路） |
| `ai-review:out-of-scope` | 纯上游 vLLM/外部环境问题或源码已证伪 | 核对证据后引导转上游或关闭 |

### 3.2 优先级、影响面与合入风险标签
- **优先级（`P0`–`P3`）**：`P0` 紧急阻断（静默精度崩坏/安全/死锁）｜`P1` 高优回归｜`P2` 常规缺陷｜`P3` 低优/文档；缺信息单不打优先级。
- **Issue 影响面（`impact:*`，最多 3 个）**：`impact:accuracy`、`impact:crash-hang`、`impact:perf`、`impact:oom-kv`、`impact:model-support`、`impact:upstream-compat`、`impact:cann-compat`、`impact:security`、`impact:other`。
- **PR 合入风险（`merge-risk: 🚨 *`，最多 3 个）**：`custom-op`、`aclgraph`、`distributed-pd`、`quantization`、`upstream-compat`、`compatibility`、`availability`、`security-boundary`、`automation`、`other`。
- **人工控制标签**：给任意单打上 **`ai-review:skip`**，Bot 立即跳过且不再更新该单。

---

## 四、社区规则接入指南（如何自己加规则、改规则）

社区维护者**不需要改服务仓代码**，直接在目标仓库的 `.github/agent-review/`（即 `profile.rules_dir`）提 PR 合并到 `main` 即刻生效。

### 4.1 标准目录结构（对齐 `vllm-ascend` 现有目录）

```text
.github/agent-review/
├── domains.yaml                  # 路径 glob -> L2 领域名映射（按需加载 L2 规则，防止上下文膨胀）
├── context/
│   ├── architecture.md           # 仓库核心模块与架构速览
│   └── issue-triage.md           # （可选）Issue 分诊知识：必填环境清单、模块边界与排障指引
├── prompts/
│   └── common_rules.md           # 通用评审口径与评论约束
├── L0/
│   └── general.md                # L0 红线必检（安全、崩溃、生命周期等，所有 PR 全量加载）
├── L1/
│   └── checklist.md              # L1 通用规范（测试、环境变量、兼容性等，所有 PR 全量加载）
├── L2/
│   └── <domain-name>/            # L2 领域专检（仅当 PR 改动命中 domains.yaml 时加载）
│       └── *.md
├── labels.json                   # （可选）覆盖服务仓默认标签与路径风险映射
└── prechecks.json                # （可选）覆盖服务仓默认声明式静态预检
```

### 4.2 怎么写一条 PR 软规则（`L0/` `L1/` `L2/`）

遵循单行 Bullet 格式，服务会自动编译为 Schema 强枚举，并把评论中的规则号渲染成可点击的 GitHub 源码行号链接：

```markdown
- `L1#no-item-sync` [Default: MUST-FIX]: Do not call `.item()` on NPU hot paths; it forces an NPU->CPU sync and stalls AsyncScheduler.
```

- **格式要求**：`` - `<PREFIX>#<rule-slug>` [Default: MUST-FIX|SHOULD-FIX|NIT]: <一句话规则说明> ``
- **体量建议**：`L0 + L1` 总计控制在 **40 条以内**，单个 `L2` 领域控制在 **25 条以内**，避免 Prompt 膨胀拖慢推理。
- **路由配置（`domains.yaml`）**：每新增一个 `L2/<domain>/` 目录，在 `domains.yaml` 中登记其路径 glob：
  ```yaml
  - name: triton
    description: Triton kernel implementation and NPU tiling rules
    paths:
      - "vllm_ascend/ops/triton/**"
      - "tests/**/triton/**"
  ```

### 4.3 怎么加一条确定性静态预检（`prechecks.json`）

对于“宁可先提醒、绝不能靠模型运气”的硬规范，可在 `prechecks.json` 中用 **3 种声明式安全原语**配置（服务内置 ReDoS 校验，绝不执行仓库脚本）：

| `kind` 类型 | 适用场景 | 关键字段 | `vllm-ascend` 现行示例 |
|---|---|---|---|
| `diff_added_regex` | 新增代码行命中禁用模式 | `file_globs`, `exclude_globs`, `pattern` | `L1#no-new-env-vars`（除 `envs.py` 外禁直接用 `os.environ`）；`L1#no-item-sync`（热点路径禁 `.item()`） |
| `file_touched` | 改动了高危敏感目录 | `file_globs`, `exclude_globs` | `L1#patch-justified`（改动 `vllm_ascend/patch/**` 必审上游移除计划） |
| `companion_path_missing` | 改了目录 A 却漏改伴随目录 B | `when_file_globs`, `require_any_glob`, `skip_if_domains` | `L2-exec#310p-parity`（改主 runner 未同步看 `_310p/`）；`L1#release-note`（改生产代码未附 `release_notes/fragments/`） |

### 4.4 怎么维护 Issue 分诊知识（`context/issue-triage.md`）

在 `<rules_dir>/context/issue-triage.md` 中直接用 Markdown 写清楚两件事即可：
1. **Bug 必备环境清单**（缺哪几项就应标记 `ai-review:needs-info`，如 Ascend 芯片型号、CANN/`torch_npu` 版本、最小复现命令与完整堆栈）；
2. **高频子系统归类边界**（哪些报错归 `impact:accuracy` / `impact:crash-hang` / `impact:oom-kv`，哪些属于上游或闭源驱动边界）。

### 4.5 规则质量治理（灰度上线 + 误报淘汰）
1. **新规则灰度**：新增规则建议先标 `[Default: NIT]` 跑 1 周观察，误报率 `< 15%` 后再升级为 `SHOULD-FIX` / `MUST-FIX`。
2. **误报淘汰**：Maintainer 遇到规则误报时直接回复 `/sieve wrong rule <RULE_ID> <原因>`；连续触发 `≥ 3` 次有效负反馈的规则将在看板标红，提示业务修订或下线。

---

## 五、Maintainer 日常协作与 `/sieve` 负反馈闭环

每条 `infra-sieve` 评论底部都附带极简提示：

> *Maintainers: react 👍 / 👀 / 👎, or reply `/sieve wrong <reason>` to log feedback.*

提供 **两种互补的零跳转反馈方式**，无需切仓库手动提单：

### 5.1 方式一：1 秒表情打分（用于统计整体准确率）
直接在 `infra-sieve` 评论左下角点表情：
- `👍`：**准确可用**（1.0 分——分流方向、标签与代码定位均可直接采纳）
- `👀`：**部分准确**（0.5 分——方向对，但标签或细节需微调）
- `👎`：**不准确 / 误报**（0.0 分——自动进入看板待复盘坏例队列）

### 5.2 方式二：3 秒 `/sieve` 斜杠命令（用于精准收集错因与改进建议）
当希望告诉研发“**具体错在哪里、应该怎么判**”时，直接在该 Issue/PR 评论区回复一行：

```text
# 1. 最简写法（一句话直说错因，自动等价记 1 票 👎）
/sieve wrong Not a duplicate of #412; this is a W8A8 quantization regression and should be P1 + impact:accuracy.

# 2. 部分准确 / 局部微调（自动等价记 1 票 👀）
/sieve partial Root cause is right, but priority should be P2 instead of P1.

# 3. 可选带分类短词（便于精准聚类归因）
/sieve wrong [decision|label|rule|evidence|missing] <原因说明>
```

**可选分类短词含义**：
- `decision`：分流/关单建议错（如误判 duplicate / needs-info）
- `label`：优先级或影响面/风险标签贴错、漏贴
- `rule`：PR 规则误报或漏报（如 `/sieve wrong rule L1#no-item-sync Here .item() runs only once at model init`）
- `evidence`：代码定位、行号或源码分析错误
- `missing`：漏掉了关键 Bug 或合入风险

**权限与零刷屏保证**：
- **仅限 Maintainer 触发**：服务端执行两段式鉴权（先过滤非协作者，再调 GitHub API 核验 `admin` / `maintain` / `write` 写权限）。**外部普通用户或 Bot 回复 `/sieve` 会被完全静默忽略**（零回复、零表情、零额度消耗）。
- **绝不刷屏原仓库**：受理时仅在 Maintainer 的这条评论上贴 `👀`，建单完成后贴 `🚀`，**绝不在目标仓新发多余回复**。
- **自动闭环到服务侧与看板**：后端自动抓取当时评审的模型名、Actions Run 与 AI 评论快照，在服务仓自动创建带 `infra-sieve:badcase` / `badcase:<verdict>` / `badcase:<category>` 标签的标准化 Badcase Issue（幂等防重）；看板每 4 小时自动同步并在 **Page 2「质量对齐与坏例闭环」** 与工单抽屉中置顶展示 Maintainer 原话。

> **实时转发接入（可选）**：若希望敲完 `/sieve` 后 10 秒内即刻贴 `🚀` 并建单，可将服务仓提供的 25 行模板 [`examples/target-repo-sieve-feedback.yml`](https://github.com/mock-vllm/ai-review-service/blob/main/examples/target-repo-sieve-feedback.yml) 放入目标仓 `.github/workflows/` 并配置 `INFRA_SIEVE_DISPATCH_TOKEN`；即使暂不放该转发文件，看板每 4 小时刷新时依然会自动采集所有 Maintainer 的 `/sieve` 评论。

---

## 六、新仓库上线 5 步清单与 30 秒熔断

### 接入 5 步
1. **确认配置包**：核对 `profile.json`、`labels.json`、`prechecks.json` 与 `.github/agent-review/` 规则目录。
2. **安装 GitHub App**：在目标仓安装 `infra-sieve` App（Phase 1 仅需只读权限；**主仓零 LLM 密钥、零 CI 改造**）。
3. **Phase 1 影子试跑（`dry_run=true`）**：主仓零写入，通过 [实时看板](https://mock-vllm.github.io/ai-review-dashboard/) 抽检准确率、证据核验率与耗时成本。
4. **Phase 2 灰度投影（≥ 2 周）**：开启评论与白名单打标（仍绝不自动关单），由 Maintainer 通过 `👍`/`👀`/`👎` 与 `/sieve wrong` 持续纠偏并迭代规则库。
5. **验收门禁放量**：当满足硬红线（误关单建议冲突 = `0`、安全违规 = `0`、证据核验保留率 `≥ 90%`、综合可用率 `≥ 80%`、人工改标率 `≤ 20%`）后正式全量运行。

### 30 秒三级紧急熔断
1. **单条豁免**：给对应 Issue/PR 打 `ai-review:skip` 标签。
2. **服务总开关**：服务仓将 `AI_REVIEW_ENABLED` 设为 `false`（或切回 `dry_run=true`）。
3. **社区侧硬切断**：仓库 Admin 在 GitHub App Installation 页点击 **Suspend**，所有访问即时失效。
