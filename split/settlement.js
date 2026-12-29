(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.SplitSettlement = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  function toCents(input) {
    if (typeof input === "number") {
      if (!Number.isFinite(input)) return NaN;
      return Math.round((input + Number.EPSILON) * 100);
    }
    if (typeof input !== "string") return NaN;
    var trimmed = input.trim().replace(/[¥￥,\s]/g, "");
    if (!trimmed) return NaN;
    if (!/^[+-]?\d+(\.\d{0,4})?$/.test(trimmed)) return NaN;
    var sign = trimmed[0] === "-" ? -1 : 1;
    var unsigned = trimmed.replace(/^[+-]/, "");
    var parts = unsigned.split(".");
    var yuan = parseInt(parts[0], 10);
    var frac = (parts[1] || "") + "0000";
    var cents = parseInt(frac.slice(0, 2), 10);
    var third = parseInt(frac[2], 10);
    var total = yuan * 100 + cents + (third >= 5 ? 1 : 0);
    return sign * total;
  }

  function formatYuan(cents, opts) {
    var options = opts || {};
    var n = Math.round(Number(cents) || 0);
    var negative = n < 0;
    var abs = Math.abs(n);
    var yuan = Math.floor(abs / 100);
    var fen = abs % 100;
    var numStr = yuan.toString() + "." + String(fen).padStart(2, "0");
    var symbol = options.noSymbol ? "" : "¥";
    var sign = negative ? "-" : (options.showPlus && n > 0 ? "+" : "");
    return sign + symbol + numStr;
  }

  function allocateExpenseCents(expense) {
    var amountCents = Math.round(Number(expense && expense.amountCents) || 0);
    var mode = (expense && expense.mode) || "equal";
    var participantIds = Array.isArray(expense && expense.participantIds)
      ? expense.participantIds.filter(Boolean)
      : [];
    var shares = {};

    if (amountCents < 0) {
      return { shares: shares, valid: false, diffCents: 0, error: "金额不能为负数" };
    }
    if (participantIds.length === 0) {
      return { shares: shares, valid: false, diffCents: amountCents, error: "请至少选择一位分摊成员" };
    }

    if (mode === "equal") {
      var n = participantIds.length;
      var base = Math.floor(amountCents / n);
      var rem = amountCents - base * n;
      for (var i = 0; i < n; i++) {
        shares[participantIds[i]] = base + (i < rem ? 1 : 0);
      }
      return { shares: shares, valid: true, diffCents: 0, error: null };
    }

    if (mode === "weights") {
      var weightMap = (expense && expense.weights) || {};
      var entries = [];
      var weightSum = 0;
      for (var j = 0; j < participantIds.length; j++) {
        var pid = participantIds[j];
        var w = Number(weightMap[pid]);
        if (!Number.isFinite(w) || w < 0) w = 0;
        entries.push({ id: pid, weight: w, index: j });
        weightSum += w;
      }
      if (weightSum <= 0) {
        return { shares: shares, valid: false, diffCents: amountCents, error: "份数总和必须大于 0" };
      }

      var flooredSum = 0;
      var remainders = [];
      for (var k = 0; k < entries.length; k++) {
        var e = entries[k];
        var exact = (amountCents * e.weight) / weightSum;
        var fl = Math.floor(exact);
        shares[e.id] = fl;
        flooredSum += fl;
        remainders.push({ id: e.id, frac: exact - fl, index: e.index });
      }

      var left = amountCents - flooredSum;
      remainders.sort(function (a, b) {
        if (Math.abs(b.frac - a.frac) > 1e-12) return b.frac - a.frac;
        return a.index - b.index;
      });
      for (var r = 0; r < left; r++) {
        shares[remainders[r % remainders.length].id] += 1;
      }
      return { shares: shares, valid: true, diffCents: 0, error: null };
    }

    if (mode === "exact") {
      var exactMap = (expense && expense.exact) || {};
      var sum = 0;
      for (var m = 0; m < participantIds.length; m++) {
        var eid = participantIds[m];
        var val = Math.round(Number(exactMap[eid]) || 0);
        if (val < 0) {
          return { shares: shares, valid: false, diffCents: 0, error: "自定义金额不能为负数" };
        }
        shares[eid] = val;
        sum += val;
      }
      var diff = amountCents - sum;
      if (diff !== 0) {
        return {
          shares: shares,
          valid: false,
          diffCents: diff,
          error: diff > 0
            ? "还差 " + formatYuan(diff) + " 未分配"
            : "超出总金额 " + formatYuan(-diff)
        };
      }
      return { shares: shares, valid: true, diffCents: 0, error: null };
    }

    return { shares: shares, valid: false, diffCents: amountCents, error: "未知的分摊模式" };
  }

  function computeSettlement(participants, expenses) {
    var list = Array.isArray(participants) ? participants : [];
    var exps = Array.isArray(expenses) ? expenses : [];
    var balanceMap = {};
    var balances = [];
    var errors = [];
    var totalCents = 0;
    var validExpenseCount = 0;

    for (var i = 0; i < list.length; i++) {
      var p = list[i];
      var row = {
        id: p.id,
        name: p.name,
        paidCents: 0,
        owedCents: 0,
        netCents: 0
      };
      balanceMap[p.id] = row;
      balances.push(row);
    }

    for (var j = 0; j < exps.length; j++) {
      var exp = exps[j];
      var amt = Math.round(Number(exp.amountCents) || 0);
      if (amt <= 0) continue;
      if (!balanceMap[exp.payerId]) {
        errors.push("账目「" + (exp.title || "未命名") + "」的付款人不存在");
        continue;
      }
      var filteredIds = (exp.participantIds || []).filter(function (id) {
        return Boolean(balanceMap[id]);
      });
      var alloc = allocateExpenseCents({
        amountCents: amt,
        mode: exp.mode,
        participantIds: filteredIds,
        weights: exp.weights,
        exact: exp.exact
      });
      if (!alloc.valid) {
        errors.push("账目「" + (exp.title || "未命名") + "」：" + alloc.error);
        continue;
      }

      totalCents += amt;
      validExpenseCount += 1;
      balanceMap[exp.payerId].paidCents += amt;

      var keys = Object.keys(alloc.shares);
      for (var k = 0; k < keys.length; k++) {
        var sid = keys[k];
        if (balanceMap[sid]) {
          balanceMap[sid].owedCents += alloc.shares[sid];
        }
      }
    }

    var sumNet = 0;
    var debtors = [];
    var creditors = [];
    for (var b = 0; b < balances.length; b++) {
      var item = balances[b];
      item.netCents = item.paidCents - item.owedCents;
      sumNet += item.netCents;
      if (item.netCents < 0) {
        debtors.push({ id: item.id, name: item.name, amount: -item.netCents, order: b });
      } else if (item.netCents > 0) {
        creditors.push({ id: item.id, name: item.name, amount: item.netCents, order: b });
      }
    }

    // Greedy min-cash-flow matching: always pair largest debtor with largest creditor
    var transfers = [];
    while (debtors.length > 0 && creditors.length > 0) {
      debtors.sort(function (a, b) {
        if (b.amount !== a.amount) return b.amount - a.amount;
        return a.order - b.order;
      });
      creditors.sort(function (a, b) {
        if (b.amount !== a.amount) return b.amount - a.amount;
        return a.order - b.order;
      });

      var d = debtors[0];
      var c = creditors[0];
      var pay = Math.min(d.amount, c.amount);
      if (pay > 0) {
        transfers.push({
          key: d.id + "->" + c.id,
          fromId: d.id,
          fromName: d.name,
          toId: c.id,
          toName: c.name,
          amountCents: pay
        });
      }
      d.amount -= pay;
      c.amount -= pay;
      if (d.amount === 0) debtors.shift();
      if (c.amount === 0) creditors.shift();
    }

    return {
      totalCents: totalCents,
      expenseCount: validExpenseCount,
      avgCents: balances.length > 0 ? Math.round(totalCents / balances.length) : 0,
      balances: balances,
      transfers: transfers,
      errors: errors,
      sumNetCents: sumNet
    };
  }

  function buildWeChatSummary(event, result, shareUrl) {
    var ev = event || {};
    var settledMap = ev.settledKeys || {};
    var lines = [];
    lines.push("【" + (ev.name || "AA 账单") + "】结算清单");
    if (ev.date) {
      lines.push("日期：" + ev.date);
    }
    lines.push("总支出：" + formatYuan(result.totalCents) + "（共 " + result.expenseCount + " 笔，" + (ev.participants ? ev.participants.length : 0) + " 人）");
    lines.push("");

    if (Array.isArray(ev.expenses) && ev.expenses.length > 0) {
      var nameMap = {};
      (ev.participants || []).forEach(function (p) {
        nameMap[p.id] = p.name;
      });
      lines.push("明细：");
      ev.expenses.forEach(function (exp, idx) {
        var payer = nameMap[exp.payerId] || "未知";
        var modeLabel = exp.mode === "weights" ? "按份数" : (exp.mode === "exact" ? "自定义" : "均摊");
        lines.push((idx + 1) + ". " + exp.title + " " + formatYuan(exp.amountCents) + "（" + payer + " 垫付，" + modeLabel + "）");
      });
      lines.push("");
    }

    lines.push("最少转账方案：");
    if (result.transfers.length === 0) {
      lines.push("大家已经结清，无需转账 ✓");
    } else {
      result.transfers.forEach(function (t) {
        var mark = settledMap[t.key] ? "（已结清 ✓）" : "";
        lines.push("• " + t.fromName + " → " + t.toName + "：" + formatYuan(t.amountCents) + mark);
      });
    }

    if (shareUrl) {
      lines.push("");
      lines.push("在线核对：" + shareUrl);
    } else {
      lines.push("");
      lines.push("由 ces.com.cfd/split/ 生成");
    }
    return lines.join("\n");
  }

  return {
    toCents: toCents,
    formatYuan: formatYuan,
    allocateExpenseCents: allocateExpenseCents,
    computeSettlement: computeSettlement,
    buildWeChatSummary: buildWeChatSummary
  };
});
