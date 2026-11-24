# 入口與 grant 最小管理

P1.2 提供入口註冊與授權。先 migration／bootstrap，再由具 state 存取權的管理者執行；不提供 HTTP 管理寫入。原檔不搬入 SQLite，目錄先由操作者建立／掛載。

## 原生 CLI

```shell
pnpm admin entry-add managed "內建資料" /absolute/files
pnpm admin entry-add external "共用資料" /absolute/external
pnpm admin entry-list
pnpm admin entry-grant reader ENTRY_ID . download
pnpm admin entry-grant reader ENTRY_ID team browse
pnpm admin entry-revoke reader ENTRY_ID team
pnpm admin entry-disable ENTRY_ID
```

Windows 開發改用本機絕對路徑，例如 `C:\FileHub\files`；不要用範例路徑覆蓋既有資料。`entry-add` 回 JSON id／label／kind，後續使用該 UUID 取代 ENTRY_ID；`entry-list` 不列出主機 root。CLI 中 `.` 表示入口根，其他 scope 使用 `/` 相對分隔符。

`download` 包含 browse；`browse` 只有列表／metadata 能力。P1 所有入口均唯讀，managed 不代表可寫。每次 API 重新查 grant，撤銷下一個請求即生效；父子 scope 以聯集授權，不用範例的根 grant 當作隔離子 scope 的方式。

## Compose

內建 files volume 已在 `/data/files`；外部目錄先依[部署掛載](deployment.md#外部目錄)配置。可執行：

```shell
docker compose exec api node apps/server/dist/cli.js entry-add managed "內建資料" /data/files
docker compose exec api node apps/server/dist/cli.js entry-add external "外部資料" /mounts/example
docker compose exec api node apps/server/dist/cli.js entry-list
docker compose exec api node apps/server/dist/cli.js entry-grant reader ENTRY_ID . download
```

外部 root 必須是容器內實際掛載位置；範例掛載的實際 destination 以 compose 檔為準。註冊不建立來源、不修復 owner、不搬移檔案。最多 100 個入口、每帳號 100 個 grant。

## 唯讀 NFS 入口

Linux 主機先掛載 NFS，再以唯讀方式將目錄 bind mount 到 API 與 worker 的相同容器路徑。入口 root 必須是容器實際的掛載點。首次設定時先用 `entry-add external` 註冊，再啟用；既有外部入口直接使用原 ID。

```shell
docker compose exec api node apps/server/dist/cli.js entry-list
docker compose exec api node apps/server/dist/cli.js entry-nfs-readonly ENTRY_ID
```

執行前確認掛載內容適合現有授權。啟用會保留入口 UUID、名稱、可見狀態及所有帳號／目錄授權。曾建立 FileHub 私有寫入區的入口無法轉為此模式。

此模式以容器掛載路徑為準。FileHub 只接受實際掛在該位置的唯讀 NFS（`nfs` 或 `nfs4`）。任何掛在同一路徑的唯讀 NFS 內容都適用既有授權，請由部署設定管理來源。後續重掛可直接重新整理，無須重新登錄。未掛載、掛成其他檔案系統或容器端為可寫時，入口回 HTTP 503。可在 API 與 worker 容器內查看 `/proc/self/mountinfo` 的路徑、檔案系統類型及掛載選項。若容器仍持有舊掛載，先讓容器重新接到主機掛載。

完整備份在當次讀到的掛載上取一致快照。完整還原把檔案放入新目標的本機目錄，原入口 ID 與授權沿用，還原副本使用一般入口規則。資料庫單獨備份仍保留 NFS 模式，使用時需提供相同容器掛載路徑。

## 邊界與恢復

- 拒絕父子／相同 root 與 state 的重疊，包含停用入口；不要把 DB／秘密／備份當成原檔入口。停用不釋放 root 註冊，也不自動重新綁定替換目錄。
- 一般入口的 root identity 改變或掛載離線時，I/O 失敗。恢復原掛載及 identity 後再試。
- symlink／junction 全部拒絕，含指向 scope 內部的連結。Windows 開發另拒絕裝置名、ADS、尾端 dot／space；Linux 是正式部署基線。
- root grant 以空字串保存，子 scope 為實際相對目錄；不可用 `..` 或祖先 listing 取得子 scope 外內容。網站會顯示目前可見入口及 scope；HTTP 自動化可用 `GET /api/entries` 的 session Cookie 契約核對。
- 未宣稱處理真實 NFS／SMB 斷線、惡意本機寫入者或 Windows 正式環境；具體平台與 race 語意見[決策](../decisions/P1-entries-and-scoped-paths.md)。
