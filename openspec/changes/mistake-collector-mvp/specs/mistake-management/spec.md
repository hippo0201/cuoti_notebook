# Spec Delta

## Purpose

为用户提供个人错题的日常管理、单题手动补录、多维筛选检索与沉浸式看错题体验，覆盖从错题查漏、详情复盘到编辑与清理的全生命周期操作。

## ADDED Requirements

### Requirement: 错题列表展示与多维筛选检索
The system SHALL display only the authenticated user's saved mistakes in a responsive list/grid, supporting filtering by subject, keyword search across OCR text and user notes, and sorting by creation or update time.

#### Scenario: 按学科筛选错题
- **WHEN** 已登录用户在错题本页面选择某一学科标签（如“数学”或“未分类”）
- **THEN** 列表仅展示当前用户在该学科下的错题缩略图、所属学科标签、错因摘要及录入时间

#### Scenario: 按关键词搜索与时间排序
- **WHEN** 用户在搜索框输入题目关键词或错因关键字，并切换“最新优先”或“最早优先”排序
- **THEN** 系统基于当前用户的错题识别文本与备注实时过滤并按指定时间顺序展示匹配结果

#### Scenario: 错题本为空或筛选无结果
- **WHEN** 当前用户尚无错题或当前筛选条件无匹配记录
- **THEN** 页面展示清晰的空状态引导（引导前往“拍错题”或“手动加错题”，或提供“重置筛选”操作）

### Requirement: 单题手动加错题
The system SHALL provide a standalone manual entry flow allowing authenticated users to upload a single cropped mistake image (or enter question text/notes with an uploaded image), assign a subject, and save it directly as a mistake record.

#### Scenario: 手动上传单道错题并保存
- **WHEN** 已登录用户点击“手动加错题”，上传单题图片、选择归属学科并填写错因备注后提交
- **THEN** 系统校验通过后保存图片到该用户目录并在数据库新增一条错题记录，随后在错题列表中可见

### Requirement: 看错题详情与沉浸式看图
The system SHALL provide a mistake detail view where the owner can inspect the full-resolution cropped mistake image with zoom/fit controls, read OCR text and personal notes, and navigate directly to the previous or next mistake in the current filtered set.

#### Scenario: 打开看错题详情并放大查看图片
- **WHEN** 已登录用户点击错题列表中的任意一道错题进入看题详情页
- **THEN** 页面展示高清晰度错题图片（支持点击放大/还原或缩放查看细节）、所属学科标签、录入时间、识别文本与错因备注

#### Scenario: 在看错题页面快速切换上一题与下一题
- **WHEN** 用户在错题详情页点击“上一题”或“下一题”按钮
- **THEN** 页面平滑切换展示同账号当前筛选序列中的相邻错题，并在首题/末题时明确禁用对应方向切换按钮

### Requirement: 编辑错题信息
The system SHALL allow the owning user to update a mistake's assigned subject, recognized text, and personal notes/error analysis, persisting changes with an updated timestamp.

#### Scenario: 修改错题归属学科与错因备注
- **WHEN** 已登录用户在错题详情页或编辑弹窗中修改该题目的归属学科（如从“未分类”改至“物理”）并更新错因备注后保存
- **THEN** 系统校验归属权后更新数据库记录与 `updated_at` 时间戳，并在界面即时反映最新学科和备注内容

### Requirement: 删除错题与图片清理（减错题）
The system SHALL allow the owning user to delete any of their saved mistakes after confirmation, removing both the database record and its associated local cropped image file.

#### Scenario: 在错题管理或看题页面删除错题
- **WHEN** 已登录用户点击“删除错题”并在确认弹窗中确认删除
- **THEN** 系统删除数据库中的该错题记录并同步清理服务端对应的本地裁剪图片文件，列表计数与当前展示随之更新
