export interface PrintPreview {
  isOpen(): boolean;
  show(pdf: Blob): void;
  fail(message?: string): void;
  close(): void;
}

export const PRINT_POPUP_BLOCKED = "Allow pop-ups for FNH Connect, then try printing again.";
const PREVIEW_CLOSED = "The preview was closed. Print again to reopen it.";

export function printErrorMessage(error: unknown) {
  if (error instanceof Error && [PRINT_POPUP_BLOCKED, PREVIEW_CLOSED].includes(error.message)) {
    return error.message;
  }
  return "Couldn’t prepare the PDF. Please try printing again.";
}

const markup = `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
  * { box-sizing: border-box; }
  :root { color-scheme: light; font-family: system-ui, -apple-system, "Segoe UI", sans-serif; }
  body { margin: 0; color: #17283e; background: radial-gradient(ellipse at 50% 0%, #d8efea, transparent 65%), #f3f6f8; }
  main { min-height: 100vh; min-height: 100svh; display: grid; place-items: center; padding: 24px 16px; }
  .card { width: min(100%, 460px); overflow: hidden; border: 1px solid #dce7e8; border-radius: 26px; background: #fff; box-shadow: 0 24px 60px -28px #133a404d; text-align: center; }
  header { display: flex; align-items: center; gap: 10px; padding: 15px 22px; text-align: left; border-bottom: 1px solid #e5ecef; }
  header img { width: 32px; height: 32px; object-fit: contain; }
  header strong { display: block; font-size: 14px; }
  header span { display: block; color: #526579; font-size: 11px; font-weight: 600; letter-spacing: .09em; text-transform: uppercase; }
  .content { padding: clamp(24px, 7vw, 46px) clamp(18px, 6vw, 40px); }
  .icon { display: grid; place-items: center; width: 68px; height: 68px; margin: 0 auto 20px; border: 1px solid #c5e5dc; border-radius: 22px; background: #e9f7f2; color: #076455; }
  h1 { margin: 0; font-size: clamp(23px, 5.5vw, 30px); letter-spacing: -.035em; line-height: 1.2; }
  .label { margin: 9px 0 0; color: #31556a; font-weight: 650; font-size: 14px; }
  .message { margin: 14px 0 0; color: #526579; font-size: 14px; line-height: 1.55; }
  .track { height: 5px; margin: 24px auto 0; max-width: 192px; border-radius: 99px; background: #e1efeb; overflow: hidden; }
  .track::after { content: ""; display: block; width: 42%; height: 100%; border-radius: inherit; background: linear-gradient(90deg, #51bba1, #087663); animation: prepare 1.55s ease-in-out infinite; }
  .action { display: inline-flex; align-items: center; margin: 0 0 24px; padding: 10px 16px; min-height: 44px; border: 1px solid #bfd2d7; border-radius: 11px; background: #f4f8f9; color: #17283e; font: inherit; font-weight: 650; text-decoration: none; cursor: pointer; }
  .action:focus-visible { outline: 2px solid #087663; outline-offset: 3px; }
  [data-state="failed"] .icon { background: #fff5ea; color: #8d4a18; border-color: #f4dac2; }
  [hidden] { display: none; }
  @keyframes prepare { from { transform: translateX(-105%); } to { transform: translateX(245%); } }
  @media (prefers-reduced-motion: reduce) { .track::after { animation: none; transform: translateX(69%); } }
</style></head>
<body><main><section class="card" aria-labelledby="print-title">
  <header><img alt="" width="32" height="32"><div><strong>FNH Connect</strong><span>Print preview</span></div></header>
  <div class="content" role="status" aria-live="polite" aria-atomic="true">
    <div class="icon" aria-hidden="true"><svg width="31" height="31" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M7 7V3h10v4M7 17H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2M7 14h10v7H7zM17 12h1"/></svg></div>
    <h1 id="print-title">Preparing your PDF</h1>
    <p class="label"></p>
    <div class="track" aria-hidden="true"></div>
    <p class="message">Your document will open here as soon as it’s ready.</p>
  </div>
  <a class="action" hidden>Open PDF</a>
  <button class="action" type="button" hidden>Close preview</button>
</section></main></body></html>`;

/** Reserve a tab while the click still has user activation. Safe for save-and-print flows. */
export function openPrintPreview(label: string): PrintPreview | null {
  let popup: Window | null = null;
  try {
    popup = window.open("", "_blank");
    if (!popup) return null;
    const tab = popup;
    const doc = tab.document;
    doc.open();
    doc.write(markup);
    doc.close();
    tab.opener = null;
    doc.title = `Preparing ${label} · FNH Connect`;
    doc.querySelector("img")!.src = new URL("/fnh-logo.png", window.location.origin).href;
    doc.querySelector(".label")!.textContent = label;
    const closeButton = doc.querySelector("button")!;
    const openLink = doc.querySelector("a")!;
    closeButton.addEventListener("click", () => tab.close());
    const card = doc.querySelector(".card")!;
    const heading = doc.querySelector("h1")!;
    const message = doc.querySelector(".message")!;
    const track = doc.querySelector(".track")!;
    const isOpen = () => {
      try {
        return !tab.closed && tab.document.contains(card);
      } catch {
        // The user navigated this tab away to a different origin.
        return false;
      }
    };
    return {
      isOpen,
      show(pdf) {
        if (!isOpen()) throw new Error(PREVIEW_CLOSED);
        const url = URL.createObjectURL(pdf);
        try {
          doc.title = `${label} · FNH Connect`;
          heading.textContent = "Your PDF is ready";
          message.textContent = "If it doesn’t open automatically, choose Open PDF.";
          track.setAttribute("hidden", "");
          openLink.href = url;
          openLink.hidden = false;
          tab.location.replace(url);
        } catch (error) {
          URL.revokeObjectURL(url);
          throw error;
        }
        // The PDF viewer can still need this URL for saving or reloading.
        const check = window.setInterval(() => {
          if (!tab.closed) return;
          window.clearInterval(check);
          URL.revokeObjectURL(url);
        }, 2000);
      },
      fail(detail = "Return to FNH Connect and try printing again.") {
        if (!isOpen()) return;
        doc.title = "Print preview unavailable · FNH Connect";
        card.setAttribute("data-state", "failed");
        heading.textContent = "Couldn’t prepare this PDF";
        message.textContent = detail;
        track.setAttribute("hidden", "");
        openLink.hidden = true;
        closeButton.hidden = false;
        closeButton.focus();
      },
      close() {
        if (isOpen()) tab.close();
      },
    };
  } catch {
    popup?.close();
    return null;
  }
}

/** The generators keep their existing PDF content and auto-print settings. */
export async function printPdf(
  label: string,
  build: () => Promise<{ output(format: "blob"): Blob }>,
  reserved?: PrintPreview,
) {
  const preview = reserved ?? openPrintPreview(label);
  if (!preview) throw new Error(PRINT_POPUP_BLOCKED);
  try {
    // Let the browser render the preview before running PDF layout work.
    await new Promise<void>(resolve => setTimeout(resolve, 0));
    if (!preview.isOpen()) throw new Error(PREVIEW_CLOSED);
    preview.show((await build()).output("blob"));
  } catch (error) {
    preview.fail();
    throw error;
  }
}
