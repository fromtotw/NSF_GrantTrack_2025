import type { Request } from "express";

function configuredHostnames(): Set<string> {
  const hostnames = new Set(
    (process.env.REPLIT_DOMAINS ?? "")
      .split(",")
      .map((domain) => domain.trim().toLowerCase())
      .filter(Boolean),
  );

  if (process.env.REPLIT_DEV_DOMAIN) {
    hostnames.add(process.env.REPLIT_DEV_DOMAIN.toLowerCase());
  }

  for (const value of [process.env.FRONTEND_URL, process.env.BASE_URL]) {
    if (!value) continue;
    try {
      hostnames.add(new URL(value).hostname.toLowerCase());
    } catch {
      // Ignore malformed optional URL configuration.
    }
  }

  return hostnames;
}

export function getRequestOrigin(req: Request): string {
  const host = req.get("host");
  if (!host) throw new Error("Request host is missing");

  const protocol = process.env.NODE_ENV === "production" ? "https" : req.protocol;
  const requestOrigin = new URL(`${protocol}://${host}`);
  const allowedHostnames = configuredHostnames();

  if (allowedHostnames.size && !allowedHostnames.has(requestOrigin.hostname.toLowerCase())) {
    const fallback = process.env.FRONTEND_URL || process.env.BASE_URL;
    if (fallback) return new URL(fallback).origin;
    throw new Error("Request host is not configured as an application domain");
  }

  return requestOrigin.origin;
}
