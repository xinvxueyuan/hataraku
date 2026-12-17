/**
 * A compact text link with a 24px minimum target height.
 *
 * Metadata and standalone text actions sit in tight rows, but their clickable area still has to
 * meet the WCAG target-size floor on touch screens. The focus ring lives here too, so compact
 * links keep one shared shape.
 */
export const compactLink =
  "inline-flex min-h-6 max-w-full items-center rounded-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none";
