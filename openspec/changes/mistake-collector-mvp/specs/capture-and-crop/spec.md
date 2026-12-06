# Spec Delta

## Purpose

提供面向移动端拍照和桌面端上传的拍错题入口、OCR 自动框选切题与降级手动框选机制，以及支持选错题、加错题、减错题的交互式切题工作台与批量归档入库能力。

## ADDED Requirements

### Requirement: 移动端拍照与桌面端图片上传
The system SHALL allow authenticated users to capture a photo using a mobile device camera or select/drag-and-drop a local image file on desktop and mobile, validate image format and size, and load it into the cropping workbench.

#### Scenario: 移动端调起相机拍照或相册选图
- **WHEN** 已登录用户在移动端浏览器点击“拍错题 / 选择图片”并完成拍照或从相册选图（JPEG/PNG/WebP）
- **THEN** 系统在前端加载图片并修正方向后展示在切题工作台画布中，同时自动触发切题识别流程

#### Scenario: 桌面端拖拽或选择本地图片
- **WHEN** 已登录用户在桌面浏览器点击上传区域或将本地试卷图片拖拽放入工作台
- **THEN** 系统校验图片格式与大小（不超过 15MB）通过后在工作台画布中展示原图并准备切题

#### Scenario: 上传不支持的文件格式或超大文件
- **WHEN** 用户选择非图片文件或超过大小限制的文件
- **THEN** 系统阻止加载并在页面提示清晰的格式或体积限制错误

### Requirement: OCR 自动框选切题与降级手动框选
The system SHALL submit the uploaded sheet image to a server-side OCR segmentation endpoint that returns normalized question bounding boxes and optional recognized text, and MUST gracefully fall back to manual box drawing when OCR is unconfigured, returns no boxes, or fails.

#### Scenario: OCR 服务正常返回自动切题框
- **WHEN** 图片上传至切题工作台后，服务端 OCR 接口成功识别出试卷中的多道题目区域
- **THEN** 工作台在原图对应位置渲染出所有带有编号和默认选中状态的矩形裁剪框，并保留识别出的题干文本用于后续检索

#### Scenario: OCR 未配置或调用失败时降级为手动框选
- **WHEN** 服务端未配置 OCR 外部凭据、OCR 接口超时或返回错误
- **THEN** 接口返回明确的非阻塞状态标识与提示文案，工作台保持可用并自动切换为手动框选模式，允许用户直接在图上拖拽新建裁剪框

### Requirement: 裁剪框交互微调
The system SHALL allow users to drag to reposition and resize any question bounding box on the sheet image, clamping coordinates within image boundaries.

#### Scenario: 手动拖动与缩放微调裁剪框
- **WHEN** 用户在切题工作台上选中任意题目框并拖动其主体或边缘/角点控制柄
- **THEN** 该裁剪框实时更新位置与尺寸并限制在图片有效像素范围内，确保题干完整且不越界

### Requirement: 切题工作台选错题、加错题与减错题
The system SHALL enable users on the cropping workbench to select or deselect candidate question boxes (选错题), draw new manual question boxes (加错题), and remove unwanted or misdetected boxes (减错题) before saving.

#### Scenario: 选错题（勾选或取消勾选待入库题目）
- **WHEN** 自动切题生成 5 个候选框时，用户取消勾选其中做对的 3 道题，仅保留勾选 2 道错题（或使用全选/反选按钮）
- **THEN** 工作台实时更新已选错题计数为 2，且后续批量入库仅保存被勾选的错题

#### Scenario: 加错题（在自动切题后手动新增漏框题目）
- **WHEN** 自动切题遗漏了某道错题或用户需要拆出额外一题，用户点击“+ 加错题（手动框选）”并在原图空白或漏框区域拖拽绘制矩形框
- **THEN** 工作台新增一个带编号且默认处于选中状态的候选错题框，并允许继续微调大小与位置

#### Scenario: 减错题（从切题结果中移除多余或误框题目）
- **WHEN** 用户点击某个候选错题框上的删除/移除按钮（“- 减错题”）
- **THEN** 该候选框立即从当前切题工作台列表中移除，且剩余候选框数量与已选计数同步更新

### Requirement: 批量裁剪与归属学科入库
The system SHALL crop each selected bounding box into an independent image, associate the batch with the chosen subject (and optional note) under the authenticated user's account, and persist all selected mistakes to local SQLite and per-user image storage.

#### Scenario: 选择学科并批量保存选中的错题
- **WHEN** 用户在工作台已勾选至少 1 道错题、选定目标学科（默认可选“未分类”或任一已有学科），点击“保存选中错题入库”
- **THEN** 系统将每个选中裁剪框精确裁切为独立错题图片并上传至服务端，在当前用户账号下批量生成对应数量的错题记录与独立图片文件，完成后提示成功数量并支持跳转错题列表查看

#### Scenario: 未选中任何错题时阻止提交
- **WHEN** 当前已选错题数量为 0 时用户点击保存按钮
- **THEN** 系统禁用或阻止提交并提示用户至少勾选或框选一道错题
