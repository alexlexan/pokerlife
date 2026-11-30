-- AlterTable
ALTER TABLE "Event" ADD COLUMN     "entries" INTEGER;

-- AlterTable
ALTER TABLE "Festival" ADD COLUMN     "coverUrl" TEXT,
ADD COLUMN     "guarantee" DOUBLE PRECISION,
ADD COLUMN     "guaranteeCurrency" TEXT,
ADD COLUMN     "playersLeft" INTEGER;

-- AlterTable
ALTER TABLE "Player" ADD COLUMN     "city" TEXT,
ADD COLUMN     "titles" INTEGER;
