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
 * month before. The catalog has already validated the shape.
 */
export function formatShipDate(shipDate: string): string {
    const [year, month] = shipDate.split('-')
    return `${MONTHS[Number(month) - 1]} ${year}`
}
