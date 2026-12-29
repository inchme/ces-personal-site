(function () {
  "use strict";

  var Site = window.CesSite;

  // --- Shared helpers ---
  function loadImageFromFile(file) {
    if (typeof createImageBitmap === "function") {
      return createImageBitmap(file, { imageOrientation: "from-image" }).then(function (bmp) {
        return {
          source: bmp,
          width: bmp.width,
          height: bmp.height,
          name: file.name || "image.png",
          size: file.size || 0,
          close: function () {
            if (typeof bmp.close === "function") bmp.close();
          }
        };
      }, function () {
        return loadImageViaElement(file);
      });
    }
    return loadImageViaElement(file);
  }

  function loadImageViaElement(file) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        resolve({
          source: img,
          width: img.naturalWidth,
          height: img.naturalHeight,
          name: file.name || "image.png",
          size: file.size || 0,
          close: function () { URL.revokeObjectURL(url); }
        });
      };
      img.onerror = function () {
        URL.revokeObjectURL(url);
        reject(new Error("无法解码图片"));
      };
      img.src = url;
    });
  }

  function makeSampleCertBlob() {
    return new Promise(function (resolve) {
      var c = document.createElement("canvas");
      c.width = 1000;
      c.height = 630;
      var ctx = c.getContext("2d");

      var grad = ctx.createLinearGradient(0, 0, 1000, 630);
      grad.addColorStop(0, "#E9F1FA");
      grad.addColorStop(0.5, "#F7FAFE");
      grad.addColorStop(1, "#DDE9F6");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 1000, 630);

      // Decorative subtle circles
      ctx.strokeStyle = "rgba(37, 50, 74, 0.08)";
      ctx.lineWidth = 2;
      for (var i = 0; i < 6; i++) {
        ctx.beginPath();
        ctx.arc(860, 110, 80 + i * 36, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Header bar
      ctx.fillStyle = "#25324A";
      ctx.font = '700 28px "Noto Sans SC", system-ui, sans-serif';
      ctx.fillText("示 例 证 件 预 览 卡（非 真 实 证 件）", 66, 92);
      ctx.fillStyle = "rgba(37, 50, 74, 0.14)";
      ctx.fillRect(66, 114, 868, 2);

      // Text rows
      var rows = [
        ["姓名", "林示例"],
        ["编号", "2026-CES-0001-8899"],
        ["手机", "138-0000-1234"],
        ["邮箱", "hello@ces.com.cfd"],
        ["地址", "示范市云端路 108 号 A 座 602 室"]
      ];
      rows.forEach(function (pair, idx) {
        var y = 190 + idx * 68;
        ctx.fillStyle = "#64748B";
        ctx.font = '600 22px "Noto Sans SC", system-ui, sans-serif';
        ctx.fillText(pair[0], 66, y);
        ctx.fillStyle = "#1F2937";
        ctx.font = '600 26px "Noto Sans SC", system-ui, sans-serif';
        ctx.fillText(pair[1], 168, y);
      });

      // Avatar silhouette box
      ctx.fillStyle = "#DCE6F2";
      ctx.strokeStyle = "#B6C8DF";
      ctx.lineWidth = 2;
      ctx.fillRect(720, 170, 210, 270);
      ctx.strokeRect(720, 170, 210, 270);
      ctx.fillStyle = "#94ADC9";
      ctx.beginPath();
      ctx.arc(825, 268, 46, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(825, 405, 80, Math.PI, 0);
      ctx.fill();

      ctx.fillStyle = "#64748B";
      ctx.font = '500 18px "Noto Sans SC", system-ui, sans-serif';
      ctx.fillText("用于演示防盗水印、压缩与隐私打码效果 · ces.com.cfd", 66, 568);

      c.toBlob(function (blob) {
        resolve(new File([blob], "ces-sample-cert.png", { type: "image/png" }));
      }, "image/png");
    });
  }

  function makeSamplePhotoBlob() {
    return new Promise(function (resolve) {
      var c = document.createElement("canvas");
      c.width = 1600;
      c.height = 1000;
      var ctx = c.getContext("2d");

      var sky = ctx.createLinearGradient(0, 0, 0, 640);
      sky.addColorStop(0, "#355C7D");
      sky.addColorStop(0.55, "#C06C84");
      sky.addColorStop(1, "#F8B195");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, 1600, 1000);

      // Sun
      ctx.fillStyle = "#FFF4DC";
      ctx.beginPath();
      ctx.arc(1180, 340, 96, 0, Math.PI * 2);
      ctx.fill();

      // Layered hills
      var layers = [
        { y: 540, amp: 70, freq: 0.0028, color: "#6C5B7B" },
        { y: 650, amp: 55, freq: 0.0042, color: "#4D465E" },
        { y: 760, amp: 38, freq: 0.0055, color: "#2D2936" }
      ];
      layers.forEach(function (l, idx) {
        ctx.fillStyle = l.color;
        ctx.beginPath();
        ctx.moveTo(0, 1000);
        for (var x = 0; x <= 1600; x += 20) {
          var yy = l.y + Math.sin(x * l.freq + idx * 1.9) * l.amp + Math.cos(x * l.freq * 0.6) * 26;
          ctx.lineTo(x, yy);
        }
        ctx.lineTo(1600, 1000);
        ctx.closePath();
        ctx.fill();
      });

      // Subtle grain dots for realistic compression demo
      ctx.fillStyle = "rgba(255,255,255,0.06)";
      for (var n = 0; n < 3000; n++) {
        ctx.fillRect((n * 379) % 1600, (n * 613) % 1000, 2, 2);
      }

      ctx.fillStyle = "rgba(255, 248, 240, 0.88)";
      ctx.font = '700 44px "Noto Serif SC", Georgia, serif';
      ctx.fillText("示例风景图 · 1600×1000", 80, 910);

      c.toBlob(function (blob) {
        resolve(new File([blob], "ces-sample-landscape.png", { type: "image/png" }));
      }, "image/png");
    });
  }

  function extFromMime(mime) {
    if (mime === "image/webp") return "webp";
    if (mime === "image/jpeg") return "jpg";
    return "png";
  }

  function stripExt(name) {
    return String(name || "image").replace(/\.[^.]+$/, "");
  }

  function bindDropzone(el, onFiles) {
    el.addEventListener("dragover", function (e) {
      e.preventDefault();
      el.classList.add("is-dragover");
    });
    el.addEventListener("dragleave", function () {
      el.classList.remove("is-dragover");
    });
    el.addEventListener("drop", function (e) {
      e.preventDefault();
      el.classList.remove("is-dragover");
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length > 0) {
        onFiles(e.dataTransfer.files);
      }
    });
  }

  // --- Tabs ---
  var tabBtns = document.querySelectorAll(".tab-btn");
  var panes = {
    watermark: document.getElementById("pane-watermark"),
    compress: document.getElementById("pane-compress"),
    redact: document.getElementById("pane-redact")
  };

  tabBtns.forEach(function (btn) {
    btn.addEventListener("click", function () {
      var target = btn.getAttribute("data-tab");
      tabBtns.forEach(function (b) {
        var active = b === btn;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-selected", active ? "true" : "false");
      });
      Object.keys(panes).forEach(function (k) {
        panes[k].hidden = k !== target;
      });
    });
  });

  // ========================================================================
  // 1. Watermark Studio
  // ========================================================================
  var wm = {
    image: null,
    layout: "tiled",
    color: "#1F1A17",
    dropzone: document.getElementById("wm-dropzone"),
    fileInput: document.getElementById("wm-file"),
    pickBtn: document.getElementById("wm-pick-btn"),
    sampleBtn: document.getElementById("wm-sample-btn"),
    replaceBtn: document.getElementById("wm-replace-btn"),
    downloadBtn: document.getElementById("wm-download-btn"),
    stage: document.getElementById("wm-stage"),
    meta: document.getElementById("wm-meta"),
    canvas: document.getElementById("wm-canvas"),
    textInput: document.getElementById("wm-text"),
    sizeInput: document.getElementById("wm-size"),
    sizeVal: document.getElementById("wm-size-val"),
    opacityInput: document.getElementById("wm-opacity"),
    opacityVal: document.getElementById("wm-opacity-val"),
    angleInput: document.getElementById("wm-angle"),
    angleVal: document.getElementById("wm-angle-val"),
    spacingInput: document.getElementById("wm-spacing"),
    spacingVal: document.getElementById("wm-spacing-val"),
    formatSelect: document.getElementById("wm-format")
  };

  function spacingLabel(v) {
    return ["极密", "偏密", "中", "偏疏", "疏松"][Math.max(0, Math.min(4, v - 1))];
  }

  function renderWatermarkToCanvas(targetCanvas, imgObj, maxDim) {
    var scale = 1;
    if (maxDim && Math.max(imgObj.width, imgObj.height) > maxDim) {
      scale = maxDim / Math.max(imgObj.width, imgObj.height);
    }
    var w = Math.max(1, Math.round(imgObj.width * scale));
    var h = Math.max(1, Math.round(imgObj.height * scale));
    targetCanvas.width = w;
    targetCanvas.height = h;
    var ctx = targetCanvas.getContext("2d");
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(imgObj.source, 0, 0, w, h);

    var text = wm.textInput.value.trim();
    if (!text) return;

    var baseFont = Number(wm.sizeInput.value) || 28;
    // Scale font proportionally relative to image size so preview matches full export
    var fontSize = Math.max(12, baseFont * (Math.max(w, h) / 1000));
    var alpha = (Number(wm.opacityInput.value) || 26) / 100;
    var rad = ((Number(wm.angleInput.value) || -28) * Math.PI) / 180;
    var density = Number(wm.spacingInput.value) || 3;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = wm.color;
    ctx.font = '600 ' + fontSize + 'px "Noto Sans SC", "PingFang SC", system-ui, sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    var textW = ctx.measureText(text).width;

    if (wm.layout === "tiled") {
      ctx.translate(w / 2, h / 2);
      ctx.rotate(rad);
      var diag = Math.hypot(w, h);
      var stepFactor = [0.65, 0.85, 1.1, 1.45, 1.85][Math.max(0, Math.min(4, density - 1))];
      var stepX = Math.max(textW * 1.25, fontSize * 6) * stepFactor;
      var stepY = Math.max(fontSize * 3.8, fontSize * 4.5) * stepFactor;
      var rowIndex = 0;
      for (var y = -diag; y <= diag; y += stepY) {
        var offsetX = (rowIndex % 2 === 1) ? stepX / 2 : 0;
        for (var x = -diag; x <= diag; x += stepX) {
          ctx.fillText(text, x + offsetX, y);
        }
        rowIndex += 1;
      }
    } else if (wm.layout === "center") {
      ctx.translate(w / 2, h / 2);
      ctx.rotate(rad);
      ctx.font = '700 ' + (fontSize * 1.65) + 'px "Noto Sans SC", system-ui, sans-serif';
      ctx.fillText(text, 0, 0);
    } else {
      var points = [
        [w * 0.22, h * 0.18],
        [w * 0.78, h * 0.18],
        [w * 0.5, h * 0.5],
        [w * 0.22, h * 0.82],
        [w * 0.78, h * 0.82]
      ];
      points.forEach(function (pt, idx) {
        ctx.save();
        ctx.translate(pt[0], pt[1]);
        ctx.rotate(rad);
        ctx.font = (idx === 2 ? "700 " : "600 ") + (idx === 2 ? fontSize * 1.3 : fontSize * 0.95) + 'px "Noto Sans SC", system-ui, sans-serif';
        ctx.fillText(text, 0, 0);
        ctx.restore();
      });
    }
    ctx.restore();
  }

  function updateWmPreview() {
    wm.sizeVal.textContent = wm.sizeInput.value + " px";
    wm.opacityVal.textContent = wm.opacityInput.value + "%";
    wm.angleVal.textContent = wm.angleInput.value + "°";
    wm.spacingVal.textContent = spacingLabel(Number(wm.spacingInput.value));
    if (!wm.image) return;
    renderWatermarkToCanvas(wm.canvas, wm.image, 1200);
  }

  function setWmFile(file) {
    if (!file || !file.type.startsWith("image/")) {
      Site.showToast("请选择有效的图片文件");
      return;
    }
    loadImageFromFile(file).then(function (imgObj) {
      if (wm.image) wm.image.close();
      wm.image = imgObj;
      wm.dropzone.hidden = true;
      wm.stage.hidden = false;
      wm.meta.textContent = imgObj.name + " · " + imgObj.width + "×" + imgObj.height + " · " + Site.formatBytes(imgObj.size);
      updateWmPreview();
    }, function () {
      Site.showToast("读取图片失败，请换一张尝试");
    });
  }

  wm.pickBtn.addEventListener("click", function () { wm.fileInput.click(); });
  wm.replaceBtn.addEventListener("click", function () { wm.fileInput.click(); });
  wm.fileInput.addEventListener("change", function () {
    if (wm.fileInput.files && wm.fileInput.files[0]) setWmFile(wm.fileInput.files[0]);
    wm.fileInput.value = "";
  });
  bindDropzone(wm.dropzone, function (files) { setWmFile(files[0]); });
  wm.sampleBtn.addEventListener("click", function () {
    makeSampleCertBlob().then(setWmFile);
  });

  document.querySelectorAll("[data-wm-preset]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      wm.textInput.value = btn.getAttribute("data-wm-preset");
      updateWmPreview();
    });
  });
  document.querySelectorAll("[data-wm-layout]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      wm.layout = btn.getAttribute("data-wm-layout");
      document.querySelectorAll("[data-wm-layout]").forEach(function (b) {
        b.classList.toggle("is-active", b === btn);
      });
      updateWmPreview();
    });
  });
  document.querySelectorAll("[data-wm-color]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      wm.color = btn.getAttribute("data-wm-color");
      document.querySelectorAll("[data-wm-color]").forEach(function (b) {
        b.classList.toggle("is-active", b === btn);
      });
      updateWmPreview();
    });
  });
  [wm.textInput, wm.sizeInput, wm.opacityInput, wm.angleInput, wm.spacingInput].forEach(function (inp) {
    inp.addEventListener("input", updateWmPreview);
  });

  wm.downloadBtn.addEventListener("click", function () {
    if (!wm.image) return;
    var out = document.createElement("canvas");
    renderWatermarkToCanvas(out, wm.image, 0);
    var mime = wm.formatSelect.value;
    var quality = mime === "image/png" ? undefined : 0.92;
    out.toBlob(function (blob) {
      if (!blob) {
        Site.showToast("导出失败，请重试");
        return;
      }
      var filename = stripExt(wm.image.name) + "-watermarked." + extFromMime(mime);
      Site.downloadBlob(blob, filename);
      Site.showToast("已导出全分辨率水印图（" + wm.image.width + "×" + wm.image.height + "）");
    }, mime, quality);
  });

  // ========================================================================
  // 2. Compress & Convert Studio
  // ========================================================================
  var cp = {
    items: [],
    activeId: null,
    dropzone: document.getElementById("cp-dropzone"),
    fileInput: document.getElementById("cp-file"),
    pickBtn: document.getElementById("cp-pick-btn"),
    sampleBtn: document.getElementById("cp-sample-btn"),
    compareWrap: document.getElementById("cp-compare-wrap"),
    compareTitle: document.getElementById("cp-compare-title"),
    compareBadge: document.getElementById("cp-compare-badge"),
    imgBefore: document.getElementById("cp-img-before"),
    imgAfter: document.getElementById("cp-img-after"),
    beforeClip: document.getElementById("cp-before-clip"),
    divider: document.getElementById("cp-divider"),
    slider: document.getElementById("cp-slider"),
    listWrap: document.getElementById("cp-list-wrap"),
    summary: document.getElementById("cp-summary"),
    list: document.getElementById("cp-list"),
    clearBtn: document.getElementById("cp-clear-btn"),
    downloadAllBtn: document.getElementById("cp-download-all-btn"),
    formatSelect: document.getElementById("cp-format"),
    qualityField: document.getElementById("cp-quality-field"),
    qualityInput: document.getElementById("cp-quality"),
    qualityVal: document.getElementById("cp-quality-val"),
    maxWPreset: document.getElementById("cp-maxw-preset"),
    customWField: document.getElementById("cp-custom-w-field"),
    customWInput: document.getElementById("cp-custom-w")
  };

  function getCpMaxW() {
    var val = cp.maxWPreset.value;
    if (val === "custom") return Math.max(100, Number(cp.customWInput.value) || 1000);
    return Number(val) || 0;
  }

  function processCpItem(item) {
    var mime = cp.formatSelect.value;
    var quality = (Number(cp.qualityInput.value) || 80) / 100;
    var maxW = getCpMaxW();
    var targetW = item.img.width;
    var targetH = item.img.height;
    if (maxW > 0 && targetW > maxW) {
      targetH = Math.max(1, Math.round((targetH * maxW) / targetW));
      targetW = maxW;
    }

    var c = document.createElement("canvas");
    c.width = targetW;
    c.height = targetH;
    var ctx = c.getContext("2d");
    if (mime === "image/jpeg") {
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, targetW, targetH);
    }
    ctx.drawImage(item.img.source, 0, 0, targetW, targetH);

    return new Promise(function (resolve) {
      c.toBlob(function (blob) {
        if (item.outUrl) URL.revokeObjectURL(item.outUrl);
        item.outBlob = blob;
        item.outUrl = blob ? URL.createObjectURL(blob) : "";
        item.outW = targetW;
        item.outH = targetH;
        item.outSize = blob ? blob.size : 0;
        item.outExt = extFromMime(mime);
        resolve(item);
      }, mime, mime === "image/png" ? undefined : quality);
    });
  }

  function reprocessAllCp() {
    cp.qualityVal.textContent = cp.qualityInput.value + "%";
    var isPng = cp.formatSelect.value === "image/png";
    cp.qualityField.style.opacity = isPng ? "0.45" : "1";
    cp.qualityInput.disabled = isPng;
    cp.customWField.hidden = cp.maxWPreset.value !== "custom";

    if (cp.items.length === 0) return;
    Promise.all(cp.items.map(processCpItem)).then(renderCpList);
  }

  function addCpFiles(fileList) {
    var files = Array.prototype.slice.call(fileList).filter(function (f) {
      return f && f.type.startsWith("image/");
    });
    if (files.length === 0) {
      Site.showToast("请选择有效的图片文件");
      return;
    }
    Promise.all(files.map(function (file) {
      return loadImageFromFile(file).then(function (imgObj) {
        var origUrl = URL.createObjectURL(file);
        var item = {
          id: "cp_" + Math.random().toString(36).slice(2, 8),
          file: file,
          img: imgObj,
          origUrl: origUrl,
          outBlob: null,
          outUrl: "",
          outW: imgObj.width,
          outH: imgObj.height,
          outSize: 0,
          outExt: "webp"
        };
        return processCpItem(item);
      });
    })).then(function (newItems) {
      cp.items = cp.items.concat(newItems);
      if (!cp.activeId && newItems[0]) cp.activeId = newItems[0].id;
      else if (newItems[0]) cp.activeId = newItems[newItems.length - 1].id;
      renderCpList();
      Site.showToast("已处理 " + newItems.length + " 张图片");
    }, function () {
      Site.showToast("部分图片读取失败");
    });
  }

  function formatDelta(orig, out) {
    if (orig <= 0) return { text: "0%", good: true };
    var pct = ((out - orig) / orig) * 100;
    if (pct <= 0) return { text: "减小 " + Math.abs(pct).toFixed(1) + "%", good: true };
    return { text: "增大 +" + pct.toFixed(1) + "%", good: false };
  }

  function renderCpList() {
    var has = cp.items.length > 0;
    cp.listWrap.hidden = !has;
    cp.compareWrap.hidden = !has;
    if (!has) return;

    var totalOrig = 0;
    var totalOut = 0;
    cp.list.innerHTML = "";
    var activeItem = null;

    cp.items.forEach(function (item) {
      totalOrig += item.img.size;
      totalOut += item.outSize;
      if (item.id === cp.activeId) activeItem = item;

      var li = document.createElement("li");
      li.className = "cp-item" + (item.id === cp.activeId ? " is-active" : "");
      li.addEventListener("click", function () {
        cp.activeId = item.id;
        renderCpList();
      });

      var thumb = document.createElement("img");
      thumb.className = "cp-thumb";
      thumb.src = item.outUrl || item.origUrl;
      thumb.alt = "";

      var info = document.createElement("div");
      info.className = "cp-info";
      var name = document.createElement("p");
      name.className = "cp-name";
      name.textContent = item.img.name;
      var stats = document.createElement("p");
      stats.className = "cp-stats tabular-nums";
      stats.textContent = item.img.width + "×" + item.img.height + " (" + Site.formatBytes(item.img.size) + ") → " + item.outW + "×" + item.outH + " (" + Site.formatBytes(item.outSize) + ")";
      info.appendChild(name);
      info.appendChild(stats);

      var delta = formatDelta(item.img.size, item.outSize);
      var badge = document.createElement("span");
      badge.className = "save-badge tabular-nums " + (delta.good ? "is-good" : "is-grow");
      badge.textContent = delta.text;

      var dl = document.createElement("button");
      dl.type = "button";
      dl.className = "btn-secondary btn-sm";
      dl.textContent = "下载";
      dl.addEventListener("click", function (e) {
        e.stopPropagation();
        if (item.outBlob) {
          Site.downloadBlob(item.outBlob, stripExt(item.img.name) + "." + item.outExt);
        }
      });

      li.appendChild(thumb);
      li.appendChild(info);
      li.appendChild(badge);
      li.appendChild(dl);
      cp.list.appendChild(li);
    });

    if (!activeItem) activeItem = cp.items[0];
    cp.imgBefore.src = activeItem.origUrl;
    cp.imgAfter.src = activeItem.outUrl;
    cp.compareTitle.textContent = "前后对比：" + activeItem.img.name;
    var activeDelta = formatDelta(activeItem.img.size, activeItem.outSize);
    cp.compareBadge.className = "save-badge tabular-nums " + (activeDelta.good ? "is-good" : "is-grow");
    cp.compareBadge.textContent = Site.formatBytes(activeItem.img.size) + " → " + Site.formatBytes(activeItem.outSize) + "（" + activeDelta.text + "）";

    var totalDelta = formatDelta(totalOrig, totalOut);
    cp.summary.textContent = "共 " + cp.items.length + " 张 · " + Site.formatBytes(totalOrig) + " → " + Site.formatBytes(totalOut) + "（" + totalDelta.text + "）";
  }

  function updateCompareSplit() {
    var pct = Number(cp.slider.value);
    cp.beforeClip.style.clipPath = "inset(0 " + (100 - pct) + "% 0 0)";
    cp.divider.style.left = pct + "%";
  }

  cp.pickBtn.addEventListener("click", function () { cp.fileInput.click(); });
  cp.fileInput.addEventListener("change", function () {
    if (cp.fileInput.files && cp.fileInput.files.length > 0) addCpFiles(cp.fileInput.files);
    cp.fileInput.value = "";
  });
  bindDropzone(cp.dropzone, addCpFiles);
  cp.sampleBtn.addEventListener("click", function () {
    makeSamplePhotoBlob().then(function (f) { addCpFiles([f]); });
  });
  cp.slider.addEventListener("input", updateCompareSplit);
  cp.formatSelect.addEventListener("change", reprocessAllCp);
  cp.qualityInput.addEventListener("input", reprocessAllCp);
  cp.maxWPreset.addEventListener("change", reprocessAllCp);
  cp.customWInput.addEventListener("input", reprocessAllCp);

  cp.clearBtn.addEventListener("click", function () {
    cp.items.forEach(function (item) {
      item.img.close();
      if (item.origUrl) URL.revokeObjectURL(item.origUrl);
      if (item.outUrl) URL.revokeObjectURL(item.outUrl);
    });
    cp.items = [];
    cp.activeId = null;
    cp.compareWrap.hidden = true;
    cp.listWrap.hidden = true;
  });

  cp.downloadAllBtn.addEventListener("click", function () {
    cp.items.forEach(function (item, idx) {
      if (!item.outBlob) return;
      window.setTimeout(function () {
        Site.downloadBlob(item.outBlob, stripExt(item.img.name) + "." + item.outExt);
      }, idx * 180);
    });
    Site.showToast("已开始逐张下载 " + cp.items.length + " 张图片");
  });

  // ========================================================================
  // 3. Privacy Redaction / Mosaic Studio
  // ========================================================================
  var rd = {
    image: null,
    mode: "rect",
    style: "mosaic",
    strokes: [],
    redoStack: [],
    drawing: null,
    dropzone: document.getElementById("rd-dropzone"),
    fileInput: document.getElementById("rd-file"),
    pickBtn: document.getElementById("rd-pick-btn"),
    sampleBtn: document.getElementById("rd-sample-btn"),
    replaceBtn: document.getElementById("rd-replace-btn"),
    undoBtn: document.getElementById("rd-undo-btn"),
    redoBtn: document.getElementById("rd-redo-btn"),
    clearBtn: document.getElementById("rd-clear-btn"),
    downloadBtn: document.getElementById("rd-download-btn"),
    stage: document.getElementById("rd-stage"),
    meta: document.getElementById("rd-meta"),
    canvas: document.getElementById("rd-canvas"),
    sizeInput: document.getElementById("rd-size"),
    sizeVal: document.getElementById("rd-size-val"),
    formatSelect: document.getElementById("rd-format")
  };

  function setRdFile(file) {
    if (!file || !file.type.startsWith("image/")) {
      Site.showToast("请选择有效的图片文件");
      return;
    }
    loadImageFromFile(file).then(function (imgObj) {
      if (rd.image) rd.image.close();
      rd.image = imgObj;
      rd.strokes = [];
      rd.redoStack = [];
      rd.dropzone.hidden = true;
      rd.stage.hidden = false;
      rd.canvas.width = imgObj.width;
      rd.canvas.height = imgObj.height;
      rd.meta.textContent = imgObj.name + " · " + imgObj.width + "×" + imgObj.height + " · 拖动即可打码";
      renderRedact();
    }, function () {
      Site.showToast("读取图片失败");
    });
  }

  function applyMosaicToRegion(ctx, x, y, w, h, block) {
    var cx = Math.max(0, Math.floor(x));
    var cy = Math.max(0, Math.floor(y));
    var cw = Math.min(ctx.canvas.width - cx, Math.ceil(w));
    var ch = Math.min(ctx.canvas.height - cy, Math.ceil(h));
    if (cw <= 0 || ch <= 0) return;

    var imgData = ctx.getImageData(cx, cy, cw, ch);
    var data = imgData.data;
    var step = Math.max(4, Math.round(block));

    for (var by = 0; by < ch; by += step) {
      for (var bx = 0; bx < cw; bx += step) {
        var r = 0, g = 0, b = 0, count = 0;
        var ey = Math.min(ch, by + step);
        var ex = Math.min(cw, bx + step);
        for (var py = by; py < ey; py++) {
          for (var px = bx; px < ex; px++) {
            var idx = (py * cw + px) * 4;
            r += data[idx];
            g += data[idx + 1];
            b += data[idx + 2];
            count += 1;
          }
        }
        r = Math.round(r / count);
        g = Math.round(g / count);
        b = Math.round(b / count);
        for (var py2 = by; py2 < ey; py2++) {
          for (var px2 = bx; px2 < ex; px2++) {
            var idx2 = (py2 * cw + px2) * 4;
            data[idx2] = r;
            data[idx2 + 1] = g;
            data[idx2 + 2] = b;
          }
        }
      }
    }
    ctx.putImageData(imgData, cx, cy);
  }

  function applyBlurToRegion(ctx, sourceCanvas, x, y, w, h, radius) {
    var cx = Math.max(0, Math.floor(x));
    var cy = Math.max(0, Math.floor(y));
    var cw = Math.min(ctx.canvas.width - cx, Math.ceil(w));
    var ch = Math.min(ctx.canvas.height - cy, Math.ceil(h));
    if (cw <= 0 || ch <= 0) return;

    ctx.save();
    ctx.beginPath();
    ctx.rect(cx, cy, cw, ch);
    ctx.clip();
    if ("filter" in ctx) {
      ctx.filter = "blur(" + Math.max(6, Math.round(radius * 0.7)) + "px)";
      ctx.drawImage(sourceCanvas, 0, 0);
      ctx.filter = "none";
    } else {
      ctx.restore();
      applyMosaicToRegion(ctx, cx, cy, cw, ch, Math.max(8, radius));
      return;
    }
    ctx.restore();
  }

  function applyEffect(ctx, baseCanvas, stroke) {
    var block = stroke.size;
    if (stroke.type === "rect") {
      var x = Math.min(stroke.x1, stroke.x2);
      var y = Math.min(stroke.y1, stroke.y2);
      var w = Math.abs(stroke.x2 - stroke.x1);
      var h = Math.abs(stroke.y2 - stroke.y1);
      if (w < 2 || h < 2) return;
      if (stroke.style === "solid") {
        ctx.fillStyle = "#1F1A17";
        ctx.fillRect(x, y, w, h);
      } else if (stroke.style === "blur") {
        applyBlurToRegion(ctx, baseCanvas, x, y, w, h, block);
      } else {
        applyMosaicToRegion(ctx, x, y, w, h, block);
      }
      return;
    }

    // Brush stroke
    var brushR = block * 1.4;
    if (stroke.style === "solid") {
      ctx.save();
      ctx.strokeStyle = "#1F1A17";
      ctx.lineWidth = brushR * 2;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      stroke.points.forEach(function (pt, idx) {
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      if (stroke.points.length === 1) {
        ctx.lineTo(stroke.points[0].x + 0.1, stroke.points[0].y);
      }
      ctx.stroke();
      ctx.restore();
      return;
    }

    // For brush mosaic/blur, create mask effect over bounding boxes of points
    var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    stroke.points.forEach(function (pt) {
      if (pt.x < minX) minX = pt.x;
      if (pt.y < minY) minY = pt.y;
      if (pt.x > maxX) maxX = pt.x;
      if (pt.y > maxY) maxY = pt.y;
    });
    var bx = Math.max(0, Math.floor(minX - brushR));
    var by = Math.max(0, Math.floor(minY - brushR));
    var bw = Math.min(ctx.canvas.width - bx, Math.ceil(maxX - minX + brushR * 2));
    var bh = Math.min(ctx.canvas.height - by, Math.ceil(maxY - minY + brushR * 2));
    if (bw <= 0 || bh <= 0) return;

    var fx = document.createElement("canvas");
    fx.width = ctx.canvas.width;
    fx.height = ctx.canvas.height;
    var fctx = fx.getContext("2d");
    fctx.drawImage(ctx.canvas, 0, 0);
    if (stroke.style === "blur") {
      applyBlurToRegion(fctx, baseCanvas, bx, by, bw, bh, block);
    } else {
      applyMosaicToRegion(fctx, bx, by, bw, bh, block);
    }

    var mask = document.createElement("canvas");
    mask.width = bw;
    mask.height = bh;
    var mctx = mask.getContext("2d");
    mctx.drawImage(fx, bx, by, bw, bh, 0, 0, bw, bh);
    mctx.globalCompositeOperation = "destination-in";
    mctx.strokeStyle = "#000";
    mctx.lineWidth = brushR * 2;
    mctx.lineCap = "round";
    mctx.lineJoin = "round";
    mctx.beginPath();
    stroke.points.forEach(function (pt, idx) {
      if (idx === 0) mctx.moveTo(pt.x - bx, pt.y - by);
      else mctx.lineTo(pt.x - bx, pt.y - by);
    });
    if (stroke.points.length === 1) {
      mctx.lineTo(stroke.points[0].x - bx + 0.1, stroke.points[0].y - by);
    }
    mctx.stroke();

    ctx.drawImage(mask, bx, by);
  }

  function renderRedact(previewDraft) {
    if (!rd.image) return;
    var ctx = rd.canvas.getContext("2d");
    ctx.drawImage(rd.image.source, 0, 0, rd.canvas.width, rd.canvas.height);

    var base = document.createElement("canvas");
    base.width = rd.canvas.width;
    base.height = rd.canvas.height;
    base.getContext("2d").drawImage(rd.canvas, 0, 0);

    rd.strokes.forEach(function (st) {
      applyEffect(ctx, base, st);
    });

    if (previewDraft) {
      if (previewDraft.type === "rect") {
        var x = Math.min(previewDraft.x1, previewDraft.x2);
        var y = Math.min(previewDraft.y1, previewDraft.y2);
        var w = Math.abs(previewDraft.x2 - previewDraft.x1);
        var h = Math.abs(previewDraft.y2 - previewDraft.y1);
        ctx.save();
        ctx.fillStyle = "rgba(217, 78, 52, 0.18)";
        ctx.strokeStyle = "#D94E34";
        ctx.lineWidth = Math.max(2, rd.canvas.width / 350);
        ctx.setLineDash([8, 6]);
        ctx.fillRect(x, y, w, h);
        ctx.strokeRect(x, y, w, h);
        ctx.restore();
      } else {
        applyEffect(ctx, base, previewDraft);
      }
    }

    rd.undoBtn.disabled = rd.strokes.length === 0;
    rd.redoBtn.disabled = rd.redoStack.length === 0;
  }

  function getCanvasCoords(e) {
    var rect = rd.canvas.getBoundingClientRect();
    var sx = rd.canvas.width / rect.width;
    var sy = rd.canvas.height / rect.height;
    return {
      x: Math.max(0, Math.min(rd.canvas.width, (e.clientX - rect.left) * sx)),
      y: Math.max(0, Math.min(rd.canvas.height, (e.clientY - rect.top) * sy))
    };
  }

  rd.canvas.addEventListener("pointerdown", function (e) {
    if (!rd.image) return;
    rd.canvas.setPointerCapture(e.pointerId);
    var pt = getCanvasCoords(e);
    var scaleFactor = Math.max(1, Math.max(rd.canvas.width, rd.canvas.height) / 900);
    var size = Math.round(Number(rd.sizeInput.value) * scaleFactor);
    if (rd.mode === "rect") {
      rd.drawing = { type: "rect", style: rd.style, size: size, x1: pt.x, y1: pt.y, x2: pt.x, y2: pt.y };
    } else {
      rd.drawing = { type: "brush", style: rd.style, size: size, points: [pt] };
    }
    renderRedact(rd.drawing);
  });

  rd.canvas.addEventListener("pointermove", function (e) {
    if (!rd.drawing) return;
    var pt = getCanvasCoords(e);
    if (rd.drawing.type === "rect") {
      rd.drawing.x2 = pt.x;
      rd.drawing.y2 = pt.y;
    } else {
      rd.drawing.points.push(pt);
    }
    renderRedact(rd.drawing);
  });

  function finishStroke() {
    if (!rd.drawing) return;
    var st = rd.drawing;
    rd.drawing = null;
    if (st.type === "rect" && Math.abs(st.x2 - st.x1) < 4 && Math.abs(st.y2 - st.y1) < 4) {
      renderRedact();
      return;
    }
    rd.strokes.push(st);
    rd.redoStack = [];
    renderRedact();
  }

  rd.canvas.addEventListener("pointerup", finishStroke);
  rd.canvas.addEventListener("pointercancel", finishStroke);

  rd.pickBtn.addEventListener("click", function () { rd.fileInput.click(); });
  rd.replaceBtn.addEventListener("click", function () { rd.fileInput.click(); });
  rd.fileInput.addEventListener("change", function () {
    if (rd.fileInput.files && rd.fileInput.files[0]) setRdFile(rd.fileInput.files[0]);
    rd.fileInput.value = "";
  });
  bindDropzone(rd.dropzone, function (files) { setRdFile(files[0]); });
  rd.sampleBtn.addEventListener("click", function () {
    makeSampleCertBlob().then(setRdFile);
  });

  document.querySelectorAll("[data-rd-mode]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      rd.mode = btn.getAttribute("data-rd-mode");
      document.querySelectorAll("[data-rd-mode]").forEach(function (b) {
        b.classList.toggle("is-active", b === btn);
      });
    });
  });

  document.querySelectorAll("[data-rd-style]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      rd.style = btn.getAttribute("data-rd-style");
      document.querySelectorAll("[data-rd-style]").forEach(function (b) {
        b.classList.toggle("is-active", b === btn);
      });
    });
  });

  rd.sizeInput.addEventListener("input", function () {
    rd.sizeVal.textContent = rd.sizeInput.value + " px";
  });

  function undoRedact() {
    if (rd.strokes.length === 0) return;
    rd.redoStack.push(rd.strokes.pop());
    renderRedact();
  }

  function redoRedact() {
    if (rd.redoStack.length === 0) return;
    rd.strokes.push(rd.redoStack.pop());
    renderRedact();
  }

  rd.undoBtn.addEventListener("click", undoRedact);
  rd.redoBtn.addEventListener("click", redoRedact);
  rd.clearBtn.addEventListener("click", function () {
    if (rd.strokes.length === 0) return;
    rd.strokes = [];
    rd.redoStack = [];
    renderRedact();
    Site.showToast("已清除全部打码区域");
  });

  rd.downloadBtn.addEventListener("click", function () {
    if (!rd.image) return;
    renderRedact();
    var mime = rd.formatSelect.value;
    rd.canvas.toBlob(function (blob) {
      if (!blob) {
        Site.showToast("导出失败");
        return;
      }
      Site.downloadBlob(blob, stripExt(rd.image.name) + "-redacted." + extFromMime(mime));
      Site.showToast("已下载打码后的图片");
    }, mime, mime === "image/png" ? undefined : 0.92);
  });

  document.addEventListener("keydown", function (e) {
    if (panes.redact.hidden) return;
    var tag = e.target && e.target.tagName ? e.target.tagName.toLowerCase() : "";
    if (tag === "input" || tag === "textarea" || tag === "select") return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
      e.preventDefault();
      if (e.shiftKey) redoRedact();
      else undoRedact();
    }
  });
})();
