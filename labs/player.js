(() => {
  // models/bond-model.mjs
  function bondPrice({ face, couponRate, yieldRate, years }) {
    const coupon = face * couponRate;
    let price2 = 0;
    for (let year = 1; year <= years; year += 1) {
      price2 += coupon / (1 + yieldRate) ** year;
    }
    return price2 + face / (1 + yieldRate) ** years;
  }

  // models/money-supply-model.mjs
  function moneyMultiplier({ requiredReserveRatio, currencyRatio, excessReserveRatio }) {
    const denominator = requiredReserveRatio + currencyRatio + excessReserveRatio;
    if (!(requiredReserveRatio >= 0) || !(currencyRatio >= 0) || !(excessReserveRatio >= 0) || denominator <= 0) throw new RangeError("乘数参数超出范围");
    return (1 + currencyRatio) / denominator;
  }

  // models/market-models.mjs
  function termYield(expectedShortRates, liquidityPremium = 0) {
    if (!expectedShortRates.length) throw new RangeError("至少需要一期短期利率预期");
    return expectedShortRates.reduce((sum, value) => sum + value, 0) / expectedShortRates.length + liquidityPremium;
  }

  // models/macro-models.mjs
  function reserveMarketScenario({ initialReserves, purchase, demandIntercept = 8, demandSlope = 0.01, floor = 1, ceiling = 5 }) {
    if (initialReserves < 0 || purchase < 0 || demandSlope <= 0 || floor < 0 || ceiling < floor) throw new RangeError("准备金市场参数无效");
    const rate = (reserves) => Math.min(ceiling, Math.max(floor, demandIntercept - demandSlope * reserves));
    const sample = Array.from({ length: 17 }, (_, index) => {
      const reserves = index * 50;
      return { reserves, rate: rate(reserves) };
    });
    return { beforeReserves: initialReserves, afterReserves: initialReserves + purchase, beforeRate: rate(initialReserves), afterRate: rate(initialReserves + purchase), floor, ceiling, sample };
  }

  // labs/player.mjs
  var fixed = (x, digits = 2) => x.toLocaleString("zh-CN", { minimumFractionDigits: digits, maximumFractionDigits: digits });
  var q = (id) => document.getElementById(id);
  var math = (body) => '<math xmlns="http://www.w3.org/1998/Math/MathML" display="block">' + body + "</math>";
  var frac = (a, b) => "<mfrac><mrow>" + a + "</mrow><mrow>" + b + "</mrow></mfrac>";
  var price = (y, c, t) => bondPrice({ face: 1e3, couponRate: c / 100, yieldRate: y / 100, years: t });
  var steps = (count, fn) => Array.from({ length: count }, (_, i) => fn(i));
  var labDefinitions = {
    bond: {
      label: "第 4 章 · 理解利率",
      title: "同一张债券，今天值多少钱？",
      unit: "chapter4-bond-pricing",
      question: "面值 1,000 元、每年末付息并在到期时归还本金。先只提高市场收益率，观察现值如何变化。",
      fields: [["yield", "市场收益率", 0, 16, 0.25, 8, "%"], ["coupon", "年票息率", 0, 12, 0.5, 8, "%"], ["years", "剩余期限", 1, 20, 1, 3, " 年"]],
      rule: math("<mi>P</mi><mo>=</mo><munderover><mo>∑</mo><mrow><mi>t</mi><mo>=</mo><mn>1</mn></mrow><mi>n</mi></munderover>" + frac("<mi>C</mi>", "<msup><mrow><mo>(</mo><mn>1</mn><mo>+</mo><mi>y</mi><mo>)</mo></mrow><mi>t</mi></msup>") + "<mo>+</mo>" + frac("<mi>F</mi>", "<msup><mrow><mo>(</mo><mn>1</mn><mo>+</mo><mi>y</mi><mo>)</mo></mrow><mi>n</mi></msup>")) + "<p>C 是每年息票，F 是面值，y 是每期市场贴现率，n 是剩余期数。</p>",
      calc(v) {
        const { yield: y, coupon: c, years: t } = v;
        const p = price(y, c, t);
        const data = steps(65, (i) => [i / 4, price(i / 4, c, t)]);
        const hi = Math.ceil(Math.max(1100, data[0][1]) / 250) * 250;
        return { axes: [0, 16, 0, hi, "市场收益率（%）", "债券价格（元）"], lines: [{ name: "债券现值", data }, { name: "面值", data: [[0, 1e3], [16, 1e3]] }], point: [y, p], metrics: [["债券价格", fixed(p) + " 元"], ["年息票", fixed(c * 10, 0) + " 元"], ["相对面值", p > 1e3 + 5e-3 ? "溢价" : p < 1e3 - 5e-3 ? "折价" : "平价"]], interpret: "保持现金流不变，市场收益率越高，折现后的现值越低。票息率等于市场收益率时，价格回到面值。模型假定无违约、无提前赎回。" };
      }
    },
    curve: {
      label: "第 6 章 · 利率的风险结构与期限结构",
      title: "收益率曲线为什么倾斜？",
      unit: "chapter6-yield-curve",
      question: "给定未来五年的一年期短率路径，把预期成分和流动性溢价分别画出来。",
      fields: [["start", "当前一年期短率", 0, 10, 0.25, 3, "%"], ["end", "第 5 年预期短率", 0, 10, 0.25, 5, "%"], ["premium", "五年期溢价", 0, 3, 0.1, 1, " 个百分点"]],
      rule: math("<msub><mi>i</mi><mi>n</mi></msub><mo>≈</mo>" + frac("<munderover><mo>∑</mo><mrow><mi>t</mi><mo>=</mo><mn>1</mn></mrow><mi>n</mi></munderover><msubsup><mi>i</mi><mi>t</mi><mi>e</mi></msubsup>", "<mi>n</mi>") + "<mo>+</mo><msub><mi>l</mi><mi>n</mi></msub>") + "<p>按课内线性近似取短率的算术平均。实验将短率路径线性插值，并让期限溢价从一年期的零逐步增加。</p>",
      calc({ start, end, premium }) {
        const future = steps(5, (i) => start + (end - start) * i / 4);
        const avg = steps(5, (i) => [i + 1, termYield(future.slice(0, i + 1))]);
        const data = avg.map(([t, r]) => [t, r + premium * (t - 1) / 4]);
        return { axes: [1, 5, 0, Math.max(6, Math.ceil(Math.max(...data.map((x) => x[1]), start, end) + 0.5)), "到期期限（年）", "年收益率（%）"], lines: [{ name: "含期限溢价", data }, { name: "短率预期平均", data: avg }], point: data[4], metrics: [["五年期收益率", fixed(data[4][1]) + "%"], ["五年短率均值", fixed(avg[4][1]) + "%"], ["期限溢价", fixed(premium, 1) + " 个百分点"]], interpret: "比较两条曲线在同一期限的高度差。即使未来短率不变，正的期限溢价也能让收益率曲线向上倾斜；曲线形状本身无法唯一确定短率预期。" };
      }
    },
    money: {
      label: "第 14 章 · 货币供给过程",
      title: "同样的基础货币，能支撑多少存款？",
      unit: "chapter14-money-supply",
      question: "基础货币固定为 100 亿元。分别改变银行的留存比例和居民的现金偏好，检查现金、准备金与存款的对应关系。",
      fields: [["rr", "法定准备金／存款", 5, 30, 1, 10, "%"], ["er", "超额准备金／存款", 0, 20, 1, 5, "%"], ["cr", "通货／存款", 0, 60, 1, 20, "%"]],
      rule: math("<mi>m</mi><mo>=</mo>" + frac("<mn>1</mn><mo>+</mo><mi>c</mi>", "<mi>r</mi><mo>+</mo><mi>e</mi><mo>+</mo><mi>c</mi>") + '<mo>,</mo><mspace width=".4em"/><mi>M</mi><mo>=</mo><mi>m</mi><mi>B</mi>') + "<p>B＝通货＋准备金，M＝通货＋可开支票存款。c、r、e 的分母都是存款。</p>",
      calc({ rr, er, cr }) {
        const r = rr / 100, e = er / 100, c = cr / 100;
        const supply = (k) => 100 * moneyMultiplier({ requiredReserveRatio: r, excessReserveRatio: e, currencyRatio: k / 100 });
        const data = steps(61, (i) => [i, supply(i)]);
        const deposits = 100 / (r + e + c);
        return { axes: [0, 60, 0, Math.ceil(data[0][1] / 200) * 200, "通货／存款（%）", "货币供给（亿元）"], lines: [{ name: "货币供给", data }, { name: "基础货币", data: [[0, 100], [60, 100]] }], point: [cr, supply(cr)], metrics: [["货币供给", fixed(supply(cr)) + " 亿"], ["存款", fixed(deposits) + " 亿"], ["货币乘数", fixed(supply(cr) / 100) + " 倍"]], interpret: "当前通货 " + fixed(c * deposits) + " 亿元，银行准备金 " + fixed((r + e) * deposits) + " 亿元，两项合计 100 亿元。模型固定三个比率，用于解释总量之间的关系。" };
      }
    },
    reserves: {
      label: "第 15 章 · 货币政策工具",
      title: "央行买入证券，隔夜利率会降多少？",
      unit: "chapter15-policy-tools",
      question: "央行用新准备金购买证券，对比操作前后的均衡利率。试着让市场处于走廊中段或利率下限附近。",
      fields: [["initial", "初始非借入准备金", 100, 750, 10, 400, " 亿"], ["buy", "央行买入规模", 0, 200, 10, 100, " 亿"], ["floor", "走廊下限", 0, 3, 0.25, 1, "%"]],
      rule: math("<mi>i</mi><mo>=</mo><mi>min</mi><mo>(</mo><mn>5</mn><mo>,</mo><mi>max</mi><mo>(</mo><msub><mi>i</mi><mi>L</mi></msub><mo>,</mo><mn>8</mn><mo>−</mo><mn>0.01</mn><mi>R</mi><mo>)</mo><mo>)</mo>") + "<p>R 为非借入准备金（亿元），利率以百分数表示。假定贴现窗口以 5% 充分供给准备金，准备金付息构成下限。</p>",
      calc({ initial: initial2, buy, floor }) {
        const s = reserveMarketScenario({ initialReserves: initial2, purchase: buy, floor });
        const rate = (x) => Math.min(5, Math.max(floor, 8 - 0.01 * x));
        const data = steps(101, (i) => [i * 10, rate(i * 10)]);
        return { axes: [0, 1e3, 0, 6, "非借入准备金（亿元）", "均衡隔夜利率（%）"], lines: [{ name: "给定供给量下的均衡利率", data }, { name: "利率下限", data: [[0, floor], [1e3, floor]] }], point: [s.afterReserves, s.afterRate], prior: [s.beforeReserves, s.beforeRate], metrics: [["买入前", fixed(s.beforeRate) + "%"], ["买入后", fixed(s.afterRate) + "%"], ["利率变化", fixed((s.afterRate - s.beforeRate) * 100, 0) + " 基点"]], interpret: "空心点代表买入前，实心点代表买入后。走廊中段增加 100 亿元准备金会使利率降低 1 个百分点，遇到边界时实际降幅会缩小。所有参数均为教学假设。" };
      }
    }
  };
  var esc = (x) => String(x).replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]);
  function chart({ axes, lines, point, prior }, title) {
    const [xmin, xmax, ymin, ymax, xlab, ylab] = axes;
    const width = 560, height = 310, l = 56, r = 19, t = 32, b = 55, plotW = width - l - r, plotH = height - t - b;
    const X = (x) => l + (x - xmin) / (xmax - xmin) * plotW, Y = (y) => height - b - (y - ymin) / (ymax - ymin) * plotH;
    const line = (x1, y1, x2, y2, color) => '<line x1="' + x1 + '" x2="' + x2 + '" y1="' + y1 + '" y2="' + y2 + '" stroke="' + color + '"/>';
    const label = (x, y, v, align = "middle") => '<text x="' + x + '" y="' + y + '" text-anchor="' + align + '" fill="#405b51" font-size="15">' + esc(v) + "</text>";
    const number = (n) => Number.isInteger(n) ? String(n) : String(+n.toFixed(2));
    let content = label(l, t - 11, ylab, "start") + label(width - r, height - 6, xlab, "end");
    for (let i = 0; i <= 4; i++) {
      const x = xmin + (xmax - xmin) * i / 4, y = ymin + (ymax - ymin) * i / 4;
      content += line(l, Y(y), width - r, Y(y), "#dce6dd") + label(l - 7, Y(y) + 5, number(y), "end") + label(X(x), height - b + 23, number(x));
    }
    content += line(l, t, l, height - b, "#aebfb5");
    for (const i of [1, 0]) {
      const coords = lines[i].data.map(([x, y]) => X(x).toFixed(2) + "," + Y(y).toFixed(2)).join(" ");
      content += '<polyline points="' + coords + '" fill="none" stroke="' + (i ? "#2164a3" : "#156653") + '" stroke-width="' + (i ? 2 : 3.4) + '" ' + (i ? 'stroke-dasharray="6 4"' : "") + "/>";
    }
    const dot = (p, fill, rad) => '<circle cx="' + X(p[0]) + '" cy="' + Y(p[1]) + '" r="' + rad + '" fill="' + fill + '" stroke="#163f34" stroke-width="2"/>';
    if (prior) content += dot(prior, "white", 7);
    content += dot(point, "#156653", 4.8);
    return '<svg viewBox="0 0 ' + width + " " + height + '" role="img" aria-label="' + esc(title + "，当前坐标 " + fixed(point[0]) + "，" + fixed(point[1])) + '">' + content + "</svg>";
  }
  var values = /* @__PURE__ */ new Map();
  var active;
  function renderResult() {
    const lab = labDefinitions[active], v = values.get(active), result = lab.calc(v);
    q("plot").innerHTML = chart(result, lab.title);
    q("legend").innerHTML = result.lines.map((line, i) => '<span><i class="key ' + (i ? "dashed" : "") + '"></i>' + esc(line.name) + "</span>").join("");
    q("metrics").innerHTML = result.metrics.map(([k, value]) => "<div><small>" + esc(k) + "</small><strong>" + esc(value) + "</strong></div>").join("");
    q("interpret").textContent = result.interpret;
    lab.fields.forEach(([key, , , , , , unit]) => {
      q("out-" + key).value = v[key] + unit;
    });
  }
  function initial(lab) {
    return Object.fromEntries(lab.fields.map(([key, , , , , value]) => [key, value]));
  }
  function render() {
    const key = location.hash.slice(1);
    active = Object.hasOwn(labDefinitions, key) ? key : "bond";
    const lab = labDefinitions[active];
    if (!values.has(active)) values.set(active, initial(lab));
    document.querySelectorAll(".switch a").forEach((a) => {
      if (a.hash === "#" + active) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    });
    q("chapter").textContent = lab.label;
    q("experiment").textContent = lab.title;
    q("question").textContent = lab.question;
    q("rule").innerHTML = lab.rule;
    q("reading").href = "../dist/index.html#/review/" + lab.unit;
    q("controls").innerHTML = lab.fields.map(([key2, name, min, max, step]) => '<label class="control" for="field-' + key2 + '"><span>' + name + '</span><output id="out-' + key2 + '" for="field-' + key2 + '"></output><input id="field-' + key2 + '" data-field="' + key2 + '" type="range" min="' + min + '" max="' + max + '" step="' + step + '" value="' + values.get(active)[key2] + '"></label>').join("");
    renderResult();
  }
  q("controls").addEventListener("input", (event) => {
    const input = event.target;
    if (!input.matches("[data-field]")) return;
    values.get(active)[input.dataset.field] = Number(input.value);
    renderResult();
  });
  q("reset").addEventListener("click", () => {
    values.set(active, initial(labDefinitions[active]));
    render();
  });
  window.addEventListener("hashchange", render);
  render();
})();
