type SecuritySeverity = "INFO" | "WARN" | "CRITICAL";

/**
 * Mencatat event keamanan terstruktur di log server tanpa membocorkan
 * rahasia (password, token OTP, API key, atau kredensial).
 */
export function logSecurityEvent(params: {
  event: string;
  severity?: SecuritySeverity;
  ip?: string;
  actorId?: string | null;
  identifier?: string;
  detail?: string;
}) {
  const payload = {
    ts: new Date().toISOString(),
    tag: "OWASP_SECURITY",
    severity: params.severity ?? "INFO",
    event: params.event,
    ...(params.ip ? { ip: params.ip } : {}),
    ...(params.actorId ? { actorId: params.actorId } : {}),
    ...(params.identifier ? { identifier: maskIdentifier(params.identifier) } : {}),
    ...(params.detail ? { detail: params.detail } : {})
  };

  if (payload.severity === "CRITICAL" || payload.severity === "WARN") {
    console.warn(JSON.stringify(payload));
  } else {
    console.info(JSON.stringify(payload));
  }
}

function maskIdentifier(val: string): string {
  const s = val.trim();
  if (s.includes("@")) {
    const [local, domain] = s.split("@");
    const maskedLocal = local.length <= 2 ? "**" : `${local.slice(0, 2)}***`;
    return `${maskedLocal}@${domain || ""}`;
  }
  if (s.length <= 4) return "****";
  return `${s.slice(0, 3)}***${s.slice(-2)}`;
}
