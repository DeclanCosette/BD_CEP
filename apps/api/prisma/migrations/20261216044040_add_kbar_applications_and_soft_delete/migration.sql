-- AlterTable
ALTER TABLE "kbars" ADD COLUMN     "deleted_at" TIMESTAMP(3),
ADD COLUMN     "deleted_by" TEXT;

-- CreateTable
CREATE TABLE "kbar_applications" (
    "id" TEXT NOT NULL,
    "applicant_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "kbar_id" TEXT,
    "reviewer_id" TEXT,
    "review_reason" TEXT,
    "reviewed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "kbar_applications_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "kbar_applications_status_created_at_idx" ON "kbar_applications"("status", "created_at");

-- CreateIndex
CREATE INDEX "kbar_applications_applicant_id_status_idx" ON "kbar_applications"("applicant_id", "status");

-- CreateIndex
CREATE INDEX "kbar_applications_name_idx" ON "kbar_applications"("name");
