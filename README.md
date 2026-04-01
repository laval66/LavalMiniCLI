# laval-mini-cli

> 尝试仿照Claude Code的基础架构，编写的一个超迷你版的本地 AI 编程助手 CLI —— 用自然语言驱动代码操作、文件读写、命令执行，支持 Anthropic / OpenAI / Ollama（含云端模型），持久化会话与长期记忆。

---

## 目录

- [技术栈](#技术栈)
- [架构原理](#架构原理)
- [安装](#安装)
- [Provider 配置](#provider-配置)
- [命令总览](#命令总览)
- [详细用法](#详细用法)
- [Agent 工具集](#agent-工具集)
- [数据存储](#数据存储)
- [项目结构](#项目结构)

---

## 技术栈

| 层 | 技术 |
|---|---|
| 运行时 | Node.js 18+，ESM (`"type": "module"`) |
| 语言 | TypeScript 5，`strict: true`，编译目标 ES2022 |
| CLI 框架 | [Commander.js](https://github.com/tj/commander.js) v12 |
| LLM 通信 | [node-fetch](https://github.com/node-fetch/node-fetch) v3（HTTP 直连，无 SDK 依赖）|
| Diff 生成 | [diff](https://github.com/kpdecker/jsdiff) v7（unified patch 格式）|
| 文件操作 | [fs-extra](https://github.com/jprichardson/node-fs-extra) v11 |
| 环境变量 | [dotenv](https://github.com/motdotla/dotenv) v16 |
| 构建 | `tsc`，输出至 `dist/`，附带 `.d.ts` + sourcemap |

---

## 架构原理

### 核心思想：ReAct 循环（Reason + Act）

```
用户输入任务
     │
     ▼
┌─────────────────────────────────────┐
│            Agent Loop               │
│                                     │
│  1. LLM 思考 → 输出文字 or TOOL 指令 │
│  2. executor 解析 TOOL: xxx {...}   │
│  3. 执行工具，返回结果               │
│  4. 结果追加到 messages[]            │
│  5. 重复，直到 LLM 输出 DONE: ...   │
└─────────────────────────────────────┘
     │
     ▼
输出完成摘要
```

LLM 不直接修改文件 —— 它只能通过声明式的工具调用（纯文本协议）让本地进程执行操作，**所有副作用都发生在工具层**，LLM 层保持无状态。

### 消息协议（Text-based Tool Calling）

不依赖任何 function calling API（如 OpenAI tool_use），使用纯文本约定，兼容所有模型：

```
# LLM 调用工具时输出：
TOOL: read_file {"path": "src/index.ts"}

# 工具执行后，结果以 user 消息注入：
Tool "read_file" returned:
File content of src/index.ts:
...

# 任务完成时输出：
DONE: 已修改 src/index.ts，添加了错误处理逻辑
```

### 两种运行模式

| 模式 | 入口 | 特点 |
|---|---|---|
| **单次任务** (`run`) | `agentLoop()` | 一次任务，完成即退出，无持久化 |
| **交互会话** (`chat`) | `startReplSession()` | 多轮持续对话，自动保存到 `~/.laval-mini-cli/sessions/`，支持 `--resume` |

---

## 安装

### 方式一：全局 npm link（开发用）

```bash
git clone <repo>
cd MyMiniCLI
npm install
npm run build
npm link
```

验证：
```bash
laval-mini-cli --version   # 1.0.0
```

### 方式二：发布到 npm 后安装

```bash
npm install -g laval-mini-cli
```

---

## Provider 配置

支持三种 LLM Provider，优先级：**CLI flags > 配置文件 > 环境变量 > 内置默认值**

### Anthropic

```bash
# 方式 1：.env 文件
echo "ANTHROPIC_API_KEY=sk-ant-xxx" >> .env

# 方式 2：环境变量
export ANTHROPIC_API_KEY=sk-ant-xxx

# 设为默认
laval-mini-cli use claude-3-5-sonnet-20241022
```

### OpenAI

```bash
export OPENAI_API_KEY=sk-xxx
laval-mini-cli use gpt-4o
```

### Ollama（本地 + 云端）

Ollama 不需要 API Key，通过 Device Key（SSH Ed25519）认证云端模型：

```bash
# 启动本地 Ollama 服务
ollama serve

# 登录 Ollama 账号（云端模型需要）
ollama signin

# 使用本地模型
laval-mini-cli use deepseek-r1:7b

# 使用云端模型（名称带 :cloud 后缀）
laval-mini-cli use gemma3:4b:cloud

# 查看可用模型
laval-mini-cli models          # 本地 + 云端
laval-mini-cli models --local  # 仅本地
laval-mini-cli models --cloud  # 仅云端
```

> 云端模型首次使用时会自动 pull 到本地，无需手动操作。

---

## 命令总览

```
laval-mini-cli <command> [options]

命令：
  use [model]      设置默认模型
  current          查看当前生效的配置
  info             配置详情 + 连通性测试
  models           列出 Ollama 模型
  run <task>       执行单次 AI 任务
  chat             启动交互式会话
  sessions         管理历史会话
  memory           管理长期记忆
  [task]           直接运行任务（shorthand）
```

---

## 详细用法

### `use` — 设置默认模型

```bash
laval-mini-cli use deepseek-r1:7b
laval-mini-cli use claude-3-5-sonnet-20241022
laval-mini-cli use gpt-4o
laval-mini-cli use gemma3:4b:cloud          # Ollama 云端模型

laval-mini-cli use -p anthropic claude-3-5-sonnet-20241022  # 显式指定 provider
laval-mini-cli use --reset                   # 清除已保存的配置
```

Provider 自动推断规则：`claude*` → anthropic，`gpt*/o1*/o3*` → openai，其他 → ollama。

---

### `current` — 查看当前配置

```bash
laval-mini-cli current
# 🎯 Active Configuration:
#    Provider : ollama  (from config file)
#    Model    : deepseek-r1:7b  (from config file)
```

---

### `info` — 连通性测试

```bash
laval-mini-cli info
# 显示：Provider / Model / Base URL / API Key 状态 / Device Key 状态
# 执行 ping 测试，Ollama 还额外测试云端连通性
```

---

### `run` — 单次任务

```bash
# 使用默认模型
laval-mini-cli run "给 src/utils.ts 添加单元测试"

# 临时覆盖模型
laval-mini-cli run -p anthropic -m claude-3-5-sonnet-20241022 "重构这个函数"

# 调整生成参数
laval-mini-cli run --max-tokens 8192 --temperature 0.3 "优化性能"

# Shorthand（省略 run）
laval-mini-cli "列出 src/ 下所有 TypeScript 文件"
```

---

### `chat` — 交互式会话

```bash
# 新建会话
laval-mini-cli chat

# 恢复历史会话
laval-mini-cli chat --resume 20260401120000-abcd

# 会话内置命令：
# /help     显示命令列表
# /history  显示当前消息数量
# /id       显示当前 session ID
# /model    显示当前模型
# /clear    清空对话历史
# /exit     退出并保存
```

**会话持久化**：每轮对话后自动保存到 `~/.laval-mini-cli/sessions/<id>.json`，退出时显示 resume 命令。

---

### `sessions` — 管理历史会话

```bash
laval-mini-cli sessions                        # 列出所有会话
laval-mini-cli sessions --show <id>            # 查看完整对话内容
laval-mini-cli sessions --delete <id>          # 删除指定会话
```

---

### `memory` — 长期记忆

Memory 文件（`~/.laval-mini-cli/memory.md`）在**每次启动 run 或 chat 时自动注入 system prompt**，让 AI 记住你的偏好和项目信息。

```bash
laval-mini-cli memory                          # 查看当前 memory 内容
laval-mini-cli memory --add "我喜欢简洁的代码，避免过度抽象"
laval-mini-cli memory --add "主项目：Node.js + TypeScript + ESM"
laval-mini-cli memory --edit                   # 用 $EDITOR 打开完整编辑
laval-mini-cli memory --clear                  # 重置为默认模板
```

Memory 文件示例：
```markdown
## Preferences
- [2026-04-01] 我喜欢简洁的代码，避免过度抽象
- [2026-04-01] 总是使用 async/await，不用 .then()

## Facts & Notes
- [2026-04-01] 主项目：Node.js + TypeScript + ESM
- [2026-04-01] 测试框架：Vitest
```

> HTML 注释（`<!-- ... -->`）不会注入到 prompt，可用于在文件里写说明。

---

## Agent 工具集

Agent 运行时可调用以下 5 个工具：

| 工具 | 说明 |
|---|---|
| `read_file` | 读取文件内容，路径为相对 cwd 的路径 |
| `write_file` | 写入文件（新建或覆盖）|
| `search_code` | 关键词搜索当前目录下所有代码文件，返回匹配行 |
| `create_diff` | 生成 unified diff（展示变更预览，不直接写盘）|
| `run_command` | 执行 bash 命令，**需用户在终端确认（y/N）**，捕获 stdout/stderr/exitCode |

### `run_command` 确认流程

```
⚠️  Agent wants to run:
   npm install && npm run build

   Allow? [y/N]
```

- 输入 `y` → 执行，结果返回给 agent 继续
- 其他任何输入 → 拒绝，agent 收到 "denied by user" 并可换策略

### `search_code` 搜索范围

自动遍历 cwd，跳过 `node_modules`、`.git`、`dist`、`build` 等目录，支持 `.ts/.tsx/.js/.py/.go/.rs/.java` 等 20+ 种文件类型，单文件超过 100KB 自动跳过。

---

## 数据存储

所有数据存储在 `~/.laval-mini-cli/` 目录：

```
~/.laval-mini-cli/
├── config.json          # 默认 provider / model 配置
├── memory.md            # 长期记忆（自动注入每次 session）
└── sessions/
    ├── 20260401120000-abcd.json   # 会话历史
    └── 20260401130000-efgh.json
```

**session 文件结构：**
```json
{
  "id": "20260401120000-abcd",
  "title": "给 utils.ts 添加错误处理",
  "model": "deepseek-r1:7b",
  "provider": "ollama",
  "createdAt": "2026-04-01T12:00:00.000Z",
  "updatedAt": "2026-04-01T12:05:00.000Z",
  "turnCount": 3,
  "messages": [...]
}
```

---

## 项目结构

```
src/
├── index.ts                  # CLI 入口，所有命令注册（Commander.js）
├── agent/
│   ├── loop.ts               # agentLoop（单次）+ agentIterate（单轮推进）+ ensureModelReady
│   ├── repl.ts               # 交互式 REPL，readline 驱动，自动 session 保存/恢复
│   ├── executor.ts           # 工具调用解析 & 执行，run_command 含确认提示
│   ├── planner.ts            # 初始任务规划（向 LLM 提交首轮 prompt）
│   └── reviewer.ts           # 检测 DONE: 标记，提取完成摘要
├── llm/
│   └── client.ts             # LLMClient：Anthropic / OpenAI / Ollama 三路实现
│                             # listLocalModels / listCloudModels / pullModel / ping / pingCloud
├── tools/
│   ├── index.ts              # 工具注册表，parseToolCall() 解析文本协议
│   ├── readFile.ts           # read_file 工具
│   ├── writeFile.ts          # write_file 工具
│   ├── search.ts             # search_code 工具（调用 codebase/search）
│   ├── diff.ts               # create_diff 工具（unified patch）
│   └── runCommand.ts         # run_command 工具（spawn bash，超时控制）
├── codebase/
│   ├── indexer.ts            # 遍历目录，收集代码文件路径列表
│   └── search.ts             # 关键词多文件搜索，返回匹配行
├── config/
│   ├── store.ts              # ~/.laval-mini-cli/config.json 读写
│   ├── sessionStore.ts       # sessions/ 目录管理，CRUD session 文件
│   └── memoryStore.ts        # memory.md 读写，getMemoryForPrompt() 剥离注释后注入
└── prompt/
    └── system.ts             # Agent system prompt，定义工具协议和行为规则
```
