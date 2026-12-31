# FileHub 專案導覽

0.45.0 介面：[B＋C 規格與驗收](design/P13/README.md) · [互動原型](design/P13/FileHub.html)（示意，非現行產品）

FileHub 讓使用者在瀏覽器管理主機上的檔案。**檔案內容以檔案系統為準**；SQLite 保存帳號、授權、工作進度等管理資料。只備份資料庫，無法還原原檔。

第一次安裝請看[快速開始](../README.md)。這頁用來找程式與操作文件；[架構規格](../ARCHITECTURE.md)說明設計理由與限制，[主計畫](../IMPLEMENTATION_PLAN.md)是唯一的工程進度表。

## 一次請求經過哪些地方？

```text
瀏覽器（React / Ant Design）
  │ 同源 HTTP，預設主機 8088 → 容器 3000
  ▼
API（Fastify） ─── 遠端清單 ──→ 另一台 FileHub 的資料夾分享
  │  驗證身分、入口授權與相對路徑
  ├─ 目錄、下載、分段上傳 ──→ 內建檔案或外部掛載
  └─ 建立工作 → SQLite ← worker 領取工作 → 複製、搬移、建立 ZIP
```

[Compose](../compose.yaml) 在單台 Linux 主機使用同一個 image。先執行一次 [migrate](../apps/server/src/migrate.ts)，成功後才啟動 API 與 worker，各一個實例。前端正式版由 API 提供，不需要另外部署 Vite。原生 Windows 用於唯讀開發，寫入驗證使用 Linux。

- **讀取目錄**：從 [Workspace](../apps/web/src/features/files/Workspace.tsx) 追到 [API 路由註冊](../apps/server/src/app.ts)，再看 [files](../apps/server/src/modules/files/) 和 [scoped.ts](../apps/server/src/storage/scoped.ts)。瀏覽器傳入口 ID 和相對路徑；選單是否顯示不能取代伺服器授權。
- **上傳中斷**：按伺服器已確認的位移續傳，不按瀏覽器已送出的位元組猜進度。對照[上傳協定](decisions/P3-upload-protocol.md)、[上傳服務](../apps/server/src/modules/uploads/)與[操作說明](operations/uploads.md)。
- **背景工作卡住**：先看[工作紀錄](../apps/server/src/modules/operations/catalog.ts)，再查 [worker](../apps/server/src/worker.ts) 和[執行器](../apps/server/src/modules/operations/executor.ts)。worker 健康不代表個別工作成功；結果不明時先按[恢復流程](operations/background-operations.md)查核，不要直接重送。

## 資料放在哪裡？

| 位置 | 用途與維護界線 |
| --- | --- |
| `/data/state` | API 與 worker 共用的 SQLite、WAL 等狀態。使用本機持久儲存，不放在 NFS／SMB。 |
| `/data/files` | 內建儲存的原檔。外部資料夾需另行掛載，不會因登錄入口就複製到這裡。 |
| `/data/cache` | 衍生快取，不能當作原檔備份。 |
| 外部目錄或 NAS | 主機負責掛載，FileHub 管理入口與授權。完整備份前也要停止其他程式寫入。 |

**要看另一台機器的資料時，先區分兩條路：**

- [唯讀 NFS](operations/entries.md#唯讀-nfs-入口)：容器直接讀掛載。一般入口綁定實體目錄；選用路徑模式後，同一路徑改掛另一個合格的唯讀 NFS 也會沿用既有授權，部署端必須管好來源。
- [遠端 FileHub](operations/remote-browsing.md)：瀏覽器登入 A，A 透過 [remotes](../apps/server/src/modules/remotes/) 取得 C 的分享清單。不掛載 C 的磁碟，也不提供遠端下載、預覽、寫入或同步。

## 開發與維運索引

| 要做的事 | 從這裡開始 |
| --- | --- |
| 修改畫面 | [設計規範](../DESIGN.md) → [前端入口](../apps/web/src/main.tsx) → [功能頁](../apps/web/src/features/) |
| 調整 API | [共享 TypeBox 契約](../packages/contracts/src/) → [伺服器啟動](../apps/server/src/server.ts) → [功能模組](../apps/server/src/modules/)；前端不引用後端資料庫實體。 |
| 修改資料結構 | [持久層](../apps/server/src/persistence/) → [migration 歷史](../apps/server/drizzle/) → [備份與全新目標還原](operations/full-backup.md) |
| 管理存取 | [帳號](operations/identity.md)、[入口與授權](operations/entries.md)、[公開分享](operations/shares.md)、[設定](operations/settings.md) |
| 查檔案操作 | [唯讀工作區](operations/read-only-workspace.md)、[搜尋與預覽](operations/search-and-preview.md)、[寫入與回收](operations/writes.md) |
| 部署與交付 | [部署](operations/deployment.md)、[本機試用](operations/local-preview.md)、[發行](operations/release.md)、[原始碼發佈](operations/source-publication.md) |
| 找設計依據 | [工程決策](decisions/)、[工具鏈](toolchain-recommendation.md)、[上游研究](filebrowser-study/)；上游行為不等於 FileHub 已實作。 |

## 如何確認改動沒破壞原有功能？

依[貢獻指南](../CONTRIBUTING.md)準備環境，從根目錄執行 [package.json](../package.json) 的對應指令：

- 契約與模組：`pnpm typecheck`、`pnpm test:unit`、`pnpm test:integration`。
- 連線與畫面：`pnpm test:http` 驗證真實 TCP；`pnpm test:e2e` 驗證瀏覽器操作。
- 部署與故障：`pnpm test:system`、`pnpm test:compose` 使用隔離資源，不用既有試用資料。正式 NAS、目標瀏覽器和備份還原仍需在實際環境驗收。

本頁依 v0.48.0（[純文字分頁](operations/search-and-preview.md)）的原始碼與設定整理，schema 14 對應 [0013_read_only_nfs.sql](../apps/server/drizzle/0013_read_only_nfs.sql)。版本號不代表已部署。查交付時請區分[歷史驗收清單](reviews/acceptance-status-2026-11-04.md)、主計畫中的待修項目與現場測試；`docs/validation/` 是本機紀錄，不隨原始碼發佈。
