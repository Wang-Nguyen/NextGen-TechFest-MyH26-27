import { BlockList, isIP } from "node:net";

function ipVersion(address: string) {
  return address.includes("%") ? 0 : isIP(address);
}

export function isAdminNetworkAllowed(requestHeaders: Pick<Headers, "get">) {
  const configured = process.env.ADMIN_ALLOWED_IPS?.trim();
  if (!configured) return process.env.NODE_ENV !== "production";

  // Railway's public HTTP edge replaces this header with the observed client IP.
  const clientIp = requestHeaders.get("x-real-ip")?.trim() ?? "";
  const clientVersion = ipVersion(clientIp);
  if (!clientVersion) return false;

  const allowlist = new BlockList();
  for (const entry of configured.split(",")) {
    const [address, prefix, extra] = entry.trim().split("/");
    const version = ipVersion(address);
    if (!version || extra !== undefined) return false;

    const family = version === 4 ? "ipv4" : "ipv6";
    if (prefix === undefined) {
      allowlist.addAddress(address, family);
    } else {
      const bits = Number(prefix);
      if (!/^\d{1,3}$/.test(prefix) || bits > (version === 4 ? 32 : 128)) return false;
      allowlist.addSubnet(address, bits, family);
    }
  }

  return allowlist.check(clientIp, clientVersion === 4 ? "ipv4" : "ipv6");
}
