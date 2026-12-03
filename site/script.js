(() => {
  "use strict";

  const release = window.TOKEN_LENS_RELEASE || {};
  const root = document.documentElement;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const toast = document.querySelector("#toast");
  let toastTimer = null;

  const trackEvent = (type, path) => {
    if (
      !/^https?:$/.test(location.protocol) ||
      ["localhost", "127.0.0.1", "::1"].includes(location.hostname)
    ) {
      return;
    }
    const payload = JSON.stringify({ type, path });
    const body = new Blob([payload], { type: "application/json" });
    if (navigator.sendBeacon) {
      navigator.sendBeacon("/api/track", body);
    } else {
      fetch("/api/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: payload,
        keepalive: true,
      }).catch(() => {});
    }
  };

  const formatFileSize = (bytes) => {
    if (!Number.isFinite(bytes) || bytes <= 0) return "—";
    return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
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

  const showToast = (message) => {
    if (!toast) return;
    window.clearTimeout(toastTimer);
    toast.textContent = message;
    toast.classList.add("visible");
    toastTimer = window.setTimeout(() => {
      toast.classList.remove("visible");
    }, 3200);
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
    element.textContent = release.sha256 || "尚未生成";
  });

  const downloadUrl = String(release.downloadUrl || "").trim();
  const downloadLinks = document.querySelectorAll("[data-download]");

  downloadLinks.forEach((link) => {
    if (downloadUrl) {
      link.href = downloadUrl;
      link.removeAttribute("data-download");
      link.setAttribute("download", release.fileName || "");
      link.addEventListener("click", () => {
        trackEvent("download", "/download/windows");
      });
    } else {
      link.href = "#download";
      link.addEventListener("click", () => {
        window.setTimeout(() => {
          showToast("下载地址待配置：请在 site/release.js 中填入 GitHub Releases 链接。");
        }, 450);
      });
    }
  });

  const primaryDownload = document.querySelector("[data-download-primary]");
  if (primaryDownload) {
    if (downloadUrl) {
      primaryDownload.href = downloadUrl;
      primaryDownload.setAttribute("download", release.fileName || "");
      primaryDownload.addEventListener("click", () => {
        trackEvent("download", "/download/windows");
      });
      const note = document.querySelector("#release-note");
      if (note) note.textContent = "下载由 GitHub Releases 提供。安装前请核对文件名与 SHA-256。";
    } else {
      primaryDownload.href = "#download";
      primaryDownload.addEventListener("click", (event) => {
        event.preventDefault();
        showToast("发布地址尚未配置，当前版本信息来自本地安装包。");
      });
    }
  }

  const macDownloadUrl = String(release.macDownloadUrl || "").trim();
  document.querySelectorAll("[data-download-mac]").forEach((link) => {
    if (!macDownloadUrl) {
      link.href = "#download";
      return;
    }
    link.href = macDownloadUrl;
    link.setAttribute("download", release.macFileName || "");
    link.addEventListener("click", () => {
      trackEvent("download", "/download/macos");
    });
  });

  document.querySelectorAll("[data-unconfigured-link]").forEach((link) => {
    link.addEventListener("click", (event) => {
      event.preventDefault();
      showToast(`${link.dataset.unconfiguredLink}待配置。`);
    });
  });

  const repositoryUrl = String(release.repositoryUrl || "").trim();
  const repositoryLink = document.querySelector("[data-repository-link]");
  if (repositoryUrl && repositoryLink) {
    repositoryLink.href = repositoryUrl;
    repositoryLink.target = "_blank";
    repositoryLink.rel = "noopener noreferrer";
  }

  const feedbackUrl = String(release.feedbackUrl || "").trim();
  if (feedbackUrl) {
    document.querySelectorAll('[data-unconfigured-link="反馈地址"]').forEach((link) => {
      link.href = feedbackUrl;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.removeAttribute("data-unconfigured-link");
    });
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

  const navToggle = document.querySelector("#nav-toggle");
  const primaryNavigation = document.querySelector("#primary-navigation");

  const closeNavigation = () => {
    root.classList.remove("nav-open");
    navToggle?.setAttribute("aria-expanded", "false");
    navToggle?.setAttribute("aria-label", "打开导航");
  };

  navToggle?.addEventListener("click", () => {
    const isOpen = root.classList.toggle("nav-open");
    navToggle.setAttribute("aria-expanded", String(isOpen));
    navToggle.setAttribute("aria-label", isOpen ? "关闭导航" : "打开导航");
  });

  primaryNavigation?.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", closeNavigation);
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeNavigation();
  });

  const makeHeatmap = (container) => {
    if (!container || container.childElementCount) return;
    const pattern = [
      0, 1, 0, 2, 1, 3, 0,
      2, 4, 3, 1, 0, 2, 1,
      3, 4, 2, 0, 1, 3, 2,
      1, 2, 0, 3, 4, 2, 3,
      1, 0, 2, 1, 4, 3, 2,
      0, 1, 0, 2, 3, 4, 2,
      1, 0, 2, 3, 1, 4, 2,
      0, 1, 3, 4, 2, 1, 0,
    ];
    const values = Array.from(
      { length: 18 * 7 },
      (_, index) => pattern[(index * 5 + Math.floor(index / 7) * 3) % pattern.length],
    );
    const weekdays = ["一", "二", "三", "四", "五", "六", "日"];
    const fragment = document.createDocumentFragment();
    values.forEach((level, index) => {
      const cell = document.createElement("i");
      cell.className = `heat-level-${level}`;
      const week = Math.floor(index / 7) + 1;
      const weekday = weekdays[index % 7];
      cell.title = `第 ${week} 周 星期${weekday} · ${level === 0 ? "无调用" : `${level * 23} 次调用`}`;
      fragment.appendChild(cell);
    });
    container.appendChild(fragment);
  };

  document.querySelectorAll("[data-heatmap]").forEach(makeHeatmap);

  const revealElements = [...document.querySelectorAll(".reveal")];
  if (!reducedMotion.matches && "IntersectionObserver" in window) {
    const revealObserver = new IntersectionObserver(
      (entries, observer) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -7% 0px" },
    );
    revealElements.forEach((element) => revealObserver.observe(element));
  } else {
    revealElements.forEach((element) => element.classList.add("is-visible"));
  }

  const progress = document.querySelector("#scroll-progress");
  let progressTicking = false;

  const updateProgress = () => {
    if (!progress) return;
    const scrollable = document.documentElement.scrollHeight - window.innerHeight;
    const ratio = scrollable > 0 ? window.scrollY / scrollable : 0;
    progress.style.transform = `scaleX(${Math.min(1, Math.max(0, ratio))})`;
    progressTicking = false;
  };

  window.addEventListener(
    "scroll",
    () => {
      if (progressTicking) return;
      progressTicking = true;
      window.requestAnimationFrame(updateProgress);
    },
    { passive: true },
  );

  const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  const stopFloatingArt = () => {
    document.querySelectorAll(".hero-copy > *").forEach((element) => {
      element.style.animation = "none";
    });
  };
  if (reducedMotionQuery.matches) stopFloatingArt();
  reducedMotionQuery.addEventListener?.("change", (event) => {
    if (event.matches) stopFloatingArt();
  });

  updateProgress();

  if (!sessionStorage.getItem("tm-page-view-recorded")) {
    trackEvent("view", location.pathname || "/");
    sessionStorage.setItem("tm-page-view-recorded", "1");
  }
})();
