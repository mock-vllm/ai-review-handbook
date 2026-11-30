# 边界规则与失败语义

## 1. 三块责任田

| 谁 | 负责 | 不负责 |
|---|---|---|
| 业务 / target repo | App 安装、dispatcher、webhook、默认分支、仓库原生工具链、标签语义、知识库、ground truth、close 策略 | schema 机制、队列、沙箱、模型、发布实现 |
| 服务 | schema 推导、队列/lease、预算、只读沙箱、校验、发布、观测、校准、多租户隔离 | 定义“什么是对的”、代替人做价值判断 |
| 人 | approve / merge、争议 close、安全处理、策略授权 | 不代替服务做机制实现 |

## 2. 六条硬规则

1. **target 不持有服务凭证**：dispatcher 用 OIDC，不放 secret / PAT / token action。
2. **workflow 必须薄**：路由、准入、权限判断在 TypeScript；workflow 只做 setup / mint / run / upload / publish。
3. **reviewer 永不拿写 token**：review token 只读；写 token 在 review 结束、artifact 校验后才 mint。
4. **确定性检查不交给模型**：授权、仓库边界、protected labels、drift、budget、最终 comment/label/close 都是代码。
5. **profile 不是策略开关**：dashboard、scheduled、apply、public 输出都是独立 opt-in。
6. **新业务不能自授 close 权限**：close rules 必须显式声明；没有声明就保持 open。

## 3. 标签不是权限

标签是**信号**，不是授权：

- `security` 标签应路由到人，不应授予 close 权限；
- `ready` 只是 readiness 信号，不是 approve；
- `needs-info` 只是缺信息，不是自动关闭；
- protected labels 只能由人维护。

## 4. 失败语义

| 现象 | 边界位置 | 含义 / 动作 |
|---|---|---|
| receiver token 创建失败 | App 安装 | App 没装到 target，或 installation 无该仓库 |
| dispatcher 警告后 exit 0 | OIDC / Worker 4xx | 确定性拒绝；App webhook 仍可兜底 |
| dispatcher 报错并 fail | OIDC / Worker 5xx | 可重跑；不要静默丢事件 |
| Unsupported target repo | 准入 | 不在 allowlist / 命中 deny / 无 generic fallback |
| 没有 review comment | queue / publication | lease、artifact、publisher 或 drift 拒绝 |
| close 没发生 | apply guards | protected label、maintainer author、drift、规则不允许 |
| 非默认 base 的 PR 没走 OIDC | OIDC ref 绑定 | 正常；App webhook 路径覆盖 |

排障顺序：

```text
App 安装 → 3 个 webhook 订阅 → dispatcher 文件名 / OIDC 权限
→ queue / lease → publication / apply
```

## 5. 边界判定问题

1. 这句话是“我们希望什么”，还是“服务如何执行”？
2. 它需要机器校验、版本固定、审计吗？
3. 改它是否影响运行时行为、兼容性或回滚？
4. 它是否需要 target 加 secret、改 workflow 路由、或让模型决定“能不能写”？

如果第 4 个问题的答案是“是”，大概率已经越界。
