# 工作流标签全景手册（`infra-sieve` · vLLM-Ascend）

本文档完整梳理 **`infra-sieve`**（`infra-sieve[bot]`）在 `vllm-ascend` 场景下涉及的**全部标签**、它们的精确含义、自动打标规则、权限边界，以及评审评论卡片中的配套字段。

> **声明式配置说明**：以下所有标签定义、配色、描述、保护清单与路径风险映射均已抽离至社区配置文件 **`labels.json`**（优先读取目标仓 `origin/main` 下的 `.github/agent-review/labels.json`，兜底使用服务仓 `config/communities/vllm-ascend/labels.json`），运行时动态编译进 JSON Schema，新社区可直接按 [GUIDE.md](GUIDE.md) 自定义，无需改服务代码。

---

## 一、一图看懂：工作流里的 3 类标签与权限边界

```text
┌────────────────────────────────────────────────────────────────────────────┐
│ 1. Bot 自动管理的 4 组标签（Phase 2 自动创建/增删，不碰人工标签）              │
│    • 分流路由：ai-review:actionable / needs-info / likely-duplicate /      │
│               maintainer / out-of-scope                                    │
│    • 优先级：  P0 / P1 / P2 / P3                                            │
│    • Issue 影响面：impact:*（9 个，单条 Issue 最多 3 个）                    │
│    • PR 合入风险：merge-risk: 🚨 *（10 个，单个 PR 最多 3 个）                │
├────────────────────────────────────────────────────────────────────────────┤
│ 2. 人工控制 & 保护标签（人类维护，Bot 只读识别、绝不删除或绕过）               │
│    • 跳过控制：ai-review:skip                                               │
│    • 保护守卫：security / beta-blocker / release-blocker / maintainer /     │
│               status/blocked                                               │
├────────────────────────────────────────────────────────────────────────────┤
│ 3. 目标仓原有业务标签（vllm-ascend 社区维护，Bot 只读参考、绝不修改）          │
│    • bug / RFC / feature request / triaged / wait-feedback / deepseek ...  │
└────────────────────────────────────────────────────────────────────────────┘
```

**三条铁律**：
1. **标签 ≠ 写/关单权限**：Phase 2 仅发评论和同步白名单标签，**绝不自动关闭 Issue/PR**；即使评论里提出 `close` 建议，也只是给维护者的提案。
2. **人工标签零干扰**：Bot 重跑更新标签时，只会清理和更新自己管理的 4 个命名空间（`ai-review:*`、`P0`–`P3`、`impact:*`、`merge-risk:*`），**永远不会删除或覆盖人类打的业务标签**。
3. **安全硬守卫**：凡被识别为安全问题，强制路由到 `ai-review:maintainer`，绝不会被打上 `ai-review:actionable`。

---

## 二、Bot 自动管理的 4 组标签（已启用）

### 2.1 分流路由标签（`ai-review:*`，单选互斥）

这组标签回答维护者最关心的问题：**“这条 Issue 下一步该分流给谁、做什么？”**

| 标签 | 颜色 | 含义 | 触发条件（确定性投影规则） | 典型示例（`mock-vllm-ascend`） |
| --- | --- | --- | --- | --- |
| `ai-review:actionable` | 绿 `#0e8a16` | **可直接进入修复队列**。证据充分、根因明确、范围收敛的真实 Bug。 | `workCandidate == "queue_fix_pr"` 或 `autoImplementationCandidate == "strict_bug"`，或普通可确认 Bug 且 `keep_open`（且**非安全问题**）。 | `#1`（Batched decode 丢 block tables，定位到 `model_runner.py:31`） |
| `ai-review:needs-info` | 黄 `#fbca04` | **缺少关键复现/环境信息**，需要作者补充后再处理。 | `closeReason` 为 `stale_insufficient_info` / `incoherent`，或 `reproductionStatus == "unclear"`。 | `#2`（仅写 “does not work on Ascend”，缺 CANN/`torch_npu`/日志） |
| `ai-review:likely-duplicate` | 紫 `#5319e7` | **疑似重复或已被其他 Issue/PR 替代**。 | `closeReason == "duplicate_or_superseded"` 或 `rootCauseCluster.currentItemRelationship == "duplicate"`。 | `#3`（多序列 decode 返回错误 token，判定与 `#1` 同根因重复） |
| `ai-review:maintainer` | 橙红 `#d93f0b` | **需要维护者人工裁决或安全审查**。涉及产品方向、架构权衡、安全边界或需人工判断。 | `securityReview.status == "needs_attention"`、`itemCategory == "security"`、`maintainerDecision.required == true` 或 `workCandidate == "manual_review"`。 | `#4`（请求支持 MindIE 后端，需维护者定方向）；`#5`（`ASCEND_HOME_PATH` 安全绕过） |
| `ai-review:out-of-scope` | 灰 `#6c757d` | **超出本仓库职责范围或源码已证伪无法复现**。 | `closeReason` 为 `not_actionable_in_repo` 或 `cannot_reproduce`（且不需要维护者产品裁决）。 | 指向不存在文件、纯上游 vLLM 核心问题或外部部署环境问题 |

> **为什么 `#4`（Feature）评论里建议 `close (not_actionable_in_repo)`，但打的是 `ai-review:maintainer` 而不是 `ai-review:out-of-scope`？**  
> 因为按照确定性权限守卫规则，产品/范围类拒绝（`not_actionable_in_repo`、`unconfirmed_product_direction`、`unsponsored_feature_request`）**必须设置 `maintainerDecision.required: true`**，交由维护者拍板，不能由 Bot 越权定性。确定性投影层优先检查 `maintainerDecision.required == true`，因此优先打 `ai-review:maintainer` 提醒维护者介入。

---

### 2.2 优先级标签（`P0`–`P3`，单选互斥）

优先级衡量的是**对用户的整体影响与紧急程度**（独立于修复难易度）。当模型输出 `triagePriority: "none"` 时，**不打任何优先级标签**（例如信息完全缺失的 `#2`）。

| 标签 | 颜色 | 含义（`vllm-ascend` 口径） | 典型触发场景 |
| --- | --- | --- | --- |
| `P0` | 深红 `#b60205` | **紧急阻断** | 静默精度崩坏（广泛影响）、安全边界绕过、NPU/HCCL 死循环挂死、核心推理服务完全不可启动 |
| `P1` | 橙红 `#d93f0b` | **高优回归/主路径缺陷** | 已支持模型/默认路径严重精度下降（如 GSM8K 0/32）、多卡/P-D 分离/量化主流程失败 |
| `P2` | 黄 `#fbca04` | **常规问题** | 影响面受限的边界 Bug、中等性能/显存退化、局部功能异常 |
| `P3` | 绿 `#0e8a16` | **低优/改善类** | 文档完善、代码清理、体验打磨、探索性 Feature 请求 |

---

### 2.3 Issue 影响面标签（`impact:*`，仅用于 Issue，最多 3 个）

描述这条 Issue 影响的是 `vllm-ascend` 的哪类用户可见结果：

| 标签 | 颜色 | 含义 | `vllm-ascend` 常见例子 |
| --- | --- | --- | --- |
| `impact:accuracy` | 深红 `#b60205` | **输出精度/数值正确性异常** | 量化 `quant_bias` 丢失导致 GSM8K 0/32、NaN/Inf、RoPE/MLA/Attention 数值偏差、Batch Invariance 失败 |
| `impact:crash-hang` | 橙红 `#d93f0b` | **崩溃、挂死或启动失败** | `aclnn*` 算子报错（如 `EZ1008`、error `561`）、AICore 挂死、HCCL 超时、EngineCore 崩溃 |
| `impact:perf` | 黄 `#fbca04` | **性能退化** | 吞吐下降、TTFT/TPOT 升高、ACLGraph 捕获失效回退 eager、多机权重加载超时 |
| `impact:oom-kv` | 浅绿 `#c2e0c6` | **显存 OOM 或 KV Cache 异常** | NPU HBM OOM、KV Pool 块泄漏、`AscendStoreConnector` 异步加载阻塞调度准入 |
| `impact:model-support` | 蓝 `#1d76db` | **特定模型或投机推理支持问题** | DeepSeek / Qwen / GLM / Kimi 新架构适配缺陷、MTP / EAGLE / DFlash / DSpark 异常 |
| `impact:upstream-compat` | 紫 `#5319e7` | **与上游 vLLM 接口/版本兼容问题** | 上游 vLLM MRV2 接口变更、升级 vLLM 后适配器接口不匹配 |
| `impact:cann-compat` | 青 `#006b75` | **与 CANN / `torch_npu` / 芯片代际兼容问题** | CANN 9.x / `torch_npu` 版本变更、Ascend 910B / A3 / 950DT / 310P 特定硬件差异 |
| `impact:security` | 深红 `#b60205` | **安全边界、凭据或供应链风险** | 环境变量注入、路径穿越、权限绕过、敏感凭据泄漏 |
| `impact:other` | 淡紫 `#d4c5f9` | **其他维护者可见影响** | 确实有影响但不属于以上 8 类时兜底使用（Prompt 要求优先选具体标签） |

---

### 2.4 PR 合入风险标签（`merge-risk: 🚨 *`，仅用于 PR，最多 3 个）

专门提示维护者：**“即使 PR 的 CI 全绿，合入前仍必须重点人工把关的高风险面。”**

| 标签 | 含义 | 关注点 |
| --- | --- | --- |
| `merge-risk: 🚨 custom-op` | 改动昇腾自定义算子 / `aclnn` / Tiling / Triton | 需在对应芯片（A2/A3/950）跑真实算子 E2E 与精度回归 |
| `merge-risk: 🚨 aclgraph` | 改动 ACLGraph / 图捕获 / Padding / Replay 元数据 | 容易出现静态图静默数值错或首请求永久挂死 |
| `merge-risk: 🚨 distributed-pd` | 改动 TP/DP/PP/PCP/DCP/EP、HCCL 集合通信或 P/D KV 传输 | CPU UT 无法覆盖多卡通信死锁、跨机地址对齐问题 |
| `merge-risk: 🚨 quantization` | 改动 W8A8/W4A8/MXFP8/KV 量化 scale、bias 或权重加载 | 容易引发静默精度掉点，需 GSM8K/L2 精度验证 |
| `merge-risk: 🚨 upstream-compat` | 可能与上游 vLLM 接口或 MRV2 契约产生漂移 | 需核对上游版本兼容矩阵 |
| `merge-risk: 🚨 compatibility` | 可能破坏已有用户配置、默认值、接口或旧芯片兼容 | 需确认升级平滑性与兼容回退路径 |
| `merge-risk: 🚨 availability` | 可能导致 NPU 崩溃、挂死、OOM 或 EngineCore 阻塞 | 需检查异常恢复、资源释放与并发边界 |
| `merge-risk: 🚨 security-boundary` | 可能削弱沙箱、鉴权、凭据保护或供应链安全 | 需安全审查后方可合入 |
| `merge-risk: 🚨 automation` | 改动 CI workflow、测试框架、发布/构建脚本 | 可能破坏持续集成或自动化门禁 |
| `merge-risk: 🚨 other` | 以上未覆盖的其他显著合入风险 | 需在评论 `risks` 中明确说明具体风险 |

---

## 三、Bot 打标决策顺序（确定性投影规则）

代码位置：`ai-review-service/src/review/publish.ts` → `deriveAgentLabels()`。

对一条校验通过的 `AgentDecision`，Bot 按以下固定顺序映射标签（无随机性）：

1. **计算主分流标签（按优先级命中第一条，单选）**：
   1. `securityReview.status == "needs_attention"` 或 `itemCategory == "security"` 或 `maintainerDecision.required == true` 或 `workCandidate == "manual_review"` → **`ai-review:maintainer`**
   2. 否则，若 `closeReason == "duplicate_or_superseded"` 或 `rootCauseCluster.currentItemRelationship == "duplicate"` → **`ai-review:likely-duplicate`**
   3. 否则，若 `closeReason` 为 `stale_insufficient_info` / `incoherent` 或 `reproductionStatus == "unclear"` → **`ai-review:needs-info`**
   4. 否则，若 `closeReason` 为 `not_actionable_in_repo` / `cannot_reproduce` → **`ai-review:out-of-scope`**
   5. 否则，若 `workCandidate == "queue_fix_pr"` 或 `autoImplementationCandidate == "strict_bug"` 或（`itemCategory == "bug"` 且 `decision == "keep_open"`）→ **`ai-review:actionable`**
2. **安全硬守卫**：若为安全相关单，强制剔除 `ai-review:actionable`。
3. **叠加优先级**：`triagePriority ∈ {P0, P1, P2, P3}` 时叠加对应标签；为 `none` 时不打。
4. **叠加影响面 / 合入风险**：Issue 叠加 `impact:*`（最多 3 个）；PR 叠加 `merge-risk: 🚨 *`（最多 3 个）。
5. **差量同步**：仅对 Bot 管理的 4 个命名空间执行增删，保留所有人工标签。

---

## 四、人工控制与保护守卫标签（Bot 只读、不可修改）

| 标签 | 作用 | 说明 |
| --- | --- | --- |
| `ai-review:skip` | **跳过 AI Review** | 人工打上后，调度器/服务应直接跳过该 Issue/PR，不触发模型评审（在 `config/profiles/*.json` 的 `skip_labels` 中配置） |
| `security` | **Keep-open 保护标签** | Prompt 明确规定：带有保护标签的条目一律禁止建议自动关闭，哪怕已陈旧或疑似已修复 |
| `beta-blocker` | **Keep-open 保护标签** | 发布阻塞项，禁止自动关闭 |
| `release-blocker` | **Keep-open 保护标签** | 正式版本阻塞项，禁止自动关闭 |
| `maintainer` | **Keep-open 保护标签** | 维护者重点跟进项，禁止自动关闭 |
| `status/blocked` | **业务契约保护标签** | `handbook` 示例中定义的受保护状态（`protected: true, bot_mutable: false`） |

---

## 五、评论卡片里的配套字段速查（容易与标签混淆）

在每条 AI Review 评论顶部的表格里，除了标签本身，还会展示以下 5 个结构化字段：

### 5.1 `decision` 与 `closeReason`（处置建议与关闭理由）

- `decision` 只有两个值：`keep_open`（建议保留）和 `close`（建议关闭——**Phase 2 仅建议，不会自动关闭**）。
- 当 `decision == "keep_open"` 时，`closeReason` 必为 `none`；当 `decision == "close"` 时，`closeReason` 必为以下 15 个理由之一：

| `closeReason` | 适用对象 | 含义 |
| --- | --- | --- |
| `implemented_on_main` | Issue / PR | 当前 `main` 分支已经完整修复/实现（必须有源码/commit 证据） |
| `mostly_implemented_on_main` | PR | 超过 60 天的老 PR，核心改动已在 `main` 实现，剩余差异无实质价值 |
| `cannot_reproduce` | Issue | 按当前代码/测试已证实无法复现或所称代码路径从未存在 |
| `duplicate_or_superseded` | Issue / PR | 与仓库内另一条规范 Issue/PR 重复或已被其替代 |
| `not_actionable_in_repo` | Issue / PR | 归属不在本仓库（如纯上游 vLLM、闭源 CANN 驱动或外部环境问题） |
| `incoherent` | Issue / PR | 缺少最基本的可排查上下文（无版本/日志/复现/明确问题） |
| `stale_insufficient_info` | Issue | 超过 60 天且因长期缺复现信息无法在当前 `main` 验证 |
| `stale_version_bug` | Issue | 超过 120 天、绑定在过旧版本且相关代码已在 `main` 大幅变更的 Bug |
| `unsponsored_feature_request` | Issue | 超过 90 天且无维护者认领/无活跃讨论的 Feature 请求（仅建议） |
| `unconfirmed_product_direction` | PR | 质量达标但引入了未经维护者确认的新特性/配置面（仅建议） |
| `low_signal_unmergeable_pr` | PR | Diff 为死代码、无关改动或结构混乱，不具备合入价值 |
| `stalled_unproven_pr` | PR | 外部 PR 超过 14 天停滞且缺少有效验证证据 |
| `abandoned_pr` | PR | 外部 PR 超过 30 天无活动且处于草稿/冲突/CI 失败状态 |
| `obsolete_fix_pr` | PR | 超过 90 天的修复 PR，所有改动文件已在 `main` 被重写或删除 |
| `author_pr_budget_exceeded` | PR | 同一外部作者未合入 PR 超出配额且长期低质量停滞 |

### 5.2 `workCandidate`（工作流路由）

| 值 | 含义 |
| --- | --- |
| `queue_fix_pr` | 边界清晰、文件明确、可直接派发/由开发者提一个聚焦修复 PR |
| `manual_review` | 有价值但需要人工做优先级、产品方向、架构或安全判断 |
| `none` | 无需排期开发（如建议关闭、信息不足、已有 open PR 认领修复、或超大架构计划） |

### 5.3 `reproductionStatus`（复现评估状态）

| 值 | 含义 |
| --- | --- |
| `reproduced` | 已有明确的实机/实跑复现结果 |
| `source_reproducible` | 虽未在沙箱跑 Ascend NPU 实机，但**通过阅读当前源码已确认缺陷机制** |
| `not_reproduced` | 源码或复现路径证伪了所报告的问题 |
| `unclear` | 信息不足，无法判断是否可复现 |
| `not_applicable` | 非 Bug 类（如 Feature / RFC / 纯文档） |

### 5.4 `itemCategory`（条目大类）

`bug`（缺陷）· `regression`（回归）· `feature`（新功能）· `docs`（文档）· `cleanup`（清理）· `support`（使用支持）· `admin`（仓库管理）· `security`（安全）· `unclear`（不明确）。

### 5.5 PR 评审专属字段（原生融合 `.github/agent-review`）

针对 Pull Request，评论卡片除上述公共字段外，还会展示以下结构化审查维度：

| 字段 | 含义 | 说明 |
| --- | --- | --- |
| **补丁正确性**（`overallCorrectness`） | `patch is correct` / `patch is incorrect` | 基于本地源码树与跨文件调用链核验后的整体代码正确性判定 |
| **PR 综合评级**（`prRating`） | **Tier A / B / C / D**（拆分为 `Patch` 质量 + `Proof` 实测证明） | 区分“补丁代码本身质量高（如 Patch A）”与“缺少 NPU/CI 实测证明（如 Proof C）” |
| **命中 L2 规则域**（`matchedDomains`） | 如 `model-execution`、`triton`、`patch`、`speculative-decoding`、`ci`、`release-note` 等 | 由 `.github/agent-review/domains.yaml` 的路径 glob 确定性匹配生成 |
| **代码缺陷与规则发现**（`reviewFindings`） | `🔴 MUST-FIX` / `🟡 SHOULD-FIX` / `⚪ NIT` + 文件行号 + **规则 ID 直链** | 每条 `ruleId`（如 `general#state-lifecycle`、`L1#no-item-sync`、`L2-exec#310p-parity`）均受 Schema 枚举强约束，并附带指向仓内 `.github/agent-review/` 对应行的点击链接 |
| **确定性静态预检信号**（折叠区） | 如 `L1#no-new-env-vars`、`L1#no-item-sync`、`L1#patch-justified`、`L2-exec#310p-parity`、`L1#release-note` | 模型运行前由确定性脚本扫描 PR diff 自动触发，强制交由 Agent 核查并在评审中显式回应 |

---

## 六、`vllm-ascend` 目标仓原有人工业务标签（Bot 只读参考、绝不修改）

Bot 在阅读 Issue/PR 上下文时会参考以下仓库原生标签，但**不会对其进行任何增删**：

- **类型**：`bug`、`feature request`、`RFC`、`documentation`、`performance`、`ci/build`、`enhancement`、`question`、`duplicate`、`wontfix`、`invalid`
- **人工处理状态**：`triaged`、`wait-feedback`、`resolved`、`stale`、`help wanted`、`good first issue`
- **子系统与特性**：`core-features`、`advanced-features`、`architecture-features`、`kv-cache-pool`、`pd-disaggregation`、`mtp/speculative-decode`、`custom-op`、`aclgraph`、`quantization`、`long-seq`、`eplb`、`post-processing`、`rl`
- **模型与硬件**：`llm-model`、`multimodal-understanding`、`omni-model`、`audio-model`、`deepseek`、`deepseek-v4`、`glm5`、`qwen-3.5`、`qwen3.8-flash-next`、`kimi`、`kimi-k3`、`310p`

---

## 七、服务侧 `/sieve` 负反馈自动建单标签（仅存于服务仓，不污染目标仓）

当 Maintainer 在目标仓回复 `/sieve wrong [category] <reason>` 或 `/sieve partial [category] <reason>` 后，服务在自身仓库（`mock-vllm/ai-review-service`）自动创建标准化 Badcase Issue 并自动附加以下标签，供周度规则库迭代与看板聚类：

| 标签 | 含义 |
| --- | --- |
| `infra-sieve:badcase` | 标识该单由 Maintainer `/sieve` 负反馈自动生成 |
| `badcase:wrong` / `badcase:partial` | 负反馈严重度（完全不准确 vs 部分准确/需微调） |
| `badcase:decision` / `badcase:label` / `badcase:rule` / `badcase:evidence` / `badcase:missing` / `badcase:general` | 错因归类（分流错 / 标签错 / PR 规则误报 / 源码证据错 / 漏报 / 通用） |

---

## 八、常见问题（FAQ）

1. **人工改了 Bot 打的 `P1` 或 `ai-review:*` 标签，下次重跑会被改回去吗？**  
   会。Bot 管理的标签组（由 `labels.json` 的 `managed_prefixes` 与标签目录声明）在重跑时会按最新评审结果差量同步。如果希望人工定论不被后续重跑覆盖，给该条目加上 `ai-review:skip` 即可。
2. **为什么仓库里同时存在 `bug` 和 `ai-review:actionable` / `impact:accuracy`？**  
   职责不同：`bug` 是社区作者或维护者打的**问题类型**；`ai-review:*` 是 AI 给出的**分流建议**（可直接修 / 缺信息 / 重复 / 找维护者）；`impact:*` 是**业务影响维度**（精度 / 崩溃 / 性能 / 显存）。三者正交，互不覆盖。
3. **怎么调整或裁剪这套标签？**  
   无需改动服务代码或手改 JSON Schema：直接修改社区 `labels.json`（放在目标仓 `<rules_dir>/labels.json` 或服务仓 `config/communities/<community>/labels.json`）中的 `verdict_labels`、`priority_labels`、`impact_labels`、`merge_risk_labels`、`protected_labels` 与 `deterministic_merge_risks`，合并到 `main` 后运行时自动编译生效。
