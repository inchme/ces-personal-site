(function () {
  "use strict";

  var QR = window.QRCodeCore;
  var Site = window.CesSite;

  var activeTab = "text";
  var moduleShape = "square";
  var badgeMode = "none";
  var logoImg = null;
  var lastEncoded = null;

  var el = {
    tabs: document.querySelectorAll("[data-qr-tab]"),
    panes: {
      text: document.getElementById("qr-pane-text"),
      wifi: document.getElementById("qr-pane-wifi"),
      vcard: document.getElementById("qr-pane-vcard")
    },
    textInput: document.getElementById("qr-text-input"),
    sampleUrlBtn: document.getElementById("qr-sample-url-btn"),
    wifiSsid: document.getElementById("wifi-ssid"),
    wifiEnc: document.getElementById("wifi-enc"),
    wifiPassField: document.getElementById("wifi-pass-field"),
    wifiPass: document.getElementById("wifi-pass"),
    wifiTogglePass: document.getElementById("wifi-toggle-pass"),
    wifiHidden: document.getElementById("wifi-hidden"),
    vcName: document.getElementById("vc-name"),
    vcOrg: document.getElementById("vc-org"),
    vcPhone: document.getElementById("vc-phone"),
    vcEmail: document.getElementById("vc-email"),
    vcUrl: document.getElementById("vc-url"),
    vcNote: document.getElementById("vc-note"),
    shapeBtns: document.querySelectorAll("[data-qr-shape]"),
    ecSelect: document.getElementById("qr-ec"),
    paletteBtns: document.querySelectorAll(".palette-chip"),
    fgInput: document.getElementById("qr-fg"),
    fgHex: document.getElementById("qr-fg-hex"),
    bgInput: document.getElementById("qr-bg"),
    bgHex: document.getElementById("qr-bg-hex"),
    contrastWarn: document.getElementById("contrast-warn"),
    badgeBtns: document.querySelectorAll("[data-qr-badge]"),
    badgeTextField: document.getElementById("badge-text-field"),
    badgeTextInput: document.getElementById("qr-badge-text"),
    badgeLogoField: document.getElementById("badge-logo-field"),
    logoFile: document.getElementById("qr-logo-file"),
    logoBtn: document.getElementById("qr-logo-btn"),
    logoName: document.getElementById("qr-logo-name"),
    cardToggle: document.getElementById("qr-card-toggle"),
    cardFields: document.getElementById("card-fields"),
    cardTitle: document.getElementById("qr-card-title"),
    cardSub: document.getElementById("qr-card-sub"),
    canvas: document.getElementById("qr-canvas"),
    error: document.getElementById("qr-error"),
    info: document.getElementById("qr-info"),
    dlPng: document.getElementById("qr-dl-png"),
    dlSvg: document.getElementById("qr-dl-svg"),
    copyImg: document.getElementById("qr-copy-img")
  };

  function escapeWifi(val) {
    return String(val || "").replace(/([\\;,:"])/g, "\\$1");
  }

  function escapeVcard(val) {
    return String(val || "").replace(/\r?\n/g, "\\n").replace(/([,;\\])/g, "\\$1");
  }

  function buildPayload() {
    if (activeTab === "text") {
      return el.textInput.value.trim() || "https://ces.com.cfd/";
    }
    if (activeTab === "wifi") {
      var ssid = escapeWifi(el.wifiSsid.value.trim());
      var enc = el.wifiEnc.value;
      var pass = enc === "nopass" ? "" : escapeWifi(el.wifiPass.value);
      var hidden = el.wifiHidden.checked ? "true" : "false";
      return "WIFI:T:" + enc + ";S:" + ssid + ";P:" + pass + ";H:" + hidden + ";;";
    }
    // vCard 3.0
    var lines = ["BEGIN:VCARD", "VERSION:3.0"];
    var name = el.vcName.value.trim() || "联系人";
    lines.push("FN:" + escapeVcard(name));
    lines.push("N:" + escapeVcard(name) + ";;;;");
    if (el.vcOrg.value.trim()) lines.push("ORG:" + escapeVcard(el.vcOrg.value.trim()));
    if (el.vcPhone.value.trim()) lines.push("TEL;TYPE=CELL:" + el.vcPhone.value.trim());
    if (el.vcEmail.value.trim()) lines.push("EMAIL:" + el.vcEmail.value.trim());
    if (el.vcUrl.value.trim()) lines.push("URL:" + el.vcUrl.value.trim());
    if (el.vcNote.value.trim()) lines.push("NOTE:" + escapeVcard(el.vcNote.value.trim()));
    lines.push("END:VCARD");
    return lines.join("\n");
  }

  function hexToRgb(hex) {
    var clean = String(hex || "#000000").replace("#", "");
    if (clean.length === 3) clean = clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2];
    var num = parseInt(clean, 16);
    return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
  }

  function luminance(hex) {
    var rgb = hexToRgb(hex).map(function (c) {
      var s = c / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
  }

  function contrastRatio(fg, bg) {
    var l1 = luminance(fg);
    var l2 = luminance(bg);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  }

  function isFinderModule(r, c, size) {
    var inTL = r < 7 && c < 7;
    var inTR = r < 7 && c >= size - 7;
    var inBL = r >= size - 7 && c < 7;
    return inTL || inTR || inBL;
  }

  function drawRoundRect(ctx, x, y, w, h, r) {
    var rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  function renderQR() {
    var payload = buildPayload();
    var fg = el.fgInput.value.toUpperCase();
    var bg = el.bgInput.value.toUpperCase();
    el.fgHex.textContent = fg;
    el.bgHex.textContent = bg;

    var ratio = contrastRatio(fg, bg);
    if (ratio < 3.5) {
      el.contrastWarn.hidden = false;
      el.contrastWarn.textContent = "提醒：当前前景色与背景色对比度偏低（" + ratio.toFixed(1) + ":1），部分手机相机可能难以识别，建议加深前景或调浅背景。";
    } else {
      el.contrastWarn.hidden = true;
    }

    var encoded;
    try {
      encoded = QR.encode(payload, el.ecSelect.value);
    } catch (err) {
      el.error.hidden = false;
      el.error.textContent = err.message;
      el.info.textContent = "等待缩短内容或调低容错等级";
      el.dlPng.disabled = true;
      el.dlSvg.disabled = true;
      el.copyImg.disabled = true;
      lastEncoded = null;
      return;
    }

    lastEncoded = encoded;
    el.error.hidden = true;
    el.dlPng.disabled = false;
    el.dlSvg.disabled = false;
    el.copyImg.disabled = false;
    el.info.textContent = "版本 V" + encoded.version + "（" + encoded.size + "×" + encoded.size + "）· 容错 " + encoded.ecLevel + " · " + encoded.byteLength + " 字节";

    var cardMode = el.cardToggle.checked;
    var canvas = el.canvas;
    var qrArea = 1024;
    var padTop = cardMode ? 128 : 0;
    var padBot = cardMode ? 104 : 0;
    var padSide = cardMode ? 64 : 0;
    var W = qrArea + padSide * 2;
    var H = qrArea + padTop + padBot;
    canvas.width = W;
    canvas.height = H;
    var ctx = canvas.getContext("2d");

    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    if (cardMode) {
      // Subtle frame line
      ctx.strokeStyle = "rgba(31, 26, 23, 0.14)";
      ctx.lineWidth = 4;
      drawRoundRect(ctx, 22, 22, W - 44, H - 44, 34);
      ctx.stroke();

      ctx.fillStyle = fg;
      ctx.textAlign = "center";
      ctx.font = '700 48px "Noto Serif SC", "Songti SC", Georgia, serif';
      ctx.fillText(el.cardTitle.value.trim() || "扫一扫打开", W / 2, 92);
    }

    var quiet = 4;
    var totalMods = encoded.size + quiet * 2;
    var modSize = qrArea / totalMods;
    var originX = padSide + quiet * modSize;
    var originY = padTop + quiet * modSize;

    ctx.fillStyle = fg;
    for (var r = 0; r < encoded.size; r++) {
      for (var c = 0; c < encoded.size; c++) {
        if (!encoded.modules[r][c]) continue;
        var x = originX + c * modSize;
        var y = originY + r * modSize;
        var finder = isFinderModule(r, c, encoded.size);
        if (moduleShape === "square" || finder) {
          ctx.fillRect(x - 0.3, y - 0.3, modSize + 0.6, modSize + 0.6);
        } else if (moduleShape === "rounded") {
          drawRoundRect(ctx, x + modSize * 0.06, y + modSize * 0.06, modSize * 0.88, modSize * 0.88, modSize * 0.28);
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(x + modSize / 2, y + modSize / 2, modSize * 0.44, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Center badge
    if (badgeMode === "text" || (badgeMode === "logo" && logoImg)) {
      var badgeSize = qrArea * 0.2;
      var bx = padSide + (qrArea - badgeSize) / 2;
      var by = padTop + (qrArea - badgeSize) / 2;
      ctx.fillStyle = bg;
      drawRoundRect(ctx, bx - 10, by - 10, badgeSize + 20, badgeSize + 20, 26);
      ctx.fill();

      ctx.strokeStyle = fg;
      ctx.lineWidth = 4;
      drawRoundRect(ctx, bx, by, badgeSize, badgeSize, 20);
      ctx.stroke();

      if (badgeMode === "text") {
        var txt = (el.badgeTextInput.value.trim() || "QR").slice(0, 6);
        var fSize = txt.length <= 2 ? badgeSize * 0.42 : (txt.length <= 4 ? badgeSize * 0.28 : badgeSize * 0.22);
        ctx.fillStyle = fg;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.font = '700 ' + fSize + 'px "Noto Sans SC", system-ui, sans-serif';
        ctx.fillText(txt, bx + badgeSize / 2, by + badgeSize / 2 + 2);
        ctx.textBaseline = "alphabetic";
      } else if (logoImg) {
        ctx.save();
        drawRoundRect(ctx, bx + 8, by + 8, badgeSize - 16, badgeSize - 16, 14);
        ctx.clip();
        ctx.drawImage(logoImg, bx + 8, by + 8, badgeSize - 16, badgeSize - 16);
        ctx.restore();
      }
    }

    if (cardMode) {
      ctx.fillStyle = fg;
      ctx.globalAlpha = 0.72;
      ctx.textAlign = "center";
      ctx.font = '500 30px "Noto Sans SC", system-ui, sans-serif';
      ctx.fillText(el.cardSub.value.trim() || "", W / 2, H - 56);
      ctx.globalAlpha = 1;
    }
  }

  function buildSvgString() {
    if (!lastEncoded) return "";
    var enc = lastEncoded;
    var fg = el.fgInput.value;
    var bg = el.bgInput.value;
    var quiet = 4;
    var total = enc.size + quiet * 2;
    var parts = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + total + " " + total + '" width="1024" height="1024" shape-rendering="geometricPrecision">',
      '<rect width="100%" height="100%" fill="' + bg + '"/>',
      '<g fill="' + fg + '">'
    ];
    for (var r = 0; r < enc.size; r++) {
      for (var c = 0; c < enc.size; c++) {
        if (!enc.modules[r][c]) continue;
        var x = c + quiet;
        var y = r + quiet;
        var finder = isFinderModule(r, c, enc.size);
        if (moduleShape === "square" || finder) {
          parts.push('<rect x="' + x + '" y="' + y + '" width="1" height="1"/>');
        } else if (moduleShape === "rounded") {
          parts.push('<rect x="' + (x + 0.06).toFixed(2) + '" y="' + (y + 0.06).toFixed(2) + '" width="0.88" height="0.88" rx="0.26"/>');
        } else {
          parts.push('<circle cx="' + (x + 0.5).toFixed(2) + '" cy="' + (y + 0.5).toFixed(2) + '" r="0.44"/>');
        }
      }
    }
    parts.push("</g></svg>");
    return parts.join("");
  }

  // Events
  el.tabs.forEach(function (btn) {
    btn.addEventListener("click", function () {
      activeTab = btn.getAttribute("data-qr-tab");
      el.tabs.forEach(function (b) {
        var active = b === btn;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-selected", active ? "true" : "false");
      });
      Object.keys(el.panes).forEach(function (k) {
        el.panes[k].hidden = k !== activeTab;
      });
      if (activeTab === "wifi") {
        el.cardTitle.value = "扫码连接 Wi-Fi";
        el.cardSub.value = el.wifiSsid.value.trim() || "无线网络";
      } else if (activeTab === "vcard") {
        el.cardTitle.value = el.vcName.value.trim() || "电子名片";
        el.cardSub.value = el.vcOrg.value.trim() || "扫码保存联系人";
      } else {
        el.cardTitle.value = "扫一扫打开";
        el.cardSub.value = "ces.com.cfd";
      }
      renderQR();
    });
  });

  el.sampleUrlBtn.addEventListener("click", function () {
    el.textInput.value = "https://ces.com.cfd/";
    renderQR();
  });

  el.wifiEnc.addEventListener("change", function () {
    el.wifiPassField.hidden = el.wifiEnc.value === "nopass";
    renderQR();
  });

  el.wifiTogglePass.addEventListener("click", function () {
    var hidden = el.wifiPass.type === "password";
    el.wifiPass.type = hidden ? "text" : "password";
    el.wifiTogglePass.textContent = hidden ? "隐藏密码" : "显示密码";
  });

  el.wifiSsid.addEventListener("input", function () {
    if (activeTab === "wifi" && el.cardToggle.checked) {
      el.cardSub.value = el.wifiSsid.value.trim() || "无线网络";
    }
    renderQR();
  });

  [
    el.textInput, el.wifiPass, el.wifiHidden,
    el.vcName, el.vcOrg, el.vcPhone, el.vcEmail, el.vcUrl, el.vcNote,
    el.ecSelect, el.fgInput, el.bgInput,
    el.badgeTextInput, el.cardTitle, el.cardSub
  ].forEach(function (inp) {
    inp.addEventListener("input", renderQR);
    inp.addEventListener("change", renderQR);
  });

  el.shapeBtns.forEach(function (btn) {
    btn.addEventListener("click", function () {
      moduleShape = btn.getAttribute("data-qr-shape");
      el.shapeBtns.forEach(function (b) { b.classList.toggle("is-active", b === btn); });
      renderQR();
    });
  });

  el.paletteBtns.forEach(function (btn) {
    btn.addEventListener("click", function () {
      el.fgInput.value = btn.getAttribute("data-fg");
      el.bgInput.value = btn.getAttribute("data-bg");
      el.paletteBtns.forEach(function (b) { b.classList.toggle("is-active", b === btn); });
      renderQR();
    });
  });

  el.fgInput.addEventListener("input", function () {
    el.paletteBtns.forEach(function (b) { b.classList.remove("is-active"); });
  });
  el.bgInput.addEventListener("input", function () {
    el.paletteBtns.forEach(function (b) { b.classList.remove("is-active"); });
  });

  el.badgeBtns.forEach(function (btn) {
    btn.addEventListener("click", function () {
      badgeMode = btn.getAttribute("data-qr-badge");
      el.badgeBtns.forEach(function (b) { b.classList.toggle("is-active", b === btn); });
      el.badgeTextField.hidden = badgeMode !== "text";
      el.badgeLogoField.hidden = badgeMode !== "logo";
      if (badgeMode !== "none" && el.ecSelect.value !== "H") {
        el.ecSelect.value = "H";
        Site.showToast("已自动切换为最高容错等级 H，确保扫码顺畅");
      }
      renderQR();
    });
  });

  el.logoBtn.addEventListener("click", function () { el.logoFile.click(); });
  el.logoFile.addEventListener("change", function () {
    var file = el.logoFile.files && el.logoFile.files[0];
    if (!file) return;
    var url = URL.createObjectURL(file);
    var img = new Image();
    img.onload = function () {
      logoImg = img;
      URL.revokeObjectURL(url);
      el.logoName.textContent = file.name;
      renderQR();
    };
    img.onerror = function () {
      URL.revokeObjectURL(url);
      Site.showToast("无法读取 Logo 图片");
    };
    img.src = url;
    el.logoFile.value = "";
  });

  el.cardToggle.addEventListener("change", function () {
    el.cardFields.hidden = !el.cardToggle.checked;
    renderQR();
  });

  el.dlPng.addEventListener("click", function () {
    el.canvas.toBlob(function (blob) {
      if (!blob) return;
      var name = activeTab === "wifi" ? "wifi-qr.png" : (activeTab === "vcard" ? "vcard-qr.png" : "ces-qrcode.png");
      Site.downloadBlob(blob, name);
      Site.showToast("已下载高清 PNG 二维码");
    }, "image/png");
  });

  el.dlSvg.addEventListener("click", function () {
    var svg = buildSvgString();
    if (!svg) return;
    var blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
    var name = activeTab === "wifi" ? "wifi-qr.svg" : (activeTab === "vcard" ? "vcard-qr.svg" : "ces-qrcode.svg");
    Site.downloadBlob(blob, name);
    Site.showToast(el.cardToggle.checked || badgeMode !== "none" ? "已下载纯净矢量 SVG（不含卡片/徽标）" : "已下载矢量 SVG 二维码");
  });

  el.copyImg.addEventListener("click", function () {
    el.canvas.toBlob(function (blob) {
      if (!blob) return;
      if (navigator.clipboard && typeof window.ClipboardItem === "function") {
        navigator.clipboard.write([new window.ClipboardItem({ "image/png": blob })]).then(function () {
          Site.showToast("已复制二维码图片，可直接粘贴到微信");
        }, function () {
          Site.showToast("当前浏览器不支持复制图片，请点击下载 PNG");
        });
      } else {
        Site.showToast("当前环境不支持复制图片，请点击下载 PNG");
      }
    }, "image/png");
  });

  renderQR();
})();
