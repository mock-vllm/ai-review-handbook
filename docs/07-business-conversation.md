# 怎么和业务讲这套机制

这一页是给业务沟通用的脚本，不是规范。目标：让业务在 15 分钟内明白“你要做什么决定、提供什么、保留什么权力”。

## 1. 一句话开场

> 我们不是让 AI 替你们做决定，而是把你们的规则变成一套可执行、可观测、可校准的评审机制。  
> 你们定义“什么是对的、什么重要、什么可以关”；我们负责稳定、安全、可复现地跑；最终 merge 和争议 close 仍然由你们的人决定。

## 2. 业务只需要做 8 个决定

1. review 范围：只 issue、只 PR、还是都要？
2. 标签维度：type / priority / status / area 怎么分层？
3. verdict → label 映射：每个结论对应哪些标签？
4. close policy：不自动关、只在 implemented on main 时关、还是年龄加权的 mostly implemented？
5. label actions：只建议、允许加白名单标签、还是允许加/删白名单标签？
6. protected labels：哪些标签 bot 永远不能碰？
7. feedback：误报/漏报用哪些 reason code 反馈？
8. 知识库：哪些 docs / AGENTS / CODEOWNERS 要进入 review 上下文？多久失效？

其余由服务推导、校验和运行。

## 3. 业务提供什么

```text
profile.yaml      选择题
labels.yaml       标签体系（只有自定义时才需要）
knowledge/*.md    知识正文 + frontmatter
feedback          运行时 ground truth（不是一次性配置）
```

不建议业务写 schema、队列、prompt 模板、发布逻辑；这些是服务侧机制。

## 4. 业务得到什么

- 每个 issue/PR 一条 durable review comment（证据 + 分级 + 下一步）；
- 一套可观测看板：延迟、verdict 分布、人工 override、误报/漏报；
- 一个反馈闭环：业务标记“这条不对” → 服务校准 → 下一轮更准；
- 一个版本化契约：每次变更可追溯、可灰度、可回滚。

## 5. 业务不需要做什么

- 不需要在 target repo 放服务 secret；
- 不需要改 workflow 路由；
- 不需要写模型 prompt 的完整模板；
- 不需要维护 schema 的机器结构；
- 不需要让 AI 替人 approve / merge。

## 6. 必须问业务的 5 个问题

1. 你们现在最痛的是“信息不足”“重复”“优先级不清”还是“没人看”？
2. 哪些标签是你们真正的决策语言？哪些只是历史遗留？
3. 哪些标签是绝对不能由 bot 动的？
4. 一条 review 错了，你们怎么判定？谁有仲裁权？
5. 你们能接受多大的误报率 / 人工 override 率？

## 7. 常见异议与回答

**“AI 会不会乱关 issue？”**  
不会。close 只走确定性守卫允许的窄规则；标签只是信号，不是权限；争议 close 由人处理。

**“我们标签很多，AI 能理解吗？”**  
不需要 AI 理解所有标签。你们在框架里做映射；未映射的标签走 unknown policy；schema 会校验。

**“是不是要我们写很多配置？”**  
只需要 8 个决定 + 3 类文件。模板是 5 分钟版，填写指导会告诉每个选项的影响；校验器会告诉你哪里填错。

**“误报怎么办？”**  
业务提交结构化 feedback；服务先放观察池，业务仲裁后才进校准集；按版本、按规则统计误报率。

**“能不能直接帮我们 approve/merge？”**  
不能。AI 只提议；approve/merge 是人的授权；自动 close 也只走确定性窄规则。

## 8. 15 分钟会议结构

| 时间 | 内容 |
|---|---|
| 0-2 min | 一句话边界 + 三层图 |
| 2-5 min | 业务做 8 个选择题 |
| 5-8 min | 看 `mock-vllm-ascend` 示例 |
| 8-11 min | 看板 + 反馈闭环 |
| 11-13 min | 权限与安全边界 |
| 13-15 min | 下一步：填模板、开 PR、dry-run |

## 9. 会后交付

- 一份填好的 `profile.yaml` + `labels.yaml`；
- 一份知识库清单（路径 + owner + freshness）；
- 一次 dry-run 的 review 结果；
- 一份 dashboard 指标确认（延迟 / override / 误报率）。
