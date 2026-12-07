# registration_system_go - AGENTS

## 项目定位

新的赛事报名与球队管理后端，**当前唯一在开发的后端**。已覆盖微信登录、用户/球队权限、Match 比赛、支付钱包、队费结算与通知。旧 Rust 项目 `../registration_system_rs/` 已停止开发并从工作区删除（2026-08-30，需要核对旧实现时从 git 历史检出只读查看）；不要重建或修改它。

历史数据已由 `scripts/migrate-legacy.sh`（`cmd/migratelegacydb`）从 Rust 旧库全量迁入 Go 结构（迁移直连线上旧库，不依赖已删除的代码目录）；后续增量迁移与所有新功能都在本项目实现。

本项目最低工具链为 Go 1.26.5；macOS 26 上不要回退到无法生成 `LC_UUID` 的旧 Go 1.22 工具链。

## 推荐定位顺序

1. `internal/bootstrap` 和目标模块 `adapters/http/routes.go`
2. HTTP DTO / handler
3. application use case
4. ports
5. adapters/postgres 与 `db/queries`
6. `db/migrations`

## 架构约束

- 按业务模块组织：`internal/<module>/domain|application|ports|adapters`。
- `domain` 不依赖 Gin、pgx、sqlc 或外部 SDK。
- `application` 只依赖 domain 和 ports，负责业务编排和权限规则。
- `ports` 定义模块需要的外部能力，不依赖 adapter。
- Gin 与 `gin.Context` 只能出现在 `adapters/http` 和 `bootstrap`。
- SQL、pgx、sqlc 只能出现在 `adapters/postgres` 和数据库工具中。
- handler 只做协议适配、Actor 提取、DTO 转换和错误映射。
- 用户端与管理端使用独立的 `/api`、`/api/admin` 路由组。

## 领域边界

- 新功能优先形成小而高内聚的 use case，不建立全局巨型 service。
- **Match 是唯一比赛聚合根**；报名阵营使用 RegistrationGroup，不复制比赛。
- 旧 Rust 后端已从工作区删除；数据库迁移用 `cmd/migratelegacydb` / `scripts/migrate-legacy.sh`，日常 schema 变更用 `cmd/dbmigrate`（不要用 `go run goose@version`，CLI 驱动依赖不在 go.sum）。
- PostgreSQL 集成测试通过 `internal/testsupport` 为每个用例创建独立随机 schema，任何测试都不得 TRUNCATE 共享业务表。

## 开发约束

- 后端业务行为按 TDD 推进：先确认失败测试，再写最小实现。
- 新增 SQL 前先确认 migration 和现有 query，禁止臆造字段。
- 不使用重型 ORM；查询通过 sqlc 生成类型。
- Go 模块下载使用 `GOPROXY=https://goproxy.cn,direct`，校验使用 `GOSUMDB=sum.golang.google.cn`；不要关闭公开依赖的 checksum 校验。
- 不记录 JWT、微信 code、AppSecret、数据库连接串等敏感信息。
- 已实现首版微信支付 V2 充值与个人钱包；新增资金行为必须保持订单、流水和余额原子一致，并通过唯一来源键保证幂等。
- 已实现站内通知、管理员队费入账、球队 Logo 上传自动去纯白底（`logo_cutout.go` 转透明 PNG）、以及比赛详情真实微信小程序码生成（`GET /api/v1/app/matches/:id/mini-code`，`scene` 为 32 位十六进制 UUID）；当前无通用人工调账、退款、提现、微信内 H5 支付和签到接口，不要将已有入账能力扩展为任意余额修改。
- PostgreSQL 集成测试只使用显式 `TEST_DATABASE_URL`，不得回退连接 `DATABASE_URL` 或为测试启动 Docker。

## 验证

测试范围限定为本次修改：运行相关单元测试；涉及数据库或接口集成行为时，只运行本次修改相关的集成测试用例。未涉及集成测试时只需相关单元测试，不默认执行全量集成测试。

```bash
gofmt -w .
go test -race ./<本次修改涉及的包> -run '<相关测试名>'
go vet ./...
go build -o /tmp/registration-system-go-api ./cmd/api
```

未运行的验证必须在最终回复中说明原因。

## 当前部署位置

当前为 **jd 入口 + peiqian 后端** 架构（2026-11-04 迁移完成）：公网入口、Nginx、mini H5、Go 管理端与 MinIO 位于 `jd`；Go API 运行在 `peiqian:/data/registration-go-v3` 与 PostgreSQL 同机，由 `jd` 的 Nginx 经 WireGuard（`10.8.10.1 ↔ 10.8.10.2`）反向代理。发布继续使用根目录 `deploy_jd_go_h5.sh`（只读检查先跑 `--check`），拓扑、环境文件与回滚步骤见 [jd 部署文档](../docs/deployment-jd.md)。不要读取旧 out109 环境文件覆盖配置。普通部署不自动变更 schema；需要时显式使用 `--migrate`，数据库迁移无法随镜像回滚。
