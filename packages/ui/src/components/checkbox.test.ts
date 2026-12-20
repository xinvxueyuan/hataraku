import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vite-plus/test";

import { Checkbox } from "./checkbox.tsx";

describe(Checkbox, () => {
  const rootOf = (markup: string) => {
    const root = /<span[^>]*\brole="checkbox"[^>]*>/u.exec(markup)?.[0];

    if (root === undefined) {
      throw new TypeError(`Expected a checkbox root in: ${markup}`);
    }

    return root;
  };

  it("styles the disabled Base UI root through its state attribute", () => {
    const markup = renderToStaticMarkup(
      createElement(Checkbox, { disabled: true })
    );
    const root = rootOf(markup);
    const className = /class="([^"]*)"/u.exec(root)?.[1] ?? "";
    const classes = className.split(/\s+/u);

    expect({
      ariaDisabled: root.includes('aria-disabled="true"'),
      dataDisabled: /\sdata-disabled(?=[=\s>])/u.test(root),
      stateSelector: classes.includes("data-disabled:opacity-50"),
      nativeSelector: classes.includes("disabled:opacity-50"),
    }).toStrictEqual({
      ariaDisabled: true,
      dataDisabled: true,
      stateSelector: true,
      nativeSelector: false,
    });
  });

  it("does not mark an enabled root as disabled", () => {
    const root = rootOf(renderToStaticMarkup(createElement(Checkbox)));

    expect({
      ariaDisabled: root.includes('aria-disabled="true"'),
      dataDisabled: /\sdata-disabled(?=[=\s>])/u.test(root),
    }).toStrictEqual({
      ariaDisabled: false,
      dataDisabled: false,
    });
  });
});
