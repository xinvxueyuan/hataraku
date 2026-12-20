import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vite-plus/test";

import { Checkbox } from "./checkbox.tsx";

describe(Checkbox, () => {
  it("styles the disabled Base UI root through its state attribute", () => {
    const markup = renderToStaticMarkup(
      createElement(Checkbox, { disabled: true })
    );
    const root = /<span[^>]*\brole="checkbox"[^>]*>/u.exec(markup)?.[0] ?? "";
    const className = /class="([^"]*)"/u.exec(root)?.[1] ?? "";
    const classes = className.split(/\s+/u);

    expect({
      ariaDisabled: root.includes('aria-disabled="true"'),
      dataDisabled: root.includes("data-disabled"),
      stateSelector: classes.includes("data-disabled:opacity-50"),
      nativeSelector: classes.includes("disabled:opacity-50"),
    }).toStrictEqual({
      ariaDisabled: true,
      dataDisabled: true,
      stateSelector: true,
      nativeSelector: false,
    });
  });
});
