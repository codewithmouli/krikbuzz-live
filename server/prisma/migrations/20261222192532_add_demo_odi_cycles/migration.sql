
/*
  Add support for 50-over ODI demo match cycles.

  Existing records are preserved.
  Existing Prediction foreign keys are restored.
*/

-- Drop existing foreign keys
ALTER TABLE `ball`
DROP FOREIGN KEY `Ball_matchId_fkey`;

ALTER TABLE `prediction`
DROP FOREIGN KEY `Prediction_matchId_fkey`;

ALTER TABLE `prediction`
DROP FOREIGN KEY `Prediction_userId_fkey`;

-- Drop old indexes
DROP INDEX `Ball_matchId_innings_overNumber_idx` ON `ball`;

DROP INDEX `Prediction_matchId_points_idx` ON `prediction`;

DROP INDEX `Prediction_userId_matchId_innings_overNumber_key` ON `prediction`;

-- Add cycle number to Ball
ALTER TABLE `ball`
ADD COLUMN `cycleNumber` INTEGER NOT NULL DEFAULT 0;

-- Add ODI match fields
ALTER TABLE `match`
ADD COLUMN `cycleNumber` INTEGER NOT NULL DEFAULT 0,
ADD COLUMN `firstInningsLegalBalls` INTEGER NULL,
ADD COLUMN `firstInningsRuns` INTEGER NULL,
ADD COLUMN `firstInningsWickets` INTEGER NULL,
ADD COLUMN `phase` ENUM(
    'FIRST_INNINGS',
    'INNINGS_BREAK',
    'SECOND_INNINGS',
    'COMPLETED'
) NOT NULL DEFAULT 'FIRST_INNINGS',
ADD COLUMN `result` VARCHAR(255) NULL,
ADD COLUMN `target` INTEGER NULL;

-- Add cycle number to Prediction
ALTER TABLE `prediction`
ADD COLUMN `cycleNumber` INTEGER NOT NULL DEFAULT 0;

-- Create updated indexes
CREATE INDEX `Ball_matchId_cycleNumber_innings_overNumber_idx`
ON `ball`(`matchId`, `cycleNumber`, `innings`, `overNumber`);

CREATE INDEX `Prediction_matchId_cycleNumber_points_idx`
ON `prediction`(`matchId`, `cycleNumber`, `points`);

CREATE UNIQUE INDEX `Prediction_userId_matchId_cycleNumber_innings_overNumber_key`
ON `prediction`(`userId`, `matchId`, `cycleNumber`, `innings`, `overNumber`);

-- Restore Ball foreign key
ALTER TABLE `ball`
ADD CONSTRAINT `Ball_matchId_fkey`
FOREIGN KEY (`matchId`)
REFERENCES `match`(`id`)
ON DELETE CASCADE
ON UPDATE CASCADE;

-- Restore Prediction foreign keys
ALTER TABLE `prediction`
ADD CONSTRAINT `Prediction_matchId_fkey`
FOREIGN KEY (`matchId`)
REFERENCES `match`(`id`)
ON DELETE CASCADE
ON UPDATE CASCADE;

ALTER TABLE `prediction`
ADD CONSTRAINT `Prediction_userId_fkey`
FOREIGN KEY (`userId`)
REFERENCES `user`(`id`)
ON DELETE CASCADE
ON UPDATE CASCADE;