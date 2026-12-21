import { address, getBase64Decoder, type Address } from "@solana/kit";
import { describe, expect, it, vi } from "vitest";
import { CredentialStatus, CredentialType, type CredentialAccount } from "@/types/credential";
import { encodeCredentialAccount, encodeIssuerApprovalAccount } from "./codecs";
import { deriveApprovalPda, deriveCredentialPda } from "./pda";
import { VaultError } from "./repository";
import { CREDENTIAL_ACCOUNT_SIZE, createRpcRepository, mapRpcErrorToVaultError } from "./rpc";
import { TransactionPendingError, waitForConfirmation } from "./transaction";

describe("mapRpcErrorToVaultError", () => {
  it("traduce errores personalizados de Anchor (0x1770..0x1774 y nombres)", () => {
    expect(mapRpcErrorToVaultError(new Error("Transaction simulation failed: custom program error: 0x1770"))).toMatchObject({
      name: "VaultError",
      code: "IssuerInactive",
    });
    expect(mapRpcErrorToVaultError(new Error('{"InstructionError":[0,{"Custom":6001}]}'))).toMatchObject({
      name: "VaultError",
      code: "AlreadyRevoked",
    });
    expect(mapRpcErrorToVaultError(new Error("AnchorError occurred. Error Code: UriTooLong."))).toMatchObject({
      name: "VaultError",
      code: "UriTooLong",
    });
    expect(mapRpcErrorToVaultError(new Error("custom program error: 0x1774"))).toMatchObject({
      name: "VaultError",
      code: "Unauthorized",
    });
  });

  it("traduce IssuerNotApproved (6005 / 0x1775 / nombre)", () => {
    for (const msg of ["custom program error: 0x1775", '{"InstructionError":[0,{"Custom":6005}]}', "Error Code: IssuerNotApproved."]) {
      expect(mapRpcErrorToVaultError(new Error(msg))).toMatchObject({ name: "VaultError", code: "IssuerNotApproved" });
    }
  });

  it("traduce colisión de PDA y cuenta de emisor no inicializada", () => {
    expect(mapRpcErrorToVaultError(new Error("Allocate: account already in use"))).toMatchObject({
      name: "VaultError",
      code: "AlreadyIssued",
    });
    expect(mapRpcErrorToVaultError(new Error("AccountNotInitialized (3012)"))).toMatchObject({
      name: "VaultError",
      code: "IssuerNotRegistered",
    });
    expect(mapRpcErrorToVaultError(new Error("Error Number: 3012. custom program error: 0xbc4"))).toMatchObject({
      code: "IssuerNotRegistered",
    });
  });

  it("Given logs con '13012' dentro de otro número, When se mapea, Then no produce un falso IssuerNotRegistered", () => {
    const logs = ["Program 3Z5F invoke [1]", "Program 3Z5F consumed 13012 of 200000 compute units"];
    const unauthorized = Object.assign(new Error("Simulation failed: custom program error: 0x1774"), { logs });
    expect(mapRpcErrorToVaultError(unauthorized)).toMatchObject({ code: "Unauthorized" });

    const unrelated = Object.assign(new Error("Simulation failed"), { logs: ["slot 30120", "consumed 13012 units"] });
    expect(mapRpcErrorToVaultError(unrelated)).toBe(unrelated);
  });

  it("Given un código personalizado y AccountNotInitialized en el mismo texto, Then prevalece el del programa", () => {
    expect(mapRpcErrorToVaultError(new Error("0x1770 AccountNotInitialized"))).toMatchObject({ code: "IssuerInactive" });
  });

  it("preserva rechazos de firma de usuario y instancias VaultError existentes", () => {
    const existing = new VaultError("IssuerInactive");
    expect(mapRpcErrorToVaultError(existing)).toBe(existing);

    const cancel = new Error("User rejected the request.");
    expect(mapRpcErrorToVaultError(cancel)).toBe(cancel);

    const bigIntCauseErr = new Error("Simulation failed", { cause: { slot: 123n, code: "0x1770" } });
    expect(mapRpcErrorToVaultError(bigIntCauseErr)).toMatchObject({
      name: "VaultError",
      code: "IssuerInactive",
    });
  });
});

const PROGRAM: Address = address("3Z5F3GtxhGVSNFvPJyWisd1aqYoLDaUBTtjKKsMqh4ko");
const OTHER_PROGRAM: Address = address("Fg6PaFpoGXkYsidMpWTK6W2BeZ7FEfcYkg476zPFsLnS");
const ISSUER: Address = address("J1yL8oK4gejBQquTzmLDr1htsoW7dFnqn6eFhDB2x5hV");

const response = <T>(value: T) => ({ send: vi.fn(async () => value) });

function credentialData(issuedAt: bigint): string {
  const account: CredentialAccount = {
    docHash: new Uint8Array(32).fill(Number(issuedAt % 250n) + 1),
    issuer: ISSUER,
    credentialType: CredentialType.AcademicDegree,
    encryptedUri: "credentials/x.enc",
    status: CredentialStatus.Active,
    issuedAt,
    revokedAt: 0n,
    bump: 255,
  };
  return getBase64Decoder().decode(encodeCredentialAccount(account));
}

function fakeRpc(owner: Address) {
  return {
    getAccountInfo: vi.fn(() => response({ value: { owner, data: [credentialData(1n), "base64"] } })),
    getProgramAccounts: vi.fn<(programId: Address, config: { filters: Record<string, unknown>[] }) => unknown>(() =>
      response(
        // Timestamps por encima de 2^53 que `Number()` confundiría al ordenar.
        [9_007_199_254_740_993n, 9_007_199_254_740_995n, 9_007_199_254_740_994n].map((t, i) => ({
          pubkey: `${i}`,
          account: { data: [credentialData(t), "base64"] },
        })),
      ),
    ),
  };
}

describe("createRpcRepository", () => {
  it("Given una lectura, When getCredential, Then consulta con commitment 'confirmed' y el programId inyectado", async () => {
    const rpc = fakeRpc(OTHER_PROGRAM);
    const repo = createRpcRepository({ rpc: rpc as never, programId: OTHER_PROGRAM });
    const docHash = new Uint8Array(32).fill(7);

    const record = await repo.getCredential(docHash);

    const expected = (await deriveCredentialPda(docHash, OTHER_PROGRAM)).address;
    expect(rpc.getAccountInfo).toHaveBeenCalledWith(expected, { encoding: "base64", commitment: "confirmed" });
    expect(record?.address).toBe(expected);
  });

  it("Given getApproval, Then lee la PDA de aprobación; sin cuenta o de otro programa devuelve null", async () => {
    const approvalB64 = getBase64Decoder().decode(
      encodeIssuerApprovalAccount({ authority: ISSUER, approvedAt: 5n, revokedAt: 0n, bump: 254 }),
    );
    const getAccountInfo = vi.fn(() => response({ value: { owner: PROGRAM, data: [approvalB64, "base64"] } }));
    const repo = createRpcRepository({ rpc: { getAccountInfo } as never, programId: PROGRAM });

    expect(await repo.getApproval(ISSUER)).toEqual({ authority: ISSUER, approvedAt: 5n, revokedAt: 0n, bump: 254 });
    expect(getAccountInfo).toHaveBeenCalledWith((await deriveApprovalPda(ISSUER, PROGRAM)).address, {
      encoding: "base64",
      commitment: "confirmed",
    });

    const empty = createRpcRepository({
      rpc: { getAccountInfo: vi.fn(() => response({ value: null })) } as never,
      programId: PROGRAM,
    });
    expect(await empty.getApproval(ISSUER)).toBeNull();
    expect(await createRpcRepository({ rpc: fakeRpc(OTHER_PROGRAM) as never, programId: PROGRAM }).getApproval(ISSUER)).toBeNull();
  });

  it("Given una cuenta de otro programa, When getCredential, Then la ignora", async () => {
    const repo = createRpcRepository({ rpc: fakeRpc(OTHER_PROGRAM) as never, programId: PROGRAM });
    expect(await repo.getCredential(new Uint8Array(32))).toBeNull();
  });

  it("Given listByIssuer, Then filtra por dataSize 223, discriminador e issuer con 'confirmed' y ordena bigint sin pérdida", async () => {
    const rpc = fakeRpc(PROGRAM);
    const repo = createRpcRepository({ rpc: rpc as never, programId: PROGRAM });

    const list = await repo.listByIssuer(ISSUER);

    const [programArg, config] = rpc.getProgramAccounts.mock.calls[0];
    expect(programArg).toBe(PROGRAM);
    expect(config).toMatchObject({ commitment: "confirmed", encoding: "base64" });
    const { filters } = config;
    expect(filters[0]).toEqual({ dataSize: CREDENTIAL_ACCOUNT_SIZE });
    expect(CREDENTIAL_ACCOUNT_SIZE).toBe(223n);
    expect(filters[2]).toMatchObject({ memcmp: { offset: 40n, bytes: ISSUER, encoding: "base58" } });
    expect(list.map((r) => r.account.issuedAt)).toEqual([
      9_007_199_254_740_995n,
      9_007_199_254_740_994n,
      9_007_199_254_740_993n,
    ]);
  });
});

describe("waitForConfirmation (A-04)", () => {
  it("Given una firma que no confirma a tiempo, Then lanza TransactionPendingError con la firma", async () => {
    const rpc = { getSignatureStatuses: vi.fn(() => response({ value: [null] })) };
    const err = await waitForConfirmation(rpc as never, "SIG", { timeoutMs: 5, pollMs: 1 }).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(TransactionPendingError);
    expect(err).toMatchObject({ signature: "SIG" });
  });

  it("Given un error on-chain, Then lanza error de transacción fallida (no pendiente)", async () => {
    const rpc = { getSignatureStatuses: vi.fn(() => response({ value: [{ err: { Custom: 6004 } }] })) };
    await expect(waitForConfirmation(rpc as never, "SIG", { timeoutMs: 50, pollMs: 1 })).rejects.toThrow(/fallida/);
  });

  it("Given estado confirmed, Then resuelve", async () => {
    const rpc = { getSignatureStatuses: vi.fn(() => response({ value: [{ err: null, confirmationStatus: "confirmed" }] })) };
    await expect(waitForConfirmation(rpc as never, "SIG")).resolves.toBeUndefined();
  });
});
