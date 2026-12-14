/** The newest date in the collection, or null when no item carries one. */
export const newestDate = (
  dates: Iterable<Date | null | undefined>
): Date | null => {
  let newest: Date | null = null;

  for (const date of dates) {
    if (date === null || date === undefined) {
      continue;
    }

    const time = date.getTime();

    if (!Number.isNaN(time) && (newest === null || time > newest.getTime())) {
      newest = date;
    }
  }

  return newest;
};

/** A Shanghai calendar day as an instant, or null for a missing or malformed value. */
export const dateFromDay = (day: string | null): Date | null => {
  const match =
    day === null
      ? null
      : /^(?<year>\d{4})-(?<month>\d{2})-(?<day>\d{2})$/u.exec(day);

  if (match === null) {
    return null;
  }

  const year = Number(match.groups?.year);
  const month = Number(match.groups?.month);
  const dateOfMonth = Number(match.groups?.day);
  const utc = new Date(0);

  utc.setUTCHours(0, 0, 0, 0);
  utc.setUTCFullYear(year, month - 1, dateOfMonth);

  if (
    utc.getUTCFullYear() !== year ||
    utc.getUTCMonth() !== month - 1 ||
    utc.getUTCDate() !== dateOfMonth
  ) {
    return null;
  }

  return new Date(`${day}T00:00:00+08:00`);
};

/** The newest date for each key an item belongs to. Items without a date contribute nothing. */
export const newestDateByKey = <Item>(
  items: readonly Item[],
  keysOf: (item: Item) => readonly string[],
  dateOf: (item: Item) => Date | null
): Map<string, Date> => {
  const dates = new Map<string, Date>();

  for (const item of items) {
    const date = dateOf(item);

    if (date === null || Number.isNaN(date.getTime())) {
      continue;
    }

    for (const key of keysOf(item)) {
      const current = dates.get(key);

      if (current === undefined || date.getTime() > current.getTime()) {
        dates.set(key, date);
      }
    }
  }

  return dates;
};
