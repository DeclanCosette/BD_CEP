-- 本地开发账号：管理员账号/密码（仅开发环境使用，生产登录仍走企业微信 OAuth）
ALTER TABLE "users" ADD COLUMN "username" TEXT,
ADD COLUMN "password_hash" TEXT;

CREATE UNIQUE INDEX "users_username_key" ON "users"("username");
