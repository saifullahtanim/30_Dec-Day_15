(() => {
  const THEME_KEY = "mimora_pulsedeck_theme_v1";
  const SOUND_KEY = "mimora_pulsedeck_sound_v1";
  const LOG_KEY = "mimora_pulsedeck_bat_log_v1";
  const MAX_LOGS = 12;

  const REGIONS = {
    my: { label: "Malaysia", url: "https://speed.cloudflare.com/__down?bytes=250000" },
    sg: { label: "Singapore", url: "https://speed.cloudflare.com/__down?bytes=250000" },
    hk: { label: "Hong Kong", url: "https://speed.cloudflare.com/__down?bytes=250000" },
  };

  const WEATHER_LABELS = {
    0: "Clear sky",
    1: "Mostly clear",
    2: "Partly cloudy",
    3: "Overcast",
    45: "Fog",
    48: "Rime fog",
    51: "Light drizzle",
    53: "Drizzle",
    55: "Heavy drizzle",
    61: "Light rain",
    63: "Rain",
    65: "Heavy rain",
    80: "Showers",
    95: "Thunderstorm",
  };

  let soundEnabled = true;
  let lastChargingState = null;
  let activeRegion = "sg";
  let speedRunning = false;
  let speedController = null;
  let gaugeArcLength = 0;

  const setText = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  };

  const readJson = (key, fallback) => {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  };

  const writeJson = (key, val) => {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch {
      // Ignore storage restrictions
    }
  };

  function playTone(type) {
    if (!soundEnabled) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      if (type === "charge") {
        osc.frequency.setValueAtTime(523.25, now);
        osc.frequency.exponentialRampToValueAtTime(783.99, now + 0.14);
      } else {
        osc.frequency.setValueAtTime(440, now);
        osc.frequency.exponentialRampToValueAtTime(293.66, now + 0.18);
      }
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.26);
    } catch {
      // Ignore autoplay errors
    }
  }

  function applyTheme(theme) {
    const next = theme === "day" ? "day" : "night";
    document.documentElement.dataset.theme = next;
    setText("themeToggle", next === "day" ? "Night Mode" : "Day Mode");
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {
      // Ignore
    }
  }

  function initTheme() {
    let saved = null;
    try {
      saved = localStorage.getItem(THEME_KEY);
    } catch {
      saved = null;
    }
    if (saved === "day" || saved === "night") {
      applyTheme(saved);
      return;
    }
    const hour = Number(
      new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Dhaka",
        hour: "2-digit",
        hour12: false,
      }).format(new Date())
    );
    applyTheme(hour >= 6 && hour < 18 ? "day" : "night");
  }

  function updateClock() {
    const now = new Date();
    setText(
      "dateLabel",
      now.toLocaleDateString("en-US", {
        timeZone: "Asia/Dhaka",
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    );
    setText(
      "liveClock",
      now.toLocaleTimeString("en-US", {
        timeZone: "Asia/Dhaka",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: true,
      })
    );
  }

  function renderLogs() {
    const list = document.getElementById("sessionLog");
    if (!list) return;
    const logs = readJson(LOG_KEY, []);
    if (!logs.length) {
      list.innerHTML = `<li class="log-empty">No charging events recorded yet.</li>`;
      return;
    }
    list.innerHTML = logs
      .map(
        (item) =>
          `<li class="log-item"><span>${item.label}</span><span class="log-time">${item.time}</span></li>`
      )
      .join("");
  }

  function pushLog(label) {
    const logs = readJson(LOG_KEY, []);
    const time = new Date().toLocaleTimeString("en-US", {
      timeZone: "Asia/Dhaka",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: true,
    });
    logs.unshift({ label, time });
    writeJson(LOG_KEY, logs.slice(0, MAX_LOGS));
    renderLogs();
  }

  function fmtDur(sec) {
    if (!Number.isFinite(sec) || sec <= 0) return "--";
    const m = Math.round(sec / 60);
    return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`;
  }

  function renderBattery(bat, fromEvent = false) {
    const pct = Math.round(bat.level * 100);
    const charging = Boolean(bat.charging);
    const low = !charging && pct <= 20;

    setText("batteryPercent", `${pct}%`);
    setText("powerSource", charging ? "AC Adapter" : "Battery");
    setText("chargeEta", charging ? fmtDur(bat.chargingTime) : "--");
    setText("drainEta", !charging ? fmtDur(bat.dischargingTime) : "--");

    const bar = document.getElementById("batteryBar");
    const badge = document.getElementById("chargeBadge");
    const bolt = document.getElementById("chargeBolt");

    if (bar) {
      bar.style.width = `${pct}%`;
      bar.className = `meter-fill ${charging ? "charging" : low ? "low" : ""}`;
    }
    if (bolt) bolt.classList.toggle("active", charging);
    if (badge) {
      badge.textContent = charging ? "Charging" : low ? "Low" : "On Battery";
      badge.className = `pill ${charging ? "pill-charging" : low ? "pill-low" : "pill-sky"}`;
    }

    setText(
      "batteryMeta",
      charging
        ? pct === 100
          ? "Fully charged"
          : "Power connected — charging"
        : "Discharging on battery"
    );

    if (fromEvent && lastChargingState !== null && lastChargingState !== charging) {
      if (charging) {
        playTone("charge");
        pushLog(`Charger connected at ${pct}%`);
      } else {
        playTone("discharge");
        pushLog(`Charger unplugged at ${pct}%`);
      }
    }
    lastChargingState = charging;
  }

  async function initBattery() {
    renderLogs();
    try {
      if (typeof navigator.getBattery !== "function") {
        setText("chargeBadge", "N/A");
        setText("batteryMeta", "Battery API unsupported (use Chrome/Edge).");
        return;
      }
      const bat = await navigator.getBattery();
      renderBattery(bat, false);
      bat.addEventListener("chargingchange", () => renderBattery(bat, true));
      bat.addEventListener("levelchange", () => renderBattery(bat, false));
      bat.addEventListener("chargingtimechange", () => renderBattery(bat, false));
      bat.addEventListener("dischargingtimechange", () => renderBattery(bat, false));
    } catch {
      setText("chargeBadge", "Blocked");
      setText("batteryMeta", "Could not read battery status.");
    }
  }

  function fmtHm(iso) {
    if (!iso || !iso.includes("T")) return "--:--";
    const [h, m] = iso.split("T")[1].split(":").map(Number);
    const ap = h >= 12 ? "PM" : "AM";
    return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${ap}`;
  }

  async function fetchWeather(lat = 23.8103, lon = 90.4125, label = "Dhaka, BD") {
    setText("weatherLocation", label);
    const badge = document.getElementById("weatherUpdated");
    try {
      const url =
        `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
        `&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m` +
        `&daily=sunrise,sunset&timezone=Asia%2FDhaka`;
      const res = await fetch(url);
      if (!res.ok) throw new Error("Weather HTTP " + res.status);
      const data = await res.json();
      const c = data.current || {};

      setText("weatherTemp", `${Math.round(c.temperature_2m)}°C`);
      setText("feelsLike", `${Math.round(c.apparent_temperature)}°C`);
      setText("humidity", `${c.relative_humidity_2m ?? "--"}%`);
      setText("windSpeed", `${Math.round(c.wind_speed_10m ?? 0)} km/h`);
      setText("precip", `${c.precipitation ?? 0} mm`);
      setText("sunrise", fmtHm(data.daily?.sunrise?.[0]));
      setText("sunset", fmtHm(data.daily?.sunset?.[0]));
      setText("weatherDesc", WEATHER_LABELS[c.weather_code] || "Current weather");

      if (badge) {
        badge.textContent = "Live";
        badge.className = "pill pill-ok";
      }
    } catch {
      setText("weatherDesc", "Could not load weather.");
      if (badge) {
        badge.textContent = "Offline";
        badge.className = "pill pill-err";
      }
    }
  }

  function initWeather() {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => fetchWeather(pos.coords.latitude, pos.coords.longitude, "My Location"),
        () => fetchWeather(),
        { timeout: 5000 }
      );
    } else {
      fetchWeather();
    }
  }

  async function fetchPublicIp() {
    try {
      const res = await fetch("https://ipwho.is/");
      if (!res.ok) throw new Error("IP lookup failed");
      const data = await res.json();
      if (!data.success) throw new Error("IP lookup rejected");
      setText("publicIp", data.ip || "Unknown");
      setText("speedIp", data.ip || "Unknown");
      setText("ispInfo", data.connection?.isp || data.connection?.org || "Unknown");
    } catch {
      setText("publicIp", "Unavailable");
      setText("speedIp", "Unavailable");
      setText("ispInfo", "Unavailable");
    }
  }

  async function measureLatency(url, signal) {
    const start = performance.now();
    await fetch(`${url}${url.includes("?") ? "&" : "?"}_=${Date.now()}`, {
      cache: "no-store",
      signal,
    });
    return Math.round(performance.now() - start);
  }

  async function probeRegions() {
    const entries = [
      ["my", "pingMy"],
      ["sg", "pingSg"],
      ["hk", "pingHk"],
    ];
    for (const [key, id] of entries) {
      try {
        const ms = await measureLatency(REGIONS[key].url);
        setText(id, `${ms} ms`);
      } catch {
        setText(id, "N/A");
      }
    }
  }

  async function runPingTest() {
    setText("pingStatus", "Testing...");
    try {
      const ms = await measureLatency(REGIONS[activeRegion].url);
      setText("pingValue", `${ms} ms`);
      setText("pingStatus", ms < 120 ? "Fast connection" : ms < 300 ? "Moderate latency" : "High latency");
    } catch {
      setText("pingValue", "Timeout");
      setText("pingStatus", "Network unreachable.");
    }
  }

  function initGauge() {
    const fill = document.getElementById("gaugeFill");
    if (!fill) return;
    gaugeArcLength = fill.getTotalLength();
    fill.style.strokeDasharray = String(gaugeArcLength);
    fill.style.strokeDashoffset = String(gaugeArcLength);
  }

  function setGauge(mbps) {
    const fill = document.getElementById("gaugeFill");
    const needle = document.getElementById("gaugeNeedle");
    if (!gaugeArcLength && fill) initGauge();

    const safe = Math.max(0, Number(mbps) || 0);
    const ratio = safe === 0 ? 0 : Math.min(1, Math.log10(safe + 1) / Math.log10(501));

    if (fill && gaugeArcLength) {
      fill.style.strokeDashoffset = String(gaugeArcLength * (1 - ratio));
    }
    if (needle) {
      const angle = -118 + ratio * 236;
      needle.setAttribute("transform", `rotate(${angle} 120 120)`);
    }
    setText("gaugeMbps", safe.toFixed(1));
  }

  async function measureDownload(signal) {
    const sizes = [2000000, 6000000, 12000000];
    let totalBytes = 0;
    let totalSec = 0;

    for (const bytes of sizes) {
      const start = performance.now();
      const res = await fetch(`https://speed.cloudflare.com/__down?bytes=${bytes}&_=${Date.now()}`, {
        cache: "no-store",
        signal,
      });
      const buf = await res.arrayBuffer();
      const elapsed = (performance.now() - start) / 1000;
      totalBytes += buf.byteLength;
      totalSec += Math.max(elapsed, 0.05);
      const liveMbps = (totalBytes * 8) / (totalSec * 1e6);
      setGauge(liveMbps);
      setText("dlSpeed", `${liveMbps.toFixed(1)} Mbps`);
    }
    return (totalBytes * 8) / (totalSec * 1e6);
  }

  async function measureUpload(signal) {
    const payload = new Uint8Array(2500000);
    const start = performance.now();
    await fetch("https://speed.cloudflare.com/__up", {
      method: "POST",
      body: payload,
      cache: "no-store",
      signal,
    });
    const elapsed = Math.max((performance.now() - start) / 1000, 0.05);
    const mbps = (payload.byteLength * 8) / (elapsed * 1e6);
    setGauge(mbps);
    setText("ulSpeed", `${mbps.toFixed(1)} Mbps`);
    return mbps;
  }

  async function startSpeedTest() {
    if (speedRunning) return;
    speedRunning = true;
    speedController = new AbortController();
    const { signal } = speedController;
    const startBtn = document.getElementById("startSpeedBtn");
    if (startBtn) startBtn.disabled = true;

    try {
      setGauge(0);
      setText("dlSpeed", "-- Mbps");
      setText("ulSpeed", "-- Mbps");
      setText("speedPhase", `Testing latency (${REGIONS[activeRegion].label})...`);
      const ms = await measureLatency(REGIONS[activeRegion].url, signal);
      setText("latSpeed", `${ms} ms`);
      setText("pingValue", `${ms} ms`);

      setText("speedPhase", "Testing download speed...");
      await measureDownload(signal);

      setText("speedPhase", "Testing upload speed...");
      try {
        await measureUpload(signal);
      } catch (err) {
        if (err?.name === "AbortError") throw err;
        setText("ulSpeed", "Blocked");
      }

      setText("speedPhase", "Completed.");
    } catch (err) {
      if (err?.name === "AbortError") {
        setGauge(0);
        setText("speedPhase", "Reset.");
      } else {
        setText("speedPhase", "Test failed — check internet or adblock/CORS.");
      }
    } finally {
      speedRunning = false;
      speedController = null;
      if (startBtn) startBtn.disabled = false;
    }
  }

  function resetSpeedTest() {
    if (speedController) speedController.abort();
    setGauge(0);
    setText("dlSpeed", "-- Mbps");
    setText("ulSpeed", "-- Mbps");
    setText("latSpeed", "-- ms");
    setText("speedPhase", "Ready — choose a region and press Start.");
  }

  function updateSystem() {
    const ua = navigator.userAgent || "";
    const os = /Windows/i.test(ua)
      ? "Windows"
      : /Mac OS X/i.test(ua)
        ? "macOS"
        : /Linux/i.test(ua)
          ? "Linux"
          : /Android/i.test(ua)
            ? "Android"
            : navigator.platform || "Unknown";

    const browser = /Edg\//i.test(ua)
      ? "Edge"
      : /OPR\//i.test(ua)
        ? "Opera"
        : /Chrome\//i.test(ua)
          ? "Chrome"
          : /Firefox\//i.test(ua)
            ? "Firefox"
            : "Browser";

    setText("deviceTypeBadge", /Mobi|Android|iPhone|iPad/i.test(ua) ? "Mobile" : "Laptop / PC");
    setText("osInfo", os);
    setText("browserInfo", browser);
    setText("cpuInfo", navigator.hardwareConcurrency ? `${navigator.hardwareConcurrency}` : "N/A");
    setText("ramInfo", navigator.deviceMemory ? `~${navigator.deviceMemory} GB` : "N/A");
    setText("tzInfo", Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Dhaka");

    const online = navigator.onLine;
    const netBadge = document.getElementById("netBadge");
    if (netBadge) {
      netBadge.textContent = online ? "Online" : "Offline";
      netBadge.className = `pill ${online ? "pill-ok" : "pill-err"}`;
    }

    const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    const type = conn?.effectiveType ? conn.effectiveType.toUpperCase() : online ? "Connected" : "Offline";
    const speed = conn?.downlink ? ` · ${conn.downlink} Mbps` : "";
    setText("connType", `${type}${speed}`);

    if (navigator.storage?.estimate) {
      navigator.storage
        .estimate()
        .then((est) => setText("storageInfo", `${((est.usage || 0) / 1048576).toFixed(2)} MB`))
        .catch(() => setText("storageInfo", "N/A"));
    } else {
      setText("storageInfo", "N/A");
    }
  }

  function boot() {
    initTheme();
    initGauge();
    setGauge(0);

    soundEnabled = readJson(SOUND_KEY, true);
    setText("soundToggle", soundEnabled ? "Sound: On" : "Sound: Off");

    updateClock();
    setInterval(updateClock, 1000);
    initBattery();
    initWeather();
    fetchPublicIp();
    updateSystem();
    probeRegions();

    document.getElementById("themeToggle")?.addEventListener("click", () => {
      applyTheme(document.documentElement.dataset.theme === "day" ? "night" : "day");
    });

    document.getElementById("soundToggle")?.addEventListener("click", () => {
      soundEnabled = !soundEnabled;
      writeJson(SOUND_KEY, soundEnabled);
      setText("soundToggle", soundEnabled ? "Sound: On" : "Sound: Off");
      if (soundEnabled) playTone("charge");
    });

    document.querySelectorAll(".region-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeRegion = btn.dataset.region || "sg";
        document.querySelectorAll(".region-btn").forEach((b) => {
          b.classList.toggle("active", b.dataset.region === activeRegion);
        });
        runPingTest();
      });
    });

    document.getElementById("startSpeedBtn")?.addEventListener("click", startSpeedTest);
    document.getElementById("resetSpeedBtn")?.addEventListener("click", resetSpeedTest);
    document.getElementById("refreshWeather")?.addEventListener("click", initWeather);
    document.getElementById("pingBtn")?.addEventListener("click", runPingTest);
    document.getElementById("clearLogBtn")?.addEventListener("click", () => {
      writeJson(LOG_KEY, []);
      renderLogs();
    });

    window.addEventListener("online", () => {
      updateSystem();
      fetchPublicIp();
      probeRegions();
    });
    window.addEventListener("offline", updateSystem);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();