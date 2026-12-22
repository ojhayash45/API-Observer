const dns = require("dns").promises;
const net = require("net");

const blockedHostnames = new Set(["localhost", "localhost.localdomain"]);

function isPrivateIpv4(ip) {
  const [a, b] = ip.split(".").map(Number);
  return (
    a === 10 ||
    a === 127 ||
    a === 0 ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 100 && b >= 64 && b <= 127)
  );
}

function isBlockedIp(ip) {
  if (net.isIPv4(ip)) return isPrivateIpv4(ip);
  if (net.isIPv6(ip)) {
    const normalized = ip.toLowerCase();
    return normalized === "::1" || normalized.startsWith("fc") || normalized.startsWith("fd") || normalized.startsWith("fe80:");
  }
  return true;
}

async function validateTargetUrl(rawUrl, allowLocalDemo = false) {
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error("Invalid target URL");
  }

  if (!["http:", "https:"].includes(parsed.protocol)) {
    throw new Error("Only HTTP and HTTPS protocols are supported");
  }

  if (process.env.EXECUTION_ORIGINS) {
    const allowed = process.env.EXECUTION_ORIGINS.split(",");
    if (parsed.username || parsed.password || !allowed.includes(parsed.origin)) {
      throw new Error("Target outside configured execution origins");
    }
    if (parsed.origin === "http://order-service:3100") {
      if (parsed.pathname !== "/orders") throw new Error("Invalid demo target");
      return parsed;
    }
    allowLocalDemo = false;
  }

  if (blockedHostnames.has(parsed.hostname.toLowerCase()) && !allowLocalDemo) {
    throw new Error("Loopback and localhost targets are blocked");
  }

  const metadataHosts = new Set(["169.254.169.254", "metadata.google.internal"]);
  if (metadataHosts.has(parsed.hostname.toLowerCase())) {
    throw new Error("Cloud metadata endpoints are blocked");
  }

  if (net.isIP(parsed.hostname)) {
    if (isBlockedIp(parsed.hostname) && !allowLocalDemo) {
      throw new Error("Private and internal IP targets are blocked");
    }
  } else {
    const addresses = await dns.lookup(parsed.hostname, { all: true, verbatim: true });
    if (!addresses.length) throw new Error("Target hostname could not be resolved");

    for (const address of addresses) {
      if (isBlockedIp(address.address) && !allowLocalDemo) {
        throw new Error("Target resolved to a blocked private or internal IP");
      }
    }
  }

  return parsed;
}

module.exports = { validateTargetUrl, isBlockedIp };
