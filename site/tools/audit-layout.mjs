const cdpBase = "http://127.0.0.1:9222";
const targetUrl = "http://127.0.0.1:4173/";
const viewports = [
  { name: "desktop", width: 1440, height: 1000, mobile: false },
  { name: "laptop", width: 1180, height: 900, mobile: false },
  { name: "tablet", width: 820, height: 1080, mobile: true },
  { name: "mobile", width: 390, height: 844, mobile: true },
];

const targetResponse = await fetch(
  `${cdpBase}/json/new?${encodeURIComponent(targetUrl)}`,
  { method: "PUT" },
);
if (!targetResponse.ok) {
  throw new Error(`Could not create browser target: ${targetResponse.status}`);
}

const target = await targetResponse.json();
const socket = new WebSocket(target.webSocketDebuggerUrl);
const pending = new Map();
const events = new Map();
let nextId = 0;

const send = (method, params = {}) =>
  new Promise((resolve, reject) => {
    const id = ++nextId;
    pending.set(id, { resolve, reject });
    socket.send(JSON.stringify({ id, method, params }));
  });

const waitFor = (method, timeout = 8000) =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      events.delete(method);
      reject(new Error(`Timed out waiting for ${method}`));
    }, timeout);
    events.set(method, (params) => {
      clearTimeout(timer);
      events.delete(method);
      resolve(params);
    });
  });

socket.addEventListener("message", (event) => {
  const message = JSON.parse(event.data);
  if (message.id) {
    const handler = pending.get(message.id);
    if (!handler) return;
    pending.delete(message.id);
    if (message.error) handler.reject(new Error(message.error.message));
    else handler.resolve(message.result);
    return;
  }
  events.get(message.method)?.(message.params);
});

await new Promise((resolve, reject) => {
  socket.addEventListener("open", resolve, { once: true });
  socket.addEventListener("error", reject, { once: true });
});

await send("Page.enable");
await send("Runtime.enable");
await send("Log.enable");

const evaluate = async (expression) => {
  const result = await send("Runtime.evaluate", {
    expression,
    awaitPromise: true,
    returnByValue: true,
  });
  if (result.exceptionDetails) {
    throw new Error(result.exceptionDetails.text || "Browser evaluation failed");
  }
  return result.result.value;
};

const results = [];

for (const viewport of viewports) {
  await send("Emulation.setDeviceMetricsOverride", {
    width: viewport.width,
    height: viewport.height,
    deviceScaleFactor: 1,
    mobile: viewport.mobile,
  });

  const loaded = waitFor("Page.loadEventFired");
  await send("Page.navigate", { url: targetUrl });
  await loaded;
  await new Promise((resolve) => setTimeout(resolve, 500));

  const metrics = await evaluate(`
    (() => {
      const width = window.innerWidth;
      const ignored = (element) =>
        element.closest('[aria-hidden="true"]') ||
        ['SCRIPT', 'STYLE', 'LINK', 'META'].includes(element.tagName);
      const overflow = [...document.body.querySelectorAll('*')]
        .filter((element) => {
          const style = getComputedStyle(element);
          if (style.display === 'none' || style.visibility === 'hidden' || ignored(element)) return false;
          const rect = element.getBoundingClientRect();
          return rect.width > 1 && (rect.right > width + 1.5 || rect.left < -1.5);
        })
        .slice(0, 12)
        .map((element) => {
          const rect = element.getBoundingClientRect();
          return {
            tag: element.tagName.toLowerCase(),
            className: String(element.className || '').slice(0, 90),
            left: Math.round(rect.left * 10) / 10,
            right: Math.round(rect.right * 10) / 10,
            width: Math.round(rect.width * 10) / 10
          };
        });

      return {
        viewport: width,
        documentScrollWidth: document.documentElement.scrollWidth,
        bodyScrollWidth: document.body.scrollWidth,
        documentHeight: document.documentElement.scrollHeight,
        overflow,
        missingImages: [...document.images].filter((image) => !image.complete || !image.naturalWidth).map((image) => image.src),
        downloadHref: document.querySelector('[data-download]')?.getAttribute('href'),
        releaseVersion: document.querySelector('[data-release-version]')?.textContent,
        faqCount: document.querySelectorAll('.faq-list details').length,
        sections: document.querySelectorAll('main > section').length
      };
    })()
  `);

  const interactions = await evaluate(`
    (() => {
      const navToggle = document.querySelector('#nav-toggle');
      if (getComputedStyle(navToggle).display !== 'none') navToggle.click();
      const navOpen = document.documentElement.classList.contains('nav-open');
      return {
        allShowcasePanelsVisible: [...document.querySelectorAll('.showcase-panel')]
          .every((panel) => getComputedStyle(panel).display !== 'none'),
        showcaseTabButtonCount: document.querySelectorAll('[data-showcase-tab]').length,
        heatmapCellCounts: [...document.querySelectorAll('[data-heatmap]')]
          .map((container) => container.childElementCount),
        brand: document.querySelector('.brand span:last-child')?.textContent.trim(),
        tagline: document.querySelector('.hero-copy .eyebrow')?.textContent.trim(),
        motion: {
          productShot: getComputedStyle(document.querySelector('.product-shot-main')).animationName,
          productWidget: getComputedStyle(document.querySelector('.product-shot-widget')).animationName,
          liveBadge: getComputedStyle(document.querySelector('.live-ring')).animationName
        },
        heroScreenshots: [...document.querySelectorAll('.product-shot-stack img')].map((image) => ({
          src: image.currentSrc,
          width: image.naturalWidth,
          height: image.naturalHeight
        })),
        navToggleVisible: getComputedStyle(navToggle).display !== 'none',
        navOpen
      };
    })()
  `);

  results.push({ name: viewport.name, ...metrics, interactions });
}

console.log(JSON.stringify(results, null, 2));
socket.close();
