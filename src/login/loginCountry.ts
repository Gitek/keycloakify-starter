// Which country the phone prefix on the login page starts on, and what the
// username field shows after a failed attempt.
//
// The page is loaded again by Keycloak after every failed attempt. It used to
// start on Norway each time with an empty field, so a person with a number
// from another country had to pick the country again on every try, and a try
// without doing so was sent with the Norwegian prefix.

/** The countries in the picker, with the prefix that is put in front of the number. */
export const LOGIN_COUNTRIES: Record<string, string> = {
    no: "47",
    se: "46",
    dk: "45",
    fi: "358",
    is: "354",
    gb: "44",
    ie: "353",
    ee: "372",
    lv: "371",
    lt: "370",
    nl: "31"
};

export const DEFAULT_LOGIN_COUNTRY = "no";

/** localStorage: the country the person last picked on this device. */
export const LOGIN_COUNTRY_KEY = "excite/login-country";

const TIME_ZONES: Record<string, string> = {
    "Europe/Oslo": "no",
    "Arctic/Longyearbyen": "no",
    "Europe/Stockholm": "se",
    "Europe/Copenhagen": "dk",
    "Europe/Helsinki": "fi",
    "Europe/Mariehamn": "fi",
    "Atlantic/Reykjavik": "is",
    "Europe/London": "gb",
    "Europe/Belfast": "gb",
    "Europe/Dublin": "ie",
    "Europe/Tallinn": "ee",
    "Europe/Riga": "lv",
    "Europe/Vilnius": "lt",
    "Europe/Amsterdam": "nl"
};

// A language with one home country in the picker. English is left out: it
// says nothing about the country.
const LANGUAGES: Record<string, string> = {
    nb: "no",
    nn: "no",
    no: "no",
    sv: "se",
    da: "dk",
    fi: "fi",
    is: "is",
    ga: "ie",
    et: "ee",
    lv: "lv",
    lt: "lt",
    nl: "nl"
};

function known(country: string | null | undefined): string | null {
    if (!country) return null;
    const iso = country.toLowerCase();
    return Object.prototype.hasOwnProperty.call(LOGIN_COUNTRIES, iso) ? iso : null;
}

function fromLanguage(tag: string): string | null {
    const [language, ...rest] = tag.toLowerCase().split("-");
    const region = rest.find(part => part.length === 2);
    return known(region) ?? LANGUAGES[language] ?? null;
}

/**
 * The country the picker starts on: the one the person picked last time, else
 * where the device is (time zone), else the browser's language, else Norway.
 */
export function initialLoginCountry(hints: {
    stored?: string | null;
    timeZone?: string | null;
    languages?: readonly string[] | null;
}): string {
    const stored = known(hints.stored);
    if (stored) return stored;
    const zone = hints.timeZone ? TIME_ZONES[hints.timeZone] : undefined;
    if (zone) return zone;
    for (const tag of hints.languages ?? []) {
        const country = fromLanguage(tag);
        if (country) return country;
    }
    return DEFAULT_LOGIN_COUNTRY;
}

/**
 * What the username field shows after a failed attempt. A number was sent with
 * the prefix in front, so the prefix of the country the picker stands on is
 * taken off again. An e-mail address or a username is shown as it was typed.
 */
export function shownLoginUsername(attempted: string | null | undefined, country: string): string {
    if (!attempted) return "";
    const prefix = LOGIN_COUNTRIES[country];
    if (prefix && /^\d+$/.test(attempted) && attempted.startsWith(prefix) && attempted.length > prefix.length) {
        return attempted.slice(prefix.length);
    }
    return attempted;
}

/** The country for this device, read from the browser. Never throws. */
export function readLoginCountry(): string {
    let stored: string | null = null;
    try {
        stored = window.localStorage.getItem(LOGIN_COUNTRY_KEY);
    } catch {
        // Storage can be blocked; the device's own settings decide then.
    }
    let timeZone: string | null = null;
    try {
        timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone ?? null;
    } catch {
        // No time zone to read.
    }
    return initialLoginCountry({ stored, timeZone, languages: navigator.languages ?? [navigator.language] });
}

export function rememberLoginCountry(country: string | null | undefined): void {
    const iso = known(country);
    if (!iso) return;
    try {
        window.localStorage.setItem(LOGIN_COUNTRY_KEY, iso);
    } catch {
        // Storage can be blocked; the next visit starts from the device's settings.
    }
}
