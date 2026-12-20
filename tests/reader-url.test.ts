import { test } from "node:test";
import assert from "node:assert/strict";
import { consumeReaderUrlUpdate, replaceReaderUrl } from "../src/lib/reader-url";

test("reader URL replacements are consumed once by the loader", () => {
  const previousWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  let nextTimer = 0;
  const fakeWindow = {
    location: { pathname: "/reader", search: "?surah=1" },
    history: {
      replaceState: (_state: unknown, _title: string, href: string) => {
        const url = new URL(href, "https://tilawah.test");
        fakeWindow.location.pathname = url.pathname;
        fakeWindow.location.search = url.search;
      },
    },
    setTimeout: () => ++nextTimer,
    clearTimeout: () => {},
  };
  Object.defineProperty(globalThis, "window", { configurable: true, value: fakeWindow });
  try {
    replaceReaderUrl("/reader?surah=2&mode=mushaf&page=2");
    const location = `${fakeWindow.location.pathname}${fakeWindow.location.search}`;
    assert.equal(consumeReaderUrlUpdate(location), true);
    assert.equal(consumeReaderUrlUpdate(location), false);
    assert.equal(consumeReaderUrlUpdate("/reader?surah=3"), false);
  } finally {
    if (previousWindow) Object.defineProperty(globalThis, "window", previousWindow);
    else Reflect.deleteProperty(globalThis, "window");
  }
});
