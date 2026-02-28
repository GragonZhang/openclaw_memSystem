# OpenClaw Memory System v3.0

增强型记忆体系，整合 Claude-Mem + SimpleMem + mem0 的核心能力。

## 架构概览

```
┌─────────────────────────────────────────────────────────────┐
│                    OpenClaw Gateway                          │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────┐ │
│  │   Plugin    │  │   Session   │  │       Agent         │ │
│  │  (事件监听)  │  │   Manager   │  │    (记忆感知)        │ │
│  └──────┬──────┘  └─────────────┘  └─────────────────────┘ │
│         │                                                    │
│         ▼                                                    │
│  ┌─────────────────────────────────────────────────────┐   │
│  │              Memory Worker (Port 37777)              │   │
│  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  │   │
│  │  │  Compressor │  │  Vectorizer │  │   Store     │  │   │
│  │  │  (AI压缩)   │  │  (向量化)   │  │  (SQLite)   │  │   │
│  │  └─────────────┘  └─────────────┘  └─────────────┘  │   │
│  └─────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
```

## 核心特性

### 1. 三阶段压缩流水线 (SimpleMem)
- **Stage 1**: 语义密度门控 - 过滤低价值内容
- **Stage 2**: 在线语义合成 - 消除会话内冗余
- **Stage 3**: 意图感知检索 - 动态调整检索策略

### 2. 四层分级压缩
- **SYSTEM** (5%): 永不压缩
- **PROJECT** (10%): 轻度压缩 10%
- **TASK** (30%): 中度压缩 50%
- **WORKING** (55%): 重度压缩 70%

### 3. 三层溯源存储
- **热存储** (30天): SQLite + Vector Store
- **温存储** (90天): 完整Session归档
- **冷存储** (永久): 知识图谱

### 4. 知识所有权分层
- **用户私有**: 偏好、历史、项目
- **Agent私有**: 技能记录、工具模式
- **公共知识**: 本体、规范、最佳实践

## 快速开始

```bash
# 安装依赖
bun install

# 启动Worker服务
bun run dev:worker

# 运行测试
bun test
```

## 项目结构

```
openclaw-memory-system/
├── core/           # 核心类型和压缩算法
├── worker/         # Worker服务 (Port 37777)
├── plugin/         # OpenClaw插件
├── storage/        # 存储层 (SQLite/Vector/Graph)
└── tests/          # 测试用例
```

## API 端点

- `GET /health` - 健康检查
- `POST /api/sessions/init` - 初始化会话
- `POST /api/sessions/observations` - 保存观察记录
- `POST /api/sessions/summarize` - 生成会话摘要
- `POST /api/context/inject` - 注入上下文

## 配置

环境变量:
- `MEMORY_WORKER_PORT` - Worker端口 (默认: 37777)
- `MEMORY_DB_PATH` - SQLite路径
- `OPENAI_API_KEY` - OpenAI API密钥

## 设计文档

详见: `../worldModel/multi-instance-architecture/MEMORY_SYSTEM_DESIGN.md`
