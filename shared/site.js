(function (global) {
  "use strict";

  var toastTimer = null;

  function showToast(message, duration) {
    var el = document.getElementById("toast");
    if (!el) return;
    el.textContent = String(message || "");
    el.classList.add("is-visible");
    if (toastTimer) {
      window.clearTimeout(toastTimer);
    }
    toastTimer = window.setTimeout(function () {
      el.classList.remove("is-visible");
      toastTimer = null;
    }, typeof duration === "number" ? duration : 2400);
  }

  function fallbackCopy(text) {
    var ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.top = "-9999px";
    ta.style.left = "-9999px";
    document.body.appendChild(ta);
    ta.select();
    var ok = false;
    try {
      ok = document.execCommand("copy");
    } catch (err) {
      ok = false;
    }
    document.body.removeChild(ta);
    return ok;
  }

  function copyText(text, successMsg, failMsg) {
    var str = String(text || "");
    var onSuccess = function () {
      if (successMsg !== null) {
        showToast(successMsg || "已复制到剪贴板");
      }
      return true;
    };
    var onFail = function () {
      var ok = fallbackCopy(str);
      if (ok) {
        return onSuccess();
      }
      if (failMsg !== null) {
        showToast(failMsg || "复制失败，请手动选中复制");
      }
      return false;
    };

    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function" && window.isSecureContext) {
      return navigator.clipboard.writeText(str).then(onSuccess, onFail);
    }
    return Promise.resolve(onFail());
  }

  function encodeSharePayload(obj) {
    var json = JSON.stringify(obj);
    var bytes;
    if (typeof TextEncoder !== "undefined") {
      bytes = new TextEncoder().encode(json);
    } else {
      var binStr = unescape(encodeURIComponent(json));
      bytes = new Uint8Array(binStr.length);
      for (var i = 0; i < binStr.length; i++) {
        bytes[i] = binStr.charCodeAt(i);
      }
    }
    var binary = "";
    for (var j = 0; j < bytes.length; j++) {
      binary += String.fromCharCode(bytes[j]);
    }
    return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  function decodeSharePayload(str) {
    var clean = String(str || "").trim().replace(/-/g, "+").replace(/_/g, "/");
    if (!clean) return null;
    while (clean.length % 4 !== 0) {
      clean += "=";
    }
    var binary = atob(clean);
    var bytes = new Uint8Array(binary.length);
    for (var i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    var json;
    if (typeof TextDecoder !== "undefined") {
      json = new TextDecoder().decode(bytes);
    } else {
      var esc = "";
      for (var j = 0; j < bytes.length; j++) {
        esc += "%" + bytes[j].toString(16).padStart(2, "0");
      }
      json = decodeURIComponent(esc);
    }
    return JSON.parse(json);
  }

  function formatBytes(bytes) {
    var n = Number(bytes) || 0;
    if (n < 1024) return n + " B";
    if (n < 1024 * 1024) return (n / 1024).toFixed(1) + " KB";
    return (n / (1024 * 1024)).toFixed(2) + " MB";
  }

  function downloadBlob(blob, filename) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = filename || "download";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 1000);
  }

  function escapeHtml(text) {
    return String(text || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function scrollActiveTopbarLink() {
    var active = document.querySelector(".ces-topbar-link.is-active");
    if (active && typeof active.scrollIntoView === "function") {
      active.scrollIntoView({ inline: "center", block: "nearest" });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", scrollActiveTopbarLink);
  } else {
    scrollActiveTopbarLink();
  }

  global.CesSite = {
    showToast: showToast,
    copyText: copyText,
    encodeSharePayload: encodeSharePayload,
    decodeSharePayload: decodeSharePayload,
    formatBytes: formatBytes,
    downloadBlob: downloadBlob,
    escapeHtml: escapeHtml
  };
})(window);
