const cdpBase = "http://127.0.0.1:9222";
const targetUrl = "http://127.0.0.1:4173/";
const viewports = [
  { name: "desktop", width: 1440, height: 1000, mobile: false },
  { name: "laptop", width: 1180, height: 900, mobile: false },
  { name: "tablet", width: 821, height: 1080, mobile: true },
  { name: "mobile", width: 390, height: 844, mobile: true },
];

const response = await fetch(`${cdpBase}/json/new?${encodeURIComponent(targetUrl)}`, {
  method: "PUT",
});
if (!response.ok) throw new Error(`Could not create browser target: ${response.status}`);
const target = await response.json();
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
  await new Promise((resolve) => setTimeout(resolve, 550));
  await evaluate(`
    (async () => {
      window.scrollTo(0, document.body.scrollHeight);
      await new Promise((resolve) => setTimeout(resolve, 350));
      window.scrollTo(0, 0);
    })()
  `);
  await new Promise((resolve) => setTimeout(resolve, 250));

  const metrics = await evaluate(`
    (() => {
      const width = window.innerWidth;
      const ignored = (element) => element.closest('[aria-hidden="true"]');
      const overflow = [...document.body.querySelectorAll('*')]
        .filter((element) => {
          if (ignored(element)) return false;
          const style = getComputedStyle(element);
          if (style.display === 'none' || style.visibility === 'hidden') return false;
          const rect = element.getBoundingClientRect();
          return rect.width > 1 && (rect.right > width + 1.5 || rect.left < -1.5);
        })
        .slice(0, 12)
        .map((element) => {
          const rect = element.getBoundingClientRect();
          return {
            tag: element.tagName.toLowerCase(),
            className: String(element.className || '').slice(0, 80),
            left: Math.round(rect.left * 10) / 10,
            right: Math.round(rect.right * 10) / 10
          };
        });
      const toggle = document.querySelector('#nav-toggle');
      const toggleVisible = getComputedStyle(toggle).display !== 'none';
      if (toggleVisible) toggle.click();
      const faqDetails = document.querySelector('.faq-list details');
      const faqToggleWorks = (() => {
        const before = faqDetails.open;
        faqDetails.querySelector('summary').click();
        return faqDetails.open !== before;
      })();
      return {
        viewport: width,
        documentScrollWidth: document.documentElement.scrollWidth,
        bodyScrollWidth: document.body.scrollWidth,
        documentHeight: document.documentElement.scrollHeight,
        overflow,
        missingImages: [...document.images]
          .filter((image) => !image.complete || !image.naturalWidth)
          .map((image) => image.currentSrc || image.src),
        brand: document.querySelector('.brand span')?.textContent.trim(),
        title: document.title,
        releaseVersion: document.querySelector('[data-release-version]')?.textContent,
        downloadHref: document.querySelector('[data-download]')?.getAttribute('href'),
        screenshots: [...document.querySelectorAll('.hero-window img, .hero-widget img, .split-shot img, .rank-shot img, .pet-option-stage img')]
          .map((image) => ({
            source: image.currentSrc,
            width: image.naturalWidth,
            height: image.naturalHeight
          })),
        navToggleVisible: toggleVisible,
        navOpen: document.documentElement.classList.contains('nav-open'),
        faqToggleWorks
      };
    })()
  `);
  results.push({ name: viewport.name, ...metrics });
}

console.log(JSON.stringify(results, null, 2));
socket.close();
