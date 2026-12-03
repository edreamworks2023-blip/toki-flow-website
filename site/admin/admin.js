const loginView = document.querySelector("#login-view");
const dashboardView = document.querySelector("#dashboard-view");
const loginForm = document.querySelector("#login-form");
const loginError = document.querySelector("#login-error");
const settingsLayer = document.querySelector("#settings-layer");
const passwordForm = document.querySelector("#password-form");
const passwordError = document.querySelector("#password-error");
const resetLayer = document.querySelector("#reset-layer");
const resetError = document.querySelector("#reset-error");
const toast = document.querySelector("#toast");
let selectedDays = 7;
let toastTimer = null;
let resetMetric = "";

const metricLabels = {
  views: "页面浏览",
  visitors: "独立访客",
  downloads: "官网下载点击",
  github: "GitHub 下载请求",
};

const formatNumber = (value) =>
  new Intl.NumberFormat("zh-CN").format(Math.max(0, Number(value) || 0));

const formatTime = (timestamp) =>
  new Intl.DateTimeFormat("zh-CN", {
    timeZone: "Asia/Hong_Kong",
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(timestamp));

const showToast = (message) => {
  clearTimeout(toastTimer);
  toast.textContent = message;
  toast.classList.add("visible");
  toastTimer = setTimeout(() => toast.classList.remove("visible"), 2600);
};

const showLogin = () => {
  dashboardView.hidden = true;
  loginView.hidden = false;
  document.querySelector("#admin-password")?.focus();
};

const showDashboard = () => {
  loginView.hidden = true;
  dashboardView.hidden = false;
};

const openSettings = () => {
  settingsLayer.hidden = false;
  document.body.classList.add("sheet-open");
  passwordError.textContent = "";
  passwordForm.reset();
  passwordForm.elements.currentPassword.focus();
};

const closeSettings = () => {
  settingsLayer.hidden = true;
  document.body.classList.remove("sheet-open");
};

const openReset = (metric) => {
  resetMetric = metric;
  resetError.textContent = "";
  document.querySelector("#reset-title").textContent = metric === "github"
    ? "重置 GitHub 下载请求？"
    : `重置${metricLabels[metric]}？`;
  document.querySelector("#reset-description").textContent =
    metric === "github"
      ? "GitHub 原有下载不会丢失，但卡片会从当前 GitHub 下载总数开始重新累计。"
      : "原始访问记录会保留，但这张卡片会从当前时间开始重新累计。";
  resetLayer.hidden = false;
  document.body.classList.add("sheet-open");
  document.querySelector("#confirm-reset").focus();
};

const closeReset = () => {
  resetLayer.hidden = true;
  document.body.classList.remove("sheet-open");
  resetMetric = "";
};

const renderChart = (days) => {
  const chart = document.querySelector("#traffic-chart");
  chart.replaceChildren();
  if (!days.length) {
    const empty = document.createElement("p");
    empty.textContent = "暂时没有访问数据";
    empty.style.cssText = "align-self:center;width:100%;text-align:center;color:#9aa5b3;font-size:10px";
    chart.append(empty);
    return;
  }
  const max = Math.max(...days.map((day) => Number(day.views || 0)), 1);
  for (const day of days) {
    const column = document.createElement("div");
    column.className = "chart-day";
    const views = document.createElement("i");
    views.style.setProperty("--height", `${Math.max(2, (Number(day.views || 0) / max) * 100)}%`);
    views.title = `${day.day} · ${formatNumber(day.views)} 次浏览`;
    const downloads = document.createElement("i");
    downloads.className = "download";
    downloads.style.setProperty(
      "--height",
      `${Math.max(1, (Number(day.downloads || 0) / max) * 100)}%`,
    );
    downloads.title = `${day.day} · ${formatNumber(day.downloads)} 次下载`;
    const label = document.createElement("span");
    label.textContent = day.day.slice(5).replace("-", "/");
    column.append(views, downloads, label);
    chart.append(column);
  }
};

const renderDownloads = (rows) => {
  const body = document.querySelector("#downloads-body");
  const empty = document.querySelector("#downloads-empty");
  body.replaceChildren();
  empty.hidden = rows.length > 0;
  for (const row of rows) {
    const tr = document.createElement("tr");
    const timeCell = document.createElement("td");
    const pathCell = document.createElement("td");
    const countryCell = document.createElement("td");
    timeCell.textContent = formatTime(row.created_at);
    pathCell.textContent = row.path || "/download/windows";
    countryCell.textContent = row.country || "未知";
    tr.append(timeCell, pathCell, countryCell);
    body.append(tr);
  }
};

const loadStats = async () => {
  const response = await fetch(`/api/admin/stats?days=${selectedDays}`, {
    credentials: "same-origin",
    headers: { Accept: "application/json" },
  });
  if (response.status === 401) {
    showLogin();
    return;
  }
  if (!response.ok) throw new Error("无法读取统计数据");
  const data = await response.json();
  showDashboard();
  document.querySelector("#total-views").textContent = formatNumber(data.overall.views);
  document.querySelector("#total-visitors").textContent = formatNumber(data.overall.visitors);
  document.querySelector("#total-downloads").textContent = formatNumber(data.overall.downloads);
  document.querySelector("#today-views").textContent =
    `今日 ${formatNumber(data.today.views)} 次`;
  document.querySelector("#period-visitors").textContent =
    `所选时段 ${formatNumber(data.period.visitors)} 人`;
  document.querySelector("#period-downloads").textContent =
    `所选时段 ${formatNumber(data.period.downloads)} 次`;
  document.querySelector("#github-downloads").textContent =
    data.githubDownloadCount == null ? "—" : formatNumber(data.githubDownloadCount);
  document.querySelector("#period-views").textContent = formatNumber(data.period.views);
  document.querySelector("#period-unique").textContent = formatNumber(data.period.visitors);
  document.querySelector("#period-starts").textContent = formatNumber(data.period.downloads);
  document.querySelector("#conversion-rate").textContent =
    Number(data.period.views) > 0
      ? `${((Number(data.period.downloads) / Number(data.period.views)) * 100).toFixed(1)}%`
      : "—";
  document.querySelector("#period-label").textContent = `近 ${data.days} 天`;
  document.querySelector("#updated-label").textContent =
    `更新于 ${formatTime(data.generatedAt)} · 香港时间`;
  renderChart(data.daily || []);
  renderDownloads(data.recentDownloads || []);
};

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector("button");
  const password = form.elements.adminKey.value;
  loginError.textContent = "";
  button.disabled = true;
  button.textContent = "验证中…";
  try {
    const response = await fetch("/api/admin/login", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });
    const contentType = response.headers.get("content-type") || "";
    const result = contentType.includes("application/json")
      ? await response.json()
      : { error: `登录接口返回了非预期响应（HTTP ${response.status}）` };
    if (!response.ok) {
      throw new Error(
        result.detail
          ? `${result.error || "登录失败"}：${result.detail}`
          : result.error || "登录失败",
      );
    }
    form.reset();
    await loadStats();
  } catch (error) {
    loginError.textContent = error.message;
  } finally {
    button.disabled = false;
    button.textContent = "进入后台";
  }
});

document.querySelectorAll("[data-days]").forEach((button) => {
  button.addEventListener("click", async () => {
    selectedDays = Number(button.dataset.days) || 7;
    document.querySelectorAll("[data-days]").forEach((item) => {
      item.classList.toggle("active", item === button);
    });
    try {
      await loadStats();
    } catch (error) {
      showToast(error.message);
    }
  });
});

document.querySelector("#refresh-button").addEventListener("click", async () => {
  try {
    await loadStats();
    showToast("数据已刷新");
  } catch (error) {
    showToast(error.message);
  }
});

document.querySelector("#logout-button").addEventListener("click", async () => {
  await fetch("/api/admin/logout", { method: "POST", credentials: "same-origin" });
  showLogin();
});

document.querySelector("#settings-button").addEventListener("click", openSettings);
document.querySelector("#close-settings").addEventListener("click", closeSettings);
document.querySelector("#cancel-settings").addEventListener("click", closeSettings);
document.querySelector("#settings-backdrop").addEventListener("click", closeSettings);
document.querySelector("#reset-backdrop").addEventListener("click", closeReset);
document.querySelector("#cancel-reset").addEventListener("click", closeReset);

document.querySelectorAll("[data-reveal-target]").forEach((button) => {
  button.addEventListener("click", () => {
    const input = document.getElementById(button.dataset.revealTarget);
    if (!input) return;
    const revealing = !input.classList.contains("revealed");
    input.classList.toggle("revealed", revealing);
    button.textContent = revealing ? "隐藏" : "显示";
    button.setAttribute("aria-pressed", String(revealing));
  });
});

document.querySelectorAll("[data-reset-metric]").forEach((button) => {
  button.addEventListener("click", () => {
    openReset(button.dataset.resetMetric);
  });
});

document.querySelector("#confirm-reset").addEventListener("click", async () => {
  if (!resetMetric) return;
  const button = document.querySelector("#confirm-reset");
  resetError.textContent = "";
  button.disabled = true;
  button.textContent = "重置中…";
  try {
    const response = await fetch("/api/admin/reset", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ metric: resetMetric }),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "重置失败");
    const label = metricLabels[resetMetric];
    closeReset();
    await loadStats();
    showToast(`${label}已重置`);
  } catch (error) {
    resetError.textContent = error.message;
  } finally {
    button.disabled = false;
    button.textContent = "重置";
  }
});

passwordForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  passwordError.textContent = "";
  const form = event.currentTarget;
  const currentPassword = form.elements.currentPassword.value;
  const newPassword = form.elements.newPassword.value;
  const confirmPassword = form.elements.confirmPassword.value;
  if (newPassword !== confirmPassword) {
    passwordError.textContent = "两次输入的新密码不一致";
    return;
  }
  if (newPassword.length < 12) {
    passwordError.textContent = "新密码至少需要 12 个字符";
    return;
  }
  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;
  button.textContent = "更新中…";
  try {
    const response = await fetch("/api/admin/password", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "更新密码失败");
    form.reset();
    closeSettings();
    showToast("登录密码已更新");
  } catch (error) {
    passwordError.textContent = error.message;
  } finally {
    button.disabled = false;
    button.textContent = "更新密码";
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  if (!resetLayer.hidden) closeReset();
  else if (!settingsLayer.hidden) closeSettings();
});

loadStats().catch(() => showLogin());

