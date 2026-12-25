'use strict'
function configureUpdates(updater, report) {
  let busy = false, ready = false
  updater.autoDownload = true
  updater.autoInstallOnAppQuit = true
  updater.allowPrerelease = false
  updater.allowDowngrade = false
  const failed = () => {
    busy = false
    if (!ready) report('检查更新失败，请稍后重试')
  }
  updater.on('error', failed)
  updater.on('update-not-available', () => {
    busy = false
    report('已是最新版本')
  })
  updater.on('update-available', info => report('正在下载 v' + info.version))
  updater.on('update-downloaded', info => {
    ready = true
    busy = false
    report('v' + info.version + ' 已就绪，退出时安装')
  })
  return async () => {
    if (busy || ready) return
    busy = true
    report('正在检查更新')
    try {
      const result = await updater.checkForUpdates()
      if (result?.downloadPromise) await result.downloadPromise
      if (!result) failed()
    } catch { failed() }
  }
}
module.exports = {configureUpdates}
