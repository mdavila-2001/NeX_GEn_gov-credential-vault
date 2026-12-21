import { address } from "@solana/kit";
import { describe, expect, it, vi } from "vitest";
import { CredentialStatus, CredentialType, type CredentialRecord } from "@/types/credential";
import { resolveVerificationVerdict } from "./verificationVerdict";

const ISSUER = address("J1yL8oK4gejBQquTzmLDr1htsoW7dFnqn6eFhDB2x5hV");

function record(status: CredentialStatus, credentialType = CredentialType.SegipCertificate): CredentialRecord {
  return {
    address: address("632Tdefr7SPzHj4JbS9KQfL8hKbk3qbf5tYRa9vbLRHv"),
    account: {
      docHash: new Uint8Array(32),
      issuer: ISSUER,
      credentialType,
      encryptedUri: "credentials/x.enc",
      status,
      issuedAt: 1n,
      revokedAt: 0n,
      bump: 255,
    },
  };
}

const deps = (rec: CredentialRecord | null, verified = true, active = true, approved = true) => ({
  getCredential: vi.fn(async () => rec),
  isVerifiedIssuer: vi.fn(async () => verified),
  isIssuerActive: vi.fn(async () => active),
  isIssuerApproved: vi.fn(async () => approved),
});

describe("resolveVerificationVerdict (M-03)", () => {
  it("Given una huella sin PDA, Then TAMPERED sin consultar el directorio", async () => {
    const d = deps(null);
    expect(await resolveVerificationVerdict(new Uint8Array(32), d)).toEqual({ result: "TAMPERED", credentialType: null });
    expect(d.isVerifiedIssuer).not.toHaveBeenCalled();
  });

  it("Given emisor verificado y credencial activa, Then VALID con el tipo leído on-chain", async () => {
    const d = deps(record(CredentialStatus.Active));
    expect(await resolveVerificationVerdict(new Uint8Array(32), d)).toEqual({
      result: "VALID",
      credentialType: "SegipCertificate",
    });
    expect(d.isVerifiedIssuer).toHaveBeenCalledWith(ISSUER);
  });

  it("Given credencial revocada, Then REVOKED", async () => {
    const verdict = await resolveVerificationVerdict(new Uint8Array(32), deps(record(CredentialStatus.Revoked)));
    expect(verdict).toMatchObject({ result: "REVOKED" });
  });

  it("Given emisor no verificado (C-01), Then UNVERIFIED_ISSUER aunque esté activa", async () => {
    const verdict = await resolveVerificationVerdict(new Uint8Array(32), deps(record(CredentialStatus.Active), false));
    expect(verdict).toEqual({ result: "UNVERIFIED_ISSUER" });
  });

  it("Given emisor verificado pero suspendido on-chain, Then UNVERIFIED_ISSUER aunque esté activa", async () => {
    const verdict = await resolveVerificationVerdict(
      new Uint8Array(32),
      deps(record(CredentialStatus.Active), true, false),
    );
    expect(verdict).toEqual({ result: "UNVERIFIED_ISSUER" });
  });

  it("Given emisor verificado y activo pero sin aprobación del admin (v2), Then UNVERIFIED_ISSUER", async () => {
    const verdict = await resolveVerificationVerdict(
      new Uint8Array(32),
      deps(record(CredentialStatus.Active), true, true, false),
    );
    expect(verdict).toEqual({ result: "UNVERIFIED_ISSUER" });
  });

  it("Given emisor no verificado, Then no consulta el estado on-chain del emisor", async () => {
    const d = deps(record(CredentialStatus.Active), false);
    await resolveVerificationVerdict(new Uint8Array(32), d);
    expect(d.isIssuerActive).not.toHaveBeenCalled();
  });

  it("Given un fallo de RPC, Then propaga el error (no se inventa un resultado)", async () => {
    const d = { ...deps(null), getCredential: vi.fn(async () => Promise.reject(new Error("rpc down"))) };
    await expect(resolveVerificationVerdict(new Uint8Array(32), d)).rejects.toThrow("rpc down");
  });
});
