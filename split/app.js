(function () {
  "use strict";

  var STORAGE_KEY = "ces_split_v1";
  var S = window.SplitSettlement;
  var Site = window.CesSite;

  var el = {
    eventTabs: document.getElementById("event-tabs"),
    eventNameInput: document.getElementById("event-name-input"),
    eventDateInput: document.getElementById("event-date-input"),
    deleteEventBtn: document.getElementById("delete-event-btn"),
    newEventBtn: document.getElementById("new-event-btn"),
    loadSampleBtn: document.getElementById("load-sample-btn"),
    sharedBanner: document.getElementById("shared-banner"),
    dismissSharedBtn: document.getElementById("dismiss-shared-btn"),
    memberCount: document.getElementById("member-count"),
    memberForm: document.getElementById("member-form"),
    memberInput: document.getElementById("member-input"),
    memberList: document.getElementById("member-list"),
    expenseFormHeading: document.getElementById("expense-form-heading"),
    cancelEditBtn: document.getElementById("cancel-edit-btn"),
    expenseForm: document.getElementById("expense-form"),
    expTitle: document.getElementById("exp-title"),
    expAmount: document.getElementById("exp-amount"),
    expPayer: document.getElementById("exp-payer"),
    modeBtns: document.querySelectorAll(".mode-btn"),
    selectAllBtn: document.getElementById("select-all-btn"),
    fillDiffBtn: document.getElementById("fill-diff-btn"),
    expParticipants: document.getElementById("exp-participants"),
    expValidation: document.getElementById("exp-validation"),
    expSubmitBtn: document.getElementById("exp-submit-btn"),
    expenseCount: document.getElementById("expense-count"),
    expenseList: document.getElementById("expense-list"),
    expenseEmpty: document.getElementById("expense-empty"),
    metricTotal: document.getElementById("metric-total"),
    metricAvg: document.getElementById("metric-avg"),
    metricCount: document.getElementById("metric-count"),
    settlementErrors: document.getElementById("settlement-errors"),
    transferList: document.getElementById("transfer-list"),
    ledgerBody: document.getElementById("ledger-body"),
    copyWechatBtn: document.getElementById("copy-wechat-btn"),
    exportPngBtn: document.getElementById("export-png-btn"),
    shareLinkBtn: document.getElementById("share-link-btn")
  };

  function uid(prefix) {
    return (prefix || "id") + "_" + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-3);
  }

  function todayStr() {
    var d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }

  function createSampleEvent() {
    return {
      id: "sample_hotpot",
      name: "周五火锅局",
      date: todayStr(),
      participants: [
        { id: "p_xm", name: "小明" },
        { id: "p_xh", name: "小红" },
        { id: "p_aj", name: "阿杰" },
        { id: "p_xl", name: "小琳" }
      ],
      expenses: [
        {
          id: "e_1",
          title: "火锅锅底与肉菜",
          amountCents: 46800,
          payerId: "p_xm",
          mode: "equal",
          participantIds: ["p_xm", "p_xh", "p_aj", "p_xl"],
          weights: {},
          exact: {}
        },
        {
          id: "e_2",
          title: "精酿啤酒（小琳开车未喝）",
          amountCents: 9600,
          payerId: "p_aj",
          mode: "equal",
          participantIds: ["p_xm", "p_xh", "p_aj"],
          weights: {},
          exact: {}
        },
        {
          id: "e_3",
          title: "返程打车两辆",
          amountCents: 6850,
          payerId: "p_xh",
          mode: "equal",
          participantIds: ["p_xm", "p_xh", "p_aj", "p_xl"],
          weights: {},
          exact: {}
        }
      ],
      settledKeys: {}
    };
  }

  function createBlankEvent() {
    return {
      id: uid("ev"),
      name: "新账单",
      date: todayStr(),
      participants: [
        { id: uid("p"), name: "我" },
        { id: uid("p"), name: "朋友 A" }
      ],
      expenses: [],
      settledKeys: {}
    };
  }

  var state = loadState();
  var editingExpenseId = null;
  var draft = createDefaultDraft();

  function loadState() {
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.events) && parsed.events.length > 0) {
          if (!parsed.activeEventId || !parsed.events.some(function (e) { return e.id === parsed.activeEventId; })) {
            parsed.activeEventId = parsed.events[0].id;
          }
          return parsed;
        }
      }
    } catch (e) {}
    var sample = createSampleEvent();
    return { activeEventId: sample.id, events: [sample] };
  }

  function saveState() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {}
  }

  function getActiveEvent() {
    for (var i = 0; i < state.events.length; i++) {
      if (state.events[i].id === state.activeEventId) return state.events[i];
    }
    return state.events[0];
  }

  function createDefaultDraft() {
    var ev = getActiveEvent();
    var pIds = ev.participants.map(function (p) { return p.id; });
    var weights = {};
    var exact = {};
    pIds.forEach(function (id) {
      weights[id] = 1;
      exact[id] = "";
    });
    return {
      mode: "equal",
      selectedIds: pIds.slice(),
      weights: weights,
      exact: exact
    };
  }

  function syncDraftWithEvent(keepExisting) {
    var ev = getActiveEvent();
    var validSet = {};
    ev.participants.forEach(function (p) { validSet[p.id] = true; });
    if (!keepExisting) {
      draft = createDefaultDraft();
      return;
    }
    draft.selectedIds = draft.selectedIds.filter(function (id) { return validSet[id]; });
    ev.participants.forEach(function (p) {
      if (draft.weights[p.id] === undefined) draft.weights[p.id] = 1;
      if (draft.exact[p.id] === undefined) draft.exact[p.id] = "";
    });
  }

  function checkShareHash() {
    var hash = window.location.hash || "";
    if (!hash.startsWith("#share=")) return;
    try {
      var payload = Site.decodeSharePayload(hash.slice("#share=".length));
      if (!payload || !Array.isArray(payload.p) || !Array.isArray(payload.e)) return;
      var participants = payload.p.map(function (pair, i) {
        return { id: String(pair[0] || "p_" + i), name: String(pair[1] || "成员" + (i + 1)).slice(0, 20) };
      });
      if (participants.length === 0) return;
      var expenses = payload.e.map(function (ex, i) {
        return {
          id: "sh_" + i + "_" + Date.now().toString(36).slice(-3),
          title: String(ex.t || "未命名").slice(0, 50),
          amountCents: Math.max(0, Math.round(Number(ex.a) || 0)),
          payerId: String(ex.by || participants[0].id),
          mode: (ex.m === "weights" || ex.m === "exact") ? ex.m : "equal",
          participantIds: Array.isArray(ex.ids) ? ex.ids.map(String) : participants.map(function (p) { return p.id; }),
          weights: ex.w && typeof ex.w === "object" ? ex.w : {},
          exact: ex.x && typeof ex.x === "object" ? ex.x : {}
        };
      });
      var sharedEvent = {
        id: uid("shared"),
        name: String(payload.n || "分享账单").slice(0, 40),
        date: typeof payload.d === "string" ? payload.d : todayStr(),
        participants: participants,
        expenses: expenses,
        settledKeys: payload.s && typeof payload.s === "object" ? payload.s : {}
      };
      state.events.unshift(sharedEvent);
      state.activeEventId = sharedEvent.id;
      saveState();
      el.sharedBanner.hidden = false;
      if (window.history && window.history.replaceState) {
        window.history.replaceState(null, "", window.location.pathname);
      }
      syncDraftWithEvent(false);
    } catch (e) {
      Site.showToast("分享链接解析失败，已打开本地账单");
    }
  }

  function renderEventBar() {
    var ev = getActiveEvent();
    el.eventTabs.innerHTML = "";
    state.events.forEach(function (item) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "event-tab" + (item.id === ev.id ? " is-active" : "");
      btn.textContent = item.name || "未命名账单";
      btn.addEventListener("click", function () {
        if (item.id === state.activeEventId) return;
        state.activeEventId = item.id;
        editingExpenseId = null;
        resetExpenseForm();
        saveState();
        renderAll();
      });
      el.eventTabs.appendChild(btn);
    });
    if (document.activeElement !== el.eventNameInput) {
      el.eventNameInput.value = ev.name || "";
    }
    el.eventDateInput.value = ev.date || todayStr();
    el.deleteEventBtn.disabled = state.events.length <= 1;
  }

  function renderMembers() {
    var ev = getActiveEvent();
    el.memberCount.textContent = ev.participants.length + " 人";
    el.memberList.innerHTML = "";
    ev.participants.forEach(function (p) {
      var chip = document.createElement("span");
      chip.className = "member-chip";
      var nameSpan = document.createElement("span");
      nameSpan.textContent = p.name;
      var rm = document.createElement("button");
      rm.type = "button";
      rm.className = "chip-remove";
      rm.setAttribute("aria-label", "移除 " + p.name);
      rm.textContent = "×";
      rm.addEventListener("click", function () {
        removeMember(p.id);
      });
      chip.appendChild(nameSpan);
      chip.appendChild(rm);
      el.memberList.appendChild(chip);
    });

    // Update payer select preserving selection if valid
    var prevPayer = el.expPayer.value;
    el.expPayer.innerHTML = "";
    ev.participants.forEach(function (p) {
      var opt = document.createElement("option");
      opt.value = p.id;
      opt.textContent = p.name;
      el.expPayer.appendChild(opt);
    });
    if (ev.participants.some(function (p) { return p.id === prevPayer; })) {
      el.expPayer.value = prevPayer;
    }
  }

  function removeMember(memberId) {
    var ev = getActiveEvent();
    if (ev.participants.length <= 1) {
      Site.showToast("至少需要保留 1 位成员");
      return;
    }
    var used = ev.expenses.some(function (exp) {
      return exp.payerId === memberId || (exp.participantIds || []).indexOf(memberId) !== -1;
    });
    if (used) {
      Site.showToast("该成员已出现在账目中，请先编辑或删除相关账目");
      return;
    }
    ev.participants = ev.participants.filter(function (p) { return p.id !== memberId; });
    syncDraftWithEvent(true);
    saveState();
    renderAll();
  }

  function renderDraftParticipants() {
    var ev = getActiveEvent();
    el.modeBtns.forEach(function (btn) {
      btn.classList.toggle("is-active", btn.getAttribute("data-mode") === draft.mode);
    });
    el.fillDiffBtn.hidden = draft.mode !== "exact";

    el.expParticipants.className = "exp-participants" + (draft.mode === "equal" ? " is-equal" : "");
    el.expParticipants.innerHTML = "";

    ev.participants.forEach(function (p) {
      var selected = draft.selectedIds.indexOf(p.id) !== -1;
      if (draft.mode === "equal") {
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "part-toggle" + (selected ? " is-selected" : "");
        btn.setAttribute("aria-pressed", selected ? "true" : "false");
        btn.textContent = (selected ? "✓ " : "") + p.name;
        btn.addEventListener("click", function () {
          toggleDraftParticipant(p.id);
        });
        el.expParticipants.appendChild(btn);
      } else {
        var row = document.createElement("div");
        row.className = "part-row" + (selected ? "" : " is-excluded");

        var label = document.createElement("label");
        label.className = "part-check";
        var cb = document.createElement("input");
        cb.type = "checkbox";
        cb.checked = selected;
        cb.addEventListener("change", function () {
          toggleDraftParticipant(p.id);
        });
        var span = document.createElement("span");
        span.textContent = p.name;
        label.appendChild(cb);
        label.appendChild(span);

        var wrap = document.createElement("div");
        wrap.className = "part-num-wrap";
        var input = document.createElement("input");
        input.type = "number";
        input.className = "input part-num-input";
        input.disabled = !selected;
        if (draft.mode === "weights") {
          input.min = "0";
          input.step = "0.5";
          input.value = draft.weights[p.id] !== undefined ? draft.weights[p.id] : 1;
          input.setAttribute("aria-label", p.name + " 的份数");
          input.addEventListener("input", function () {
            draft.weights[p.id] = Number(input.value);
            updateDraftValidation();
          });
          wrap.appendChild(input);
          var unitW = document.createElement("span");
          unitW.textContent = "份";
          wrap.appendChild(unitW);
        } else {
          input.min = "0";
          input.step = "0.01";
          input.placeholder = "0.00";
          input.value = draft.exact[p.id] !== undefined ? draft.exact[p.id] : "";
          input.setAttribute("aria-label", p.name + " 的应付金额");
          input.addEventListener("input", function () {
            draft.exact[p.id] = input.value;
            updateDraftValidation();
          });
          var unitE = document.createElement("span");
          unitE.textContent = "¥";
          wrap.appendChild(unitE);
          wrap.appendChild(input);
        }

        row.appendChild(label);
        row.appendChild(wrap);
        el.expParticipants.appendChild(row);
      }
    });

    updateDraftValidation();
  }

  function toggleDraftParticipant(id) {
    var idx = draft.selectedIds.indexOf(id);
    if (idx === -1) {
      draft.selectedIds.push(id);
    } else {
      draft.selectedIds.splice(idx, 1);
    }
    renderDraftParticipants();
  }

  function getDraftAllocation() {
    var amtCents = S.toCents(el.expAmount.value);
    if (!Number.isFinite(amtCents) || amtCents <= 0) {
      return { valid: false, emptyAmount: true, error: "" };
    }
    var exactCents = {};
    draft.selectedIds.forEach(function (id) {
      exactCents[id] = S.toCents(draft.exact[id] || "0");
      if (!Number.isFinite(exactCents[id])) exactCents[id] = 0;
    });
    return S.allocateExpenseCents({
      amountCents: amtCents,
      mode: draft.mode,
      participantIds: draft.selectedIds,
      weights: draft.weights,
      exact: exactCents
    });
  }

  function updateDraftValidation() {
    var alloc = getDraftAllocation();
    el.expValidation.className = "exp-validation";
    if (alloc.emptyAmount) {
      el.expValidation.textContent = draft.selectedIds.length + " 人参与分摊，输入金额后可实时预览";
      return;
    }
    if (!alloc.valid) {
      el.expValidation.classList.add("is-error");
      el.expValidation.textContent = alloc.error;
      return;
    }
    el.expValidation.classList.add("is-ok");
    if (draft.mode === "equal") {
      var firstShare = alloc.shares[draft.selectedIds[0]] || 0;
      el.expValidation.textContent = "已选 " + draft.selectedIds.length + " 人，每人约 " + S.formatYuan(firstShare) + "（余分自动平滑）";
    } else if (draft.mode === "weights") {
      el.expValidation.textContent = "按份数分配已校验，总计 " + S.formatYuan(S.toCents(el.expAmount.value));
    } else {
      el.expValidation.textContent = "金额完全匹配 ✓";
    }
  }

  function resetExpenseForm() {
    editingExpenseId = null;
    el.expenseFormHeading.textContent = "记一笔账目";
    el.expSubmitBtn.textContent = "添加账目";
    el.cancelEditBtn.hidden = true;
    el.expTitle.value = "";
    el.expAmount.value = "";
    syncDraftWithEvent(false);
  }

  function loadExpenseIntoForm(exp) {
    editingExpenseId = exp.id;
    el.expenseFormHeading.textContent = "编辑账目";
    el.expSubmitBtn.textContent = "保存修改";
    el.cancelEditBtn.hidden = false;
    el.expTitle.value = exp.title;
    el.expAmount.value = (exp.amountCents / 100).toFixed(2);
    el.expPayer.value = exp.payerId;
    var ev = getActiveEvent();
    var weights = {};
    var exact = {};
    ev.participants.forEach(function (p) {
      weights[p.id] = (exp.weights && exp.weights[p.id] !== undefined) ? exp.weights[p.id] : 1;
      exact[p.id] = (exp.exact && exp.exact[p.id] !== undefined) ? (exp.exact[p.id] / 100).toFixed(2) : "";
    });
    draft = {
      mode: exp.mode || "equal",
      selectedIds: (exp.participantIds || []).slice(),
      weights: weights,
      exact: exact
    };
    renderDraftParticipants();
    el.expTitle.focus();
  }

  function renderExpenses() {
    var ev = getActiveEvent();
    var nameMap = {};
    ev.participants.forEach(function (p) { nameMap[p.id] = p.name; });

    el.expenseCount.textContent = ev.expenses.length + " 笔";
    el.expenseList.innerHTML = "";
    el.expenseEmpty.hidden = ev.expenses.length > 0;

    ev.expenses.forEach(function (exp) {
      var li = document.createElement("li");
      li.className = "expense-item";

      var info = document.createElement("div");
      info.className = "expense-info";
      var title = document.createElement("p");
      title.className = "expense-title";
      title.textContent = exp.title;
      var meta = document.createElement("p");
      meta.className = "expense-meta";
      var modeText = exp.mode === "weights" ? "按份数" : (exp.mode === "exact" ? "自定义" : "均摊");
      var partNames = (exp.participantIds || []).map(function (id) { return nameMap[id] || ""; }).filter(Boolean);
      var partSummary = partNames.length === ev.participants.length
        ? "全员 " + partNames.length + " 人"
        : partNames.join("、");
      meta.textContent = (nameMap[exp.payerId] || "未知") + " 垫付 · " + modeText + " · " + partSummary;
      info.appendChild(title);
      info.appendChild(meta);

      var right = document.createElement("div");
      right.className = "expense-right";
      var amt = document.createElement("span");
      amt.className = "expense-amount tabular-nums";
      amt.textContent = S.formatYuan(exp.amountCents);

      var actions = document.createElement("div");
      actions.className = "expense-item-actions";
      var editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.className = "btn-text";
      editBtn.textContent = "编辑";
      editBtn.addEventListener("click", function () {
        loadExpenseIntoForm(exp);
      });
      var delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "btn-text btn-text--danger";
      delBtn.textContent = "删除";
      delBtn.addEventListener("click", function () {
        ev.expenses = ev.expenses.filter(function (x) { return x.id !== exp.id; });
        if (editingExpenseId === exp.id) resetExpenseForm();
        saveState();
        renderAll();
        Site.showToast("已删除该笔账目");
      });
      actions.appendChild(editBtn);
      actions.appendChild(delBtn);

      right.appendChild(amt);
      right.appendChild(actions);

      li.appendChild(info);
      li.appendChild(right);
      el.expenseList.appendChild(li);
    });
  }

  function renderSettlement() {
    var ev = getActiveEvent();
    var res = S.computeSettlement(ev.participants, ev.expenses);
    ev.settledKeys = ev.settledKeys || {};

    el.metricTotal.textContent = S.formatYuan(res.totalCents);
    el.metricAvg.textContent = S.formatYuan(res.avgCents);
    el.metricCount.textContent = res.transfers.length + " 笔";

    if (res.errors.length > 0) {
      el.settlementErrors.hidden = false;
      el.settlementErrors.textContent = res.errors.join("；");
    } else {
      el.settlementErrors.hidden = true;
      el.settlementErrors.textContent = "";
    }

    el.transferList.innerHTML = "";
    if (res.transfers.length === 0) {
      var empty = document.createElement("li");
      empty.className = "transfer-empty";
      empty.textContent = res.totalCents > 0 ? "收支已完全平衡，无需转账 ✓" : "添加账目后，这里会自动给出最少转账方案";
      el.transferList.appendChild(empty);
    } else {
      res.transfers.forEach(function (t) {
        var settled = Boolean(ev.settledKeys[t.key]);
        var li = document.createElement("li");
        li.className = "transfer-item" + (settled ? " is-settled" : "");

        var route = document.createElement("span");
        route.className = "transfer-route";
        route.innerHTML = Site.escapeHtml(t.fromName) + '<span class="transfer-arrow">→</span>' + Site.escapeHtml(t.toName);

        var right = document.createElement("div");
        right.className = "transfer-right";
        var amt = document.createElement("span");
        amt.className = "transfer-amount tabular-nums";
        amt.textContent = S.formatYuan(t.amountCents);

        var toggle = document.createElement("button");
        toggle.type = "button";
        toggle.className = "settle-toggle" + (settled ? " is-done" : "");
        toggle.textContent = settled ? "已结清" : "标为已结";
        toggle.addEventListener("click", function () {
          if (ev.settledKeys[t.key]) {
            delete ev.settledKeys[t.key];
          } else {
            ev.settledKeys[t.key] = true;
          }
          saveState();
          renderSettlement();
        });

        right.appendChild(amt);
        right.appendChild(toggle);
        li.appendChild(route);
        li.appendChild(right);
        el.transferList.appendChild(li);
      });
    }

    el.ledgerBody.innerHTML = "";
    res.balances.forEach(function (b) {
      var tr = document.createElement("tr");
      var tdName = document.createElement("td");
      tdName.textContent = b.name;
      var tdPaid = document.createElement("td");
      tdPaid.className = "num";
      tdPaid.textContent = S.formatYuan(b.paidCents);
      var tdOwed = document.createElement("td");
      tdOwed.className = "num";
      tdOwed.textContent = S.formatYuan(b.owedCents);
      var tdNet = document.createElement("td");
      tdNet.className = "num " + (b.netCents > 0 ? "net-pos" : (b.netCents < 0 ? "net-neg" : ""));
      tdNet.textContent = S.formatYuan(b.netCents, { showPlus: true });
      tr.appendChild(tdName);
      tr.appendChild(tdPaid);
      tr.appendChild(tdOwed);
      tr.appendChild(tdNet);
      el.ledgerBody.appendChild(tr);
    });

    return res;
  }

  function renderAll() {
    renderEventBar();
    renderMembers();
    renderDraftParticipants();
    renderExpenses();
    renderSettlement();
  }

  function buildShareUrl() {
    var ev = getActiveEvent();
    var payload = {
      n: ev.name,
      d: ev.date,
      p: ev.participants.map(function (p) { return [p.id, p.name]; }),
      e: ev.expenses.map(function (exp) {
        return {
          t: exp.title,
          a: exp.amountCents,
          by: exp.payerId,
          m: exp.mode,
          ids: exp.participantIds,
          w: exp.mode === "weights" ? exp.weights : undefined,
          x: exp.mode === "exact" ? exp.exact : undefined
        };
      }),
      s: ev.settledKeys || {}
    };
    var encoded = Site.encodeSharePayload(payload);
    return window.location.origin + window.location.pathname + "#share=" + encoded;
  }

  function exportReceiptPng() {
    var ev = getActiveEvent();
    var res = S.computeSettlement(ev.participants, ev.expenses);
    var nameMap = {};
    ev.participants.forEach(function (p) { nameMap[p.id] = p.name; });

    var W = 680;
    var padX = 48;
    var expRows = Math.max(ev.expenses.length, 1);
    var transRows = Math.max(res.transfers.length, 1);
    var balRows = Math.max(res.balances.length, 1);
    var H = 260 + expRows * 46 + transRows * 44 + balRows * 36 + 150;

    var dpr = 2;
    var canvas = document.createElement("canvas");
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    var ctx = canvas.getContext("2d");
    ctx.scale(dpr, dpr);

    // Background warm paper
    ctx.fillStyle = "#FAF6F0";
    ctx.fillRect(0, 0, W, H);

    // Card surface
    ctx.fillStyle = "#FFFDF9";
    ctx.strokeStyle = "rgba(31, 26, 23, 0.12)";
    ctx.lineWidth = 1.5;
    roundRect(ctx, 24, 24, W - 48, H - 48, 22);
    ctx.fill();
    ctx.stroke();

    // Accent top bar
    ctx.fillStyle = "#D94E34";
    roundRect(ctx, padX, 52, 48, 5, 2.5);
    ctx.fill();

    ctx.fillStyle = "#1F1A17";
    ctx.font = '700 28px "Noto Serif SC", "Songti SC", Georgia, serif';
    ctx.fillText(ev.name || "AA 结算账单", padX, 96);

    ctx.fillStyle = "#6E6359";
    ctx.font = '400 14px "Noto Sans SC", "PingFang SC", system-ui, sans-serif';
    ctx.fillText((ev.date || todayStr()) + "  ·  " + ev.participants.length + " 人参与  ·  共 " + res.expenseCount + " 笔", padX, 124);

    // Total box
    ctx.fillStyle = "#F3ECE2";
    roundRect(ctx, padX, 146, W - padX * 2, 68, 12);
    ctx.fill();
    ctx.fillStyle = "#6E6359";
    ctx.font = '500 13px "Noto Sans SC", system-ui, sans-serif';
    ctx.fillText("总支出", padX + 20, 173);
    ctx.fillText("人均参考", padX + 230, 173);
    ctx.fillStyle = "#1F1A17";
    ctx.font = '700 24px "Noto Sans SC", system-ui, sans-serif';
    ctx.fillText(S.formatYuan(res.totalCents), padX + 20, 202);
    ctx.fillText(S.formatYuan(res.avgCents), padX + 230, 202);

    var y = 250;
    // Expenses
    ctx.fillStyle = "#9B8F84";
    ctx.font = '600 13px "Noto Sans SC", system-ui, sans-serif';
    ctx.fillText("消费明细", padX, y);
    y += 12;
    drawDashLine(ctx, padX, y, W - padX, y);
    y += 28;

    if (ev.expenses.length === 0) {
      ctx.fillStyle = "#9B8F84";
      ctx.font = '400 14px "Noto Sans SC", system-ui, sans-serif';
      ctx.fillText("暂无消费记录", padX, y);
      y += 42;
    } else {
      ev.expenses.forEach(function (exp) {
        ctx.fillStyle = "#1F1A17";
        ctx.font = '600 15px "Noto Sans SC", system-ui, sans-serif';
        ctx.fillText(exp.title, padX, y);
        ctx.fillStyle = "#6E6359";
        ctx.font = '400 12px "Noto Sans SC", system-ui, sans-serif';
        ctx.fillText((nameMap[exp.payerId] || "") + " 垫付", padX, y + 18);
        ctx.textAlign = "right";
        ctx.fillStyle = "#1F1A17";
        ctx.font = '700 15px "Noto Sans SC", system-ui, sans-serif';
        ctx.fillText(S.formatYuan(exp.amountCents), W - padX, y + 6);
        ctx.textAlign = "left";
        y += 46;
      });
    }

    y += 10;
    ctx.fillStyle = "#9B8F84";
    ctx.font = '600 13px "Noto Sans SC", system-ui, sans-serif';
    ctx.fillText("最少转账方案", padX, y);
    y += 12;
    drawDashLine(ctx, padX, y, W - padX, y);
    y += 30;

    if (res.transfers.length === 0) {
      ctx.fillStyle = "#3F7259";
      ctx.font = '500 15px "Noto Sans SC", system-ui, sans-serif';
      ctx.fillText("已全部结清，无需转账 ✓", padX, y);
      y += 42;
    } else {
      res.transfers.forEach(function (t) {
        var settled = ev.settledKeys && ev.settledKeys[t.key];
        ctx.fillStyle = settled ? "#3F7259" : "#1F1A17";
        ctx.font = '600 16px "Noto Sans SC", system-ui, sans-serif';
        ctx.fillText(t.fromName + "  →  " + t.toName + (settled ? "（已结清）" : ""), padX, y);
        ctx.textAlign = "right";
        ctx.fillStyle = settled ? "#3F7259" : "#D94E34";
        ctx.font = '700 17px "Noto Sans SC", system-ui, sans-serif';
        ctx.fillText(S.formatYuan(t.amountCents), W - padX, y);
        ctx.textAlign = "left";
        y += 42;
      });
    }

    y += 12;
    ctx.fillStyle = "#9B8F84";
    ctx.font = '600 13px "Noto Sans SC", system-ui, sans-serif';
    ctx.fillText("每人收支汇总", padX, y);
    y += 12;
    drawDashLine(ctx, padX, y, W - padX, y);
    y += 28;

    res.balances.forEach(function (b) {
      ctx.fillStyle = "#1F1A17";
      ctx.font = '500 14px "Noto Sans SC", system-ui, sans-serif';
      ctx.fillText(b.name, padX, y);
      ctx.fillStyle = "#6E6359";
      ctx.fillText("垫付 " + S.formatYuan(b.paidCents) + "  /  应付 " + S.formatYuan(b.owedCents), padX + 120, y);
      ctx.textAlign = "right";
      ctx.fillStyle = b.netCents > 0 ? "#3F7259" : (b.netCents < 0 ? "#B4382A" : "#6E6359");
      ctx.font = '700 14px "Noto Sans SC", system-ui, sans-serif';
      ctx.fillText(S.formatYuan(b.netCents, { showPlus: true }), W - padX, y);
      ctx.textAlign = "left";
      y += 34;
    });

    ctx.textAlign = "center";
    ctx.fillStyle = "#9B8F84";
    ctx.font = '400 12.5px "Noto Sans SC", system-ui, sans-serif';
    ctx.fillText("由 ces.com.cfd/split/ 本地生成 · 无需登录零上传", W / 2, H - 46);
    ctx.textAlign = "left";

    canvas.toBlob(function (blob) {
      if (!blob) {
        Site.showToast("生成长图失败，请重试");
        return;
      }
      var safeName = (ev.name || "AA账单").replace(/[\\/:*?"<>|]/g, "_") + ".png";
      Site.downloadBlob(blob, safeName);
      Site.showToast("已保存高清账单长图");
    }, "image/png");
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawDashLine(ctx, x1, y1, x2, y2) {
    ctx.save();
    ctx.strokeStyle = "rgba(31, 26, 23, 0.14)";
    ctx.setLineDash([5, 5]);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.restore();
  }

  // Event bindings
  el.eventNameInput.addEventListener("input", function () {
    var ev = getActiveEvent();
    ev.name = el.eventNameInput.value.trim() || "未命名账单";
    saveState();
    var activeTab = el.eventTabs.querySelector(".event-tab.is-active");
    if (activeTab) activeTab.textContent = ev.name;
  });

  el.eventDateInput.addEventListener("change", function () {
    var ev = getActiveEvent();
    ev.date = el.eventDateInput.value || todayStr();
    saveState();
  });

  el.newEventBtn.addEventListener("click", function () {
    var ev = createBlankEvent();
    state.events.unshift(ev);
    state.activeEventId = ev.id;
    resetExpenseForm();
    saveState();
    renderAll();
    Site.showToast("已新建空白账单");
  });

  el.loadSampleBtn.addEventListener("click", function () {
    var sample = createSampleEvent();
    sample.id = uid("sample");
    state.events.unshift(sample);
    state.activeEventId = sample.id;
    resetExpenseForm();
    saveState();
    renderAll();
    Site.showToast("已载入「周五火锅局」示例");
  });

  el.deleteEventBtn.addEventListener("click", function () {
    if (state.events.length <= 1) return;
    var ev = getActiveEvent();
    state.events = state.events.filter(function (x) { return x.id !== ev.id; });
    state.activeEventId = state.events[0].id;
    resetExpenseForm();
    saveState();
    renderAll();
    Site.showToast("已删除账单");
  });

  el.dismissSharedBtn.addEventListener("click", function () {
    el.sharedBanner.hidden = true;
  });

  el.memberForm.addEventListener("submit", function (e) {
    e.preventDefault();
    var raw = el.memberInput.value.trim();
    if (!raw) return;
    var ev = getActiveEvent();
    var names = raw.split(/[,，、;；\s\n]+/).map(function (s) { return s.trim(); }).filter(Boolean);
    var added = 0;
    names.forEach(function (name) {
      if (name.length > 20) name = name.slice(0, 20);
      if (ev.participants.some(function (p) { return p.name === name; })) return;
      var id = uid("p");
      ev.participants.push({ id: id, name: name });
      draft.selectedIds.push(id);
      draft.weights[id] = 1;
      draft.exact[id] = "";
      added += 1;
    });
    el.memberInput.value = "";
    if (added > 0) {
      saveState();
      renderAll();
      Site.showToast("已添加 " + added + " 位成员");
    } else {
      Site.showToast("成员已存在或名称为空");
    }
  });

  el.modeBtns.forEach(function (btn) {
    btn.addEventListener("click", function () {
      draft.mode = btn.getAttribute("data-mode");
      renderDraftParticipants();
    });
  });

  el.selectAllBtn.addEventListener("click", function () {
    var ev = getActiveEvent();
    draft.selectedIds = ev.participants.map(function (p) { return p.id; });
    renderDraftParticipants();
  });

  el.fillDiffBtn.addEventListener("click", function () {
    var amtCents = S.toCents(el.expAmount.value);
    if (!Number.isFinite(amtCents) || amtCents <= 0 || draft.selectedIds.length === 0) {
      Site.showToast("请先输入总金额并勾选参与人");
      return;
    }
    var targetId = draft.selectedIds[draft.selectedIds.length - 1];
    for (var i = 0; i < draft.selectedIds.length; i++) {
      var id = draft.selectedIds[i];
      if (!draft.exact[id] || String(draft.exact[id]).trim() === "") {
        targetId = id;
        break;
      }
    }
    var otherSum = 0;
    draft.selectedIds.forEach(function (id) {
      if (id === targetId) return;
      var c = S.toCents(draft.exact[id] || "0");
      if (Number.isFinite(c) && c > 0) otherSum += c;
    });
    var remain = Math.max(0, amtCents - otherSum);
    draft.exact[targetId] = (remain / 100).toFixed(2);
    renderDraftParticipants();
  });

  el.expAmount.addEventListener("input", updateDraftValidation);

  el.cancelEditBtn.addEventListener("click", function () {
    resetExpenseForm();
    renderDraftParticipants();
  });

  el.expenseForm.addEventListener("submit", function (e) {
    e.preventDefault();
    var title = el.expTitle.value.trim();
    var amtCents = S.toCents(el.expAmount.value);
    if (!title) {
      Site.showToast("请填写消费项目名称");
      el.expTitle.focus();
      return;
    }
    if (!Number.isFinite(amtCents) || amtCents <= 0) {
      Site.showToast("请输入大于 0 的金额");
      el.expAmount.focus();
      return;
    }
    var alloc = getDraftAllocation();
    if (!alloc.valid) {
      Site.showToast(alloc.error || "请检查分摊设置");
      return;
    }

    var ev = getActiveEvent();
    var exactMap = {};
    if (draft.mode === "exact") {
      draft.selectedIds.forEach(function (id) {
        exactMap[id] = S.toCents(draft.exact[id] || "0");
      });
    }
    var weightsMap = {};
    if (draft.mode === "weights") {
      draft.selectedIds.forEach(function (id) {
        weightsMap[id] = Number(draft.weights[id]) || 0;
      });
    }

    var record = {
      id: editingExpenseId || uid("exp"),
      title: title,
      amountCents: amtCents,
      payerId: el.expPayer.value,
      mode: draft.mode,
      participantIds: draft.selectedIds.slice(),
      weights: weightsMap,
      exact: exactMap
    };

    if (editingExpenseId) {
      ev.expenses = ev.expenses.map(function (x) { return x.id === editingExpenseId ? record : x; });
      Site.showToast("已更新账目");
    } else {
      ev.expenses.push(record);
      Site.showToast("已添加账目");
    }
    saveState();
    resetExpenseForm();
    renderAll();
  });

  el.copyWechatBtn.addEventListener("click", function () {
    var ev = getActiveEvent();
    var res = S.computeSettlement(ev.participants, ev.expenses);
    var text = S.buildWeChatSummary(ev, res, "");
    Site.copyText(text, "已复制微信结算账单，可直接粘贴发群里");
  });

  el.exportPngBtn.addEventListener("click", exportReceiptPng);

  el.shareLinkBtn.addEventListener("click", function () {
    var url = buildShareUrl();
    Site.copyText(url, "已复制核对链接，朋友打开即可看到同份账单");
  });

  checkShareHash();
  renderAll();
})();
