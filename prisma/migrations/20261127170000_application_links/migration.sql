-- Le lien personnel du formulaire de candidature (FA ↔ bénévole) : le formulaire arrive rempli

-- CreateTable
CREATE TABLE "application_link" (
    "token_hash" VARCHAR(64) NOT NULL,
    "profil_id" UUID NOT NULL,
    "kind" "InvitationKind" NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "application_link_pkey" PRIMARY KEY ("token_hash")
);

-- CreateIndex
CREATE INDEX "application_link_profil_id_idx" ON "application_link"("profil_id");

-- AddForeignKey
ALTER TABLE "application_link" ADD CONSTRAINT "application_link_profil_id_fkey" FOREIGN KEY ("profil_id") REFERENCES "Profil"("id") ON DELETE CASCADE ON UPDATE CASCADE;
