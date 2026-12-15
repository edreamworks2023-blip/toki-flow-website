(() => {
  "use strict";

  const release = window.TOKI_FLOW_RELEASE || {};
  const root = document.documentElement;
  const body = document.body;
  const navToggle = document.querySelector("#nav-toggle");
  const mobileNav = document.querySelector("#mobile-nav");
  const toast = document.querySelector("#toast");
  let toastTimer = null;

  const showToast = (message) => {
    window.clearTimeout(toastTimer);
    toast.textContent = message;
    toast.classList.add("visible");
    toastTimer = window.setTimeout(() => toast.classList.remove("visible"), 2800);
  };

  const formatFileSize = (bytes) => {
    const value = Number(bytes);
    if (!Number.isFinite(value) || value <= 0) return "—";
    return `${(value / 1024 / 1024).toFixed(1)} MB`;
  };

  const formatDate = (value) => {
    if (!value) return "—";
    const date = new Date(`${value}T00:00:00+08:00`);
    if (Number.isNaN(date.getTime())) return value;
    return new Intl.DateTimeFormat("zh-CN", {
      year: "numeric",
      month: "long",
      day: "numeric",
    }).format(date);
  };

  document.querySelectorAll("[data-release-version]").forEach((element) => {
    element.textContent = release.version || "—";
  });
  document.querySelectorAll("[data-release-size]").forEach((element) => {
    element.textContent = formatFileSize(release.fileSize);
  });
  document.querySelectorAll("[data-release-date]").forEach((element) => {
    element.textContent = formatDate(release.releaseDate);
  });
  document.querySelectorAll("[data-release-filename]").forEach((element) => {
    element.textContent = release.fileName || "—";
  });
  document.querySelectorAll("[data-release-sha]").forEach((element) => {
    element.textContent = release.sha256 || "尚未提供";
  });

  const downloadUrl = String(release.downloadUrl || "").trim();
  document.querySelectorAll("[data-download]").forEach((link) => {
    if (!downloadUrl) {
      link.href = "#download";
      link.addEventListener("click", () => {
        window.setTimeout(() => showToast("正式下载地址尚未配置。"), 350);
      });
      return;
    }
    link.href = downloadUrl;
    link.setAttribute("download", release.fileName || "");
  });

  const primaryDownload = document.querySelector("[data-download-primary]");
  if (primaryDownload) {
    if (downloadUrl) {
      primaryDownload.href = downloadUrl;
      primaryDownload.setAttribute("download", release.fileName || "");
      const note = document.querySelector("#release-note");
      if (note) {
        note.textContent = "安装包只包含 Toki Flow 程序文件，不包含任何账户配置或用量数据。";
      }
    } else {
      primaryDownload.addEventListener("click", (event) => {
        event.preventDefault();
        showToast("正式下载地址尚未配置。");
      });
    }
  }

  const repositoryLink = document.querySelector("[data-repository-link]");
  if (repositoryLink && release.repositoryUrl) {
    repositoryLink.href = release.repositoryUrl;
    repositoryLink.target = "_blank";
    repositoryLink.rel = "noopener noreferrer";
  }

  const copyShaButton = document.querySelector("#copy-sha");
  copyShaButton?.addEventListener("click", async () => {
    if (!release.sha256) {
      showToast("当前版本尚未提供 SHA-256。");
      return;
    }
    try {
      await navigator.clipboard.writeText(release.sha256);
      showToast("SHA-256 已复制");
    } catch {
      showToast("复制失败，请手动选择校验值。");
    }
  });

  const closeNavigation = () => {
    root.classList.remove("nav-open");
    navToggle?.setAttribute("aria-expanded", "false");
    navToggle?.setAttribute("aria-label", "打开导航");
  };

  navToggle?.addEventListener("click", () => {
    const open = root.classList.toggle("nav-open");
    navToggle.setAttribute("aria-expanded", String(open));
    navToggle.setAttribute("aria-label", open ? "关闭导航" : "打开导航");
  });
  mobileNav?.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", closeNavigation);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeNavigation();
  });

  const revealElements = [...document.querySelectorAll(".reveal")];
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (!reduceMotion.matches && "IntersectionObserver" in window) {
    const observer = new IntersectionObserver(
      (entries, currentObserver) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add("is-visible");
          currentObserver.unobserve(entry.target);
        }
      },
      { threshold: 0.11, rootMargin: "0px 0px -5% 0px" },
    );
    revealElements.forEach((element) => observer.observe(element));
  } else {
    revealElements.forEach((element) => element.classList.add("is-visible"));
  }

  const production = /^https?:$/.test(location.protocol)
    && !["localhost", "127.0.0.1", "::1"].includes(location.hostname);

  const track = (type, path) => {
    if (!production) return;
    const payload = JSON.stringify({ type, path });
    const blob = new Blob([payload], { type: "application/json" });
    if (navigator.sendBeacon) {
      navigator.sendBeacon("/api/track", blob);
    } else {
      fetch("/api/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: payload,
        keepalive: true,
      }).catch(() => {});
    }
  };

  if (production && !sessionStorage.getItem("toki-flow-view-recorded")) {
    track("view", location.pathname || "/");
    sessionStorage.setItem("toki-flow-view-recorded", "1");
  }

  if (production) {
    document.querySelectorAll("[data-download], [data-download-primary]").forEach((link) => {
      link.addEventListener("click", () => track("download", "/download/windows"));
    });
  }
})();
