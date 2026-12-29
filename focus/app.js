(function () {
  "use strict";

  var STORAGE_KEY = "ces_focus_v1";
  var Site = window.CesSite;
  var audio = new window.FocusAudioEngine();
  var CIRC = 2 * Math.PI * 112;

  var el = {
    notifyToggle: document.getElementById("notify-toggle"),
    muteToggle: document.getElementById("mute-toggle"),
    presetBtns: document.querySelectorAll(".preset-btn"),
    ringBar: document.getElementById("ring-bar"),
    timerStatus: document.getElementById("timer-status"),
    timerDisplay: document.getElementById("timer-display"),
    activeTaskLabel: document.getElementById("active-task-label"),
    startBtn: document.getElementById("start-btn"),
    resetBtn: document.getElementById("reset-btn"),
    completeBtn: document.getElementById("complete-btn"),
    customMins: document.getElementById("custom-mins-input"),
    applyCustomBtn: document.getElementById("apply-custom-btn"),
    mixSliders: document.querySelectorAll("[data-channel]"),
    mixChips: document.querySelectorAll("[data-mix]"),
    statTodayMins: document.getElementById("stat-today-mins"),
    statTodayPoms: document.getElementById("stat-today-poms"),
    statStreak: document.getElementById("stat-streak"),
    weekChart: document.getElementById("week-chart"),
    taskForm: document.getElementById("task-form"),
    taskInput: document.getElementById("task-input"),
    taskEst: document.getElementById("task-est"),
    taskList: document.getElementById("task-list"),
    taskEmpty: document.getElementById("task-empty"),
    clearDoneBtn: document.getElementById("clear-done-btn")
  };

  function dateKey(d) {
    var dt = d || new Date();
    return dt.getFullYear() + "-" + String(dt.getMonth() + 1).padStart(2, "0") + "-" + String(dt.getDate()).padStart(2, "0");
  }

  function loadState() {
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          return {
            dailyMinutes: parsed.dailyMinutes || {},
            dailyPoms: parsed.dailyPoms || {},
            tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
            activeTaskId: parsed.activeTaskId || null
          };
        }
      }
    } catch (e) {}
    return {
      dailyMinutes: {},
      dailyPoms: {},
      tasks: [],
      activeTaskId: null
    };
  }

  function saveState() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {}
  }

  var state = loadState();
  var mode = "pomodoro"; // pomodoro | deep | short | long | stopwatch | custom
  var durationSec = 25 * 60;
  var remainingSec = durationSec;
  var elapsedSec = 0;
  var running = false;
  var timerId = null;
  var endTimestamp = 0;
  var startTimestamp = 0;
  var notifyEnabled = false;
  var baseTitle = document.title;

  function isBreakMode() {
    return mode === "short" || mode === "long";
  }

  function formatMMSS(sec) {
    var s = Math.max(0, Math.round(sec));
    var mins = Math.floor(s / 60);
    var rem = s % 60;
    return String(mins).padStart(2, "0") + ":" + String(rem).padStart(2, "0");
  }

  function updateTimerUI() {
    var displaySec = mode === "stopwatch" ? elapsedSec : remainingSec;
    var text = formatMMSS(displaySec);
    el.timerDisplay.textContent = text;
    el.ringBar.classList.toggle("is-break", isBreakMode());

    if (mode === "stopwatch") {
      var loopProg = (elapsedSec % 3600) / 3600;
      el.ringBar.style.strokeDashoffset = String(CIRC * (1 - loopProg));
      el.timerStatus.textContent = running ? "正向计时中" : "正计时就绪";
    } else {
      var ratio = durationSec > 0 ? remainingSec / durationSec : 0;
      el.ringBar.style.strokeDashoffset = String(CIRC * (1 - ratio));
      el.timerStatus.textContent = running
        ? (isBreakMode() ? "放松休息中" : "沉浸专注中")
        : (remainingSec === 0 ? "本轮已完成" : (isBreakMode() ? "准备休息" : "准备专注"));
    }

    el.startBtn.textContent = running ? "暂停" : (isBreakMode() ? "开始休息" : "开始专注");
    el.completeBtn.hidden = mode === "stopwatch" && elapsedSec < 60;

    if (running) {
      document.title = text + " · " + (isBreakMode() ? "休息中" : "专注中") + " | ces.com.cfd";
    } else {
      document.title = baseTitle;
    }

    var activeTask = state.tasks.find(function (t) { return t.id === state.activeTaskId && !t.done; });
    el.activeTaskLabel.textContent = activeTask ? "当前：" + activeTask.title : "未指定当前任务";
  }

  function stopInterval() {
    if (timerId) {
      window.clearInterval(timerId);
      timerId = null;
    }
    running = false;
  }

  function recordSession(minutes, isPom) {
    var m = Math.max(1, Math.round(minutes));
    var key = dateKey();
    state.dailyMinutes[key] = (Number(state.dailyMinutes[key]) || 0) + m;
    if (isPom) {
      state.dailyPoms[key] = (Number(state.dailyPoms[key]) || 0) + 1;
      var task = state.tasks.find(function (t) { return t.id === state.activeTaskId; });
      if (task) {
        task.donePoms = (task.donePoms || 0) + 1;
      }
    }
    saveState();
    renderStats();
    renderTasks();
  }

  function handleComplete(manual) {
    stopInterval();
    var mins = mode === "stopwatch"
      ? Math.max(1, Math.round(elapsedSec / 60))
      : (manual ? Math.max(1, Math.round((durationSec - remainingSec) / 60)) : Math.round(durationSec / 60));

    if (!isBreakMode() && mins >= 1) {
      recordSession(mins, mode === "pomodoro" || mode === "deep" || mode === "custom");
    }

    audio.playChime();
    var msg = isBreakMode() ? "休息结束，准备开启下一轮专注吧" : "完成了一轮 " + mins + " 分钟专注！";
    Site.showToast(msg, 3600);

    if (notifyEnabled && "Notification" in window && Notification.permission === "granted") {
      try {
        new Notification("ces.com.cfd · 番茄专注", { body: msg });
      } catch (e) {}
    }

    remainingSec = mode === "stopwatch" ? 0 : durationSec;
    elapsedSec = 0;
    updateTimerUI();
  }

  function toggleStartPause() {
    if (running) {
      if (mode === "stopwatch") {
        elapsedSec = Math.round((Date.now() - startTimestamp) / 1000);
      } else {
        remainingSec = Math.max(0, Math.round((endTimestamp - Date.now()) / 1000));
      }
      stopInterval();
      updateTimerUI();
      return;
    }

    audio.ensureContext();
    running = true;
    if (mode === "stopwatch") {
      startTimestamp = Date.now() - elapsedSec * 1000;
    } else {
      if (remainingSec <= 0) remainingSec = durationSec;
      endTimestamp = Date.now() + remainingSec * 1000;
    }
    timerId = window.setInterval(function () {
      if (mode === "stopwatch") {
        elapsedSec = Math.round((Date.now() - startTimestamp) / 1000);
      } else {
        remainingSec = Math.max(0, Math.round((endTimestamp - Date.now()) / 1000));
        if (remainingSec <= 0) {
          handleComplete(false);
          return;
        }
      }
      updateTimerUI();
    }, 250);
    updateTimerUI();
  }

  function resetTimer() {
    stopInterval();
    remainingSec = durationSec;
    elapsedSec = 0;
    updateTimerUI();
  }

  function setPreset(newMode, mins) {
    stopInterval();
    mode = newMode;
    durationSec = mins * 60;
    remainingSec = durationSec;
    elapsedSec = 0;
    el.presetBtns.forEach(function (b) {
      b.classList.toggle("is-active", b.getAttribute("data-mode") === newMode);
    });
    updateTimerUI();
  }

  // Stats
  function renderStats() {
    var today = new Date();
    var todayK = dateKey(today);
    el.statTodayMins.textContent = Math.round(Number(state.dailyMinutes[todayK]) || 0) + "′";
    el.statTodayPoms.textContent = String(Number(state.dailyPoms[todayK]) || 0);

    // Streak calculation
    var streak = 0;
    var cursor = new Date(today);
    if (!(Number(state.dailyMinutes[dateKey(cursor)]) > 0)) {
      cursor.setDate(cursor.getDate() - 1);
    }
    while (Number(state.dailyMinutes[dateKey(cursor)]) > 0) {
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
    }
    el.statStreak.textContent = streak + " 天";

    var days = [];
    var maxMin = 25;
    var weekdays = ["日", "一", "二", "三", "四", "五", "六"];
    for (var i = 6; i >= 0; i--) {
      var d = new Date(today);
      d.setDate(d.getDate() - i);
      var k = dateKey(d);
      var m = Math.round(Number(state.dailyMinutes[k]) || 0);
      if (m > maxMin) maxMin = m;
      days.push({ label: i === 0 ? "今" : weekdays[d.getDay()], mins: m, isToday: i === 0 });
    }

    el.weekChart.innerHTML = "";
    days.forEach(function (item) {
      var col = document.createElement("div");
      col.className = "chart-col";
      var minEl = document.createElement("span");
      minEl.className = "chart-min";
      minEl.textContent = item.mins > 0 ? item.mins + "′" : "";
      var wrap = document.createElement("div");
      wrap.className = "chart-bar-wrap";
      var bar = document.createElement("div");
      bar.className = "chart-bar" + (item.isToday ? " is-today" : "");
      bar.style.height = item.mins > 0 ? Math.max(8, Math.round((item.mins / maxMin) * 100)) + "%" : "0%";
      wrap.appendChild(bar);
      var dayEl = document.createElement("span");
      dayEl.className = "chart-day";
      dayEl.textContent = item.label;
      col.appendChild(minEl);
      col.appendChild(wrap);
      col.appendChild(dayEl);
      el.weekChart.appendChild(col);
    });
  }

  // Tasks
  function renderTasks() {
    el.taskList.innerHTML = "";
    el.taskEmpty.hidden = state.tasks.length > 0;

    state.tasks.forEach(function (t) {
      var li = document.createElement("li");
      li.className = "task-item" + (t.id === state.activeTaskId ? " is-active" : "") + (t.done ? " is-done" : "");

      var cb = document.createElement("input");
      cb.type = "checkbox";
      cb.className = "task-check";
      cb.checked = Boolean(t.done);
      cb.setAttribute("aria-label", "完成 " + t.title);
      cb.addEventListener("change", function () {
        t.done = cb.checked;
        if (t.done && state.activeTaskId === t.id) {
          state.activeTaskId = null;
        }
        saveState();
        renderTasks();
        updateTimerUI();
      });

      var body = document.createElement("div");
      body.className = "task-body";
      body.addEventListener("click", function () {
        if (t.done) return;
        state.activeTaskId = state.activeTaskId === t.id ? null : t.id;
        saveState();
        renderTasks();
        updateTimerUI();
      });
      var txt = document.createElement("span");
      txt.className = "task-text";
      txt.textContent = t.title;
      var prog = document.createElement("span");
      prog.className = "task-prog tabular-nums";
      prog.textContent = "已完成 " + (t.donePoms || 0) + " / " + (t.estPoms || 1) + " 个番茄" + (t.id === state.activeTaskId ? " · 进行中" : "");
      body.appendChild(txt);
      body.appendChild(prog);

      var del = document.createElement("button");
      del.type = "button";
      del.className = "btn-text btn-text--danger";
      del.textContent = "删除";
      del.addEventListener("click", function () {
        state.tasks = state.tasks.filter(function (x) { return x.id !== t.id; });
        if (state.activeTaskId === t.id) state.activeTaskId = null;
        saveState();
        renderTasks();
        updateTimerUI();
      });

      li.appendChild(cb);
      li.appendChild(body);
      li.appendChild(del);
      el.taskList.appendChild(li);
    });
  }

  // Mixer
  function setMixerValues(map) {
    el.mixSliders.forEach(function (slider) {
      var ch = slider.getAttribute("data-channel");
      var v = map[ch] !== undefined ? map[ch] : 0;
      slider.value = String(v);
      document.getElementById("val-" + ch).textContent = v + "%";
      audio.setLevel(ch, v / 100);
    });
  }

  el.mixSliders.forEach(function (slider) {
    slider.addEventListener("input", function () {
      var ch = slider.getAttribute("data-channel");
      var v = Number(slider.value) || 0;
      document.getElementById("val-" + ch).textContent = v + "%";
      audio.setLevel(ch, v / 100);
    });
  });

  var MIX_PRESETS = {
    rainy: { rain: 55, ocean: 0, fire: 18, noise: 20 },
    beach: { rain: 0, ocean: 65, fire: 0, noise: 18 },
    cabin: { rain: 22, ocean: 0, fire: 60, noise: 12 },
    off: { rain: 0, ocean: 0, fire: 0, noise: 0 }
  };

  el.mixChips.forEach(function (chip) {
    chip.addEventListener("click", function () {
      var key = chip.getAttribute("data-mix");
      setMixerValues(MIX_PRESETS[key] || MIX_PRESETS.off);
    });
  });

  // Top controls
  el.muteToggle.addEventListener("click", function () {
    var next = !audio.muted;
    audio.setMuted(next);
    el.muteToggle.setAttribute("aria-pressed", next ? "true" : "false");
    el.muteToggle.textContent = next ? "已静音" : "声音已开";
  });

  el.notifyToggle.addEventListener("click", function () {
    if (!("Notification" in window)) {
      Site.showToast("当前浏览器不支持桌面提醒");
      return;
    }
    if (notifyEnabled) {
      notifyEnabled = false;
      el.notifyToggle.setAttribute("aria-pressed", "false");
      el.notifyToggle.textContent = "桌面提醒：关";
      return;
    }
    Notification.requestPermission().then(function (perm) {
      if (perm === "granted") {
        notifyEnabled = true;
        el.notifyToggle.setAttribute("aria-pressed", "true");
        el.notifyToggle.textContent = "桌面提醒：开";
        Site.showToast("已开启计时完成桌面提醒");
      } else {
        Site.showToast("未授予通知权限，将使用页面提示与提示音");
      }
    });
  });

  el.presetBtns.forEach(function (btn) {
    btn.addEventListener("click", function () {
      setPreset(btn.getAttribute("data-mode"), Number(btn.getAttribute("data-mins")) || 0);
    });
  });

  el.startBtn.addEventListener("click", toggleStartPause);
  el.resetBtn.addEventListener("click", resetTimer);
  el.completeBtn.addEventListener("click", function () {
    handleComplete(true);
  });

  el.applyCustomBtn.addEventListener("click", function () {
    var m = Math.max(1, Math.min(120, Math.round(Number(el.customMins.value) || 25)));
    el.customMins.value = String(m);
    setPreset("custom", m);
    Site.showToast("已设为 " + m + " 分钟专注");
  });

  el.taskForm.addEventListener("submit", function (e) {
    e.preventDefault();
    var title = el.taskInput.value.trim();
    if (!title) return;
    var est = Math.max(1, Math.min(12, Math.round(Number(el.taskEst.value) || 1)));
    var task = {
      id: "tk_" + Math.random().toString(36).slice(2, 8),
      title: title,
      estPoms: est,
      donePoms: 0,
      done: false
    };
    state.tasks.unshift(task);
    if (!state.activeTaskId) state.activeTaskId = task.id;
    el.taskInput.value = "";
    saveState();
    renderTasks();
    updateTimerUI();
  });

  el.clearDoneBtn.addEventListener("click", function () {
    state.tasks = state.tasks.filter(function (t) { return !t.done; });
    saveState();
    renderTasks();
  });

  document.addEventListener("keydown", function (e) {
    var tag = e.target && e.target.tagName ? e.target.tagName.toLowerCase() : "";
    if (tag === "input" || tag === "textarea" || tag === "select") return;
    if (e.code === "Space") {
      e.preventDefault();
      toggleStartPause();
    } else if (e.key === "r" || e.key === "R") {
      resetTimer();
    }
  });

  el.ringBar.style.strokeDasharray = String(CIRC);
  renderStats();
  renderTasks();
  updateTimerUI();
})();
