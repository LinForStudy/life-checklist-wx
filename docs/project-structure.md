# 项目结构说明

这份文档用于快速理解青柚清单的代码结构。后续改功能时，优先更新这里的结构说明，避免每次都从零读代码。

## 项目定位

青柚清单是一个本地生活清单工具。核心能力是把出行、家庭、成长陪伴、母婴、办事等场景整理成可编辑、可勾选、可重置的清单。

当前没有后端服务，数据保存在微信本机缓存中。

## 目录结构

```text
life-checklist-wx/
├── app.js / app.json / app.wxss       # 小程序入口、页面配置、全局样式
├── custom-tab-bar/                    # 自定义底部 Tab
├── data/
│   ├── scenarios.js                   # 运行时使用的系统模板数据
│   └── scenarios.ts                   # 模板类型与 TS 版本数据
├── pages/
│   ├── index/                         # 首页：新建、继续完成、常用场景、专题入口
│   ├── scenario-library/              # 场景库：分类 Tab、模板列表、搜索
│   ├── scenario-editor/               # 编辑清单：从模板复制后编辑并保存
│   ├── checklist/                     # 清单详情：勾选事项、重置、管理项目
│   ├── mine/                          # 我的：本地管理入口
│   ├── mine-list/                     # 我的清单、收藏、最近记录列表
│   ├── import-list/                   # 导入清单
│   └── share/                         # 分享页
├── utils/
│   ├── storage.js                     # 本地存储读写、清单创建更新
│   └── share.js                       # 分享相关工具
├── assets/icons/scenario/             # 场景模板图标
└── docs/                              # 项目文档
```

## 核心数据

- 系统模板定义在 `data/scenarios.js`，页面运行主要读取这个文件。
- `data/scenarios.ts` 用于保留类型结构，新增模板字段时要同步。
- 模板常见字段包括 `id`、`name`、`summary`、`categoryId`、`icon`、`groups`、`badge`、`isRecommended`。
- 分类图标通过 `categoryIconMap` 映射，模板图标通过 `scenarioIconMap` 映射。

## 核心流程

- 从模板创建清单：场景库或首页入口选择模板，复制模板数据进入 `scenario-editor`。
- 编辑清单：在 `scenario-editor` 中修改名称、说明、分组和事项，点击保存后写入本地缓存。
- 勾选事项：在 `checklist` 页面记录勾选状态。
- 日历提醒：在 `checklist` 页面调用微信日历能力，把整张清单添加到手机日历，不写入本地清单数据；权限用途在 `app.json` 的 `scope.addPhoneCalendar` 中声明。
- 重置清单：复用现有重置逻辑，恢复默认事项状态。
- 本地存储：通过 `utils/storage.js` 统一读写，不登录、不上传、不同步。

## 常改位置

- 新增模板或分类：改 `data/scenarios.js` 和 `data/scenarios.ts`。
- 首页入口和常用场景：改 `pages/index/index.js`、`index.wxml`、`index.wxss`。
- 场景库 Tab、模板列表和标签：改 `pages/scenario-library/*`。
- 清单详情交互：改 `pages/checklist/*`。
- 编辑清单流程：改 `pages/scenario-editor/*`。
- 场景图标：放在 `assets/icons/scenario/`，并同步更新图标映射。
