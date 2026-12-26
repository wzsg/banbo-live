# 伴播 Banbo

Windows x64 桌面直播看板。主播用手机开播，电脑集中显示 TikTok LIVE 评论、礼物、进场、关注和在线人数趋势。

[下载最新安装版](https://github.com/wzsg/banbo-live/releases/latest) · [构建记录](https://github.com/wzsg/banbo-live/actions/workflows/windows.yml) · [使用说明](使用说明.md)

## 安装与升级

1. 在 Releases 下载 Banbo-Setup-版本号-x64.exe。安装版自带运行环境，无需安装 Node.js。
2. 打开伴播 2.2，用用户名和密码注册登录。旧版主播列表可选择合并。右上角选择时区。连接中断后伴播会自动重连，恢复后提示自动消失。
3. 程序启动后以及每 6 小时从本仓库检查稳定版更新。自动下载后在正常退出时安装。可在顶部自绘标题栏的版本号菜单手动检查。直播时不会因更新强制重启。

安装包目前没有 Windows Authenticode 签名。请从本仓库 Releases 获取，核对 SHA256SUMS.txt 中的散列。安装文件、更新索引与校验文件均由同一发布流程产生，校验文件不能证明发布者身份。

安装版的账号在 Electron 用户数据目录，界面连接本机 127.0.0.1:32188，主进程通过 wss://api.banbo.xyz/v1/ws 同步直播数据。旧网页版的账号和浏览器偏好不会自动迁移。不要同时用两个版本重复连接同一主播。

右上角可在简体中文和 한국어 之间切换，自动保存选择。语言不会更改直播时区或翻译聊天内容。F11 切换全屏，Esc 退出全屏，Ctrl+R 刷新。

## 한국어

오른쪽 위 언어 메뉴에서 한국어를 선택하세요. 아이디와 비밀번호로 가입하거나 로그인한 후 왼쪽 위에서 크리에이터를 추가하면 방송 상태를 자동으로 확인합니다. 화면 언어와 시간대는 따로 설정할 수 있습니다. 채팅과 닉네임은 원문으로 표시됩니다. 제목 표시줄의 버전 번호를 누르면 업데이트를 확인할 수 있습니다.

## 开发

使用 Node.js 24 和 npm。项目采用 Electron、electron-builder、electron-updater 和非官方 TikTok-Live-Connector。

~~~sh
npm ci
npm test
npm run desktop
~~~

运行 npm start 可单独启动浏览器版，访问 http://127.0.0.1:32178/ 。浏览器版不自动升级，登录仅在本机服务运行期间有效。Windows 下运行 npm run dist 生成本地安装包，运行 node scripts/verify.cjs 校验更新文件。

## CI/CD

拉取请求、main 推送和手动运行触发测试及 Windows x64 构建。发布时先在 main 用 npm version patch（或 minor、major）更新版本，再 git push origin main 和 git push origin vX.Y.Z。将 vX.Y.Z 换成 npm 输出的实际标签。只有推送匹配 package.json 的正式版本标签才会发布到 GitHub Releases。

发布任务使用仓库自带的 GITHUB_TOKEN。构建和测试任务只读。请限制发布标签的写入权限，保护仓库管理员账号，并在可信环境中维护发布流程。

## 数据与限制

连接第三方服务需要网络。请仅在有权使用的直播间使用。应用不索要 TikTok 登录信息，连接库可能使用 Euler Stream。公开直播可能出现限流或拒绝连接，断线期间的消息无法保证补齐。主播列表、备注和排序按伴播账号保存在服务器。服务器保存登录设备名和会话信息，以便在其他设备上退出。勾选自动登录后，客户端加密保存刷新凭证。服务器在内存中保留每个直播间最近 10 分钟内最多 2,000 条互动，最后一台设备断开后延迟约 10 分钟停止监控。服务器重启会清除缓存。请勿将账号文件、日志及环境变量提交到仓库。

本仓库公开可见，项目代码暂未另行授予开源许可证。第三方依赖沿用各自许可证，参见 [TikTok-Live-Connector](https://github.com/zerodytrash/TikTok-Live-Connector/blob/ts-rewrite/LICENSE)。
