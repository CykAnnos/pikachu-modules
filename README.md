# Pikachu 影视 · 统一在线站源仓库

本仓库为 **Pikachu 影视（`CykAnnos/guoapp_g`）** 专属的统一在线站源托管仓库，所有自建与精选站源均按模块目录清晰隔离，统一由根目录 [`index.json`](./index.json) 索引并提供 SHA-256 完整性校验。

## 目录结构

```text
pikachu-modules/
├── index.json                  # 应用内在线仓库总索引
└── modules/
    ├── hongguo/                # 红果（短剧 · 漫剧 · AI 剧）
    ├── pikachu_duanju/         # 精选短剧（国内直连双库聚合）
    ├── pikachu_riju/           # 专业日剧（三库日剧/日综/动漫）
    ├── yinhuadm/               # 樱花动漫（纯中文动漫）
    ├── girigirilove/           # GiriGiri愛動漫（日番/剧场版）
    ├── dramasq/                # DramasQ 韓劇（韩剧/台剧/日剧）
    ├── juchangtv/              # 剧场TV（7大频道综合影视）
    ├── kankanya/               # 看看鸭（多线路综合影视）
    ├── jinying/                # 金鹰资源（MacCMS 采集）
    ├── uku/                    # U酷资源（MacCMS 采集）
    └── zy360/                  # 360资源（MacCMS 采集）
```

> 所有收录模块均为非限制级（`adult: false`），并支持应用内一键下载安装与 SHA-256 校验。
