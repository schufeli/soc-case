/** Defanging notations and what they stand for, e.g. 'hxxps://evil[.]com' -> 'https://evil.com'. */
const REFANG_RULES: [RegExp, string][] = [
    [/\bh(?:xx|XX|\*\*)p(s?)(?=\[?:)/g, 'http$1'],
    [/\[:\/\/\]/g, '://'],
    [/\[:\]/g, ':'],
    [/\[\.\]|\(\.\)|\{\.\}|\[dot\]|\(dot\)/gi, '.'],
    [/\[@\]|\[at\]|\(at\)/gi, '@']
];

/** File extensions that make a dotted value a file name rather than a domain, e.g. 'invoice.pdf.exe'. */
const FILE_EXTENSION = /\.(exe|dll|sys|scr|bat|cmd|ps1|psm1|vbs|vbe|js|jse|wsf|hta|lnk|msi|iso|img|zip|rar|7z|gz|docx?|docm|xlsx?|xlsm|pptx?|pptm|pdf|rtf|one|txt|bin|dat|tmp)$/i;

const IPV4 = /^(25[0-5]|2[0-4]\d|1?\d?\d)(\.(25[0-5]|2[0-4]\d|1?\d?\d)){3}$/;
const IPV6 = /^(?=.*:.*:)[0-9a-f:]+(:(25[0-5]|2[0-4]\d|1?\d?\d)(\.(25[0-5]|2[0-4]\d|1?\d?\d)){3})?$/i;
const ANY_URL = /^[a-z][a-z0-9+.-]*:\/\/\S+$/i;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CVE = /^CVE-\d{4}-\d{4,}$/i;
const DOMAIN = /^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{1,62}$/i;
const REGKEY = /^(HKLM|HKCU|HKCR|HKU|HKCC|HKEY_[A-Z_]+)\\/i;
const WINDOWS_PATH = /^([a-z]:\\|\\\\|%[a-z]+%\\)/i;
const HEX = /^[0-9a-f]+$/i;

/** MISP hash type per length of a hex string. */
const HASH_BY_LENGTH: Record<number, string> = { 32: 'md5', 40: 'sha1', 64: 'sha256', 128: 'sha512' };

/**
 * Helpers for IOC values: refanging pasted indicators and guessing their MISP type.
 */
export function useIoc() {
    /**
     * Trims a value and undoes common defanging, e.g. 'hxxps://evil[.]com' -> 'https://evil.com'.
     */
    function refang(value: string): string {
        return REFANG_RULES.reduce((result, [pattern, replacement]) => result.replace(pattern, replacement), value.trim());
    }

    /**
     * Guesses the MISP type of a (refanged) value, or undefined if it isn't clear. IPs default to
     * 'ip-dst' and email addresses to 'email-src'; the analyst can change it.
     */
    function detectType(value: string): string | undefined {
        if (!value) return undefined;
        if (HEX.test(value)) return HASH_BY_LENGTH[value.length];
        if (IPV4.test(value) || IPV6.test(value)) return 'ip-dst';
        if (ANY_URL.test(value)) return 'url';
        if (EMAIL.test(value)) return 'email-src';
        if (CVE.test(value)) return 'vulnerability';
        if (REGKEY.test(value)) return 'regkey';
        if (WINDOWS_PATH.test(value) || FILE_EXTENSION.test(value)) return 'filename';
        if (DOMAIN.test(value)) return 'domain';
        return undefined;
    }

    return { refang, detectType };
}
