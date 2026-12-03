/** `YYYY-MM`, with a real month. */
const SHIP_DATE_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/

/**
 * Whether a value is a ship date `formatShipDate` can read. The catalog holds
 * Stripe metadata to this, and so does anything reading `shipsBy` back off an
 * order, since that's editable in the dashboard too.
 */
export function isShipDate(value: unknown): value is string {
    return typeof value === 'string' && SHIP_DATE_PATTERN.test(value)
}

const MONTHS = [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
]

/**
 * A pre-order's `shipDate` (`YYYY-MM`) as the customer reads it:
 * `'2027-03'` → `'March 2027'`.
 *
 * Split by hand rather than through `Date`/`Intl`: a `YYYY-MM` parsed as a date
 * is midnight UTC on the 1st, which a build machine west of UTC renders as the
 * month before. Check untrusted input with `isShipDate` first.
 */
export function formatShipDate(shipDate: string): string {
    const [year, month] = shipDate.split('-')
    return `${MONTHS[Number(month) - 1]} ${year}`
}

/**
 * Whether a ship date's month is behind us. Compared as strings, which works
 * because both sides are zero-padded `YYYY-MM`; the month is UTC's, as the
 * catalog's own check is.
 */
export function hasShipDatePassed(
    shipDate: string,
    now: Date = new Date(),
): boolean {
    return shipDate < now.toISOString().slice(0, 7)
}

/**
 * The end of "it ships ...": `'in March 2027'`, or `'soon'` once that month
 * has passed. A date that slipped by without anyone updating it is still a
 * pre-order on its way, and naming a month already gone reads as a broken
 * promise.
 */
export function shipsWhen(shipDate: string, now: Date = new Date()): string {
    return hasShipDatePassed(shipDate, now)
        ? 'soon'
        : `in ${formatShipDate(shipDate)}`
}
