// Where «Glemt passord» on the login page goes (ER2-5210).
//
// Excite 3.0 Web has its own open page for a forgotten password,
// `/forgot-password`, on every site it is served from. The button opens that
// page on the site the person came from, so «Tilbake til innlogging» there
// lands them where they started. The old page in pmws
// (`gxl.forgotpassword`) is no longer linked for demo and production:
// excite.cx is redirected to excite.no from 2026-12-14.

/** The sites Excite 3.0 Web is served from. Nothing else is ever opened. */
const SITES = ["excite.no", "www.excite.no", "beta.excite.cx", "demo.excite.cx", "dev.excite.cx"];

const PATH = "/forgot-password";
const PRODUCTION = "https://excite.no" + PATH;
const DEMO = "https://demo.excite.cx" + PATH;
/** A developer's own machine and the internal test Keycloak keep the old local page. */
const LOCAL = "http://localhost/gitekx/pmws.dll/gxl.forgotpassword?from_kc=true&client=local";

function knownSite(value: string | null | undefined): string | null {
    if (!value) return null;
    try {
        const url = new URL(value);
        if (url.protocol !== "https:") return null;
        return SITES.includes(url.hostname.toLowerCase()) ? "https://" + url.hostname.toLowerCase() : null;
    } catch {
        return null;
    }
}

/** `client_data` is base64url JSON; `ru` is the redirect_uri the login started with. */
function redirectFromClientData(value: string | null): string | null {
    if (!value) return null;
    try {
        const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
        const parsed: unknown = JSON.parse(atob(base64 + "=".repeat((4 - (base64.length % 4)) % 4)));
        const ru = (parsed as { ru?: unknown } | null)?.ru;
        return typeof ru === "string" ? ru : null;
    } catch {
        return null;
    }
}

/**
 * The Excite 3.0 Web site the login was opened from, read from the login
 * page's own address: `redirect_uri` on the first page, `client_data` on the
 * pages Keycloak shows after a failed attempt. Null when the address names no
 * site of ours.
 */
export function siteFromLoginUrl(href: string): string | null {
    return knownSite(redirectInLoginUrl(href));
}

/** The redirect the login page's address names, ours or not. Null when it names none. */
function redirectInLoginUrl(href: string): string | null {
    try {
        const params = new URL(href).searchParams;
        return params.get("redirect_uri") ?? redirectFromClientData(params.get("client_data"));
    } catch {
        return null;
    }
}

/**
 * The address «Glemt passord» opens. `remembered` is the site an earlier
 * login page in the same tab was opened from (the address loses it on
 * Keycloak versions without `client_data`); it is checked against the same
 * list, so a stored value can never send anyone elsewhere, and it is only
 * used when the address names no redirect at all: a login for another app
 * in the same tab never inherits the site of an earlier one.
 */
export function forgotPasswordUrl(href: string, remembered: string | null): string {
    const site = siteFromLoginUrl(href) ?? (redirectInLoginUrl(href) === null ? knownSite(remembered) : null);
    if (site) return site + PATH;

    let host = "";
    try {
        host = new URL(href).hostname.toLowerCase();
    } catch {
        return LOCAL;
    }
    if (host.includes("beholder")) return LOCAL;
    if (host === "excitedemo.cx" || host.endsWith(".excitedemo.cx")) return DEMO;
    if (host === "excite.cx" || host.endsWith(".excite.cx") || host === "excite.no" || host.endsWith(".excite.no")) {
        return PRODUCTION;
    }
    return LOCAL;
}
