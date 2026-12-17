import { useEffect, useRef, useState } from "react";
import { useLanguage } from "@/contexts/LanguageContext";

/**
 * Day/month/year date field for an Arabic, right-to-left interface.
 *
 * A native `<input type="date">` renders in the *browser* locale, so an Arabic
 * page showed mm/dd/yyyy on every en-US browser — the format the site uses
 * everywhere else is dd/mm/yyyy. The native control cannot be reformatted, so
 * this is a plain text field that accepts dd/mm/yyyy (slashes inserted as the
 * visitor types) and hands the caller the same ISO `yyyy-mm-dd` string the URL
 * parameters already use.
 *
 * `value` stays the source of truth: whenever it changes from outside (URL
 * hydration, a reset, "min" being pushed forward) the display follows.
 */
type Props = {
    /** ISO date (`yyyy-mm-dd`) or an empty string. */
    value: string;
    /** Called with an ISO date, or "" when the field is cleared. */
    onChange: (iso: string) => void;
    min?: string;
    className?: string;
    ariaLabel?: string;
    id?: string;
};

const ISO_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

function isoToDisplay(iso: string): string {
    const match = ISO_RE.exec(iso);
    if (!match) return "";
    const [, year, month, day] = match;
    return `${day}/${month}/${year}`;
}

/** Keeps only digits and regroups them as dd/mm/yyyy while typing. */
function maskDigits(raw: string): string {
    const digits = raw.replace(/\D/g, "").slice(0, 8);
    const parts = [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4, 8)].filter((part) => part.length > 0);
    return parts.join("/");
}

/** dd/mm/yyyy -> ISO, or null when the text is incomplete or not a real date. */
function displayToIso(display: string): string | null {
    const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(display);
    if (!match) return null;
    const day = Number(match[1]);
    const month = Number(match[2]);
    const year = Number(match[3]);
    const date = new Date(Date.UTC(year, month - 1, day));
    if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
        return null;
    }
    return `${match[3]}-${match[2]}-${match[1]}`;
}

export default function DateInputDMY({ value, onChange, min, className, ariaLabel, id }: Props) {
    const { t } = useLanguage();
    const [display, setDisplay] = useState(() => isoToDisplay(value));
    const lastEmitted = useRef(value);

    // Follow the prop when it changes for a reason other than our own emit.
    useEffect(() => {
        if (value === lastEmitted.current) return;
        lastEmitted.current = value;
        setDisplay(isoToDisplay(value));
    }, [value]);

    const tooEarly = min !== undefined && min !== "" && displayToIso(display) !== null && (displayToIso(display) as string) < min;

    return (
        <input
            id={id}
            type="text"
            inputMode="numeric"
            autoComplete="off"
            dir="ltr"
            placeholder={t("datePlaceholder")}
            aria-label={ariaLabel}
            aria-invalid={tooEarly || undefined}
            value={display}
            onChange={(event) => {
                const nextDisplay = maskDigits(event.target.value);
                setDisplay(nextDisplay);
                if (nextDisplay.length === 0) {
                    lastEmitted.current = "";
                    onChange("");
                    return;
                }
                const iso = displayToIso(nextDisplay);
                // Same guard the native `min` gave us: never emit a date the
                // caller declared out of range.
                if (!iso) return;
                if (min !== undefined && min !== "" && iso < min) return;
                lastEmitted.current = iso;
                onChange(iso);
            }}
            className={className}
        />
    );
}
