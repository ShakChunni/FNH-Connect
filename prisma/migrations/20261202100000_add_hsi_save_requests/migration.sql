CREATE TABLE "HsiSaveRequest" (
    "userId" INTEGER NOT NULL,
    "key" UUID NOT NULL,
    "fingerprint" TEXT NOT NULL,
    "response" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "HsiSaveRequest_pkey" PRIMARY KEY ("userId", "key")
);
