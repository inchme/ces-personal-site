(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.QRCodeCore = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  // ISO/IEC 18004 GF(256) with primitive polynomial 0x11D
  var GF_EXP = new Uint8Array(512);
  var GF_LOG = new Uint8Array(256);
  (function initGF() {
    var x = 1;
    for (var i = 0; i < 255; i++) {
      GF_EXP[i] = x;
      GF_LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11D;
    }
    for (var j = 255; j < 512; j++) {
      GF_EXP[j] = GF_EXP[j - 255];
    }
  })();

  function gfMul(a, b) {
    if (a === 0 || b === 0) return 0;
    return GF_EXP[GF_LOG[a] + GF_LOG[b]];
  }

  function rsGeneratorPoly(degree) {
    var poly = [1];
    for (var i = 0; i < degree; i++) {
      var next = new Array(poly.length + 1).fill(0);
      var root = GF_EXP[i];
      for (var j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], root);
      }
      poly = next;
    }
    return poly;
  }

  function rsComputeEC(data, ecCount) {
    var gen = rsGeneratorPoly(ecCount);
    var res = new Uint8Array(ecCount);
    for (var i = 0; i < data.length; i++) {
      var factor = data[i] ^ res[0];
      for (var j = 0; j < ecCount - 1; j++) {
        res[j] = res[j + 1] ^ gfMul(gen[j + 1], factor);
      }
      res[ecCount - 1] = gfMul(gen[ecCount], factor);
    }
    return res;
  }

  // Format indicator bits: L=1(01), M=0(00), Q=3(11), H=2(10)
  var EC_FORMAT_BITS = { L: 1, M: 0, Q: 3, H: 2 };

  // Alignment pattern center coordinates for versions 1..14
  var ALIGNMENT_CENTERS = [
    null,
    [],
    [6, 18],
    [6, 22],
    [6, 26],
    [6, 30],
    [6, 34],
    [6, 22, 38],
    [6, 24, 42],
    [6, 26, 46],
    [6, 28, 50],
    [6, 30, 54],
    [6, 32, 58],
    [6, 34, 62],
    [6, 26, 46, 66]
  ];

  // Exact ISO/IEC 18004 RS block tables for versions 1..14
  // Entry format: [ecPerBlock, g1Blocks, g1DataCW, g2Blocks, g2DataCW]
  var RS_BLOCKS = {
    L: [
      null,
      [7, 1, 19, 0, 0],
      [10, 1, 34, 0, 0],
      [15, 1, 55, 0, 0],
      [20, 1, 80, 0, 0],
      [26, 1, 108, 0, 0],
      [18, 2, 68, 0, 0],
      [20, 2, 78, 0, 0],
      [24, 2, 97, 0, 0],
      [30, 2, 116, 0, 0],
      [18, 2, 68, 2, 69],
      [20, 4, 81, 0, 0],
      [24, 2, 92, 2, 93],
      [26, 4, 107, 0, 0],
      [30, 3, 115, 1, 116]
    ],
    M: [
      null,
      [10, 1, 16, 0, 0],
      [16, 1, 28, 0, 0],
      [26, 1, 44, 0, 0],
      [18, 2, 32, 0, 0],
      [24, 2, 43, 0, 0],
      [16, 4, 27, 0, 0],
      [18, 4, 31, 0, 0],
      [22, 2, 38, 2, 39],
      [22, 3, 36, 2, 37],
      [26, 4, 43, 1, 44],
      [30, 1, 50, 4, 51],
      [22, 6, 36, 2, 37],
      [22, 8, 37, 1, 38],
      [24, 4, 40, 5, 41]
    ],
    Q: [
      null,
      [13, 1, 13, 0, 0],
      [22, 1, 22, 0, 0],
      [18, 2, 17, 0, 0],
      [26, 2, 24, 0, 0],
      [18, 2, 15, 2, 16],
      [24, 4, 19, 0, 0],
      [18, 2, 14, 4, 15],
      [22, 4, 18, 2, 19],
      [20, 4, 16, 4, 17],
      [24, 6, 19, 2, 20],
      [28, 4, 22, 4, 23],
      [26, 4, 20, 6, 21],
      [24, 8, 20, 4, 21],
      [20, 11, 16, 5, 17]
    ],
    H: [
      null,
      [17, 1, 9, 0, 0],
      [28, 1, 16, 0, 0],
      [22, 2, 13, 0, 0],
      [16, 4, 9, 0, 0],
      [22, 2, 11, 2, 12],
      [28, 4, 15, 0, 0],
      [26, 4, 13, 1, 14],
      [26, 4, 14, 2, 15],
      [24, 4, 12, 4, 13],
      [28, 6, 15, 2, 16],
      [24, 3, 12, 8, 13],
      [28, 7, 14, 4, 15],
      [22, 12, 11, 4, 12],
      [24, 11, 12, 5, 13]
    ]
  };

  function getDataCodewordCount(version, ecLevel) {
    var spec = RS_BLOCKS[ecLevel][version];
    return spec[1] * spec[2] + spec[3] * spec[4];
  }

  function stringToUtf8Bytes(str) {
    if (typeof TextEncoder !== "undefined") {
      return new TextEncoder().encode(str);
    }
    var out = [];
    for (var i = 0; i < str.length; i++) {
      var c = str.charCodeAt(i);
      if (c < 0x80) {
        out.push(c);
      } else if (c < 0x800) {
        out.push(0xC0 | (c >> 6), 0x80 | (c & 0x3F));
      } else if (c >= 0xD800 && c < 0xDC00 && i + 1 < str.length) {
        var c2 = str.charCodeAt(++i);
        var cp = 0x10000 + (((c & 0x3FF) << 10) | (c2 & 0x3FF));
        out.push(
          0xF0 | (cp >> 18),
          0x80 | ((cp >> 12) & 0x3F),
          0x80 | ((cp >> 6) & 0x3F),
          0x80 | (cp & 0x3F)
        );
      } else {
        out.push(0xE0 | (c >> 12), 0x80 | ((c >> 6) & 0x3F), 0x80 | (c & 0x3F));
      }
    }
    return new Uint8Array(out);
  }

  function pickVersion(byteLength, ecLevel) {
    for (var v = 1; v <= 14; v++) {
      var countBits = v <= 9 ? 8 : 16;
      var totalDataBits = getDataCodewordCount(v, ecLevel) * 8;
      var needed = 4 + countBits + byteLength * 8;
      if (needed <= totalDataBits) return v;
    }
    return -1;
  }

  function pushBits(arr, value, length) {
    for (var i = length - 1; i >= 0; i--) {
      arr.push((value >>> i) & 1);
    }
  }

  function buildDataCodewords(bytes, version, ecLevel) {
    var dataCW = getDataCodewordCount(version, ecLevel);
    var totalBits = dataCW * 8;
    var countBits = version <= 9 ? 8 : 16;
    var bits = [];

    // Byte mode indicator: 0100
    pushBits(bits, 4, 4);
    pushBits(bits, bytes.length, countBits);
    for (var i = 0; i < bytes.length; i++) {
      pushBits(bits, bytes[i], 8);
    }

    // Terminator (up to 4 zero bits)
    var term = Math.min(4, totalBits - bits.length);
    for (var t = 0; t < term; t++) bits.push(0);

    // Pad to byte boundary
    while (bits.length % 8 !== 0) bits.push(0);

    var codewords = new Uint8Array(dataCW);
    var cwIdx = 0;
    for (var b = 0; b < bits.length; b += 8) {
      var byteVal = 0;
      for (var k = 0; k < 8; k++) {
        byteVal = (byteVal << 1) | bits[b + k];
      }
      codewords[cwIdx++] = byteVal;
    }

    // Alternate pad codewords 0xEC, 0x11
    var pads = [0xEC, 0x11];
    var pIdx = 0;
    while (cwIdx < dataCW) {
      codewords[cwIdx++] = pads[pIdx % 2];
      pIdx += 1;
    }
    return codewords;
  }

  function interleaveBlocks(dataCodewords, version, ecLevel) {
    var spec = RS_BLOCKS[ecLevel][version];
    var ecLen = spec[0];
    var g1Count = spec[1];
    var g1DataLen = spec[2];
    var g2Count = spec[3];
    var g2DataLen = spec[4];

    var dataBlocks = [];
    var ecBlocks = [];
    var offset = 0;

    for (var i = 0; i < g1Count; i++) {
      var b1 = dataCodewords.slice(offset, offset + g1DataLen);
      offset += g1DataLen;
      dataBlocks.push(b1);
      ecBlocks.push(rsComputeEC(b1, ecLen));
    }
    for (var j = 0; j < g2Count; j++) {
      var b2 = dataCodewords.slice(offset, offset + g2DataLen);
      offset += g2DataLen;
      dataBlocks.push(b2);
      ecBlocks.push(rsComputeEC(b2, ecLen));
    }

    var result = [];
    var maxDataLen = Math.max(g1DataLen, g2DataLen);
    for (var c = 0; c < maxDataLen; c++) {
      for (var bi = 0; bi < dataBlocks.length; bi++) {
        if (c < dataBlocks[bi].length) {
          result.push(dataBlocks[bi][c]);
        }
      }
    }
    for (var e = 0; e < ecLen; e++) {
      for (var ej = 0; ej < ecBlocks.length; ej++) {
        result.push(ecBlocks[ej][e]);
      }
    }
    return new Uint8Array(result);
  }

  function computeFormatBits(ecLevel, mask) {
    var data = (EC_FORMAT_BITS[ecLevel] << 3) | mask;
    var rem = data;
    for (var i = 0; i < 10; i++) {
      rem = (rem << 1) ^ (((rem >>> 9) & 1) * 0x537);
    }
    var raw = ((data << 10) | rem) ^ 0x5412;
    return raw;
  }

  function computeVersionBits(version) {
    var rem = version;
    for (var i = 0; i < 12; i++) {
      rem = (rem << 1) ^ (((rem >>> 11) & 1) * 0x1F25);
    }
    return (version << 12) | rem;
  }

  function createMatrix(size) {
    var grid = new Array(size);
    var reserved = new Array(size);
    for (var r = 0; r < size; r++) {
      grid[r] = new Uint8Array(size);
      reserved[r] = new Uint8Array(size);
    }
    return { grid: grid, reserved: reserved };
  }

  function setModule(m, r, c, dark, isReserved) {
    if (r < 0 || c < 0 || r >= m.grid.length || c >= m.grid.length) return;
    m.grid[r][c] = dark ? 1 : 0;
    if (isReserved) m.reserved[r][c] = 1;
  }

  function placeFinder(m, top, left) {
    for (var dr = -1; dr <= 7; dr++) {
      for (var dc = -1; dc <= 7; dc++) {
        var r = top + dr;
        var c = left + dc;
        if (r < 0 || c < 0 || r >= m.grid.length || c >= m.grid.length) continue;
        var isDark = false;
        if (dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6) {
          var onBorder = dr === 0 || dr === 6 || dc === 0 || dc === 6;
          var inCenter = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
          isDark = onBorder || inCenter;
        }
        setModule(m, r, c, isDark, true);
      }
    }
  }

  function placeAlignment(m, centerR, centerC) {
    for (var dr = -2; dr <= 2; dr++) {
      for (var dc = -2; dc <= 2; dc++) {
        var dist = Math.max(Math.abs(dr), Math.abs(dc));
        setModule(m, centerR + dr, centerC + dc, dist !== 1, true);
      }
    }
  }

  function setupFunctionPatterns(version) {
    var size = version * 4 + 17;
    var m = createMatrix(size);

    placeFinder(m, 0, 0);
    placeFinder(m, 0, size - 7);
    placeFinder(m, size - 7, 0);

    // Alignment patterns
    var centers = ALIGNMENT_CENTERS[version];
    for (var i = 0; i < centers.length; i++) {
      for (var j = 0; j < centers.length; j++) {
        var r = centers[i];
        var c = centers[j];
        if (m.reserved[r][c]) continue;
        placeAlignment(m, r, c);
      }
    }

    // Timing patterns
    for (var k = 8; k < size - 8; k++) {
      var dark = k % 2 === 0;
      if (!m.reserved[6][k]) setModule(m, 6, k, dark, true);
      if (!m.reserved[k][6]) setModule(m, k, 6, dark, true);
    }

    // Dark module
    setModule(m, 4 * version + 9, 8, true, true);

    // Reserve format info strips
    for (var f = 0; f < 9; f++) {
      if (f !== 6) {
        m.reserved[8][f] = 1;
        m.reserved[f][8] = 1;
      }
    }
    for (var f2 = 0; f2 < 8; f2++) {
      m.reserved[8][size - 1 - f2] = 1;
      m.reserved[size - 1 - f2][8] = 1;
    }

    // Version info for v >= 7
    if (version >= 7) {
      var vBits = computeVersionBits(version);
      for (var vi = 0; vi < 18; vi++) {
        var bit = ((vBits >>> vi) & 1) === 1;
        var a = Math.floor(vi / 3);
        var b = (vi % 3) + size - 11;
        setModule(m, b, a, bit, true);
        setModule(m, a, b, bit, true);
      }
    }

    return m;
  }

  function writeFormatInfo(grid, ecLevel, mask) {
    var size = grid.length;
    var bits = computeFormatBits(ecLevel, mask);

    // Per ISO/IEC 18004 Figure 25:
    // bit 14 (MSB) -> (8,0) and (size-1,8)
    // bit 0 (LSB)  -> (0,8) and (8,size-1)
    for (var p = 0; p < 15; p++) {
      var val = (bits >>> p) & 1;
      // Copy 1: around top-left finder
      if (p < 6) {
        grid[p][8] = val;
      } else if (p < 8) {
        grid[p + 1][8] = val;
      } else if (p === 8) {
        grid[8][7] = val;
      } else {
        grid[8][14 - p] = val;
      }
      // Copy 2: top-right horizontal & bottom-left vertical
      if (p < 8) {
        grid[8][size - 1 - p] = val;
      } else {
        grid[size - 15 + p][8] = val;
      }
    }
  }

  function placeDataBits(m, codewords) {
    var size = m.grid.length;
    var bitIdx = 0;
    var totalBits = codewords.length * 8;
    var upward = true;

    for (var col = size - 1; col >= 1; col -= 2) {
      if (col === 6) col -= 1;
      for (var step = 0; step < size; step++) {
        var r = upward ? size - 1 - step : step;
        for (var dx = 0; dx < 2; dx++) {
          var c = col - dx;
          if (m.reserved[r][c]) continue;
          var bit = 0;
          if (bitIdx < totalBits) {
            bit = (codewords[bitIdx >>> 3] >>> (7 - (bitIdx & 7))) & 1;
            bitIdx += 1;
          }
          m.grid[r][c] = bit;
        }
      }
      upward = !upward;
    }
  }

  function maskBit(mask, r, c) {
    switch (mask) {
      case 0: return (r + c) % 2 === 0;
      case 1: return r % 2 === 0;
      case 2: return c % 3 === 0;
      case 3: return (r + c) % 3 === 0;
      case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
      case 5: return ((r * c) % 2) + ((r * c) % 3) === 0;
      case 6: return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
      case 7: return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
      default: return false;
    }
  }

  function computePenalty(grid) {
    var size = grid.length;
    var penalty = 0;

    // Rule 1: 5+ consecutive same-color modules in row or column
    for (var r = 0; r < size; r++) {
      var runColorR = grid[r][0];
      var runLenR = 1;
      for (var c = 1; c < size; c++) {
        if (grid[r][c] === runColorR) {
          runLenR += 1;
        } else {
          if (runLenR >= 5) penalty += 3 + (runLenR - 5);
          runColorR = grid[r][c];
          runLenR = 1;
        }
      }
      if (runLenR >= 5) penalty += 3 + (runLenR - 5);
    }
    for (var c2 = 0; c2 < size; c2++) {
      var runColorC = grid[0][c2];
      var runLenC = 1;
      for (var r2 = 1; r2 < size; r2++) {
        if (grid[r2][c2] === runColorC) {
          runLenC += 1;
        } else {
          if (runLenC >= 5) penalty += 3 + (runLenC - 5);
          runColorC = grid[r2][c2];
          runLenC = 1;
        }
      }
      if (runLenC >= 5) penalty += 3 + (runLenC - 5);
    }

    // Rule 2: 2x2 blocks of same color
    for (var y = 0; y < size - 1; y++) {
      for (var x = 0; x < size - 1; x++) {
        var v = grid[y][x];
        if (v === grid[y][x + 1] && v === grid[y + 1][x] && v === grid[y + 1][x + 1]) {
          penalty += 3;
        }
      }
    }

    // Rule 3: Finder-like pattern 1:1:3:1:1 with 4 light on either side
    var pA = [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0];
    var pB = [0, 0, 0, 0, 1, 0, 1, 1, 1, 0, 1];
    for (var r3 = 0; r3 < size; r3++) {
      for (var c3 = 0; c3 <= size - 11; c3++) {
        var mA = true, mB = true;
        for (var k = 0; k < 11; k++) {
          if (grid[r3][c3 + k] !== pA[k]) mA = false;
          if (grid[r3][c3 + k] !== pB[k]) mB = false;
        }
        if (mA) penalty += 40;
        if (mB) penalty += 40;
      }
    }
    for (var c4 = 0; c4 < size; c4++) {
      for (var r4 = 0; r4 <= size - 11; r4++) {
        var mA2 = true, mB2 = true;
        for (var k2 = 0; k2 < 11; k2++) {
          if (grid[r4 + k2][c4] !== pA[k2]) mA2 = false;
          if (grid[r4 + k2][c4] !== pB[k2]) mB2 = false;
        }
        if (mA2) penalty += 40;
        if (mB2) penalty += 40;
      }
    }

    // Rule 4: Dark module balance
    var darkCount = 0;
    for (var ry = 0; ry < size; ry++) {
      for (var rx = 0; rx < size; rx++) {
        if (grid[ry][rx]) darkCount += 1;
      }
    }
    var percent = (darkCount * 100) / (size * size);
    var prev5 = Math.floor(percent / 5) * 5;
    var next5 = prev5 + 5;
    penalty += Math.min(Math.abs(prev5 - 50), Math.abs(next5 - 50)) * 2;

    return penalty;
  }

  function encode(text, ecLevel) {
    var level = (ecLevel || "M").toUpperCase();
    if (!RS_BLOCKS[level]) level = "M";
    var str = String(text || "");
    var bytes = stringToUtf8Bytes(str);
    var version = pickVersion(bytes.length, level);
    if (version < 0) {
      var capL = getDataCodewordCount(14, "L") - 3;
      throw new Error("内容长度（" + bytes.length + " 字节）超出当前纠错等级 " + level + " 的容量（V14）。请精简文字或将纠错等级调低至 L（约支持 " + capL + " 字节）。");
    }

    var dataCW = buildDataCodewords(bytes, version, level);
    var fullCW = interleaveBlocks(dataCW, version, level);
    var base = setupFunctionPatterns(version);
    placeDataBits(base, fullCW);

    var size = base.grid.length;
    var bestMask = 0;
    var bestPenalty = Infinity;
    var bestGrid = null;

    for (var mask = 0; mask < 8; mask++) {
      var candidate = new Array(size);
      for (var r = 0; r < size; r++) {
        candidate[r] = new Uint8Array(base.grid[r]);
        for (var c = 0; c < size; c++) {
          if (!base.reserved[r][c] && maskBit(mask, r, c)) {
            candidate[r][c] ^= 1;
          }
        }
      }
      writeFormatInfo(candidate, level, mask);
      var pen = computePenalty(candidate);
      if (pen < bestPenalty) {
        bestPenalty = pen;
        bestMask = mask;
        bestGrid = candidate;
      }
    }

    var modules = new Array(size);
    for (var ry = 0; ry < size; ry++) {
      modules[ry] = new Array(size);
      for (var cx = 0; cx < size; cx++) {
        modules[ry][cx] = bestGrid[ry][cx] === 1;
      }
    }

    return {
      version: version,
      size: size,
      modules: modules,
      ecLevel: level,
      mask: bestMask,
      byteLength: bytes.length
    };
  }

  return {
    encode: encode,
    RS_BLOCKS: RS_BLOCKS,
    ALIGNMENT_CENTERS: ALIGNMENT_CENTERS,
    GF_EXP: GF_EXP,
    GF_LOG: GF_LOG,
    computeFormatBits: computeFormatBits,
    computeVersionBits: computeVersionBits
  };
});
