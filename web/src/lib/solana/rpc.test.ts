import { describe, expect, it } from "vitest";
import { VaultError } from "./repository";
import { mapRpcErrorToVaultError } from "./rpc";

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

  it("traduce colisión de PDA y cuenta de emisor no inicializada", () => {
    expect(mapRpcErrorToVaultError(new Error("Allocate: account already in use"))).toMatchObject({
      name: "VaultError",
      code: "AlreadyIssued",
    });
    expect(mapRpcErrorToVaultError(new Error("AccountNotInitialized (3012)"))).toMatchObject({
      name: "VaultError",
      code: "IssuerNotRegistered",
    });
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
