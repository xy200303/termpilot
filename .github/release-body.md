## 0.11.1

- 增加了 `connection_create` 与 `connection_update` 的原生跳板机支持：支持 `jump` 对象、`jumpConnection` 级联复用已有连接、`reuseTargetSecret` 共享动态口令与 `extraJumps` 多跳，无跳板密码且目标使用私钥时自动回退私钥认证。
- 更新了 `term_screenshot` 的合成截图渲染路径：遵循设置中的「合成截图」开关，合成模式及显式 `compose=true` 时直接从终端缓冲离屏合成，不再强制切换前台标签或受顶层弹窗遮挡。
- 增加了 `sftp_upload` 与 `sftp_download` 的目录递归与批量队列传输：支持 `recursive: true` 与 `items` 数组，自动创建缺失目录并保持单文件 512 MB 上限守卫。
- 增加了 `term_exec` 的原生后台作业托管：支持 `background: true` 立即返回 `jobId`、`promoteOnTimeout: true` 超时转后台，以及按 `jobId` 增量拉取、长轮询等待、中止与列表查询。
- 增加了终端逻辑列宽锁定：`term_update`、`term_pty` 与 `term_screenshot` 支持指定 `cols`（40–300）避免宽表格折行，传 `0` 恢复随窗口自适应。

安装包没有代码签名。
