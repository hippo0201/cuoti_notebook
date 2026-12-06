# Spec Delta

## Purpose

提供基于本地持久化会话的用户注册、登录、登出与多账号数据隔离能力，确保每位用户的错题、学科及本地图片资产仅归属并服务于本人。

## ADDED Requirements

### Requirement: 用户账号注册
The system SHALL allow new users to register an account using a unique username and password, validate credential format, store only salted password hashes, and establish an authenticated session upon successful registration.

#### Scenario: 使用未占用用户名注册成功
- **WHEN** 访客提交符合格式要求且未被占用的用户名（1 至 32 个字符）和非空密码进行注册
- **THEN** 系统创建新用户账号，自动签发安全会话凭证并跳转至主工作区，同时为该用户初始化默认学科

#### Scenario: 用户名已被占用时注册失败
- **WHEN** 访客提交已存在的用户名（不区分首尾空白）进行注册
- **THEN** 系统拒绝创建账号并返回 `409 Conflict` 及明确的中文错误提示（如“该用户名已被注册”）

#### Scenario: 用户名或密码不符合校验规则
- **WHEN** 访客提交空用户名、超长用户名或空密码进行注册
- **THEN** 系统拒绝请求并返回 `400 Bad Request` 及具体字段校验提示

### Requirement: 用户登录与登出
The system SHALL authenticate returning users against stored salted password hashes, establish a persistent session across page reloads, and invalidate the active session upon logout.

#### Scenario: 使用正确凭据登录成功
- **WHEN** 已注册用户输入正确的用户名和密码提交登录
- **THEN** 系统验证密码通过后生成新的服务端会话并将 `HttpOnly` 会话 Cookie 写入浏览器，随后进入该用户的错题工作区

#### Scenario: 用户名或密码错误时拒绝登录
- **WHEN** 用户输入不存在的用户名或错误密码提交登录
- **THEN** 系统返回 `401 Unauthorized` 及统一提示（“用户名或密码错误”），且不泄露具体哪一项不匹配

#### Scenario: 用户主动登出
- **WHEN** 已登录用户点击“退出登录”
- **THEN** 系统使当前服务端会话失效并清除浏览器会话 Cookie，随后将页面重定向至登录页

### Requirement: 未登录拦截与多账号数据隔离
The system SHALL require a valid authenticated session for all protected pages, API endpoints, and image resources, and MUST restrict every read, write, and delete operation strictly to records owned by the authenticated user.

#### Scenario: 未登录用户访问受保护页面或接口
- **WHEN** 未携带有效会话凭证的请求访问错题管理、拍错题、学科管理页面或对应受保护 API
- **THEN** 页面请求重定向至登录页，API 请求返回 `401 Unauthorized`

#### Scenario: 用户尝试访问或操作他人所属资源
- **WHEN** 用户 A 已登录并请求读取、修改、删除用户 B 的学科、错题记录或错题图片地址
- **THEN** 系统校验资源归属与当前会话用户不一致后拒绝访问（返回 `403 Forbidden` 或 `404 Not Found`），且不返回任何属于用户 B 的数据或文件内容
