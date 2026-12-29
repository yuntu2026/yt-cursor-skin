# YT 角色光标工坊

![胡桃扶着带有红金镶边的箭头](docs/images/cover.q90.webp)

给 Codex 一张角色或宠物照片，做出 **11 枚静态光标和 4 枚动态光标**。先在网页里试着点中红点，再决定要不要换掉 Windows 的鼠标指针。

## [📖 查看文字版教程 ↗](https://www.yuntuagi.cn/learning/tools/yt-cursor-skin)

| 想做什么 | 从这里开始 |
| --- | --- |
| 直接用视频里的 Windows 光标 | [胡桃 · 宿雪桃红 ZIP](https://github.com/yuntu2026/yt-cursor-skin/releases/download/v2.1.0/yt-cursor-skin-hutao-win.zip) · [神里绫华 · 花时来信 ZIP](https://github.com/yuntu2026/yt-cursor-skin/releases/download/v2.1.0/yt-cursor-skin-ayaka-win.zip) |
| 用自己的照片做一套 | [让 Codex 帮我安装](#在-codex-中使用) · [下载 Skill ZIP](https://github.com/yuntu2026/yt-cursor-skin/releases/latest/download/yt-cursor-skin.zip) · [豆包工作](#在豆包工作中试用) |
| 在 Mac 上试用或导出 | [下载 Apple 芯片版](https://github.com/yuntu2026/yt-cursor-skin/releases/download/mac-v1.0.0/yt-cursor-skin-mac-arm64.zip) · [查看导出范围](#mac-preview) |
| 先看看效果 | [16 种画风对照](#选画风) · [试用与还原](#cursor-preview) |

两套都是日系赛璐璐风格的非官方同人作品，仅供个人免费试用。完整解压后打开 `光标试用.html`，无需安装 Skill。Windows 10 / 11 用户可用包内的未签名程序安装或还原。[成品包校验值](https://github.com/yuntu2026/yt-cursor-skin/releases/download/v2.1.0/yt-cursor-skin-examples-SHA256SUMS.txt)

当前源码按 MIT 协议开放。历史发行包按随包许可使用。[查看许可](LICENSE.txt) · [版本与校验文件](https://github.com/yuntu2026/yt-cursor-skin/releases/latest)

**第一次制作**　先选一张轮廓清楚的照片，让助手做普通箭头。看清箭尖后再生成整套。制作需要能读图、生图和保存文件的助手，生图可能消耗你的模型额度。

每枚光标都带有 32、48、64、96 像素四档尺寸。看下面的箭头，红金镶边取自角色的披肩和镜框。换成自己的宠物，也可以让尾巴上的环纹沿着箭杆延伸。

![帮助选择、后台运行、忙碌和精确选择的四种动态效果](docs/images/motion.gif)

## Windows 成品怎么用

拿到成品套装后，解压并双击 `光标试用.html`。用箭尖点红点，再切到「忙碌」看动画。完整 Windows 包中的 `一键安装.exe` 和 `一键还原.exe` 用来切换与恢复系统方案。安装程序未签名，请先阅读[安装说明](#cursor-preview)。

[正式版本记录](https://github.com/yuntu2026/yt-cursor-skin/releases/latest) · [小红书宣传图](#可选的小红书宣传图)

<a id="mac-preview"></a>

## Mac 试用与导出

[下载 Apple 芯片 Mac 版](https://github.com/yuntu2026/yt-cursor-skin/releases/download/mac-v1.0.0/yt-cursor-skin-mac-arm64.zip) · [校验清单](https://github.com/yuntu2026/yt-cursor-skin/releases/download/mac-v1.0.0/SHA256SUMS-MAC.txt)

macOS 13 起。解压打开 YT-Cursor.app，导入透明 PNG，点击左侧图像校准热点，移到右侧试用。也可以打开离线工坊，在浏览器中制作 15 枚指针，下载试用 HTML，回到 Mac 应用导入并切换。热点调整仅对当前选中项有效，切换前请先导出。

导出仅将当前第一帧写为单枚静态箭头 .cape，系统级应用依赖第三方 [Mousecape](https://github.com/alexzielenski/Mousecape)。尚未验证各系统版本的应用和恢复。工坊不改系统设置，Windows 的 CUR、ANI 和安装程序仅供 Windows 使用。

本机临时签名，未经 Apple 公证，系统可能限制打开。遵循设备安全策略。

<details>
<summary>开发者选读 · 从源码构建 Mac 应用</summary>

已安装 Xcode 命令行工具的 Apple 芯片 Mac 可在源码根目录运行 `bash macos/build.sh` 构建至新的 `build/mac` 目录。

</details>

## 在 Codex 中使用

从 v2.1.0 起，正式版 Skill ZIP 自带更新检查。旧用户先备份并换装一次新版，保留自己的作品目录。支持执行命令的助手每次使用前可用 Python 3.9+ 检查 GitHub 正式版，校验下载后备份并更新。无需额外安装云途工具，不发送照片或作品。离线、缺少 Python 或本地文件有改动时沿用现有版本。可在安装目录创建 `.no-update` 关闭检查。备份在 skills 同级的 `.yt-backups` 下。此功能仅更新 Skill。

在 Codex 里发下面这句话，安装后重新打开 Codex。

> 帮我从 https://github.com/yuntu2026/yt-cursor-skin 的正式发布页下载制作技能 yt-cursor-skin.zip，核对同版校验清单，安装到我的全局技能目录。检查 SKILL.md 能否正常读取，如果已经装过，先告诉我版本和本地改动。

也可以自己解压，把包含 `SKILL.md` 的整层 `yt-cursor-skin` 文件夹放进 Windows 的 `%USERPROFILE%\.codex\skills\`。新开对话，附上参考图，试试下面这句话。

> $yt-cursor-skin 用附件里的小熊猫做一套「林间邮差」鼠标指针，选 05 十字绣布贴风。把尾巴上的环纹做成箭杆的绣边。

下载包只含技能说明、模板和源码。页面里的角色仅供演示，制作时请带上自己的参考图。

## 在豆包工作中试用

1. 下载上面的 `yt-cursor-skin.zip`。在个人版豆包桌面端打开「豆包工作」，进入「插件·技能」，找到添加或上传技能的入口。
2. 选择下载的 ZIP。如果客户端要求选择文件夹，先解压，再选直接包含 `SKILL.md` 的 `yt-cursor-skin` 文件夹。
3. 新建工作任务，选择「本地电脑」，附上能看清脸、服装和配饰的参考图。把下面这句话里的角色、服装和画风换成你喜欢的就行。

> 请用 yt-cursor-skin，按附件给《原神》胡桃做一套「宿雪桃红」Windows 光标，选 12 日系赛璐璐。箭头也要有红披肩和金色镜框的特点。先给我试用页和光标文件，暂时不安装。

Windows 本地已验证光标导出和宣传图制作。豆包个人版从导入到出图的完整流程仍待实测，入口和执行权限可能随客户端版本变化。只有生图能力的助手可以画图稿，导出光标还需要读写文件和运行制作工具的能力。

## 选画风

同一个神里绫华「花时来信」，换一种画法，箭头的质感也会变。喜欢纸张的层次可以选 **02 剪纸浮雕风**，想要通透的金边可以选 **10 压花琉璃风**。直接发画风名或编号就行，多选会分别做成独立套装。

[![神里绫华「花时来信」16 种画风对照图，按行从左到右依次为 01 至 16](docs/images/styles.q90.webp)](docs/images/styles.png)

| 编号 | 画风 | 箭头和功能符号怎么画 |
| --- | --- | --- |
| 01 | 水彩贴纸风 | 水彩叠染配模切白边，箭尖用干笔收锋 |
| 02 | 剪纸浮雕风 | 错层纸边沿折角露出，纸层内侧留窄阴影 |
| 03 | 浮世绘动漫风 | 木版墨线配动漫神态，标志用刀刻留白 |
| 04 | 孔版复古漫画风 | 双色叠印配漫画网点，细杆保持实色 |
| 05 | 十字绣布贴风 | 交叉针脚铺色，整圈锁边勾出布贴 |
| 06 | 黑光霓虹徽章风 | 荧光内沿配徽章切面，亮光收在轮廓内 |
| 07 | 油画软陶风 | 用厚涂表现软陶体积，箭面饱满有棱角 |
| 08 | 涂鸦潮玩风 | 喷绘色块配亮面玩具，色带随轮廓转折 |
| 09 | 铅笔淡彩绘本风 | 铅笔勾线配薄彩，短排线落在宽边内 |
| 10 | 压花琉璃风 | 压印纹样封入琉璃，短弧高光提亮包边 |
| 11 | 柔粉彩贴纸风 | 柔和双色滚边、短高光 |
| 12 | 日系赛璐璐 | 深轮廓、硬边切面和反光 |
| 13 | 奶油手绘风 | 铅笔边线、内部蜡笔纹理 |
| 14 | 粗线表情包风 | 粗色带、饱满的单色徽记 |
| 15 | 像素风 | 阶梯轮廓和像素嵌线 |
| 16 | 极简团子风 | 一条色边和精简几何图案 |

**用过旧版的朋友请留意**，v2.0.0 起编号和上图一致。旧版的「02 日系赛璐璐」现在是「12 日系赛璐璐」。照着旧教程做时，直接写画风名最方便。已有工程请看[旧编号换算](references/production.md#旧工程的编号)。

01–10 的绘画媒介参考了 Midjourney 官方的 [Art of Prompting](https://docs.midjourney.com/hc/en-us/articles/32835253061645-Art-of-Prompting)。中文名、融合方式和光标提示词由本项目设计，使用时无需 Midjourney 账号。

<a id="cursor-preview"></a>

## 试用、安装和还原光标

解压做好的光标套装，打开 `光标试用.html`。选一枚指针，把鼠标移进试用区，试着点中红点。下图选了 96 像素的手写指针，点击位置就在钢笔尖。试用页只在当前网页生效。

![胡桃主题离线试用页，包含 15 枚光标、尺寸选择和点击测试区](docs/images/tryout.q90.webp)

- **安装**时，在 Windows 完整版的画风文件夹里双击 `一键安装.exe`，只改当前用户的 15 项光标设置。
- **还原**时，双击 `一键还原.exe`。即使连续换过几套，也会恢复到首次安装前的设置。备份只记录路径，请保留原有自定义光标文件。

安装程序由本机编译，未签名。备份与安装副本保存在 `%LOCALAPPDATA%\YT-Cursor-Skin\v1`。如果设备限制运行未签名程序，可按[使用说明](assets/使用说明.txt)手动切换。

## 可选的小红书宣传图

光标做好后，助手会问你要不要做宣传图。确认后，它会用这套光标和实际动画帧做三张 **1200 × 1600** 竖图，单独打包，不会自动发布。

下面是胡桃「宿雪桃红」的日系赛璐璐套装。点击任一张查看原图。

| 主题封面 | 15 枚指针图鉴 | 4 组动效分解 |
| :---: | :---: | :---: |
| [![胡桃扶着红金镶边箭头的主题封面](docs/images/promo-cover.q90.webp)](docs/images/promo-cover.png) | [![胡桃全套指针，星标标出四枚动态指针](docs/images/promo-catalog.q90.webp)](docs/images/promo-catalog.png) | [![四组动态指针，每组截取三个实际动画帧](docs/images/promo-motion.q90.webp)](docs/images/promo-motion.png) |

保留了制作工程，也可以稍后[补做宣传图](references/production.md#小红书宣传图)。在原来的任务里说一句就行。

> 请用刚才那套光标补做小红书封面、全套图鉴和动效分解，单独打包给我。

## 制作环境

- **Windows 10 / 11 完整版**需要助手能执行本地命令，系统有 .NET Framework 编译器和 Edge 或 Chrome。无需另外安装 Node.js 或 Python。
- **离线浏览器版**适合本地命令受限的情况。打开助手交付的导出页下载 ZIP，或用 `assets/studio.html` 载入四张图稿。浏览器版需在 Windows 鼠标属性里手动应用。
- **已有 Node.js 环境**可用 `scripts/kit.cjs`。依赖、图稿规格和校验步骤见[制作与验收](references/production.md)。

## 常见问题

<details>
<summary>以前装过，怎么接上自动更新？</summary>

先备份原来的 Skill 文件夹。下载最新版制作 Skill ZIP，完整解压后替换同名目录，再开一个会话。只下载成品或试用程序不会安装更新器。
</details>

<details>
<summary>每次使用都要重新下载吗？</summary>

不用。助手先查询正式版版本号，有新版才下载并核对 SHA-256。更新器只用 Python 标准库。没有命令执行权限时可以手动下载新版。
</details>

<details>
<summary>我改过文件，更新时会丢吗？</summary>

如果发现安装文件变化或多出文件，自动替换会停止。请另存自己的改动。需要还原时，退出使用中的工具，把备份目录中的旧版恢复到原来的安装位置。
</details>

## 使用与分享

这个项目采用 [MIT 协议](LICENSE.txt)，你可以免费使用、修改，也可以用它接单赚钱。

如果它真的帮你赚到了钱，欢迎回来告诉我一声。我也挺想知道，大家用它做出了什么有意思的东西。

如果觉得好用，欢迎给项目点个 Star。

## 素材与第三方权利

示例中的胡桃与神里绫华为《原神》角色，角色版权归米哈游所有。本许可不授予这些角色或其他第三方素材的使用权。

---

想学 AI，欢迎来社群一起做项目。想聊工具开发或企业培训，可以加微信 `TQwendao`（云途本人）。

<p align="center"><a href="https://www.yuntuagi.cn/learning"><picture><source media="(max-width: 740px)" srcset="https://raw.githubusercontent.com/YuntuTech/.github/main/profile/links/study-small.q90.webp"><img src="https://raw.githubusercontent.com/YuntuTech/.github/main/profile/links/study.q90.webp" width="24%" alt="免费AI学习"></picture></a> <a href="https://www.yuntuagi.cn/software/skills"><picture><source media="(max-width: 740px)" srcset="https://raw.githubusercontent.com/YuntuTech/.github/main/profile/links/download-small.q90.webp"><img src="https://raw.githubusercontent.com/YuntuTech/.github/main/profile/links/download.q90.webp" width="24%" alt="开源项目下载"></picture></a> <a href="https://www.yuntuagi.cn/enterprise?tab=services"><picture><source media="(max-width: 740px)" srcset="https://raw.githubusercontent.com/YuntuTech/.github/main/profile/links/services-small.q90.webp"><img src="https://raw.githubusercontent.com/YuntuTech/.github/main/profile/links/services.q90.webp" width="24%" alt="企业服务"></picture></a> <a href="https://www.yuntuagi.cn/community"><picture><source media="(max-width: 740px)" srcset="https://raw.githubusercontent.com/YuntuTech/.github/main/profile/links/join-small.q90.webp"><img src="https://raw.githubusercontent.com/YuntuTech/.github/main/profile/links/join.q90.webp" width="24%" alt="加入云途"></picture></a></p>
