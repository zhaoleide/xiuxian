# 凡尘问道 · 山河篇

**[进入游戏](https://zhaoleide.github.io/xiuxian/)**

从听雷渡启程，走遍五张野外地图，探索五处秘境。按 B 切换剑修或雷修，C 查看境界与突破条件，M 打开地图，T 开关在线挂机。详见[玩法与存档说明](xiuxian/shanhe/README.md)。

使用原来的浏览器和站点即可继续游玩。旧书签会自动返回首页。切换浏览器或设备前，请在「卷」里先导出存档。

## 开发与发布

只从 `main` 发布。游戏源码在 `xiuxian/shanhe/`，发布文件在 `docs/`。推送到 `main` 后，GitHub Actions 自动将变更的发布文件同步到 Pages。旧版本源码仅供本地回归测试。

不要手动提交到 `gh-pages`。它仅存放自动同步的网页文件。如果管理员将 Pages 发布源设为 `main /docs`，GitHub 会直接发布该目录，工作流会自动跳过同步。

在仓库根目录使用 Node.js 24 和带 libwebp 的 FFmpeg。修改游戏后重新生成网页，将源码和 `docs/` 内的生成文件一起提交到 `main`。

```sh
npm ci --prefix xiuxian
npm run test:shanhe --prefix xiuxian
npm run pages --prefix xiuxian
python3 xiuxian/shanhe/tests/pages.py
```

浏览器测试需要 Python Playwright 和 Chromium。运行 `python3 -m http.server 3000 --bind 127.0.0.1 --directory docs` 可本地检查发布包。
