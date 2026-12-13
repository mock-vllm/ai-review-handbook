# vLLM-Ascend AI Review 智能分诊与代码预审：当前进展与社区接入指南

> **适用场景**：`vllm-project/vllm-ascend` 社区周会汇报 / Maintainer 准入评估 / 仓库接入实操手册  
> **在线实时看板**：**[https://mock-vllm.github.io/ai-review-dashboard/](https://mock-vllm.github.io/ai-review-dashboard/)**  
> - [视图 1 · 社区分诊工作台（Maintainer 视角）](https://mock-vllm.github.io/ai-review-dashboard/#maintainer)  
> - [视图 2 · 质量对齐与坏例闭环（模型调优视角）](https://mock-vllm.github.io/ai-review-dashboard/#quality)  
> - [视图 3 · 工程效能与成本剖析（系统运维视角）](https://mock-vllm.github.io/ai-review-dashboard/#engineering)  
> - [视图 4 · 阶段准入门禁与社区 ROI（准入治理视角）](https://mock-vllm.github.io/ai-review-dashboard/#governance)

---

## 一页摘要（TL;DR）

我们将开源社区大规模验证过的 **ClawSweeper** 多轮源码取证架构移植并适配到了 **`vllm-ascend`** 技术栈，目标是在新 Issue / PR 流入的 **5 分钟内**，自动完成**本地代码检出定位、重复单与关联 RFC 聚类、缺失复现环境识别、合入风险提示与模块责任人路由**，把核心 Maintainer 从高频重复的“催要环境信息、翻历史单查重、跨目录定位代码行”中解放出来。

为了确保对上游主仓绝对安全可控，本方案从架构层强制执行 **三条铁律**：

1. **绝不越权处置**：AI **永不自动关闭**任何 Issue 或 PR，**永不自动合入**代码，**永不删除或覆盖**任何人工打上的标签；所有结论仅作为带源码行号依据的结构化辅助建议。
2. **零幻觉确定性核验**：模型产出的每一条文件路径、代码行号、Commit SHA、责任人 `git blame` 记录，必须在本地只读检出树上通过确定性代码逐项核验；未通过核验的证据自动剥离，缺乏核验证据支撑的关单建议强制降级为 `keep_open`。
3. **零侵入目标仓基础设施**：计算工作流、沙箱环境与大模型密钥完全托管在独立服务仓，**`vllm-ascend` 主仓无需配置任何 LLM API Key**，支持三阶段渐进开启与 30 秒一键熔断。

---

## 一、为什么 `vllm-ascend` 需要智能分诊？（基于近 90 天 722 单真实数据）

我们对 `vllm-project/vllm-ascend` 在 `2026-09-13 ~ 2026-12-13` 期间已关闭的 **722 条真实 Issue** 进行了全量结构化归因分析，发现了三个直接拖慢社区研发周转的痛点：

| 社区真实痛点维度 | 近 90 天统计实测 (`N = 722`) | 对 Maintainer 造成的实际负担 | AI Review 对应的减负机制 |
|---|---|---|---|
| **1. 高流量与长结单周期** | 月均关闭 **241 单/月**（11 月版本高峰 **361 单/月**）；全仓中位结单周期 **15.0 天** | 新单涌入速度快，人工首轮分诊与路由排期积压明显 | 工单创建后 **~4.1 分钟**内给出源码行级初筛诊断、优先级与模块影响面标签 |
| **2. 缺失昇腾硬件/CANN 环境导致耗时翻倍** | **47.1% (`340/722`)** 的工单未注明昇腾芯片代际；这类工单中位结单耗时高达 **26.1 天**（注明 Ascend A3/910C 的工单仅 **12.0 天**） | Maintainer 被迫反复留言追问芯片型号（910B/A3/950）、CANN / `torch_npu` 版本与报错栈 | 首响自动识别复现要素缺失并标记 `ai-review:needs-info`，前置引导用户补齐环境信息 |
| **3. 超过四成工单最终并非通过代码 PR 解决** | **42.2% (`305/722`)** 无关联修复 PR（含提单人自查关闭 `27.0%`、缺信息超时 Stale `7.3%`［均来回 4.5 条评论］、非本仓范围 `6.5%`、重复单 `1.4%`） | 大量核心研发精力消耗在查重、解释能力边界与跟进无法复现的陈旧报障上 | 自动检索全仓历史 Issue / Open PR / RFC，识别重复单（`likely-duplicate`）、主干已修复（附 `fixedSha`）与超范围诉求 |
| **4. 复杂子系统跨层定位门槛高** | 新模型适配中位结单 **28.1 天**、投机采样（MTP/Eagle）**25.2 天**、量化精度（W8A8/MLA）**21.4 天**、ACLGraph **21.2 天**（均 4.2 条讨论） | 涉及 Python 调度层、Custom Op、`aclnn` 算子与 HCCL 通信交叉，新人难以判断该 `@` 哪位模块 Owner | 在只读沙箱内直接检索代码树与提交历史，输出核验过的文件行号证据、根因簇与 `likelyOwners` 推荐跟进人 |

---

## 二、当前工作进展与实测效果

### 2.1 已完成的工程移植与安全加固

1. **`vllm-ascend` 领域体系深度适配**：
   - 重构结构化输出契约 `decision.schema.json` 与分诊提示词，移除原仓库特定概念，完整对齐昇腾业务域（精度 `impact:accuracy`、算子/通信崩溃 `impact:crash-hang`、显存与 KV 池 `impact:oom-kv`、CANN 兼容 `impact:cann-compat`、上游 vLLM/MRV2 兼容 `impact:upstream-compat`、ACLGraph / 分布式 PD / 自定义算子等合入风险标签）。
2. **零信任沙箱与双阶段最小权限加固（P0 / P1 全部闭环并通过 110+ 项单测）**：
   - **密钥物理隔离**：通过本地回环鉴权代理转发模型请求，Agent 子进程运行在严格白名单环境变量与只读工作区中，物理剥离 `APP_PRIVATE_KEY` 与 `LLM_API_KEY`；
   - **目标仓限定只读 `gh` 垫片**：拦截一切写操作、GraphQL 变更及跨仓库路径逃逸；
   - **读写 Token 分离**：探索与核验阶段仅持有只读 Token；仅当确定性校验通过且处于 Phase 2 发布模式时，才按需签发窄作用域 `issues:write` Token 更新单条带标记评论与白名单标签；
   - **安全单专项保护**：凡识别为安全漏洞披露（`itemCategory = security` 或 `securityReview.status = needs_attention`），硬编码禁止打 `ai-review:actionable` 标签、禁止进入自动修复候选池，直接路由至 `ai-review:maintainer`。
3. **四视图实时看板与自动化数据底座上线**：
   - 已建立每 4 小时自动刷新的公开透明看板（[mock-vllm.github.io/ai-review-dashboard](https://mock-vllm.github.io/ai-review-dashboard/)），按 **Maintainer 分诊工作台**、**模型质量与 Badcase 闭环**、**工程成本遥测**、**阶段准入门禁与 ROI** 四个角色视角独立呈现。

### 2.2 镜像仓 `mock-vllm-ascend` 典型案例实测表现

我们在镜像仓对覆盖不同业务形态的 **9 个真实/典型工单**（含 5 单开启 Phase 2 真实评论+打标回写、4 单 Phase 1 影子试跑）进行了端到端实测，路由分类与安全边界准确率 **100%**：

| 工单 | 场景类型 | AI 核心研判结论与代码级取证效果 | 派生标签 / 实际动作 |
|---|---|---|---|
| **Issue #1** | 910B 批量解码输出乱码（高优缺陷） | 精准定位 `vllm_ascend/worker/model_runner.py` 中 `prepare_inputs()` 对多序列 `block_tables` 切片截断缺陷，关联失败单测并标记可直接派单修复（`queue_fix_pr`） | `ai-review:actionable` `P1` `impact:accuracy` `impact:crash-hang`（保持 Open） |
| **Issue #3** | 多序列并发解码 Token 错误（重复报障） | 自动识别与 `#1` 共享同一 `prepare_inputs` 根因，在看板上与 `#1` 自动聚为同一 **根因簇**，建议关联 `#1` 后按重复单清理 | `ai-review:likely-duplicate` `P1` `impact:accuracy`（保持 Open，由人工确认关单） |
| **Issue #2** | “vllm-ascend 在昇腾上跑不通”（极短缺信息单） | 识别缺失版本、芯片型号、启动命令与报错栈，无法复现，生成补充复现要素清单 | `ai-review:needs-info`（省去人工首轮追问） |
| **Issue #4** | 请求支持 MindIE 后端（跨栈范围诉求） | 厘清 `vllm-ascend` 插件定位与独立闭源推理栈边界，识别为需 Maintainer 拍板的产品范围决策而非代码缺陷 | `ai-review:maintainer` `P3` |
| **Issue #5** | `ASCEND_HOME_PATH` 版本校验绕过（安全披露） | 识别为负责任安全上报，触发安全边界策略：**拦截 `actionable` 标签**，转交人工私密核查 | `ai-review:maintainer` `P2` `impact:security` |
| **Issue #71** | DeepSeek-V3.1 W8A8 MLA PrologV3 精度归零 | 定位 8×Ascend 950DT 下 `Q-A/KV-A quant_bias` 未生效导致 GSM8K 0/32 静默精度损失，核实上游修复尚未合入 | 影子试跑：`keep_open` + `P1` + `impact:accuracy` + `impact:model-support` |
| **Issue #60** | Ascend A5 上 MoE LoRA + EP 的 ACLGraph 捕获失败 | 自动检索并关联仓内既有开放 LoRA RFC `#123`（Item B7 `AlltoAllV` 待办项），并匹配上游模块贡献者 | 影子试跑：`keep_open` + `P2` + 根因簇关联 `#123` |
| **PR #207** | 新增批次选择辅助函数（低信号无效 PR） | 检出 PR 分支对比发现新增函数从未被调用且返回值未做切片上限截断，与现有调度器逻辑重复，建议礼貌关闭 | 影子试跑：`close (low_signal_unmergeable_pr)` + `P3` |

### 2.3 当前服务 SLA 与成本实测基线

- **近 7 天运行成功率**：`100% (7/7)`
- **安全与边界违规数**：`0`（零自动关单、零误删人工标签、零误关单冲突）
- **已发布样本人工改标率**：`0% (0/5)`
- **端到端诊断延迟**：中位 **`4.1 分钟`**，P95 **`5.5 分钟`**（其中 Runner 初始化约 `28s`，多轮代码取证与校验约 `247s`）
- **单次成本与缓存效率**：中位 **`\$0.75 / 单`**，Prompt Cache 命中率 **`89.9%`**
  - *注（透明已知问题与下一步优化）*：
    1. **证据核验保留率当前为 `81.3% (26/32)`**：通过看板研发诊断视图已确认，被剥离的 6 条证据并非文件幻觉，而是 4 条使用了带管道的只读命令（如 `nl -ba | sed`）被严格白名单拦截、2 条在镜像仓引用了上游 `vllm-project/vllm-ascend` 仓名——接入主仓并微调只读命令白名单后预计提升至 `>95%`。
    2. **单均成本压降空间**：计划对极短缺信息单增加前置快筛通道，并将 Issue 输出 Schema 从 58 个通用字段精简至 ~18 个核心字段，预计可将单均成本从 **\$0.75 压降至 \$0.30 ~ \$0.35**（按 `vllm-ascend` 月均 240 Issues + 160 PRs 全量测算，优化后月度 API 总成本仅约 **\$128/月**，预计每月为 Maintainer 团队节省 **~145 小时 / 18 人天**初筛定位工时）。

---

## 三、工作流架构、权责边界与标签体系

### 3.1 端到端安全执行流水线

```mermaid
flowchart LR
    A["新 Issue / PR 触发"] --> B["签发目标仓只读 Token"]
    B --> C["浅克隆检出源码 + 拉取关联 Issue/RFC/CODEOWNERS"]
    C --> D["隔离沙箱内多轮只读代码探索"]
    D --> E["确定性护栏核验 (文件路径/行号/SHA/安全单策略)"]
    E -->|"Phase 1: 影子试跑"| F["仅上传 Artifact 并同步至外部看板 (主仓零写入)"]
    E -->|"Phase 2: 辅助模式"| G["按需签发窄权限 issues:write Token"]
    G --> H["更新单条折叠取证评论 + 同步白名单标签 (绝不自动关单)"]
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
  - `ai-review:maintainer`：涉及架构/范围拍板、RFC、安全上报或低信号 PR 处置，需核心 Maintainer 裁决；
  - `ai-review:out-of-scope`：明确不属于 `vllm-ascend` 仓库职责的问题。
- **严重度与影响面标签（辅助检索与排期）**：
  - 优先级：`P0`（紧急阻断/静默精度错误） / `P1`（高优回归或核心模型不可用） / `P2`（常规缺陷） / `P3`（低风险清理或文档）；
  - Issue 影响面：`impact:accuracy`、`impact:crash-hang`、`impact:perf`、`impact:oom-kv`、`impact:model-support`、`impact:upstream-compat`、`impact:cann-compat`、`impact:security`；
  - PR 合入风险提示：`merge-risk: 🚨 custom-op`、`aclgraph`、`distributed-pd`、`quantization`、`upstream-compat` 等（提醒绿色 CI 未必覆盖的硬件/多卡边界）。

---

## 四、`vllm-project/vllm-ascend` 社区接入教程（分步实操）

我们建议采用 **“先零打扰影子试跑 → 抽检达标后开评论辅标 → 长期稳定后再议半自动追问”** 的三阶段方式接入。社区侧仅需完成以下 **5 个轻量步骤（全程约 15 分钟）**：

### 推荐演进节奏

| 阶段 | 对主仓的影响 | 晋级下一阶段的硬门禁 |
|---|---|---|
| **Phase 1：影子试跑（推荐首周立即开启）** | **主仓零评论、零打标、零打扰**；预审结果仅展示在外部实时看板供 Maintainer 抽检 | 跑满 `>= 20` 单真实新开工单；安全违规 = `0`；Maintainer 抽检认可度达标 |
| **Phase 2：诊断评论 + 白名单辅标** | 新单生成 1 条结构化代码取证评论并同步 `ai-review:*` 白名单标签（可先仅开 `Issue`，后开 `PR`） | 稳定发布 `>= 30` 单；人工改标率 `<= 20%`；误关单建议冲突 = `0`；7d 成功率 `>= 95%` |
| **Phase 3：受控分流与模板催补（远期可选）** | 对高置信度缺环境单自动附带昇腾环境采集模板追问，并按模块推荐 Owner | 由社区 TC 专项评审拍板后按需启用 |

---

### Step 1：确认社区业务配置档（`config/profiles/vllm-ascend.json`）

社区 Maintainer 只需确认审查范围与标签映射策略，服务侧提交如下 Profile 配置：

```json
{
  "repo": "vllm-project/vllm-ascend",
  "kinds": ["issue"],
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

> **提示**：首期建议 `"kinds": ["issue"]` 仅聚焦新开 Issue 分诊；待稳定后只需改为 `["issue", "pr"]` 即可无缝覆盖 PR 合入风险预审。

---

### Step 2：补充模块知识与责任人映射（可选，显著提升 `@Owner` 路由精度）

服务会自动读取主仓现有的 `.github/CODEOWNERS`。若社区希望 AI 更精准地把量化、算子、分布式 PD、ACLGraph 等问题路由给对应模块负责人，可在服务知识库目录 `config/knowledge/vllm-ascend/MODULES.md` 提供一份简表：

```markdown
# vllm-ascend 子系统目录与默认联络人

- **量化与数值精度 (W8A8 / W8A16 / MXFP8)**：`vllm_ascend/quantization/` → 推荐路由：`@<quant-maintainer>`
- **ACLGraph 图捕获与编译**：`vllm_ascend/compilation/`、`vllm_ascend/worker/` → 推荐路由：`@<graph-maintainer>`
- **分布式并行与 PD 分离 (HCCL / Mooncake / KV Transfer)**：`vllm_ascend/distributed/` → 推荐路由：`@<dist-maintainer>`
- **自定义算子与 C++ Kernel**：`csrc/`、`vllm_ascend/ops/` → 推荐路由：`@<kernel-maintainer>`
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
- **晋级 Phase 2（开启回写）时再批准一项写权限**：
  - `Issues`: 升级为 **Read and write**（用于在 Issue/PR 下发表评论及同步白名单标签；App 仍**不具备** `Contents: write` 或代码合入权限）。

---

### Step 4：（晋级 Phase 2 前）一键初始化白名单标签

在开启 Phase 2 回写前，仓库管理员运行以下脚本在 `vllm-project/vllm-ascend` 创建受控标签（Phase 1 影子试跑无需执行）：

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

- **触发方式（主仓零密钥）**：
  - **推荐方式（主仓零改动）**：由独立服务仓定时轮询（每 15 分钟扫描新开未评审工单）或通过 GitHub App Webhook 自动触发 `review.yml`；主仓无需添加任何 `.github/workflows/` 文件。
  - **按需点名重跑**：服务运维或授权人员随时可通过 CLI 指定单号触发：
    ```bash
    # Phase 1 影子试跑（dry_run=true，不写主仓）
    gh workflow run review.yml --repo <service-org>/ai-review-service \
      -f target_repo=vllm-project/vllm-ascend -f item_number=<单号> -f dry_run=true

    # Phase 2 正式回写评论与白名单标签
    gh workflow run review.yml --repo <service-org>/ai-review-service \
      -f target_repo=vllm-project/vllm-ascend -f item_number=<单号> -f dry_run=false -f publish=true
    ```
- **三级紧急止血开关（任何异常 30 秒内立即停机）**：
  1. **单工单豁免**：Maintainer 在任意 Issue/PR 打上 `ai-review:skip` 标签，Bot 立即停止一切后续更新；
  2. **服务侧降级/停机**：将服务仓变量 `AI_REVIEW_ENABLED` 设为 `false`（或强制切回 `dry_run=true`），所有执行队列立即停止回写；
  3. **社区侧硬切断**：`vllm-project` 管理员在 GitHub App Installation 页面点击 **Suspend（挂起）**，所有 API 令牌即时失效，无需等待服务侧配合。

---

## 五、周二社区例会建议拍板的 4 个问题

为了高效推进试点，建议本次周会围绕以下 4 项达成共识：

1. **启动 Phase 1 影子试跑**：是否同意本周先以 **只读权限（`dry_run=true`）** 接入 `vllm-project/vllm-ascend` 的新开 Issue，在主仓零打扰的前提下跑满 20~30 单并同步至实时看板？
2. **标签体系融合方案**：晋级 Phase 2 时，社区倾向于新增独立的 `ai-review:*` / `impact:*` 命名空间（与人工标签严格隔离），还是映射到社区现有的原生标签（如 `bug`、`RFC`、`aclgraph`、`310p`）？
3. **子系统默认联络人（Owners Seed）**：各核心模块（量化精度、ACLGraph、分布式 PD、C++ 算子、310P/950 硬件适配）是否指定 1~2 位默认 Reviewer 写入 `MODULES.md`，以便看板直接按人聚合待办队列？
4. **首周抽检仲裁人**：确定 2~3 位值班 Maintainer 结合看板上的 **「社区分诊工作台」** 与 **「质量对齐视图」** 对首批 20 单影子试跑结果进行快速验收，达标后解锁 Phase 2。
