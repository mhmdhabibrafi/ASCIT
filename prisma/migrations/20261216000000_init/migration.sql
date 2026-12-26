-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "RoleName" AS ENUM ('SUPER_ADMIN', 'ADMIN_IT', 'STAF_IT', 'KEPALA_IT', 'MANAJEMEN');

-- CreateEnum
CREATE TYPE "AssetConditionStatus" AS ENUM ('BAIK', 'RUSAK_RINGAN', 'RUSAK_BERAT', 'LAYAK_GANTI', 'DIHAPUS');

-- CreateEnum
CREATE TYPE "AssetLifecycleStatus" AS ENUM ('PENGADAAN', 'PENERIMAAN', 'INSTALASI', 'AKTIF', 'DIPINDAHKAN', 'DIPINJAM', 'MAINTENANCE', 'DALAM_PERBAIKAN', 'RUSAK', 'LAYAK_GANTI', 'DIHAPUS');

-- CreateEnum
CREATE TYPE "MutationApprovalStatus" AS ENUM ('MENUNGGU', 'DISETUJUI', 'DITOLAK', 'DIBATALKAN');

-- CreateEnum
CREATE TYPE "WarrantyStatus" AS ENUM ('AKTIF', 'HAMPIR_HABIS', 'HABIS');

-- CreateEnum
CREATE TYPE "MaintenanceScheduleStatus" AS ENUM ('TERJADWAL', 'SELESAI', 'DIBATALKAN');

-- CreateEnum
CREATE TYPE "AiScoreStatus" AS ENUM ('AMAN', 'PERLU_DIPANTAU', 'DIREKOMENDASIKAN_UPGRADE', 'PRIORITAS_PENGGANTIAN');

-- CreateEnum
CREATE TYPE "AiRecommendationType" AS ENUM ('UPGRADE_PROCESSOR', 'UPGRADE_RAM', 'UPGRADE_STORAGE', 'UPDATE_OS', 'MAINTENANCE_BERKALA', 'GANTI_PERANGKAT', 'PANTAU_PERANGKAT', 'UPGRADE', 'REPLACE', 'DECOMMISSION');

-- CreateEnum
CREATE TYPE "AiPriority" AS ENUM ('rendah', 'sedang', 'tinggi', 'kritis');

-- CreateEnum
CREATE TYPE "AssetType" AS ENUM ('IT', 'VENDOR');

-- CreateEnum
CREATE TYPE "AnalysisMode" AS ENUM ('FAST', 'RECOMMENDED', 'FULL');

-- CreateTable
CREATE TABLE "Role" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "permissions" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Role_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "roleId" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SystemSetting" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "value" JSONB NOT NULL,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SystemSetting_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Unit" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Unit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Room" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "unitId" TEXT NOT NULL,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Room_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AssetCategory" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AssetCategory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Segment" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Segment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Brand" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Brand_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Vendor" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "contact" TEXT,
    "phone" TEXT,
    "email" TEXT,
    "address" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Vendor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Technician" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT,
    "specialty" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Technician_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OperatingSystem" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OperatingSystem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Asset" (
    "id" TEXT NOT NULL,
    "assetCode" TEXT NOT NULL,
    "assetName" TEXT NOT NULL,
    "categoryId" TEXT,
    "brandId" TEXT,
    "vendorId" TEXT,
    "unitId" TEXT,
    "roomId" TEXT,
    "segmentId" TEXT,
    "responsibleUserId" TEXT,
    "model" TEXT,
    "serialNumber" TEXT,
    "ipAddress" TEXT,
    "macAddress" TEXT,
    "operatingSystem" TEXT,
    "processor" TEXT,
    "ram" TEXT,
    "storage" TEXT,
    "purchaseDate" TIMESTAMP(3),
    "purchasePrice" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "invoiceNumber" TEXT,
    "warrantyStartDate" TIMESTAMP(3),
    "warrantyEndDate" TIMESTAMP(3),
    "assetType" "AssetType" NOT NULL DEFAULT 'IT',
    "conditionStatus" "AssetConditionStatus" NOT NULL DEFAULT 'BAIK',
    "lifecycleStatus" "AssetLifecycleStatus" NOT NULL DEFAULT 'AKTIF',
    "qrToken" TEXT NOT NULL,
    "qrCodeUrl" TEXT,
    "photoUrl" TEXT,
    "notes" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "Asset_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AssetLifecycleLog" (
    "id" TEXT NOT NULL,
    "assetId" TEXT NOT NULL,
    "status" "AssetLifecycleStatus" NOT NULL,
    "description" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AssetLifecycleLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AssetMutation" (
    "id" TEXT NOT NULL,
    "assetId" TEXT NOT NULL,
    "fromUnitId" TEXT NOT NULL,
    "fromRoomId" TEXT NOT NULL,
    "toUnitId" TEXT NOT NULL,
    "toRoomId" TEXT NOT NULL,
    "oldResponsibleUserId" TEXT,
    "newResponsibleUserId" TEXT,
    "mutationDate" TIMESTAMP(3) NOT NULL,
    "reason" TEXT NOT NULL,
    "approvalStatus" "MutationApprovalStatus" NOT NULL DEFAULT 'MENUNGGU',
    "approvedById" TEXT,
    "approvedAt" TIMESTAMP(3),
    "notes" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AssetMutation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ServiceRecord" (
    "id" TEXT NOT NULL,
    "assetId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'TERJADWAL',
    "scheduledDate" TIMESTAMP(3),
    "completedDate" TIMESTAMP(3),
    "technicianName" TEXT,
    "symptoms" TEXT,
    "actionTaken" TEXT,
    "replacedComponents" TEXT,
    "checklist" JSONB,
    "cost" DECIMAL(15,2),
    "notes" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ServiceRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AssetReplacementRecommendation" (
    "id" TEXT NOT NULL,
    "assetId" TEXT NOT NULL,
    "score" INTEGER NOT NULL,
    "status" TEXT NOT NULL,
    "recommendationTypes" "AiRecommendationType"[],
    "reason" TEXT NOT NULL,
    "source" TEXT NOT NULL DEFAULT 'RULE_ENGINE',
    "year" INTEGER NOT NULL,
    "isApproved" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AssetReplacementRecommendation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AiAnalysisRun" (
    "id" TEXT NOT NULL,
    "runCode" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "unitId" TEXT,
    "categoryId" TEXT,
    "analysisMode" "AnalysisMode" NOT NULL DEFAULT 'FAST',
    "ruleVersion" TEXT NOT NULL DEFAULT '1.0.0',
    "promptVersion" TEXT NOT NULL DEFAULT '1.0.0',
    "totalAssets" INTEGER NOT NULL,
    "ruleCompletedCount" INTEGER NOT NULL DEFAULT 0,
    "aiQueuedCount" INTEGER NOT NULL DEFAULT 0,
    "aiCompletedCount" INTEGER NOT NULL DEFAULT 0,
    "aiFailedCount" INTEGER NOT NULL DEFAULT 0,
    "processedAssets" INTEGER NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "currentAsset" TEXT,
    "provider" TEXT,
    "model" TEXT,
    "summary" TEXT,
    "executiveSummary" TEXT,
    "executiveSummaryStatus" TEXT,
    "cacheHitCount" INTEGER NOT NULL DEFAULT 0,
    "cacheMissCount" INTEGER NOT NULL DEFAULT 0,
    "durationMs" INTEGER,
    "ruleCompletedAt" TIMESTAMP(3),
    "aiCompletedAt" TIMESTAMP(3),
    "finishedAt" TIMESTAMP(3),
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AiAnalysisRun_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AiAssetRecommendation" (
    "id" TEXT NOT NULL,
    "runId" TEXT NOT NULL,
    "assetId" TEXT NOT NULL,
    "score" INTEGER NOT NULL,
    "scoreStatus" "AiScoreStatus" NOT NULL,
    "recommendationTypes" "AiRecommendationType"[],
    "priority" "AiPriority" NOT NULL,
    "ruleSummary" TEXT,
    "technicalRecommendation" TEXT,
    "ruleVersion" TEXT NOT NULL DEFAULT '1.0.0',
    "calculatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "aiSummary" TEXT,
    "aiReason" TEXT,
    "operationalImpact" TEXT,
    "replacementJustification" TEXT,
    "nextYearPlan" TEXT,
    "generatedAt" TIMESTAMP(3),
    "provider" TEXT,
    "model" TEXT,
    "promptVersion" TEXT,
    "openModelSucceeded" BOOLEAN NOT NULL DEFAULT false,
    "openModelErrorMessage" TEXT,
    "summary" TEXT NOT NULL,
    "recommendation" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "reviewedById" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AiAssetRecommendation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AiRecommendationDetail" (
    "id" TEXT NOT NULL,
    "aiAssetRecommendationId" TEXT NOT NULL,
    "factor" TEXT NOT NULL,
    "scoreImpact" INTEGER NOT NULL,
    "message" TEXT NOT NULL,

    CONSTRAINT "AiRecommendationDetail_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "action" TEXT NOT NULL,
    "module" TEXT NOT NULL,
    "targetModel" TEXT,
    "targetId" TEXT,
    "diff" JSONB,
    "description" TEXT NOT NULL,
    "ipAddress" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NotificationRead" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "auditLogId" TEXT NOT NULL,
    "readAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "NotificationRead_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AiAnalysisJob" (
    "id" TEXT NOT NULL,
    "runId" TEXT NOT NULL,
    "assetId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "priority" INTEGER NOT NULL DEFAULT 0,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "maxAttempts" INTEGER NOT NULL DEFAULT 3,
    "error" TEXT,
    "errorMessage" TEXT,
    "errorCode" TEXT,
    "inputHash" TEXT,
    "provider" TEXT,
    "model" TEXT,
    "lockedAt" TIMESTAMP(3),
    "nextRetryAt" TIMESTAMP(3),
    "inferenceDurationMs" INTEGER,
    "startedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AiAnalysisJob_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AiAnalysisCache" (
    "id" TEXT NOT NULL,
    "assetId" TEXT NOT NULL,
    "inputHash" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "recommendation" TEXT,
    "reason" TEXT NOT NULL,
    "aiReason" TEXT,
    "operationalImpact" TEXT,
    "replacementJustification" TEXT,
    "nextYearPlan" TEXT,
    "priority" "AiPriority" NOT NULL,
    "recommendationTypes" "AiRecommendationType"[],
    "provider" TEXT,
    "model" TEXT,
    "promptVersion" TEXT NOT NULL DEFAULT '1.0.0',
    "ruleVersion" TEXT NOT NULL DEFAULT '1.0.0',
    "ttlDays" INTEGER NOT NULL DEFAULT 30,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AiAnalysisCache_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Role_name_key" ON "Role"("name");

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "User_roleId_idx" ON "User"("roleId");

-- CreateIndex
CREATE UNIQUE INDEX "SystemSetting_key_key" ON "SystemSetting"("key");

-- CreateIndex
CREATE INDEX "SystemSetting_key_idx" ON "SystemSetting"("key");

-- CreateIndex
CREATE UNIQUE INDEX "Unit_name_key" ON "Unit"("name");

-- CreateIndex
CREATE UNIQUE INDEX "Unit_code_key" ON "Unit"("code");

-- CreateIndex
CREATE UNIQUE INDEX "Room_unitId_name_key" ON "Room"("unitId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "Room_unitId_code_key" ON "Room"("unitId", "code");

-- CreateIndex
CREATE UNIQUE INDEX "AssetCategory_name_key" ON "AssetCategory"("name");

-- CreateIndex
CREATE UNIQUE INDEX "AssetCategory_code_key" ON "AssetCategory"("code");

-- CreateIndex
CREATE UNIQUE INDEX "Segment_name_key" ON "Segment"("name");

-- CreateIndex
CREATE UNIQUE INDEX "Segment_code_key" ON "Segment"("code");

-- CreateIndex
CREATE UNIQUE INDEX "Brand_name_key" ON "Brand"("name");

-- CreateIndex
CREATE UNIQUE INDEX "Vendor_name_key" ON "Vendor"("name");

-- CreateIndex
CREATE UNIQUE INDEX "Technician_name_key" ON "Technician"("name");

-- CreateIndex
CREATE UNIQUE INDEX "OperatingSystem_name_key" ON "OperatingSystem"("name");

-- CreateIndex
CREATE UNIQUE INDEX "Asset_assetCode_key" ON "Asset"("assetCode");

-- CreateIndex
CREATE UNIQUE INDEX "Asset_serialNumber_key" ON "Asset"("serialNumber");

-- CreateIndex
CREATE UNIQUE INDEX "Asset_qrToken_key" ON "Asset"("qrToken");

-- CreateIndex
CREATE INDEX "Asset_assetName_idx" ON "Asset"("assetName");

-- CreateIndex
CREATE INDEX "Asset_assetType_idx" ON "Asset"("assetType");

-- CreateIndex
CREATE INDEX "Asset_conditionStatus_idx" ON "Asset"("conditionStatus");

-- CreateIndex
CREATE INDEX "Asset_lifecycleStatus_idx" ON "Asset"("lifecycleStatus");

-- CreateIndex
CREATE INDEX "Asset_deletedAt_idx" ON "Asset"("deletedAt");

-- CreateIndex
CREATE INDEX "Asset_unitId_idx" ON "Asset"("unitId");

-- CreateIndex
CREATE INDEX "Asset_roomId_idx" ON "Asset"("roomId");

-- CreateIndex
CREATE INDEX "Asset_categoryId_idx" ON "Asset"("categoryId");

-- CreateIndex
CREATE INDEX "Asset_brandId_idx" ON "Asset"("brandId");

-- CreateIndex
CREATE INDEX "Asset_vendorId_idx" ON "Asset"("vendorId");

-- CreateIndex
CREATE INDEX "Asset_segmentId_idx" ON "Asset"("segmentId");

-- CreateIndex
CREATE INDEX "Asset_purchaseDate_idx" ON "Asset"("purchaseDate");

-- CreateIndex
CREATE INDEX "Asset_warrantyEndDate_idx" ON "Asset"("warrantyEndDate");

-- CreateIndex
CREATE INDEX "AssetLifecycleLog_assetId_idx" ON "AssetLifecycleLog"("assetId");

-- CreateIndex
CREATE INDEX "AssetLifecycleLog_createdById_idx" ON "AssetLifecycleLog"("createdById");

-- CreateIndex
CREATE INDEX "AssetMutation_approvalStatus_idx" ON "AssetMutation"("approvalStatus");

-- CreateIndex
CREATE INDEX "AssetMutation_assetId_idx" ON "AssetMutation"("assetId");

-- CreateIndex
CREATE INDEX "AssetMutation_fromUnitId_idx" ON "AssetMutation"("fromUnitId");

-- CreateIndex
CREATE INDEX "AssetMutation_toUnitId_idx" ON "AssetMutation"("toUnitId");

-- CreateIndex
CREATE INDEX "AssetMutation_createdById_idx" ON "AssetMutation"("createdById");

-- CreateIndex
CREATE INDEX "AssetMutation_mutationDate_idx" ON "AssetMutation"("mutationDate");

-- CreateIndex
CREATE INDEX "AssetMutation_fromRoomId_idx" ON "AssetMutation"("fromRoomId");

-- CreateIndex
CREATE INDEX "AssetMutation_toRoomId_idx" ON "AssetMutation"("toRoomId");

-- CreateIndex
CREATE INDEX "ServiceRecord_assetId_idx" ON "ServiceRecord"("assetId");

-- CreateIndex
CREATE INDEX "ServiceRecord_status_idx" ON "ServiceRecord"("status");

-- CreateIndex
CREATE INDEX "ServiceRecord_scheduledDate_idx" ON "ServiceRecord"("scheduledDate");

-- CreateIndex
CREATE INDEX "ServiceRecord_type_scheduledDate_idx" ON "ServiceRecord"("type", "scheduledDate");

-- CreateIndex
CREATE INDEX "ServiceRecord_completedDate_idx" ON "ServiceRecord"("completedDate");

-- CreateIndex
CREATE INDEX "ServiceRecord_createdById_idx" ON "ServiceRecord"("createdById");

-- CreateIndex
CREATE INDEX "AssetReplacementRecommendation_assetId_idx" ON "AssetReplacementRecommendation"("assetId");

-- CreateIndex
CREATE UNIQUE INDEX "AiAnalysisRun_runCode_key" ON "AiAnalysisRun"("runCode");

-- CreateIndex
CREATE INDEX "AiAnalysisRun_unitId_idx" ON "AiAnalysisRun"("unitId");

-- CreateIndex
CREATE INDEX "AiAnalysisRun_categoryId_idx" ON "AiAnalysisRun"("categoryId");

-- CreateIndex
CREATE INDEX "AiAnalysisRun_createdById_idx" ON "AiAnalysisRun"("createdById");

-- CreateIndex
CREATE INDEX "AiAnalysisRun_status_idx" ON "AiAnalysisRun"("status");

-- CreateIndex
CREATE INDEX "AiAnalysisRun_analysisMode_idx" ON "AiAnalysisRun"("analysisMode");

-- CreateIndex
CREATE INDEX "AiAssetRecommendation_runId_idx" ON "AiAssetRecommendation"("runId");

-- CreateIndex
CREATE INDEX "AiAssetRecommendation_assetId_idx" ON "AiAssetRecommendation"("assetId");

-- CreateIndex
CREATE INDEX "AiRecommendationDetail_aiAssetRecommendationId_idx" ON "AiRecommendationDetail"("aiAssetRecommendationId");

-- CreateIndex
CREATE INDEX "AuditLog_createdAt_idx" ON "AuditLog"("createdAt");

-- CreateIndex
CREATE INDEX "AuditLog_module_idx" ON "AuditLog"("module");

-- CreateIndex
CREATE INDEX "AuditLog_userId_idx" ON "AuditLog"("userId");

-- CreateIndex
CREATE INDEX "AuditLog_action_idx" ON "AuditLog"("action");

-- CreateIndex
CREATE INDEX "AuditLog_targetId_idx" ON "AuditLog"("targetId");

-- CreateIndex
CREATE INDEX "NotificationRead_userId_readAt_idx" ON "NotificationRead"("userId", "readAt");

-- CreateIndex
CREATE INDEX "NotificationRead_auditLogId_idx" ON "NotificationRead"("auditLogId");

-- CreateIndex
CREATE UNIQUE INDEX "NotificationRead_userId_auditLogId_key" ON "NotificationRead"("userId", "auditLogId");

-- CreateIndex
CREATE INDEX "AiAnalysisJob_status_priority_createdAt_idx" ON "AiAnalysisJob"("status", "priority", "createdAt");

-- CreateIndex
CREATE INDEX "AiAnalysisJob_nextRetryAt_idx" ON "AiAnalysisJob"("nextRetryAt");

-- CreateIndex
CREATE INDEX "AiAnalysisJob_runId_idx" ON "AiAnalysisJob"("runId");

-- CreateIndex
CREATE INDEX "AiAnalysisJob_assetId_idx" ON "AiAnalysisJob"("assetId");

-- CreateIndex
CREATE UNIQUE INDEX "AiAnalysisJob_runId_assetId_key" ON "AiAnalysisJob"("runId", "assetId");

-- CreateIndex
CREATE INDEX "AiAnalysisCache_assetId_idx" ON "AiAnalysisCache"("assetId");

-- CreateIndex
CREATE INDEX "AiAnalysisCache_inputHash_idx" ON "AiAnalysisCache"("inputHash");

-- CreateIndex
CREATE UNIQUE INDEX "AiAnalysisCache_assetId_inputHash_key" ON "AiAnalysisCache"("assetId", "inputHash");

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "Role"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Room" ADD CONSTRAINT "Room_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Asset" ADD CONSTRAINT "Asset_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "AssetCategory"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Asset" ADD CONSTRAINT "Asset_brandId_fkey" FOREIGN KEY ("brandId") REFERENCES "Brand"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Asset" ADD CONSTRAINT "Asset_vendorId_fkey" FOREIGN KEY ("vendorId") REFERENCES "Vendor"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Asset" ADD CONSTRAINT "Asset_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Asset" ADD CONSTRAINT "Asset_roomId_fkey" FOREIGN KEY ("roomId") REFERENCES "Room"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Asset" ADD CONSTRAINT "Asset_segmentId_fkey" FOREIGN KEY ("segmentId") REFERENCES "Segment"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Asset" ADD CONSTRAINT "Asset_responsibleUserId_fkey" FOREIGN KEY ("responsibleUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Asset" ADD CONSTRAINT "Asset_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssetLifecycleLog" ADD CONSTRAINT "AssetLifecycleLog_assetId_fkey" FOREIGN KEY ("assetId") REFERENCES "Asset"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssetLifecycleLog" ADD CONSTRAINT "AssetLifecycleLog_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssetMutation" ADD CONSTRAINT "AssetMutation_assetId_fkey" FOREIGN KEY ("assetId") REFERENCES "Asset"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssetMutation" ADD CONSTRAINT "AssetMutation_fromUnitId_fkey" FOREIGN KEY ("fromUnitId") REFERENCES "Unit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssetMutation" ADD CONSTRAINT "AssetMutation_fromRoomId_fkey" FOREIGN KEY ("fromRoomId") REFERENCES "Room"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssetMutation" ADD CONSTRAINT "AssetMutation_toUnitId_fkey" FOREIGN KEY ("toUnitId") REFERENCES "Unit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssetMutation" ADD CONSTRAINT "AssetMutation_toRoomId_fkey" FOREIGN KEY ("toRoomId") REFERENCES "Room"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssetMutation" ADD CONSTRAINT "AssetMutation_oldResponsibleUserId_fkey" FOREIGN KEY ("oldResponsibleUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssetMutation" ADD CONSTRAINT "AssetMutation_newResponsibleUserId_fkey" FOREIGN KEY ("newResponsibleUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssetMutation" ADD CONSTRAINT "AssetMutation_approvedById_fkey" FOREIGN KEY ("approvedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssetMutation" ADD CONSTRAINT "AssetMutation_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServiceRecord" ADD CONSTRAINT "ServiceRecord_assetId_fkey" FOREIGN KEY ("assetId") REFERENCES "Asset"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServiceRecord" ADD CONSTRAINT "ServiceRecord_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssetReplacementRecommendation" ADD CONSTRAINT "AssetReplacementRecommendation_assetId_fkey" FOREIGN KEY ("assetId") REFERENCES "Asset"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AiAnalysisRun" ADD CONSTRAINT "AiAnalysisRun_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AiAnalysisRun" ADD CONSTRAINT "AiAnalysisRun_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "AssetCategory"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AiAnalysisRun" ADD CONSTRAINT "AiAnalysisRun_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AiAssetRecommendation" ADD CONSTRAINT "AiAssetRecommendation_runId_fkey" FOREIGN KEY ("runId") REFERENCES "AiAnalysisRun"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AiAssetRecommendation" ADD CONSTRAINT "AiAssetRecommendation_assetId_fkey" FOREIGN KEY ("assetId") REFERENCES "Asset"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AiAssetRecommendation" ADD CONSTRAINT "AiAssetRecommendation_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AiRecommendationDetail" ADD CONSTRAINT "AiRecommendationDetail_aiAssetRecommendationId_fkey" FOREIGN KEY ("aiAssetRecommendationId") REFERENCES "AiAssetRecommendation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NotificationRead" ADD CONSTRAINT "NotificationRead_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NotificationRead" ADD CONSTRAINT "NotificationRead_auditLogId_fkey" FOREIGN KEY ("auditLogId") REFERENCES "AuditLog"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AiAnalysisJob" ADD CONSTRAINT "AiAnalysisJob_runId_fkey" FOREIGN KEY ("runId") REFERENCES "AiAnalysisRun"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AiAnalysisJob" ADD CONSTRAINT "AiAnalysisJob_assetId_fkey" FOREIGN KEY ("assetId") REFERENCES "Asset"("id") ON DELETE CASCADE ON UPDATE CASCADE;
