# 初赛技术验证 · 队员 B

本目录独立于正式 App，适用于现场采集。真实答卷、音频和密钥不得提交。AI 辅助编写，B 需复核测量逻辑，A 需核对端侧行为与材料匿名性。

## 1. 问卷与访谈

线上收集可复制同目录《问卷导入.txt》到问卷平台的文本导入区。第一题选不同意时立即结束，不再采集其余答案。关闭选项乱序、身份和联系方式收集，核对平台隐私提示，预览两种授权路径后再自行发放。不要同时向同一人发放线上和现场两版。

下载答卷后只复制五道题的答案列，不带标题、IP、时间、账号等信息，粘贴为 UTF-8 制表符文本 private/answers.tsv。支持原选项文字或从 1 开始的原顺序编号。先核对去重，再在本目录执行 node import.mjs，生成 private/survey.csv 与 private/survey.md。已有 survey.csv 时停止，避免覆盖。答卷不足会明确标注。

双击 form.html，在一台设备上轮流填写，收集 30–50 份。仅当前页面暂存，离开前点「导出匿名 CSV」，把最后一次完整导出放在本目录的 private/survey.csv。不同场次合并时先人工去重，再重新连续编号。若已有答卷，按 survey-template.csv 转录，选项见网页。原问题含义不同时须先对齐口径，不能推断受访人答案。

访谈 5–8 人，每人约 5 分钟。先说明自愿参加，可退出，无需透露身份、诊断或具体私事，不录音。询问：

1. 最近一次想找人聊聊时，你在做什么？通常会怎么处理？
2. 哪一点会让你放弃使用陪伴工具？有什么功能应该默认关闭？
3. 如果首版只能保留一个功能，你会选哪个？为什么？有没有它反而会打扰你的场合？

经受访者确认后，按 interview-template.csv 填写 private/interview.csv。每人一行。id 为唯一正整数，同意为 true；拒绝则不记录或只填编号、false 和空选项。context 从 study 学业、relation 人际、sleep 睡眠、other 其他中选；barrier 从 privacy 隐私、quality 质量、access 使用不便、other 其他中选；priority 从 listen 倾听、track 记录、exercise 调节、support 求助中选。无法归类时保留待复核，勿强填。归纳反例，记录其对优先级的影响。单选计数不等于定性访谈结论。

在本目录运行以下命令，自动汇总已有文件到 private，数据不足也会注明。请保留原始文件的本地备份。

    node summarize.mjs

## 2. 真实语音链路

本轮验证原型使用 Kotlin、Android 12+ 端侧 ASR、Windows Node 24/26 本地转发、通义千问 qwen-plus SSE、离线中文 TTS。原始语音、识别文本均不上传。手机识别固定句成功后，只发空 POST；电脑以预设测试句调用模型。API 费用按供应商计费，关闭转发后停止请求。仅连接受信任的测试机，密钥只在电脑上输入。正式 Android 8 兼容方案与串流 ASR、分句 TTS 仍需单独验证。

1. Android Studio 打开 android 目录，使用 SDK 35、Gradle 8.9、JDK 17 或 21 构建 debug 版。选支持端侧普通话识别和离线中文合成的 Android 12+ 手机，开启 USB 调试并允许本次连接。只接一台设备。若缺离线引擎，先安装系统离线语音包，禁止静默回落到在线识别。
2. Android Studio 点击 Run。以 vivo X200s 为例，在系统设置中搜索「USB 调试」和「文字转语音」，按手机实际界面设置。离线演示不用账号、转发服务或网络。保持两个选框未勾选，点击开始，允许麦克风权限后再点击一次，说「今天学习有点累」。若系统没有提供 Android 标准端侧识别或中文离线语音包，页面会提示停止。不要改为上传录音。离线固定回复只验证识别和合成，不计入模型指标。
3. 双网实测需另接真实服务。电脑连校园网，手机通过 USB 连接，运行 live 命令，在本机隐藏提示中输入已开通中国内地站点 qwen-plus 的 DashScope 密钥。看到 LIVE 后才勾选「使用电脑模型」。每次仅点一次，等待状态更新。失败也记入尝试次数。
4. 校园网测试后，把电脑网络切换为手机热点，确认路由后再勾选热点，重复测试。建议每种网络至少 30 次，固定设备、距离、语速、音量和模型，记录机型、系统及网络条件。同一轮开始前在全新测试安装下运行，避免混入历史记录。
5. 在第二个终端执行 export，从 debug 应用私有目录导出到 private/voice.jsonl 和 private/voice.md。导出会覆盖本地同名文件，请先备份之前批次。结束时 Ctrl+C 退出转发，必要时运行 stop，关闭 USB 调试。

    powershell -NoProfile -File .\collect.ps1 live
    node device.mjs export
    node device.mjs stop

如本机策略不允许 PowerShell 脚本，改在普通 PowerShell 窗口逐行执行以下命令。仅在当前终端保留密钥，最后一行在退出转发后执行。

    $secret = Read-Host 'DashScope API key' -AsSecureString
    $env:DASHSCOPE_API_KEY = [System.Net.NetworkCredential]::new('', $secret).Password
    node device.mjs live
    Remove-Item Env:DASHSCOPE_API_KEY

各指标按同一设备单调时钟计算，从 onEndOfSpeech 到识别定稿、首个非空模型文本片段、首块合成音频、播放完成。首字目标 ≤1500 ms，整句目标 ≤3000 ms。首音 PCM 不保证已从扬声器发声；播放完成含播音时长。断句前的静音检测未计入，手机到电脑走 USB，云请求走电脑所选网络。成功样本使用最近秩 P50/P95；另列超限和失败，不以失败缺失的时延填零。此原型不代表完整移动端直连时延。

## 3. 复核

仓库根目录运行 node --test validation/*.test.mjs validation/field/*.test.mjs。模拟供应商测试验证协议，不计入实测。统计前确认授权和匿名化，异常值不随意剔除。将汇总填入 acceptance.md，由另一人复核后用于计划书。
