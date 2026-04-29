# npmx uTools 插件

这是一个用于 [uTools](https://www.u-tools.cn/) 的 [npmx](https://npmx.dev/) 搜索插件。

插件可以在 uTools 中快速检索 npm 包，并直接打开对应的 npmx 包详情页，适合在日常开发时快速查看 npm 包信息。

## 功能

- 在 uTools 中通过 `npmx` 关键字搜索 npm 包
- 支持从搜索结果中打开 npmx 包详情页
- 使用 npmx 的搜索数据，提供更轻量的 npm 包检索入口

## 相关链接

- [npmx 官网](https://npmx.dev/)
- [uTools 官网](https://www.u-tools.cn/)
- [本项目仓库](git@github.com:zl0110/npmx-utools.git)

## 本地开发

```bash
pnpm install
pnpm dev
```

启动开发服务后，在 uTools 开发者工具中导入 `plugin.json` 进行调试。

## 构建

```bash
pnpm build
```
