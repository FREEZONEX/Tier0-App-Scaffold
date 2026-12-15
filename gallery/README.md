# 组件门户与业务场景验收

门户直接引用本仓 `src` 下的组件。业务场景覆盖工业现场、智慧楼宇、配送调度、生产执行、自动化运维、仓储盘点、配电计量。每页的生成需求见 [OneShot 首版标准](../docs/oneshot-ui.md)。

工作区使用 `Shell` 或与其共用的 `WorkspaceContent`。导航和视图按业务任务设置密度。主题、焦点、留白与触控尺寸改在共享组件和 `src/styles/globals.css`，场景样式仅处理特有的业务内容。

```sh
npm run gallery:build
python3 -m http.server 4335 --bind 127.0.0.1 --directory .output/component-gallery
```

打开 http://127.0.0.1:4335/。可筛选组件、切换样例与预览宽度。`fixtures.ts` 是仅限图库的内存演示适配器，不拦截全局 fetch，不写真实服务，不保证刷新后保留状态。应用不得导入图库或使用演示权限。

接入边界与用法见 [组件文档](../docs/component-kit.md)。
