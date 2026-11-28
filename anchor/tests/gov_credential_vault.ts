import * as anchor from "@coral-xyz/anchor";
import { Program, type Idl } from "@coral-xyz/anchor";
import {
  Keypair,
  LAMPORTS_PER_SOL,
  PublicKey,
  SystemProgram,
  Transaction,
  sendAndConfirmTransaction,
} from "@solana/web3.js";
import { expect } from "chai";
import * as crypto from "crypto";
import * as fs from "fs";
import * as path from "path";

const idlJson = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, "../idl/gov_credential_vault.json"), "utf8")
) as Idl;

const PROGRAM_ID = new PublicKey("3Z5F3GtxhGVSNFvPJyWisd1aqYoLDaUBTtjKKsMqh4ko");

interface IssuerAccountState {
  authority: PublicKey;
  category: Record<string, unknown>;
  name: string;
  isActive: boolean;
  bump: number;
}

interface CredentialAccountState {
  docHash: number[];
  issuer: PublicKey;
  credentialType: Record<string, unknown>;
  encryptedUri: string;
  status: Record<string, unknown>;
  issuedAt: anchor.BN;
  revokedAt: anchor.BN;
  bump: number;
}

function deriveIssuerPda(authority: PublicKey): PublicKey {
  const [pda] = PublicKey.findProgramAddressSync(
    [Buffer.from("issuer"), authority.toBuffer()],
    PROGRAM_ID
  );
  return pda;
}

function deriveCredentialPda(docHash: Buffer): PublicKey {
  const [pda] = PublicKey.findProgramAddressSync(
    [Buffer.from("credential"), docHash],
    PROGRAM_ID
  );
  return pda;
}

async function fundFromProvider(
  provider: anchor.AnchorProvider,
  recipient: PublicKey,
  solAmount: number
): Promise<void> {
  const payer = (provider.wallet as anchor.Wallet).payer;
  const tx = new Transaction().add(
    SystemProgram.transfer({
      fromPubkey: payer.publicKey,
      toPubkey: recipient,
      lamports: Math.round(solAmount * LAMPORTS_PER_SOL),
    })
  );
  await sendAndConfirmTransaction(provider.connection, tx, [payer]);
}

function extractAnchorErrorCode(err: unknown): string {
  if (typeof err === "object" && err !== null) {
    const maybeAnchor = err as { error?: { errorCode?: { code?: string } }; message?: string };
    if (maybeAnchor.error?.errorCode?.code) {
      return maybeAnchor.error.errorCode.code;
    }
    if (maybeAnchor.message) {
      return maybeAnchor.message;
    }
  }
  return String(err);
}

describe("gov_credential_vault security & lifecycle suite", () => {
  const provider = anchor.AnchorProvider.env();
  anchor.setProvider(provider);

  const program = new Program(idlJson as Idl, PROGRAM_ID, provider);

  const minEduAuthority = Keypair.generate();
  const segipAuthority = Keypair.generate();
  const unauthorizedWallet = Keypair.generate();

  const minEduIssuerPda = deriveIssuerPda(minEduAuthority.publicKey);
  const segipIssuerPda = deriveIssuerPda(segipAuthority.publicKey);

  const docHash = crypto
    .createHash("sha256")
    .update(`minedu-diploma-${Date.now()}-${Math.random()}`)
    .digest();
  const credentialPda = deriveCredentialPda(docHash);

  before(async () => {
    await fundFromProvider(provider, minEduAuthority.publicKey, 0.03);
    await fundFromProvider(provider, segipAuthority.publicKey, 0.03);
    await fundFromProvider(provider, unauthorizedWallet.publicKey, 0.02);
  });

  it("1. Registers an authorized public institution (MinEdu) matching Borsh layout", async () => {
    const legalName = "Ministerio de Educacion - Bolivia";

    await program.methods
      .registerIssuer({ minEdu: {} }, legalName)
      .accounts({
        issuer: minEduIssuerPda,
        authority: minEduAuthority.publicKey,
        systemProgram: SystemProgram.programId,
      })
      .signers([minEduAuthority])
      .rpc();

    const issuerAccount = (await program.account.issuerAccount.fetch(
      minEduIssuerPda
    )) as unknown as IssuerAccountState;
    expect(issuerAccount.authority.toBase58()).to.equal(
      minEduAuthority.publicKey.toBase58()
    );
    expect(issuerAccount.category).to.have.property("minEdu");
    expect(issuerAccount.name).to.equal(legalName);
    expect(issuerAccount.isActive).to.equal(true);
  });

  it("2. Rejects empty institution name with NameTooLong", async () => {
    const invalidIssuer = Keypair.generate();
    await fundFromProvider(provider, invalidIssuer.publicKey, 0.02);
    const invalidIssuerPda = deriveIssuerPda(invalidIssuer.publicKey);

    let failed = false;
    try {
      await program.methods
        .registerIssuer({ segip: {} }, "")
        .accounts({
          issuer: invalidIssuerPda,
          authority: invalidIssuer.publicKey,
          systemProgram: SystemProgram.programId,
        })
        .signers([invalidIssuer])
        .rpc();
    } catch (err) {
      failed = true;
      expect(extractAnchorErrorCode(err)).to.include("NameTooLong");
    }
    expect(failed).to.equal(true);
  });

  it("3. Issues an immutable Zero-PII credential with issuer pubkey at offset 40", async () => {
    const encryptedUri = `credentials/${docHash.toString("hex")}.enc`;

    await program.methods
      .issueCredential(Array.from(docHash), { academicDegree: {} }, encryptedUri)
      .accounts({
        credential: credentialPda,
        issuerAccount: minEduIssuerPda,
        authority: minEduAuthority.publicKey,
        systemProgram: SystemProgram.programId,
      })
      .signers([minEduAuthority])
      .rpc();

    const credential = (await program.account.credentialAccount.fetch(
      credentialPda
    )) as unknown as CredentialAccountState;
    expect(Buffer.from(credential.docHash)).to.deep.equal(docHash);
    expect(credential.issuer.toBase58()).to.equal(minEduAuthority.publicKey.toBase58());
    expect(credential.credentialType).to.have.property("academicDegree");
    expect(credential.encryptedUri).to.equal(encryptedUri);
    expect(credential.status).to.have.property("active");
    expect(credential.issuedAt.toNumber()).to.be.greaterThan(0);
    expect(credential.revokedAt.toNumber()).to.equal(0);

    // Verify memcmp offset 40 filter matches frontend RpcRepository
    const filtered = await provider.connection.getProgramAccounts(PROGRAM_ID, {
      filters: [{ memcmp: { offset: 40, bytes: minEduAuthority.publicKey.toBase58() } }],
    });
    expect(filtered.some((a) => a.pubkey.equals(credentialPda))).to.equal(true);
  });

  it("4. Rejects duplicate credential issuance for the same doc_hash", async () => {
    let failed = false;
    try {
      await program.methods
        .issueCredential(
          Array.from(docHash),
          { academicDegree: {} },
          "credentials/duplicate.enc"
        )
        .accounts({
          credential: credentialPda,
          issuerAccount: minEduIssuerPda,
          authority: minEduAuthority.publicKey,
          systemProgram: SystemProgram.programId,
        })
        .signers([minEduAuthority])
        .rpc();
    } catch (err) {
      failed = true;
      expect(extractAnchorErrorCode(err).length).to.be.greaterThan(0);
    }
    expect(failed).to.equal(true);
  });

  it("5. Rejects credential issuance from an unregistered wallet or inactive issuer", async () => {
    const fakeDocHash = crypto.createHash("sha256").update(`fake-${Date.now()}`).digest();
    const fakeCredentialPda = deriveCredentialPda(fakeDocHash);

    let failed = false;
    try {
      await program.methods
        .issueCredential(Array.from(fakeDocHash), { segipCertificate: {} }, "credentials/fake.enc")
        .accounts({
          credential: fakeCredentialPda,
          issuerAccount: minEduIssuerPda,
          authority: unauthorizedWallet.publicKey,
          systemProgram: SystemProgram.programId,
        })
        .signers([unauthorizedWallet])
        .rpc();
    } catch (err) {
      failed = true;
      expect(extractAnchorErrorCode(err).length).to.be.greaterThan(0);
    }
    expect(failed).to.equal(true);

    // Deactivate SEGIP issuer and confirm IssuerInactive blocks issuance
    await program.methods
      .registerIssuer({ segip: {} }, "SEGIP - Registro Civil")
      .accounts({
        issuer: segipIssuerPda,
        authority: segipAuthority.publicKey,
        systemProgram: SystemProgram.programId,
      })
      .signers([segipAuthority])
      .rpc();

    await program.methods
      .setIssuerStatus(false)
      .accounts({
        issuer: segipIssuerPda,
        authority: segipAuthority.publicKey,
      })
      .signers([segipAuthority])
      .rpc();

    let inactiveFailed = false;
    try {
      await program.methods
        .issueCredential(Array.from(fakeDocHash), { segipCertificate: {} }, "credentials/inactive.enc")
        .accounts({
          credential: fakeCredentialPda,
          issuerAccount: segipIssuerPda,
          authority: segipAuthority.publicKey,
          systemProgram: SystemProgram.programId,
        })
        .signers([segipAuthority])
        .rpc();
    } catch (err) {
      inactiveFailed = true;
      expect(extractAnchorErrorCode(err)).to.include("IssuerInactive");
    }
    expect(inactiveFailed).to.equal(true);
  });

  it("6. Rejects credential revocation by a third party (Unauthorized)", async () => {
    let failed = false;
    try {
      await program.methods
        .revokeCredential()
        .accounts({
          credential: credentialPda,
          issuer: segipAuthority.publicKey,
        })
        .signers([segipAuthority])
        .rpc();
    } catch (err) {
      failed = true;
      expect(extractAnchorErrorCode(err)).to.include("Unauthorized");
    }
    expect(failed).to.equal(true);
  });

  it("7. Revokes credential by original issuer and rejects double revocation (AlreadyRevoked)", async () => {
    await program.methods
      .revokeCredential()
      .accounts({
        credential: credentialPda,
        issuer: minEduAuthority.publicKey,
      })
      .signers([minEduAuthority])
      .rpc();

    const credential = (await program.account.credentialAccount.fetch(
      credentialPda
    )) as unknown as CredentialAccountState;
    expect(credential.status).to.have.property("revoked");
    expect(credential.revokedAt.toNumber()).to.be.greaterThan(0);

    let doubleRevokeFailed = false;
    try {
      await program.methods
        .revokeCredential()
        .accounts({
          credential: credentialPda,
          issuer: minEduAuthority.publicKey,
        })
        .signers([minEduAuthority])
        .rpc();
    } catch (err) {
      doubleRevokeFailed = true;
      expect(extractAnchorErrorCode(err)).to.include("AlreadyRevoked");
    }
    expect(doubleRevokeFailed).to.equal(true);
  });
});
