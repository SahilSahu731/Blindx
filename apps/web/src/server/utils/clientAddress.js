// Every proxy adds the address it heard from to the end of X-Forwarded-For. Anything before
// that comes from the visitor, who can write whatever they like there. TRUST_PROXY_HOPS is how
// many proxies stand in front of this server: 0 when there are none, 1 for most hosts.
export const proxyHops = () => {
  const hops = Number(process.env.TRUST_PROXY_HOPS ?? 1);
  return Number.isInteger(hops) && hops >= 0 && hops <= 5 ? hops : 1;
};

export const clientAddress = (header, direct = "") => {
  const hops = proxyHops();
  const chain = String(header || "").split(",").map((one) => one.trim()).filter(Boolean);
  return (hops && chain.at(-Math.min(hops, chain.length || 1))) || direct || "";
};
