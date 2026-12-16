# `infra-sieve`（vLLM-Ascend）智能分诊与代码预审：当前进展与社区接入指南

> **适用场景**：`vllm-project/vllm-ascend` 社区周会汇报 / Maintainer 准入评估 / 仓库接入实操  
> **业务配置与规则接入实操指南**：请直接查阅 **[docs/GUIDE.md](GUIDE.md)**（涵盖 4 份声明式配置、标签速查、规则接入与 `/sieve` 负反馈闭环）  
> **在线实时看板**：**[https://mock-vllm.github.io/ai-review-dashboard/](https://mock-vllm.github.io/ai-review-dashboard/)**  
> - [视图 1 · 社区分诊工作台（Maintainer 视角）](https://mock-vllm.github.io/ai-review-dashboard/#maintainer)  
> - [视图 2 · 质量对齐与坏例闭环（模型调优视角）](https://mock-vllm.github.io/ai-review-dashboard/#quality)  
> - [视图 3 · 工程效能与成本剖析（系统运维视角）](https://mock-vllm.github.io/ai-review-dashboard/#engineering)  
> - [视图 4 · 阶段准入门禁与社区 ROI（准入治理视角）](https://mock-vllm.github.io/ai-review-dashboard/#governance)

---

## 一页摘要（TL;DR）

我们为 **`vllm-ascend`** 构建了一套基于**多轮只读源码取证 + 确定性校验守卫**的 AI Review 服务，并**原生融合了社区现有的 `.github/agent-review/`（RFC `#21451`）规则体系**。目标是在新 Issue / PR 流入后，自动完成**本地代码检出定位、重复单与关联 RFC 聚类、缺失复现环境识别、L0/L1/L2 规则合规预审、合入风险提示与模块责任人路由**，把核心 Maintainer 从高频重复的“催要环境信息、翻历史单查重、跨目录定位代码行”中解放出来。

为了确保对上游主仓绝对安全可控，本方案从架构层强制执行 **三条铁律**：

1. **绝不越权处置**：AI **永不自动关闭**任何 Issue 或 PR，**永不自动合入**代码，**永不删除或覆盖**任何人工打上的标签；所有结论仅作为带源码行号依据的结构化辅助建议。
2. **零幻觉确定性核验**：模型产出的每一条文件路径、代码行号、Commit SHA、责任人 `git blame` 记录与 `ruleId`，必须在本地只读检出树与编译规则库上通过确定性代码逐项核验；未通过核验的证据自动剥离，缺乏核验证据支撑的关单建议强制降级为 `keep_open`。
3. **零侵入目标仓基础设施**：计算工作流、沙箱环境与大模型凭据（`LLM_BASE_URL`、`LLM_API_KEY`）完全托管在独立服务仓的 Actions Secrets 中，**`vllm-ascend` 主仓无需配置任何密钥、无需改动任何 CI Workflow**，支持三阶段渐进开启与 30 秒一键熔断。

---

## 一、为什么 `vllm-ascend` 需要智能分诊？（基于近 90 天 722 单真实数据）

我们对 `vllm-project/vllm-ascend` 在 `2026-09-13 ~ 2026-12-13` 期间已关闭的 **722 条真实 Issue** 进行了全量结构化归因分析，发现了四个直接拖慢社区研发周转的痛点：

| 社区真实痛点维度 | 近 90 天统计实测 (`N = 722`) | 对 Maintainer 造成的实际负担 | AI Review 对应的减负机制 |
|---|---|---|---|
| **1. 高流量与长结单周期** | 月均关闭 **241 单/月**（11 月版本高峰 **361 单/月**）；全仓中位结单周期 **15.0 天** | 新单涌入速度快，人工首轮分诊与路由排期积压明显 | 新单进入后自动完成全仓源码行级初筛诊断、优先级与模块影响面标签 |
| **2. 缺失昇腾硬件/CANN 环境导致耗时翻倍** | **47.1% (`340/722`)** 的工单未注明昇腾芯片代际；这类工单中位结单耗时高达 **26.1 天**（注明 Ascend A3/910C 的工单仅 **12.0 天**） | Maintainer 被迫反复留言追问芯片型号（910B/A3/950）、CANN / `torch_npu` 版本与报错栈 | 首响自动识别复现要素缺失并标记 `ai-review:needs-info`，前置引导用户补齐环境信息 |
| **3. 超过四成工单最终并非通过代码 PR 解决** | **42.2% (`305/722`)** 无关联修复 PR（含提单人自查关闭 `27.0%`、缺信息超时 Stale `7.3%`［均来回 4.5 条评论］、非本仓范围 `6.5%`、重复单 `1.4%`） | 大量核心研发精力消耗在查重、解释能力边界与跟进无法复现的陈旧报障上 | 自动检索全仓历史 Issue / Open PR / RFC，识别重复单（`likely-duplicate`）、主干已修复（附 `fixedSha`）与超范围诉求 |
| **4. 复杂子系统跨层定位门槛高** | 新模型适配中位结单 **28.1 天**、投机采样（MTP/Eagle）**25.2 天**、量化精度（W8A8/MLA）**21.4 天**、ACLGraph **21.2 天**（均 4.2 条讨论） | 涉及 Python 调度层、Custom Op、`aclnn` 算子与 HCCL 通信交叉，新人难以判断该 `@` 哪位模块 Owner | 在只读沙箱内检索完整 5,751 文件代码树与提交历史，输出核验过的文件行号证据、根因簇与 `CODEOWNERS` / `likelyOwners` 推荐跟进人 |

---

## 二、当前工作进展与实测效果

### 2.1 已完成的工程建设、安全加固与社区规则融合

1. **`vllm-ascend` 领域体系深度适配**：
   - 构建结构化输出契约 `decision.schema.json` 与昇腾专项分诊提示词，完整对齐昇腾业务域（精度 `impact:accuracy`、算子/通信崩溃 `impact:crash-hang`、显存与 KV 池 `impact:oom-kv`、CANN 兼容 `impact:cann-compat`、上游 vLLM/MRV2 兼容 `impact:upstream-compat`、ACLGraph / 分布式 PD / 自定义算子等合入风险标签）。
2. **原生融合社区 `.github/agent-review/`（RFC `#21451`）PR 规则库（不另起炉灶）**：
   - 自动从受信任基线分支（`origin/main`）编译社区现存的 `domains.yaml`（10 个 L2 规则域）、`context/architecture.md`、`prompts/common_rules.md` 与全部 `L0/L1/L2` checklist / lessons；
   - **动态 Schema 强枚举约束**：将解析出的合法 `ruleId` 与 `matchedDomains` 动态注入 `--json-schema`，防止模型编造不存在的规则号，并在评论中生成指向 `.github/agent-review/...#Lxx` 的精确点击链接；
   - **5 项前置确定性静态预检**：在 LLM 运行前扫描 PR diff 自动触发 `L1#no-new-env-vars`、`L1#no-item-sync`、`L1#patch-justified`、`L2-exec#310p-parity`、`L1#release-note`，强制交由 Agent 核查并逐项回应。
3. **零信任沙箱、配置化架构与 `/sieve` 负反馈闭环（132 项单测全部通过）**：
   - **密钥物理隔离**：通过本地回环鉴权代理转发模型请求，Agent 子进程运行在严格白名单环境变量与只读工作区中，物理剥离 `APP_PRIVATE_KEY`、`LLM_BASE_URL` 与 `LLM_API_KEY`；
   - **目标仓限定只读 `gh` 垫片**：拦截一切写操作、GraphQL 变更及跨仓库路径逃逸；
   - **读写 Token 分离与按需刷新**：探索与核验阶段仅持有只读 Token；仅当确定性校验通过且处于 Phase 2 发布模式时，才重新签发窄作用域发布 Token（Issue 仅需 `issues:write`，PR 需 `issues:write + pull_requests:write`）更新单条带标记评论与白名单标签；
   - **社区全声明式配置 + 默认英文**：标签词典、路径风险、静态预检、领域知识均已抽离为 4 份声明式配置（可零代码复用至 PyTorch 等其他社区），评论模板与模型输出默认全英文（支持 `en`/`zh` 配置切换）；
   - **Maintainer `/sieve` 零刷屏负反馈闭环**：支持 Maintainer 直接在评论区回复 `/sieve wrong [category] <reason>` / `/sieve partial ...`，经两段式仓库写权限鉴权后贴 `👀`→`🚀` 确认，并在服务仓自动建标准化 Badcase 单回灌看板；
   - **安全单专项保护**：凡识别为安全漏洞披露（`itemCategory = security` 或 `securityReview.status = needs_attention`），硬编码禁止打 `ai-review:actionable` 标签、禁止进入自动修复候选池，直接路由至 `ai-review:maintainer`。
4. **大规模真实代码库验证环境 + Corporate Clean 四视图实时看板上线**：
   - 已将完整的 `vllm-project/vllm-ascend` 主干代码库（5,751 文件 + 完整历史 + `.github/CODEOWNERS` + `.github/agent-review/`）及最新 **200 个真实 Open Issue + 200 个真实 Open PR** 镜像同步至验证仓 [mock-vllm/mock-vllm-ascend](https://github.com/mock-vllm/mock-vllm-ascend)，并已完成 **263 条全量实测发布（192 Issue + 71 PR，全量英文模板）**；
   - 已建立每 4 小时自动刷新的 Corporate Clean 风格公开看板（[mock-vllm.github.io/ai-review-dashboard](https://mock-vllm.github.io/ai-review-dashboard/)），按 **Maintainer 分诊工作台**、**质量对齐与坏例闭环**、**工程效能与成本剖析**、**阶段准入门禁与 ROI** 四个角色视角独立呈现，并打通 **Emoji Reaction（👍/👀/👎）+ `/sieve` 命令** 统一准确率计分卡。

### 2.2 真实代码库实测典型案例（Issue + PR 端到端已发布）

目前已在全量真实代码库上累计完成 **263 条真实样本**评审与英文评论发布（**192 条真实 Open Issue + 71 条真实 Open PR**，单条执行 100% 通过）。以下为代表性案例：

#### A. 真实 Open PR 预审案例（原生融合 `.github/agent-review` 规则）

| PR | 命中 L2 规则域 | 确定性预检 / 风险标签 | 核心评审表现与直链 |
|---|---|---|---|
| **[PR #375](https://github.com/mock-vllm/mock-vllm-ascend/pull/375#issuecomment-7687767182)**<br>`Align Ascend pipeline communication with PPTransport` | `ci`, `model-execution` | `merge-risk: 🚨 distributed-pd`, `🚨 availability` | 判定 `patch is incorrect`（**Tier D**）：精准检出跨文件生命周期缺陷——`HcclTransport.send` 迁移句柄至 `self.send_work` 后，遗漏了 `HcclSleepWakeupManager.sleep()`（`sleep_mem_optimized.py:289-291`）仍在等待已移除的 `worker._pp_send_work`，并准确关联社区规则 [`general#state-lifecycle`](https://github.com/mock-vllm/mock-vllm-ascend/blob/main/.github/agent-review/L0/general.md#L20) |
| **[PR #383](https://github.com/mock-vllm/mock-vllm-ascend/pull/383#issuecomment-7687599992)**<br>`Pass the CPU group timeout to Ascend process groups` | `model-tutorial`, `release-note`, `ci`, `patch` | 2 项 `L1#patch-justified` + `merge-risk: 🚨 upstream-compat` | 精准识别与已有开放 PR `#327` 修改完全重复（`ai-review:likely-duplicate`），给出 `close (duplicate_or_superseded)` 提案并提示可保留迁出的文档说明与 A2 实测记录 |
| **[PR #363](https://github.com/mock-vllm/mock-vllm-ascend/pull/363#issuecomment-7687649572)**<br>`Fix positional arg misalignment in minimax_qknorm_rope_cache` | `triton` | 1 项 `L1#release-note` + `merge-risk: 🚨 custom-op` | 判定 `patch is correct`（Patch `A` · Proof `C`），准确核验位置参数错位触发 `TypeError` 根因，并显式回应静态预检 `L1#release-note`（确认属未发布回归修复可豁免） |

#### B. 真实 Open Issue 分诊案例

| 工单 | 场景类型 | AI 核心研判结论与代码级取证效果 | 派生标签 / 实际动作 |
|---|---|---|---|
| **Issue #71** | DeepSeek-V3.1 W8A8 MLA PrologV3 精度归零 | 定位 8×Ascend 950DT 下 `Q-A/KV-A quant_bias` 未生效导致 GSM8K 0/32 静默精度损失，核实主干修复尚未合入 | `ai-review:actionable` `P1` `impact:accuracy` `impact:model-support` |
| **Issue #60** | Ascend A5 上 MoE LoRA + EP 的 ACLGraph 捕获失败 | 自动检索并关联仓内既有开放 LoRA RFC `#123`（Item B7 `AlltoAllV` 待办项），并匹配 `CODEOWNERS` 模块负责人 | `keep_open` + `P2` + 根因簇关联 `#123` |
| **Issue #1 / #3** | 批量解码输出乱码 & 多序列重复报障 | `#1` 精准定位 `prepare_inputs()` 截断缺陷并标记 `queue_fix_pr`；`#3` 自动聚为同根因重复单建议关联清理 | `#1`: `ai-review:actionable` `P1`；`#3`: `ai-review:likely-duplicate` |
| **Issue #2** | 极短缺信息报障（无芯片/CANN/日志） | 识别缺失复现要素，前置生成补齐清单避免 Maintainer 反复追问 | `ai-review:needs-info` |
| **Issue #5** | `ASCEND_HOME_PATH` 版本校验绕过（安全披露） | 触发安全边界硬守卫：**拦截 `actionable` 标签**，转交人工私密核查 | `ai-review:maintainer` `P2` `impact:security` |

### 2.3 当前服务实测质量与工程基线（来自实时看板）

- **累计评审与发布规模**：**263 条真实样本**已发布全英文评论与标签（**192 Open Issue + 71 Open PR**，另有历史 26 条试跑样本；总计 289 条仓内 AI 评论均已统一为英文模板）
- **证据确定性核验保留率**：**`94.7%` (`177/187`)**（修复只读命令管道白名单与上游仓别名后，较早期 81.3% 大幅跃升）
- **Prompt Cache 命中率**：**`94.8%`**
- **安全与边界违规数**：**`0`**（零自动关单、零误删人工标签、零关单降级、零人工改标冲突）
- **全量 5,751 文件仓端到端耗时与成本**：
  - Runner 初始化仅 **`32s`**；深度源码多轮探索与跨单查重中位耗时 **`~14.6 分钟`**（平均 `45.9` 轮工具调用，覆盖全仓 `rg`/`git blame`/历史关联检索）；
  - 名义账面成本中位 `\$1.57 / 单`（CLI 按 Sonnet 标价估算，实际 DeepSeek-V4.1-Flash 网关折算成本更低）；
  - *下一步效率优化*：并发建议控制在 `<= 4` 路避免网关长尾排队超时；后续为极短缺信息单增加前置快筛通道、精简 Issue 输出字段，预计可将单均耗时压降至 `5 分钟内`、单均成本再降 50%+。

### 2.4 业务 Maintainer 如何参与抽检与准确率打分（30 秒上手）

无需填写额外表单，Maintainer 浏览 [mock-vllm-ascend](https://github.com/mock-vllm/mock-vllm-ascend) 上任意一条已发布的 AI 评论后，只需**直接在 Bot 评论左下角点击 GitHub Emoji Reaction**：

- **`👍`**（准确、证据扎实、可直接采纳）→ 计 **`1.0` 分**
- **`👀` 或 `😕`**（方向对但细节/优先级/标签需微调）→ 计 **`0.5` 分**
- **`👎`**（误报、结论错误或证据无效）→ 计 **`0.0` 分**，自动进入看板 Badcase 闭环列表

看板每 4 小时自动同步所有 Reaction，在 **视图 2（质量对齐）** 实时输出 **Maintainer 认可准确率**。

---

## 三、工作流架构、权责边界与标签体系

### 3.1 端到端安全执行流水线

```mermaid
flowchart LR
    A["新 Issue / PR 触发"] --> B["签发目标仓只读 Token"]
    B --> C["检出源码 + 编译受信任 main 的 .github/agent-review + 拉取 CODEOWNERS"]
    C --> D["确定性静态预检 + 隔离沙箱多轮只读代码探索 (动态 ruleId 强枚举)"]
    D --> E["确定性护栏核验 (文件路径/行号/SHA/ruleId/安全单策略)"]
    E -->|"Phase 1: 影子试跑"| F["仅上传 Artifact 并同步至外部看板 (主仓零写入)"]
    E -->|"Phase 2: 辅助模式"| G["按需签发窄权限发布 Token (不具备合入或改代码权限)"]
    G --> H["原地更新单条结构化评论 + 同步白名单标签 (绝不自动关单)"]
```

### 3.2 社区 Maintainer 与 AI 服务权责边界

| 决策项 | 谁拥有最终决定权 | 强约束规则 |
|---|---|---|
| **关单 / 合入 / 拒绝 PR** | **100% 归社区 Maintainer** | 服务代码无任何 `state: closed` 或 `merge` 调用路径 |
| **社区原生标签（如 `bug`、`RFC`、`310p`）** | **100% 归社区 Maintainer** | Bot 仅维护受控前缀白名单标签，绝不增删任何人工原生标签 |
| **单工单免评豁免** | **归社区 Maintainer** | 任意工单打上 `ai-review:skip`，服务立即跳过不予置评 |
| **评论刷新幂等性** | **服务确定性保证** | 同一工单重跑只会原地更新带 `<!-- ai-review:... -->` 隐藏标记的唯一评论，绝不刷屏盖楼 |
| **安全敏感单保护** | **服务硬编码护栏** | 自动屏蔽 `actionable`，禁止公开自动生成修复补丁 |

### 3.3 核心标签速查（完整规范见 [`08-workflow-labels.md`](./08-workflow-labels.md)）

- **分诊路由标签（互斥，每次至多 1 个）**：
  - `ai-review:actionable`：复现或源码路径明确的有效技术问题，可直接排期修复；
  - `ai-review:needs-info`：缺少芯片代际、CANN/驱动版本、启动参数或报错栈，待提单人补充；
  - `ai-review:likely-duplicate`：与既有开放工单同根因重复，或已被主干特定 Commit 修复，待 Maintainer 核实关单；
  - `ai-review:maintainer`：涉及架构/范围拍板、RFC、安全上报或需人工核查的高风险 PR，需核心 Maintainer 裁决；
  - `ai-review:out-of-scope`：明确不属于 `vllm-ascend` 仓库职责的问题。
- **严重度与影响面标签（辅助检索与排期）**：
  - 优先级：`P0`（紧急阻断/静默精度错误） / `P1`（高优回归或核心模型不可用） / `P2`（常规缺陷） / `P3`（低风险清理或文档）；
  - Issue 影响面：`impact:accuracy`、`impact:crash-hang`、`impact:perf`、`impact:oom-kv`、`impact:model-support`、`impact:upstream-compat`、`impact:cann-compat`、`impact:security`；
  - PR 合入风险提示：`merge-risk: 🚨 custom-op`、`aclgraph`、`distributed-pd`、`quantization`、`upstream-compat`、`compatibility`、`availability`、`automation` 等（提醒绿色 CI 未必覆盖的硬件/多卡边界）。

---

## 四、`vllm-project/vllm-ascend` 社区接入教程（分步实操）

我们建议采用 **“先零打扰影子试跑 → 抽检达标后开评论辅标 → 长期稳定后再议扩展”** 的三阶段方式接入。社区侧仅需完成以下 **5 个轻量步骤（全程约 15 分钟）**：

### 推荐演进节奏

| 阶段 | 对主仓的影响 | 晋级下一阶段的硬门禁 |
|---|---|---|
| **Phase 1：影子试跑（推荐首周立即开启）** | **主仓零评论、零打标、零打扰**；预审结果仅展示在外部实时看板供 Maintainer 抽检 | 跑满 `>= 20` 单真实新开工单；安全违规 = `0`；Maintainer 抽检认可度达标 |
| **Phase 2：诊断评论 + 白名单辅标** | 新单生成 1 条结构化代码取证评论并同步 `ai-review:*` 白名单标签（支持 `Issue` 与 `PR` 独立开关） | 稳定发布 `>= 30` 单；人工改标率 `<= 20%`；误关单建议冲突 = `0`；7d 成功率 `>= 95%` |
| **Phase 3：受控分流与模板催补（远期可选）** | 对高置信度缺环境单自动附带昇腾环境采集模板追问，并按模块推荐 Owner | 由社区 TC 专项评审拍板后按需启用 |

---

### Step 1：确认社区业务配置档（`config/profiles/vllm-ascend.json`）

社区 Maintainer 只需确认审查范围与标签映射策略，服务侧提交如下 Profile 配置：

```json
{
  "repo": "vllm-project/vllm-ascend",
  "kinds": ["issue", "pr"],
  "skip_labels": ["ai-review:skip", "security", "do-not-triage"],
  "search_terms": [
    "CANN",
    "torch_npu",
    "aclnn",
    "ACLGraph",
    "HCCL",
    "W8A8",
    "MLA",
    "prepare_inputs",
    "AscendStoreConnector"
  ],
  "relevant_paths": ["vllm_ascend/", "csrc/", "tests/", "docs/"],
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

> **提示**：首期也可先设 `"kinds": ["issue"]` 仅聚焦新开 Issue 分诊，或直接启用 `["issue", "pr"]` 同步复用仓内 `.github/agent-review/` 的 PR 规则库。

---

### Step 2：自动复用社区知识与模块联络人（零重复维护）

服务默认自动读取并融合主仓已有的两份资产：
1. **`.github/CODEOWNERS`**：用于模块责任人路由；
2. **`.github/agent-review/`**：自动从主干 `main` 编译 `domains.yaml`、`context/architecture.md`、`prompts/common_rules.md` 与全部 `L0/L1/L2` 规则。

若社区希望进一步补充跨目录模块默认联络人，可在服务知识库目录 `config/knowledge/vllm-ascend/MODULES.md` 提供简表：

```markdown
# vllm-ascend 子系统目录与默认联络人

- **量化与数值精度 (W8A8 / W8A16 / MXFP8)**：`vllm_ascend/quantization/` → 推荐路由：`@<quant-maintainer>`
- **ACLGraph 图捕获与编译**：`vllm_ascend/compilation/`、`vllm_ascend/worker/` → 推荐路由：`@<graph-maintainer>`
- **分布式并行与 PD 分离 (HCCL / Mooncake / KV Transfer)**：`vllm_ascend/distributed/` → 推荐路由：`@<dist-maintainer>`
- **自定义算子与 C++ / Triton Kernel**：`csrc/`、`vllm_ascend/ops/` → 推荐路由：`@<kernel-maintainer>`
- **310P 硬件专项适配**：`vllm_ascend/_310p/` → 推荐路由：`@<310p-maintainer>`
```

---

### Step 3：安装 GitHub App（按阶段最小权限授权）

由 `vllm-project` 组织管理员或仓库 Admin 将 AI Review GitHub App 安装至 `vllm-project/vllm-ascend`：

- **Phase 1（影子试跑）仅需勾选只读权限**：
  - `Contents`: **Read-only**（检出源码核验文件行号与 Commit SHA）
  - `Issues`: **Read-only**（读取问题正文、评论与既有标签）
  - `Pull requests`: **Read-only**（读取 PR Diff 与关联提交）
  - `Checks` & `Commit statuses`: **Read-only**（读取 PR CI 状态）
- **晋级 Phase 2（开启回写）时再批准写权限**：
  - `Issues`: 升级为 **Read and write**（Issue 评论与白名单标签同步）；
  - `Pull requests`: 若启用 PR 评论与合入风险打标，同步升级为 **Read and write**（仅用于发表 PR 评论与白名单标签，App 仍**不具备** `Contents: write` 改代码权限，也绝不执行合入/关单）。

---

### Step 4：（晋级 Phase 2 前）白名单标签初始化

服务在 Phase 2 首次应用白名单标签时会自动按目录配色创建缺失标签；如需提前初始化，仓库管理员也可运行以下脚本：

```bash
REPO="vllm-project/vllm-ascend"

# 1. 免评控制开关与 5 个分诊路由标签
gh label create "ai-review:skip"             --color "6E7781" --description "Skip automated AI review on this item" --repo "$REPO" --force
gh label create "ai-review:actionable"       --color "1D76DB" --description "Verified actionable defect with code evidence" --repo "$REPO" --force
gh label create "ai-review:needs-info"       --color "D93F0B" --description "Missing Ascend chip, CANN version, or repro logs" --repo "$REPO" --force
gh label create "ai-review:likely-duplicate" --color "FBCA04" --description "Likely duplicate or already fixed on main" --repo "$REPO" --force
gh label create "ai-review:maintainer"       --color "5319E7" --description "Needs maintainer scope/architecture/security review" --repo "$REPO" --force
gh label create "ai-review:out-of-scope"     --color "BFDadc" --description "Outside vllm-ascend repository scope" --repo "$REPO" --force

# 2. 优先级与核心影响面标签
for p in "P0:B60205" "P1:D93F0B" "P2:FBCA04" "P3:0E8A16"; do
  gh label create "${p%%:*}" --color "${p##*:}" --repo "$REPO" --force
done

for imp in accuracy crash-hang perf oom-kv model-support upstream-compat cann-compat security other; do
  gh label create "impact:${imp}" --color "C5DEF5" --description "Subsystem impact area (${imp})" --repo "$REPO" --force
done
```

---

### Step 5：开启触发与三级紧急熔断（Kill Switch）

- **触发方式（主仓零密钥、零 Workflow 改动）**：
  - **托管调度**：由独立服务仓定时轮询或通过 GitHub App Webhook 自动触发 `review.yml`；主仓无需添加任何 `.github/workflows/` 文件，模型网关地址（`LLM_BASE_URL`）与密钥（`LLM_API_KEY`）全部托管在服务仓 Actions Secrets 中。
  - **按需点名重跑**：
    ```bash
    # Phase 1 影子试跑（dry_run=true，不写主仓）
    gh workflow run review.yml --repo <service-org>/ai-review-service \
      -f target_repo=vllm-project/vllm-ascend -f item_number=<单号> -f kind=auto -f dry_run=true

    # Phase 2 正式回写评论与白名单标签
    gh workflow run review.yml --repo <service-org>/ai-review-service \
      -f target_repo=vllm-project/vllm-ascend -f item_number=<单号> -f kind=auto -f dry_run=false -f publish=true
    ```
- **三级紧急止血开关（任何异常 30 秒内立即停机）**：
  1. **单工单豁免**：Maintainer 在任意 Issue/PR 打上 `ai-review:skip` 标签，Bot 立即停止一切后续更新；
  2. **服务侧降级/停机**：将服务仓变量 `AI_REVIEW_ENABLED` 设为 `false`（或强制切回 `dry_run=true`），所有执行队列立即停止回写；
  3. **社区侧硬切断**：`vllm-project` 管理员在 GitHub App Installation 页面点击 **Suspend（挂起）**，所有 API 令牌即时失效，无需等待服务侧配合。

---

## 五、社区例会建议拍板的 4 个问题

为了高效推进试点，建议围绕以下 4 项达成共识：

1. **启动 Phase 1 影子试跑**：是否同意本周先以 **只读权限（`dry_run=true`）** 接入 `vllm-project/vllm-ascend` 的新开 Issue / PR，在主仓零打扰的前提下跑满 20~30 单并同步至实时看板？
2. **与社区 `.github/agent-review` 的协同方式**：PR 预审已原生编译复用仓内 `.github/agent-review/` 规则库，社区是否希望优先用本服务覆盖 Issue 分诊 + PR 合并风险/查重，与现有 `/ai-review` 互补？
3. **标签命名空间选择**：晋级 Phase 2 时，社区倾向于保留独立的 `ai-review:*` / `impact:*` / `merge-risk: 🚨 *` 命名空间（与人工标签完全隔离），还是部分映射到社区现有原生标签？
4. **首周抽检仲裁人**：确定 2~3 位值班 Maintainer 在镜像仓现有 29 条已发布样本或首批主仓影子试跑结果上通过 `👍` / `😕` / `👎` 完成抽检打分，达标后解锁 Phase 2。
