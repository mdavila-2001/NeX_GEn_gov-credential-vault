"use client";

import { useEffect, useMemo, useState } from "react";
import type { TransactionSendingSigner } from "@solana/kit";
import { BuildingColumnsIcon, CheckIcon, CopyIcon, ExternalLinkIcon, ShieldCheckIcon } from "@/components/ui/Icons";
import { getVaultApi } from "@/lib/api/client";
import { explorerUrl, getCredentialRepository } from "@/lib/solana";
import {
  CREDENTIAL_TYPE_LABELS,
  CredentialStatus,
  CredentialType,
  INSTITUTION_CATEGORY_LABELS,
  type CredentialRecord,
  type IssuerAccount,
  type IssuerProfile,
} from "@/types/credential";
import { useVaultSigner } from "@/components/wallet/WalletProvider";
import { RevokeDialog } from "./RevokeDialog";
import {
  DEFAULT_FILTERS,
  abbreviateHash,
  countCredentials,
  describeRevokeError,
  filterCredentials,
  formatUnixDate,
  toHex,
  type PanelFilters,
  type StatusFilter,
  type TypeFilter,
} from "./panelLogic";
import styles from "./panel.module.css";

const TYPE_OPTIONS = Object.values(CredentialType).filter((v): v is CredentialType => typeof v === "number");

const COPIED_FEEDBACK_MS = 1500;

function CopyHash({ hex }: Readonly<{ hex: string }>) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), COPIED_FEEDBACK_MS);
    return () => clearTimeout(timer);
  }, [copied]);

  return (
    <span className={styles.hashCell}>
      <code title={hex}>{abbreviateHash(hex)}</code>
      <button
        type="button"
        className={styles.copyBtn}
        aria-label={`Copiar huella ${hex}`}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(hex);
            setCopied(true);
          } catch (err) {
            // Portapapeles bloqueado (permisos/contexto inseguro): el hash sigue visible en el `title` para copiarlo a mano.
            console.warn("No se pudo copiar la huella:", err instanceof Error ? err.message : err);
          }
        }}
      >
        {copied ? <CheckIcon width={12} height={12} /> : <CopyIcon width={12} height={12} />}
        <span>{copied ? "Copiado" : "Copiar"}</span>
      </button>
    </span>
  );
}

function StatusBadge({ record }: { record: CredentialRecord }) {
  const revoked = record.account.status === CredentialStatus.Revoked;
  return (
    <span className={revoked ? styles.badgeRevoked : styles.badgeActive}>
      <span className={styles.badgeDot} aria-hidden="true" />
      <span>{revoked ? "Revocada" : "Activa"}</span>
      {revoked && <small> · {formatUnixDate(record.account.revokedAt)}</small>}
    </span>
  );
}

export function PanelClient() {
  const { signer, isMock } = useVaultSigner();
  if (!signer) {
    return (
      <section className={`${styles.empty} ${styles.emptyCard}`} aria-live="polite">
        <span className={styles.emptyIcon} aria-hidden="true">
          <BuildingColumnsIcon width={20} height={20} />
        </span>
        <h2>Conecta tu wallet institucional</h2>
        <p>Para ver y administrar las credenciales emitidas, conecta la wallet de tu institución con el botón de la esquina superior.</p>
      </section>
    );
  }
  return <PanelClientInner key={signer.address} signer={signer} isMock={isMock} />;
}

function PanelClientInner({ signer, isMock }: { signer: TransactionSendingSigner; isMock: boolean }) {
  const address = signer.address;

  const [records, setRecords] = useState<CredentialRecord[]>([]);
  const [issuer, setIssuer] = useState<IssuerAccount | null>(null);
  const [profile, setProfile] = useState<IssuerProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [filters, setFilters] = useState<PanelFilters>(DEFAULT_FILTERS);
  const [target, setTarget] = useState<CredentialRecord | null>(null);
  const [revoking, setRevoking] = useState(false);
  const [revokeError, setRevokeError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!address) return;
    let cancelled = false;
    (async () => {
      try {
        const repo = getCredentialRepository();
        const [list, iss, prof] = await Promise.all([
          repo.listByIssuer(address),
          repo.getIssuer(address),
          getVaultApi()
            .getIssuerProfile(address)
            .catch(() => null),
        ]);
        if (cancelled) return;
        setRecords(list);
        setIssuer(iss);
        setProfile(prof);
        setLoadError(null);
      } catch (e) {
        if (!cancelled) setLoadError(describeRevokeError(e));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [address, reloadKey]);

  const counts = useMemo(() => countCredentials(records), [records]);
  const visible = useMemo(() => filterCredentials(records, filters), [records, filters]);

  const reload = () => {
    setLoading(true);
    setReloadKey((k) => k + 1);
  };

  const openRevoke = (r: CredentialRecord) => {
    setRevokeError(null);
    setNotice(null);
    setTarget(r);
  };

  const confirmRevoke = async () => {
    if (!target) return;
    setRevoking(true);
    setRevokeError(null);
    try {
      await getCredentialRepository().revokeCredential({ signer, docHash: target.account.docHash });
      // Releer la fila desde la fuente de verdad para mostrar la fecha real de revocación.
      const fresh = await getCredentialRepository().getCredential(target.account.docHash);
      setRecords((prev) => prev.map((r) => (r.address === target.address && fresh ? fresh : r)));
      setNotice("Credencial revocada correctamente.");
      setTarget(null);
    } catch (e) {
      setRevokeError(describeRevokeError(e));
    } finally {
      setRevoking(false);
    }
  };

  const issuerName = profile?.legal_name ?? issuer?.name ?? "Institución sin registrar";
  const hasFilters = filters.status !== "all" || filters.type !== "all" || filters.query.trim() !== "";

  return (
    <div className={styles.root}>
      <section className={styles.issuerCard} aria-labelledby="issuer-title">
        <div className={styles.issuerIdentity}>
          <span className={styles.issuerEmblem} aria-hidden="true">
            <BuildingColumnsIcon width={19} height={19} />
          </span>
          <div>
            <p className={styles.eyebrow}>Institución emisora{isMock ? " (demo)" : ""}</p>
            <h2 id="issuer-title">{issuerName}</h2>
            <p className={styles.muted}>
              {issuer ? INSTITUTION_CATEGORY_LABELS[issuer.category] : "—"} ·{" "}
              <a
                href={explorerUrl("address", signer.address)}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.addressLink}
              >
                <code>{abbreviateHash(signer.address, 6, 6)}</code>
                <ExternalLinkIcon width={13} height={13} />
              </a>
            </p>
          </div>
        </div>
        <div className={styles.issuerStatus}>
          {!loading && !issuer ? (
            <span className={styles.badgeRevoked}>No registrada</span>
          ) : issuer && !issuer.isActive ? (
            <span className={styles.badgeRevoked}>Suspendida</span>
          ) : (
            issuer && (
              <span className={styles.badgeActive}>
                <span className={styles.badgeDot} aria-hidden="true" />
                Activa
              </span>
            )
          )}
          {profile?.is_verified && (
            <span className={styles.badgeInfo}>
              <ShieldCheckIcon width={13} height={13} />
              Verificada
            </span>
          )}
        </div>
      </section>

      <dl className={styles.counters} aria-label="Resumen de credenciales">
        <div className={styles.counterTotal}>
          <dt>Total emitidas</dt>
          <dd>{counts.total}</dd>
        </div>
        <div className={styles.counterActive}>
          <dt>Activas</dt>
          <dd>{counts.active}</dd>
        </div>
        <div className={styles.counterRevoked}>
          <dt>Revocadas</dt>
          <dd>{counts.revoked}</dd>
        </div>
      </dl>

      <form className={styles.filters} role="search" onSubmit={(e) => e.preventDefault()}>
        <label>
          <span>Buscar huella</span>
          <input
            type="search"
            inputMode="text"
            autoComplete="off"
            spellCheck={false}
            placeholder="p. ej. a1b2c3"
            value={filters.query}
            onChange={(e) => setFilters({ ...filters, query: e.target.value })}
          />
        </label>
        <label>
          <span>Estado</span>
          <select value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value as StatusFilter })}>
            <option value="all">Todos</option>
            <option value="active">Activas</option>
            <option value="revoked">Revocadas</option>
          </select>
        </label>
        <label>
          <span>Tipo</span>
          <select
            value={String(filters.type)}
            onChange={(e) => setFilters({ ...filters, type: e.target.value === "all" ? "all" : (Number(e.target.value) as TypeFilter) })}
          >
            <option value="all">Todos</option>
            {TYPE_OPTIONS.map((t) => (
              <option key={t} value={t}>
                {CREDENTIAL_TYPE_LABELS[t]}
              </option>
            ))}
          </select>
        </label>
        <button type="button" className={styles.btn} onClick={reload} disabled={loading}>
          {loading ? "Cargando…" : "Recargar"}
        </button>
      </form>

      <div aria-live="polite" className={styles.liveRegion}>
        {notice && <p className={styles.noticeOk}>{notice}</p>}
        {loadError && (
          <p role="alert" className={styles.errorText}>
            {loadError}
          </p>
        )}
      </div>

      {loading && records.length === 0 ? (
        <p className={styles.empty} role="status">
          Cargando credenciales…
        </p>
      ) : visible.length === 0 ? (
        <p className={styles.empty} role="status">
          {records.length === 0
            ? "Aún no has emitido credenciales."
            : hasFilters
              ? "Ninguna credencial coincide con los filtros."
              : "Sin resultados."}
          {hasFilters && records.length > 0 && (
            <>
              {" "}
              <button type="button" className={styles.linkBtn} onClick={() => setFilters(DEFAULT_FILTERS)}>
                Limpiar filtros
              </button>
            </>
          )}
        </p>
      ) : (
        <div tabIndex={0} role="region" aria-labelledby="panel-table-caption" className={styles.tableWrapper}>
          <table className={styles.table}>
            <caption id="panel-table-caption" className={styles.srOnly}>
              Credenciales emitidas por la institución
            </caption>
            <thead>
              <tr>
                <th scope="col">Tipo</th>
                <th scope="col">Huella</th>
                <th scope="col">Emisión</th>
                <th scope="col">Estado</th>
                <th scope="col">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((r) => {
                const hex = toHex(r.account.docHash);
                const revoked = r.account.status === CredentialStatus.Revoked;
                return (
                  <tr key={r.address}>
                    <td data-label="Tipo" className={styles.typeCell}>
                      {CREDENTIAL_TYPE_LABELS[r.account.credentialType]}
                    </td>
                    <td data-label="Huella">
                      <CopyHash hex={hex} />
                    </td>
                    <td data-label="Emisión" className={styles.dateCell}>
                      {formatUnixDate(r.account.issuedAt)}
                    </td>
                    <td data-label="Estado">
                      <StatusBadge record={r} />
                    </td>
                    <td data-label="Acciones" className={styles.actions}>
                      <a
                        href={explorerUrl("address", r.address)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={styles.explorerCellLink}
                      >
                        <span>Explorer</span>
                        <ExternalLinkIcon width={13} height={13} />
                        <span className={styles.srOnly}> (se abre en otra pestaña)</span>
                      </a>
                      <button
                        type="button"
                        className={styles.btnDangerSm}
                        disabled={revoked}
                        onClick={() => openRevoke(r)}
                        aria-label={`Revocar credencial ${abbreviateHash(hex, 6, 6)}`}
                      >
                        Revocar
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <RevokeDialog
        record={target}
        busy={revoking}
        error={revokeError}
        onCancel={() => setTarget(null)}
        onConfirm={confirmRevoke}
      />
    </div>
  );
}
