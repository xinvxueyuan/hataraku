export type DeviceSpecs = Record<string, string>;

/**
 * The specs textarea, one `name: value` pair per line.
 *
 * A line without a colon is not a pair, so the whole box falls back to the single freeform `raw`
 * spec the public card already knows how to print. An empty box means "no specs", not `{}`.
 */
export const parseDeviceSpecs = (value: string): DeviceSpecs | null => {
  const lines = value
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "");

  if (lines.length === 0) {
    return null;
  }

  if (lines.some((line) => !line.includes(":"))) {
    return { raw: lines.join("\n") };
  }

  return Object.fromEntries(
    lines.map((line) => {
      const index = line.indexOf(":");

      return [
        line.slice(0, index).trim(),
        line.slice(index + 1).trim(),
      ] as const;
    })
  );
};

/** The reverse of {@link parseDeviceSpecs}, so the editor opens on the same pairs it will store. */
export const formatDeviceSpecs = (specs: DeviceSpecs | null): string => {
  if (specs === null) {
    return "";
  }

  if (Object.keys(specs).length === 1 && specs.raw !== undefined) {
    return specs.raw;
  }

  return Object.entries(specs)
    .map(([name, value]) => `${name}: ${value}`)
    .join("\n");
};
