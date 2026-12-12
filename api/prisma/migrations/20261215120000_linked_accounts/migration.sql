-- Linked accounts: Telegram sign-in/link and X link; Google id and email become optional (Telegram-only users)
ALTER TABLE "User" ALTER COLUMN "googleId" DROP NOT NULL,
ALTER COLUMN "email" DROP NOT NULL,
ADD COLUMN "telegramId" TEXT,
ADD COLUMN "telegramUsername" TEXT,
ADD COLUMN "xId" TEXT,
ADD COLUMN "xUsername" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "User_telegramId_key" ON "User"("telegramId");

-- CreateIndex
CREATE UNIQUE INDEX "User_xId_key" ON "User"("xId");
