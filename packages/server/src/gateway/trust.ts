import type { IncomingHttpHeaders } from "node:http";
import { devPageOrigin, port } from "../config.ts";
import type { Tailnet } from "./tailnet.ts";

const OFFICE_HOSTS = new Set([`127.0.0.1:${port}`, `localhost:${port}`]);
const PAGE_ORIGINS = new Set([...[...OFFICE_HOSTS].map((host) => `http://${host}`), devPageOrigin]);
/** Tailscale adds these to everything it passes on, and takes out what a visitor wrote in them. */
const SIGNED_IN_AS = "tailscale-user-login";
const PASSED_ON = [SIGNED_IN_AS, "x-forwarded-host", "x-forwarded-proto", "x-forwarded-for"];

/**
 * Decides who gets in: you on this PC, and you on another device in your Tailscale network.
 * There is no password, and through this door you tell agents what to do, so everybody else stays out.
 */
export class Doorkeeper {
  readonly #tailnet: Tailnet | null;

  constructor(tailnet: Tailnet | null) {
    this.#tailnet = tailnet;
  }

  /** Refuses a website's name that only resolves to this PC, which is how a website would get around the browser's rules. */
  isAddressedToOffice(headers: IncomingHttpHeaders): boolean {
    return isFromThisPc(headers) || this.#isYouFromElsewhere(headers);
  }

  /** Any website you visit can make your browser connect to the office. Only the office's own page may. */
  isFromOfficePage(headers: IncomingHttpHeaders): boolean {
    const origin = headers.origin?.toLowerCase();
    if (origin === undefined) return false;
    if (isFromThisPc(headers)) return PAGE_ORIGINS.has(origin);
    return this.#isYouFromElsewhere(headers) && origin === `https://${this.#tailnet?.host}`;
  }

  #isYouFromElsewhere(headers: IncomingHttpHeaders): boolean {
    if (!this.#tailnet) return false;
    const { host, owner } = this.#tailnet;
    return headers.host?.toLowerCase() === host && String(headers[SIGNED_IN_AS]).toLowerCase() === owner;
  }
}

/** Tailscale passes on whatever address a visitor claims, so "127.0.0.1" only counts when nobody passed it on. */
const isFromThisPc = (headers: IncomingHttpHeaders): boolean =>
  headers.host !== undefined && OFFICE_HOSTS.has(headers.host.toLowerCase()) && !PASSED_ON.some((name) => name in headers);
