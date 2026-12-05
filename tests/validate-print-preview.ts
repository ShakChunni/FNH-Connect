import assert from "node:assert/strict";
import { openPrintPreview, printPdf, PRINT_POPUP_BLOCKED } from "../src/lib/printPreview";
import { getNavigationItems } from "../src/components/sidebar/navigation";

type ElementMock = {
  textContent: string; hidden: boolean; href: string; attrs: Record<string, string>;
  setAttribute(key: string, value: string): void;
  addEventListener(event: string, callback: () => void): void;
  focus(): void;
};

async function main() {
  const elements = new Map<string, ElementMock>();
  let markup = "";
  let nextPdf = "";
  let poll: (() => void) | undefined;
  const doc = {
    title: "",
    open() { elements.clear(); },
    close() {},
    write(html: string) { markup = html; },
    contains(node: ElementMock) { return elements.get(".card") === node; },
    querySelector(selector: string) {
      const node: ElementMock = elements.get(selector) ?? {
        textContent: "", hidden: true, href: "", attrs: {},
        setAttribute(key, value) { this.attrs[key] = value; },
        addEventListener() {},
        focus() {},
      };
      elements.set(selector, node);
      return node;
    },
  };
  const popup = {
    document: doc, closed: false, opener: {},
    close() { this.closed = true; },
    location: { replace(url: string) { nextPdf = url; } },
  };
  let blocked = false;
  let openCount = 0;
  Object.assign(globalThis, {
    window: {
      open: () => { openCount++; return blocked ? null : popup; },
      location: { origin: "http://localhost" },
      setInterval: (callback: () => void) => { poll = callback; return 1; },
      clearInterval: () => { poll = undefined; },
    },
  });
  const title = "<test>Privacy-safe label exercise</test>";
  const preview = openPrintPreview(title)!;
  assert.ok(preview?.isOpen());
  assert.equal(popup.opener, null);
  assert.ok(markup.includes("prefers-reduced-motion"));
  assert.ok(!markup.includes(title), "label must never be interpolated into preview markup");
  assert.equal(doc.querySelector(".label").textContent, title);
  const pdf = new Blob(["%PDF-synthetic"], { type: "application/pdf" });
  await printPdf(title, async () => ({ output: () => pdf }), preview);
  assert.equal(openCount, 1, "use the reserved tab instead of opening a second one");
  assert.equal(nextPdf, doc.querySelector("a").href);
  assert.equal((await fetch(nextPdf)).headers.get("content-type"), "application/pdf");
  popup.closed = true;
  assert.ok(poll);
  poll();
  await assert.rejects(fetch(nextPdf), "release the PDF when its tab closes");

  popup.closed = false;
  const failedPreview = openPrintPreview("Report")!;
  await assert.rejects(printPdf("Report", async () => { throw new Error("internal details"); }, failedPreview));
  assert.equal(doc.querySelector(".card").attrs["data-state"], "failed");
  assert.notEqual(doc.querySelector(".message").textContent, "internal details");
  assert.equal(doc.querySelector("button").hidden, false);
  failedPreview.close();
  await assert.rejects(printPdf("Report", async () => assert.fail("must not build for a closed tab"), failedPreview), /closed/);

  blocked = true;
  assert.equal(openPrintPreview("Report"), null);
  await assert.rejects(printPdf("Report", async () => assert.fail("must not build if blocked")), { message: PRINT_POPUP_BLOCKED });

  for (const role of ["admin", "system-admin", "receptionist", "receptionist-infertility", "staff"]) {
    for (const portal of ["general", "infertility"] as const) {
      assert.ok(getNavigationItems(role, portal).every(item => !item.href.startsWith("/cash-handover")));
    }
  }
  assert.ok(getNavigationItems("admin", "general").some(item => item.href === "/admin/cash-tracking"));
  console.log("Validated preview reuse, cancellation, failure and blocked-tab recovery, URL cleanup, and sidebar navigation.");
}

void main().catch(error => { console.error(error); process.exitCode = 1; });
