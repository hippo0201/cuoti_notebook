# Spec Delta

## Purpose

为用户提供个人维度的学科分类管理能力，支持默认学科初始化、自定义学科增删改查排序以及删除学科时的错题安全迁移，保障错题归档有序。

## ADDED Requirements

### Requirement: 新用户默认学科初始化
The system SHALL automatically provision a set of default subjects for each newly registered user, including a protected default subject named `未分类` and common study subjects (`数学`、`语文`、`英语`、`物理`、`化学`).

#### Scenario: 注册后自动生成默认学科
- **WHEN** 新用户完成账号注册并首次进入学科列表或拍错题页面
- **THEN** 系统返回归属该用户的默认学科列表，其中包含不可删除的 `未分类` 以及 `数学`、`语文`、`英语`、`物理`、`化学`

#### Scenario: 多用户学科相互独立
- **WHEN** 用户 A 新增或重命名了自己的学科
- **THEN** 用户 B 的学科列表保持不变，不会受到用户 A 操作的影响

### Requirement: 新增与重命名学科
The system SHALL allow authenticated users to create custom subjects and rename existing custom subjects, while preventing duplicate subject names under the same user account.

#### Scenario: 新增自定义学科成功
- **WHEN** 已登录用户输入非空且不超过 20 个字符的学科名称（如“生物”）并提交创建
- **THEN** 系统将该学科持久化到该用户名下并返回完整学科信息（含唯一 ID 与当前错题数量 `0`）

#### Scenario: 同用户下创建或重命名为重复学科名
- **WHEN** 已登录用户尝试创建或重命名为同一账号下已存在的学科名称（忽略首尾空格）
- **THEN** 系统拒绝保存并返回 `409 Conflict` 及提示（“学科名称已存在”）

#### Scenario: 重命名受保护的默认学科被限制或正常更新普通学科
- **WHEN** 已登录用户尝试修改普通学科的名称
- **THEN** 系统更新该学科名称并保持其下原有错题的关联关系不变；当尝试修改 `未分类` 名称时系统拒绝修改并返回提示

### Requirement: 学科排序与错题计数展示
The system SHALL return the authenticated user's subjects ordered by custom sort order with accurate per-subject mistake counts, and allow users to adjust display order.

#### Scenario: 查看学科列表与各学科错题数
- **WHEN** 已登录用户进入学科管理页面或筛选栏
- **THEN** 系统按 `sort_order` 升序展示该用户的全部学科，并准确显示每个学科当前关联的错题总数

#### Scenario: 调整学科显示顺序
- **WHEN** 已登录用户在学科管理页面调整学科排序（上移/下移或提交新排序列表）
- **THEN** 系统持久化更新后的 `sort_order`，刷新页面后仍保持新的排序结果

### Requirement: 删除学科与错题自动迁移
The system SHALL allow authenticated users to delete custom subjects, prevent deletion of the protected `未分类` subject, and automatically migrate all mistakes under a deleted subject to `未分类` within an atomic transaction.

#### Scenario: 删除包含错题的自定义学科
- **WHEN** 已登录用户确认删除一个当前关联有 3 道错题的自定义学科（如“地理”）
- **THEN** 系统在同一事务内将该 3 道错题的归属学科迁移至该用户的 `未分类` 学科并删除“地理”学科，且 `未分类` 的错题计数相应增加 3

#### Scenario: 尝试删除受保护的「未分类」学科
- **WHEN** 已登录用户尝试通过页面或 API 删除 `未分类` 学科
- **THEN** 系统拒绝删除并返回 `400 Bad Request` 及提示（“默认「未分类」学科不可删除”）
