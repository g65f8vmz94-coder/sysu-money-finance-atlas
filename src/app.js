import unitData from '../data/units.json';
import mapData from '../data/book-map.json';
import {stateAt} from '../models/finance-models.mjs';
import {bondPrice, chapter4RateShockScenario, chapter4Scenario, exactFisher} from '../models/bond-model.mjs';
import {chapter14Scenario, simpleDepositExpansion} from '../models/money-supply-model.mjs';
import {bondMarketShift, gordonPrice, linearBondEquilibrium, moneyMeasures, onePeriodStockPrice, yieldCurveDecomposition} from '../models/market-models.mjs';
import {bankLiquidityAfterOutflow, borrowerProjectChoice, capitalAdequacy, durationNetWorthChange, quantityEquation, reserveMarketScenario, transmissionShock} from '../models/macro-models.mjs';

import {readingLab, labScenarios, labCase} from '../models/reading-labs.mjs';
import {practiceRecord, recordPractice, recordAnswerView, readLesson, recordStep, lastUnit, visitUnit} from '../models/learning-record.mjs';
import {readerUrl, textbookId, attachMaterial} from '../models/course-materials.mjs';

const main = document.querySelector('#main');
let content;
let units = [];
let bookMap = {chapters:[],materials:[]};
let lessonState = {};
const esc = value => String(value).replace(/[&<>"']/g, ch => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[ch]));
const route = () => location.hash.slice(1).split('?')[0].split('/').filter(Boolean);
const params = () => new URLSearchParams(location.hash.split('?')[1]);
const currentChapter = () => bookMap.chapters.find(ch => ch.no === Number(content.chapter.match(/\d+/)[0]));
const getMaterial = id => bookMap.materials.find(m => m.id === id);

function materialLink(material, pageNumber, label) {
  if (!material) return '';
  const href = readerUrl(material,pageNumber);
  if (href) return `<a class="source-link" href="${esc(href)}" target="_blank" rel="noopener">${esc(label)}<span class="sr-only">（新标签页）</span></a>`;
  return `<button type="button" class="source-link" data-pick-source="${esc(material.id)}" data-source-page="${pageNumber}" data-source-label="${esc(label)}">${esc(label)} · 选取原件</button>`;
}

function sourceLinks(unit, practice = false) {
  const chapter = currentChapter();
  const source = practice ? unit.practice.source : '';
  const printPage = Number(/(?:教材第|印刷页\s*|印刷第)\s*(\d+)/.exec(source)?.[1] || chapter.pages.split('—')[0]);
  const slidePage = Number(/(?:课件(?:\s*CH\d+)?|CH\d+)\s*第\s*(\d+)/i.exec(source)?.[1] || 1);
  const slide = bookMap.materials.find(m => m.chapter === chapter.no);
  return `<div class="source-links">${materialLink(getMaterial(textbookId),printPage+12,'教材第 '+printPage+' 页')}${slide ? materialLink(slide,slidePage,slidePage>1?'课件第 '+slidePage+' 页':'本章课件'):''}<a href="#/materials?chapter=${chapter.no}">查本章资料</a></div>`;
}
const page = (html, cls = '') => `<div class="page ${cls}">${html}</div>`;
const link = (href, text, cls = 'primary') => `<a class="${cls}" href="#/${href}">${text}</a>`;
function manuscriptBanner(unit) {
  if (unit.manuscript?.status !== 'reviewed') return '<p class="muted">本单元的补充讲解尚待校核。</p>';
  const date = unit.manuscript.reviewedOn;
  return `<details class="compact-reference"><summary>讲稿校核记录</summary><p>本单元已依教材校核${date ? '，日期为 '+esc(date) : ''}。</p></details>`;
}

function compactRanges(numbers) {
  if (!numbers.length) return '无';
  const ranges = [];
  let start = numbers[0];
  let end = numbers[0];
  for (const number of numbers.slice(1)) {
    if (number === end + 1) end = number;
    else {
      ranges.push(start === end ? String(start) : `${start}—${end}`);
      start = number;
      end = number;
    }
  }
  ranges.push(start === end ? String(start) : `${start}—${end}`);
  return ranges.join('、');
}

const aliases = {'chapter1-why-study-money':'chapter1-why-finance','chapter6-risk-term-structure':'chapter6-yield-curve'};

function selectUnit() {
  const raw = route()[1] || lastUnit() || 'financial-intermediation';
  content = units.find(unit => unit.id === (aliases[raw] || raw));
  if (!content) return false;
  visitUnit(content.id);
  if (route()[0] === 'lesson') {
    const saved = readLesson(content.id);
    const requested = params().get('step');
    let step = requested === null ? (saved.step ?? 0) : Number(requested)-1;
    if (!Number.isInteger(step)) step = 0;
    step = Math.min(content.steps.length-1,Math.max(0,step));
    if (lessonState.unitId !== content.id || lessonState.step !== step) {
      const choice = saved.choices?.[step]?.last || null;
      lessonState = {unitId:content.id, step, choice, revealed:Boolean(choice), feedback:choice ? feedbackFor(step,choice) : null};
    }
  }
  return true;
}

function feedbackFor(step,choice) {
  const correct = content.steps[step].prediction.correct === choice;
  return {correct,text:predictionFeedback(correct)};
}

function updateNav(kind) {
  const id = units.find(u => u.id === lastUnit())?.id || 'financial-intermediation';
  window.MoneyCourseUI.unitNav(kind,id);
  document.querySelectorAll('.site-nav a[href^="#/"]').forEach(a=>{
    const name = a.getAttribute('href').split('/')[1];
    if (['lesson','review','practice'].includes(name)) a.href = '#/'+name+'/'+id;
    if (name === kind) a.setAttribute('aria-current','page');
    else a.removeAttribute('aria-current');
  });
  const footer = document.querySelector('#library-home');
  footer.href = '#/contents';
  footer.textContent = '返回课程目录';
}

function renderHome() {
  main.innerHTML = window.MoneyCourseUI.home({units, bookMap, lastId: lastUnit(), priceBond: bondPrice});
}

function renderContents() {
  const groups = bookMap.chapters.map(ch => {
    const chapterUnits = units.filter(u => Number(u.chapter.match(/\d+/)[0]) === ch.no);
    return `<section class="band" id="chapter-${ch.no}" tabindex="-1"><div class="band-heading"><div><p class="eyebrow">${esc(ch.part)} · 印刷第 ${ch.pages} 页</p><h2>第 ${ch.no} 章　${esc(ch.title)}</h2></div></div>
      <div class="unit-grid">${chapterUnits.map(u=>`<article class="unit-card"><h3>${esc(u.title)}</h3><p>${esc(u.subtitle)}</p><p class="muted">${esc(u.sourceShort)}</p><div class="unit-actions">${['理解','复习','练习'].map((label,i)=>link(['lesson','review','practice'][i]+'/'+u.id,label,'ghost')).join('')}</div></article>`).join('')}</div>
      <div class="source-links">${link('review/'+chapterUnits[0].id+'?section=s1','逐节阅读（'+ch.readings.length+' 项）','source-link')}${link('materials?chapter='+ch.no,'本章资料','source-link')}</div></section>`;
  }).join('');
  main.innerHTML = page(`<p class="eyebrow">课程目录</p><h1>货币金融学</h1><p class="lede">米什金第 12 版，25 章、29 个互动单元。选一章可以读讲解、做预测，也可直接打开题目和答案。</p>
    <label class="jump-control">跳到章节<select data-jump="chapter"><option value="">选择一章</option>${bookMap.chapters.map(ch=>`<option value="${ch.no}">第 ${ch.no} 章　${esc(ch.title)}</option>`).join('')}</select></label>${groups}`);
}

function questionsByChapter(material) {
  return (material.sameQuestionsAs ? getMaterial(material.sameQuestionsAs) : material)?.chapterQuestions || [];
}

function materialRow(material, chapter) {
  const coverage = questionsByChapter(material);
  const relevant = chapter ? coverage.filter(entry => entry.chapter === chapter.no) : coverage;
  const pageNumber = chapter && material.id === textbookId ? chapter.readings[0].pdfPage : chapter && relevant.length ? relevant[0].page : 1;
  const action = coverage.length ? (pageNumber > 1 ? '从第 '+pageNumber+' 页读原题' : '打开原题') : pageNumber > 1 ? '打开本章' : '打开资料';
  const paired = getMaterial(material.relatedSource);
  const chapterLinks = relevant.map(entry => {
    const mappedChapter = bookMap.chapters.find(item => item.no === entry.chapter);
    const unit = units.find(item => Number(item.chapter.match(/\d+/)[0]) === entry.chapter);
    return `<div><dt>${link('review/'+unit.id+'?section=s1','第 '+entry.chapter+' 章 · '+esc(mappedChapter.title),'source-link')}</dt><dd>${esc(entry.questions)}</dd></div>`;
  }).join('');
  const openCoverage = chapter || params().get('source') === material.id;
  return `<li id="material-${esc(material.id)}" tabindex="-1"><div><strong>${esc(material.title)}</strong><small>${material.pages ? material.pages+' 页 · PDF' : 'Markdown 笔记'}${material.note ? ' · '+esc(material.note) : ''}</small></div>${materialLink(material,pageNumber,action)}
    ${chapterLinks ? `<details class="resource-coverage" ${openCoverage ? 'open' : ''}><summary>${chapter ? '本章对应题号' : '第 '+compactRanges(coverage.map(entry=>entry.chapter))+' 章对应题号'}</summary><dl>${chapterLinks}</dl></details>` : ''}
    ${paired ? link('materials?source='+encodeURIComponent(paired.id),'对应资料 · '+esc(paired.title),'source-link paired-material') : ''}</li>`;
}

function renderMaterials() {
  const no = Number(params().get('chapter')), ch = bookMap.chapters.find(c=>c.no===no);
  const visible = bookMap.materials.filter(material => {
    if (!ch) return true;
    const coverage = questionsByChapter(material);
    return coverage.length ? coverage.some(entry=>entry.chapter===no) : !material.chapter || material.chapter===no;
  });
  const groups = ['作业与复习重点','教材','教师课件','题库与学习笔记'];
  main.innerHTML = page(`<p class="eyebrow">教材与资料</p><h1>${ch?'第 '+no+' 章资料':'课程资料'}</h1><p class="lede">米什金《货币金融学》第 12 版。这里列出教材、课件和题目出处。选取自己电脑上的对应原件后，即可在当前标签页学习期间按页查阅。文件由浏览器在本机读取。</p>
    ${ch?link('materials','查看全书资料','ghost'):''}
    ${groups.map(group=>{const items=visible.filter(m=>m.group===group);
      return `<section class="band"><h2>${group}</h2>${items.length?`<ul class="resource-list">${items.map(material=>materialRow(material,ch)).join('')}</ul>`:'<p class="muted">目前收集到的本班课件未含本章，可从教材阅读。</p>'}</section>`;
    }).join('')}`);
}

function routeVisual() {
  return `<div class="flow-visual">
    <div class="flow-line"><div class="flow-box"><strong>居民 / 储蓄者</strong><span>有闲置资金</span></div><div class="flow-arrow" aria-hidden="true">→</div><div class="flow-box"><strong>金融市场</strong><span>直接购买证券</span></div></div>
    <div class="flow-line"><div class="flow-box"><strong>居民 / 储蓄者</strong><span>持有中介负债</span></div><div class="flow-arrow" aria-hidden="true">→</div><div class="flow-box"><strong>银行</strong><span>发行存款、发放贷款</span></div></div>
    <div class="flow-line"><div class="flow-box"><strong>银行</strong><span>贷款是银行资产</span></div><div class="flow-arrow" aria-hidden="true">→</div><div class="flow-box"><strong>企业 / 借款者</strong><span>取得资金、承担贷款</span></div></div>
  </div><p class="chart-footnote">同一个“资金转移”动作，合约对象不同：直接融资直接连到企业；间接融资先经过银行的资产与负债转换。</p>`;
}

function ledger(name, role, rows) {
  return `<section class="ledger"><div class="ledger-head"><strong>${name}</strong><span>${role}</span></div><table class="ledger-table"><tbody>${rows.map(([label, value]) => `<tr><th>${label}</th><td class="${value === '—' ? 'empty' : 'positive'}">${value}</td></tr>`).join('')}</tbody></table></section>`;
}

function balanceVisual(step, revealed) {
  if (!revealed) return `<div class="route-note"><strong>先停在预测：</strong><br>图上会出现三张简化资产负债表。先选一个判断，再揭示账户变化。</div>`;
  const state = stateAt(step);
  const title = step === 1 ? '存入 100 元后的状态' : '发放 80 元贷款后的状态';
  const firmRows = step === 1 ? [['现金', '—'], ['贷款负债', '—']] : [['现金资产', '80'], ['贷款负债', '80']];
  return `<p class="diagram-label">${title}</p><div class="balance-grid">
    ${ledger('居民', '资产', [['现金', state.resident.cash], ['银行存款', state.resident.deposit]])}
    ${ledger('银行', '资产 / 负债', [['现金 / 准备金资产', state.bank.cash], ['贷款资产', state.bank.loans], ['存款负债', state.bank.deposits]])}
    ${ledger('企业', '资产 / 负债', firmRows)}
  </div><p class="chart-footnote">检查：居民资产总额保持 100；银行贷款资产与企业贷款负债相等。银行资本、准备金监管和利息不在本模型内。</p>`;
}

function serviceVisual() {
  return `<div class="service-list">
    <div class="service-item"><strong>降低交易成本</strong><span>专业化筛选、合同和监督，分摊固定成本。</span></div>
    <div class="service-item"><strong>提供流动性</strong><span>储蓄者可持有更容易变现的负债，借款者获得更长期资金。</span></div>
    <div class="service-item"><strong>风险分担与多样化</strong><span>把许多贷款放入组合，降低部分非系统性风险。</span></div>
    <div class="service-item"><strong>缓解信息不对称</strong><span>交易前筛选逆向选择，交易后监督道德风险。</span></div>
  </div><p class="chart-footnote">图表服务于本步判断：中介不是凭空创造财富，而是改变合约的风险、期限、面额与流动性。</p>`;
}

function bondVisual(item, revealed) {
  if (!revealed) return `<div class="route-note"><strong>先完成预测：</strong><br>提交判断后再揭示现金流、卖价或回报率，避免先看结果倒推。</div>`;
  const s = chapter4Scenario();
  const money = value => value.toFixed(2);
  if (item.chart === 'bond-cashflows') return `<div class="service-list"><div class="service-item"><strong>第 1 年</strong><span>息票 80.00 元</span></div><div class="service-item"><strong>第 2 年</strong><span>息票 80.00 元</span></div><div class="service-item"><strong>第 3 年</strong><span>息票 80.00 元 + 本金 1000.00 元</span></div></div><p class="chart-footnote">每笔现金流距离估值时点越远，贴现次数越多。</p>`;
  if (item.chart === 'bond-sale-price') return `<div class="formula">${item.equations}<strong>除息卖价 ${money(s.salePrice)} 元</strong></div><div class="service-list"><div class="service-item"><strong>不重复计入</strong><span>第一年 80 元息票已经收到，不进入除息卖价。</span></div><div class="service-item"><strong>价格判断</strong><span>息票率 8% 低于市场收益率 10%，所以卖价低于面值。</span></div></div>`;
  if (item.chart === 'bond-return') return `<div class="balance-grid">${ledger('现金收益', '一年持有期', [['息票', money(s.coupon)], ['资本利得', money(s.capitalGain)], ['总收益', money(s.coupon + s.capitalGain)]])}${ledger('回报率', '以买价为分母', [['购买价', money(s.purchasePrice)], ['回报率', `${(s.returnRate * 100).toFixed(2)}%`]])}</div><p class="chart-footnote">回报率不是“息票÷面值”，也不是一年后的市场到期收益率。</p>`;
  if (item.chart === 'bond-rate-risk') { const shock = chapter4RateShockScenario(); return `<div class="balance-grid">${ledger('1 年期', '持有 1 年后到期', [['卖出 / 兑付价', money(shock.shortSalePrice)], ['资本利得率', '0.00%'], ['持有期回报', `${(shock.shortReturnRate * 100).toFixed(2)}%`]])}${ledger('10 年期', '持有 1 年后余 9 年', [['卖出价', money(shock.longSalePrice)], ['资本利得率', `${(shock.longCapitalGainRate * 100).toFixed(2)}%`], ['持有期回报', `${(shock.longReturnRate * 100).toFixed(2)}%`]])}</div><p class="chart-footnote">同样收到 100 元息票，长期债券因剩余现金流更远，在升息时承受更大的价格下跌。</p>`; }
  const nominal = exactFisher({realRate: .02, expectedInflation: .06});
  return `<div class="service-list"><div class="service-item"><strong>近似费雪式</strong><span>i ≈ r + πᵉ = 2% + 6% = 8%</span></div><div class="service-item"><strong>精确费雪式</strong><span>i = 1.02 × 1.06 − 1 = ${(nominal * 100).toFixed(2)}%</span></div><div class="service-item"><strong>口径</strong><span>实际利率衡量预期购买力回报。</span></div></div>`;
}

function moneySupplyVisual(item, revealed) {
  if (!revealed) return `<div class="route-note"><strong>先完成预测：</strong><br>提交后再展开基础货币构成、存款扩张或一般乘数计算。</div>`;
  if (item.chart === 'money-base') return `<div class="balance-grid">${ledger('提现前后变化', '基础货币内部转换', [['流通中现金 C', '+500'], ['银行准备金 R', '−500'], ['基础货币 MB=C+R', '0']])}</div><p class="chart-footnote">总量不变不等于银行流动性不变：银行准备金确实减少 500。</p>`;
  if (item.chart === 'deposit-chain') { const s = simpleDepositExpansion({initialDeposit:500000,requiredReserveRatio:.10}); return `<div class="service-list"><div class="service-item"><strong>存款乘数</strong><span>1 / 10% = ${s.multiplier.toFixed(0)}</span></div><div class="service-item"><strong>存款总额上限</strong><span>50 万 × 10 = ${(s.deposits/10000).toFixed(0)} 万元</span></div><div class="service-item"><strong>派生贷款 / 存款</strong><span>${(s.loans/10000).toFixed(0)} 万元</span></div></div>`; }
  if (item.chart === 'money-multiplier') { const s=chapter14Scenario(); return `<div class="formula">c = 3000 / 8000 = ${s.currencyRatio.toFixed(3)}<br>e = 120 / 8000 = ${s.excessReserveRatio.toFixed(3)}<br>${item.equations}<strong>货币乘数 ${s.multiplier.toFixed(2)}</strong></div>`; }
  return `<div class="flow-visual"><div class="flow-line"><div class="flow-box"><strong>公众更愿持现</strong><span>c ↑</span></div><div class="flow-arrow">→</div><div class="flow-box"><strong>货币乘数</strong><span>下降</span></div></div><div class="flow-line"><div class="flow-box"><strong>银行更愿持准备金</strong><span>e ↑</span></div><div class="flow-arrow">→</div><div class="flow-box"><strong>货币供给</strong><span>在 MB 不变时下降</span></div></div></div>`;
}

function marketPriorityVisual(item, revealed) {
  if (!revealed) return `<div class="route-note"><strong>先完成预测：</strong><br>提交后再揭示集合口径、供求方向或可复算数值。图不会先替你给答案。</div>`;
  if (content.id === 'chapter3-money') {
    if (item.chart === 'money-functions') return `<div class="service-list"><div class="service-item"><strong>货架标价 / 汇总存货</strong><span>价值尺度、记账单位</span></div><div class="service-item"><strong>顾客付款 / 偿还债务</strong><span>交易媒介</span></div><div class="service-item"><strong>把购买力留到以后</strong><span>价值储藏</span></div></div><p class="chart-footnote">先看题目正在描述的动作；同一场景可以先标价、后支付，但本步只判断“存货价值 10 万元”。</p>`;
    if (item.chart === 'money-aggregates') { const s=moneyMeasures({cash:300,demandDeposits:700,nearMoney:1500}); return `<div class="nesting"><div class="nest-layer m2"><strong>M2 = ${s.M2}</strong><span>含准货币 1500</span><div class="nest-layer m1"><strong>M1 = ${s.M1}</strong><span>含活期存款 700</span><div class="nest-layer m0"><strong>M0 = ${s.M0}</strong><span>现金 300</span></div></div></div></div><p class="chart-footnote">三层是包含关系，不是三个互斥账户；具体统计组成以本班课件和题设为准。</p>`; }
    return `<div class="rank-list"><div><b>1</b><strong>活期存款</strong><span>可直接转账或支付</span></div><div><b>2</b><strong>储蓄 / 定期存款</strong><span>转换受手续或期限影响</span></div><div><b>3</b><strong>债券</strong><span>变现还受价格风险影响</span></div></div><p class="chart-footnote">这是课件给定四项的比较；若选项改变，需按“快、成本低、价格稳定”重新判断。</p>`;
  }
  if (content.id === 'chapter5-interest-behavior') {
    if (item.chart === 'bond-initial-equilibrium') {
      const s = linearBondEquilibrium({demandIntercept:1000,supplyIntercept:700});
      return `<div class="formula">P = 950：Qˢ − Qᵈ = 500 − 100 = 400<br>Q* = (1000 − 700) / (2 × 0.5) = ${s.quantity.toFixed(0)}<br>P* = ${(s.price).toFixed(0)}，i* = <strong>${(s.yieldRate * 100).toFixed(2)}%</strong></div><p class="chart-footnote">课件给出离散点；页面用通过这些点的线性方程复算交点。超额供给使价格向 850 回落。</p>`;
    }
    if (item.chart === 'bond-fisher-shift') {
      const s = bondMarketShift('expectedInflationUp');
      return `<div class="flow-visual"><div class="flow-line"><div class="flow-box"><strong>债券需求 ${s.demand === 'left' ? '←' : '→'}</strong><span>固定名义支付的预期实际回报下降</span></div><div class="flow-arrow">+</div><div class="flow-box"><strong>债券供给 ${s.supply === 'right' ? '→' : '←'}</strong><span>预期实际借款成本下降</span></div></div></div><div class="causal-chain"><span class="down">债券价格 ↓</span><i>→</i><span class="up">名义利率 ↑</span></div><p class="chart-footnote">两条曲线共同压低价格；这是预期通胀的费雪效应。</p>`;
    }
    if (item.chart === 'money-demand') return `<div class="causal-chain"><span>名义货币 M 固定</span><i>+</i><span>当前物价 P ↑</span><i>→</i><span class="down">实际余额 M/P ↓</span><i>→</i><span class="up">货币需求与利率 ↑</span></div><p class="chart-footnote">这是当前物价通过交易所需名义货币起作用，不等于预期通胀通过债券回报起作用。</p>`;
    return `<div class="service-list"><div class="service-item"><strong>短期：流动性效应</strong><span>货币供给增加，利率先下降。</span></div><div class="service-item"><strong>随后：收入与价格水平效应</strong><span>名义货币需求增加，利率回升。</span></div><div class="service-item"><strong>费雪渠道：预期通胀效应</strong><span>预期通胀提高名义利率；不把它写成货币需求必然右移。</span></div><div class="service-item"><strong>本题终态</strong><span>后三种效应合计更大，利率最终高于初始水平。</span></div></div><p class="chart-footnote">按时间顺序读路径：先降、后升、最终越过初始利率。</p>`;
  }
  if (content.id === 'chapter6-yield-curve') {
    if (item.chart === 'risk-premium') return `<div class="spread-visual"><div><strong>Baa</strong><span>较低违约风险</span><b>较低风险溢价</b></div><div class="spread-gap">利差</div><div><strong>C</strong><span>较高违约风险</span><b>较高风险溢价</b></div></div><p class="chart-footnote">比较前固定期限；利差来自信用风险差异，而不是期限差异。</p>`;
    if (item.chart === 'risk-guarantee') return `<div class="flow-visual"><div class="flow-line"><div class="flow-box"><strong>企业债违约风险 ↓</strong><span>需求右移、价格上升、利率下降</span></div><div class="flow-arrow">↔</div><div class="flow-box"><strong>国债相对吸引力 ↓</strong><span>需求左移、价格下降、利率上升</span></div></div></div><div class="causal-chain"><span>企业债利率 ↓</span><i>+</i><span>国债利率 ↑</span><i>→</i><span class="down">利差收窄</span></div><p class="chart-footnote">课件只确定方向；没有额外数量信息时，不虚构利率变动幅度。</p>`;
    const curve = yieldCurveDecomposition([.02,.03,.04,.06,.07],[.02,.03,.05,.06,.08]);
    if (item.chart === 'expected-curve') return `<div class="service-list">${curve.expectedAverages.map((value,index) => `<div class="service-item"><strong>${index + 1} 年期</strong><span>预期平均 ${(value * 100).toFixed(2)}%</span></div>`).join('')}</div><p class="chart-footnote">课堂近似逐期平均未来 1 年期利率；5 年期为 (2+3+4+6+7)/5=4.40%。</p>`;
    return `<div class="service-list">${curve.liquidityPremiums.map((value,index) => `<div class="service-item"><strong>${index + 1} 年期</strong><span>观测利率 − 预期平均 = ${(value * 100).toFixed(2)}%</span></div>`).join('')}</div><p class="chart-footnote">第 33 页原题答案：0%、0.50%、2.00%、2.25%、3.60%。向上倾斜不能只归因于预期。</p>`;
  }
  if (content.id === 'chapter7-stock-expectations') {
    if (item.chart === 'stock-one-period') { const p=onePeriodStockPrice({dividend:1,salePrice:20,requiredReturn:.15}); return `<div class="cashflow-line"><div><span>今天</span><strong>P₀ = ${p.toFixed(2)}</strong></div><i>× 1.15</i><div><span>一年后</span><strong>D₁ 1 + P₁ 20</strong></div></div><div class="formula">${item.equations}<strong>现价 ${p.toFixed(2)} 元</strong></div><p class="chart-footnote">股利和出售价格都在一年后收到，因此一起贴现一次。</p>`; }
    if (item.chart === 'gordon') { const p=gordonPrice({lastDividend:3,growth:.07,requiredReturn:.18}); return `<div class="formula">${item.equations}<strong>现价 ${p.toFixed(2)} 元</strong></div><div class="boundary-chip"><strong>使用边界</strong><span>k = 18% &gt; g = 7%</span></div><p class="chart-footnote">分子必须是下一期股利 D₁；若 k≤g 或增长不稳定，不能直接套用。</p>`; }
    return `<div class="causal-chain"><span>市场原有预期</span><i>对比</i><span>公告真实内容</span><i>→</i><span class="up">只有意外部分带来新增反应</span></div><p class="chart-footnote">“消息听起来好”不等于价格必涨，关键是它是否好于公告前已经进入价格的预期。</p>`;
  }
  return conceptVisual(item);
}

function conceptVisual(item) {
  if (item.visual?.nodes?.length) {
    const formula = item.visual.formula ? `<div class="formula">${esc(item.visual.formula)}</div>` : '';
    return `${formula}<div class="decision-chain">${item.visual.nodes.map((node,index) => `<span>${esc(node)}</span>${index < item.visual.nodes.length - 1 ? '<i aria-hidden="true">→</i>' : ''}`).join('')}</div><p class="chart-footnote">${esc(item.focus)}</p>`;
  }
  const maps = {
    claims: [['储蓄者', '最终索取权'], ['企业', '直接融资']],
    underwriter: [['投资者', '持有普通股'], ['发行企业', '所有者权益']],
    'bank-claims': [['储户', '存款债权'], ['银行', '贷款债权'], ['企业', '贷款负债']],
    primary: [['投资者', '购买新证券'], ['发行人', '得到新资金']],
    secondary: [['乙', '购买已发行证券'], ['甲', '得到转售价款']],
    'liquidity-link': [['二级市场', '容易转售'], ['投资者', '更愿意持有'], ['一级发行', '条件可能改善']],
    term: [['原始期限 < 1 年', '货币市场债务工具'], ['长期债务 / 股权', '资本市场工具']],
    issuers: [['财政部', '国库券'], ['商业银行', '存单 / 联邦基金'], ['大型企业', '商业票据']],
    'equity-market': [['股票', '所有权与剩余索取权'], ['资本市场', '无到期日 ≠ 短期']],
    doubt: [['难以核实的坏消息', '资产质量担忧'], ['存款人', '担心他人先提款']],
    'fire-sale': [['大量提款', '现金压力'], ['银行', '折价出售资产'], ['担忧', '反馈加深']],
    insurance: [['符合条件的保险', '储户保障'], ['抢先提款激励', '下降'], ['火售概率', '下降']]
  };
  const nodes = maps[item.chart] || [[item.title, item.focus]];
  return `<div class="flow-visual">${nodes.map((node, index) => `<div class="flow-line"><div class="flow-box"><strong>${esc(node[0])}</strong><span>${esc(node[1])}</span></div>${index < nodes.length - 1 ? '<div class="flow-arrow" aria-hidden="true">→</div>' : ''}</div>`).join('')}</div><p class="chart-footnote">${esc(item.focus)}</p>`;
}

function priorityModelVisual(item, revealed) {
  if (!revealed) return `<div class="route-note"><strong>先完成预测：</strong><br>提交后才显示账表、坐标或数值结果。</div>`;
  if (content.id === 'chapter8-financial-structure') {
    if (item.chart !== 'net-worth-incentive') return conceptVisual(item);
    const noEquity=borrowerProjectChoice({investment:100,netWorth:0,interestRate:.1,safeRevenue:120,riskySuccessRevenue:210,riskySuccessProbability:.25});
    const withEquity=borrowerProjectChoice({investment:100,netWorth:30,interestRate:.1,safeRevenue:120,riskySuccessRevenue:210,riskySuccessProbability:.25});
    return `<div class="transmission-compare"><div><span>自有资金 0</span><b>${noEquity.safeProfit.toFixed(1)} / ${noEquity.riskyExpectedProfit.toFixed(1)}</b><small>安全 / 冒险期望净收益</small></div><div><span>自有资金 30</span><b>${withEquity.safeProfit.toFixed(1)} / ${withEquity.riskyExpectedProfit.toFixed(2)}</b><small>安全 / 冒险期望净收益</small></div></div><p class="chart-footnote">总投资固定为 100，借款额随自有资金从 100 降至 70；利率 10%。安全项目收入 120；冒险项目以 25% 概率收入 210、否则收入 0。净收益已扣除投入的自有资金，失败时自有资金全部损失。有限责任下，借款人从偏好冒险转为偏好安全。数值是页面教学模型，非教材原题。</p>`;
  }
  if (content.id === 'chapter9-bank-management') {
    if (item.chart === 'deposit-outflow') { const s=bankLiquidityAfterOutflow({reserves:300,securities:400,loans:1300,deposits:1800,outflow:500}); return `<div class="balance-grid">${ledger('流出前（万元）','资产 2000 = 负债 1800 + 资本 200',[['准备金','300'],['证券','400'],['贷款','1300'],['存款负债','1800']])}${ledger('流出 500 万元后','准备金不足则卖证券',[['准备金（万元）',s.reserves],['证券（万元）',s.securities],['贷款（万元）',s.loans],['存款负债（万元）',s.deposits]])}</div><p class="chart-footnote">数值来源：300、400、1300、1800 和资本 200 均为页面教学设定，单位统一为万元，非本班课件原题给值。不变量：流出后资产 ${s.assetsAfter} 万元 = 存款 ${s.deposits} 万元 + 资本 200 万元；需卖出证券 ${s.securitiesSale} 万元。</p>`; }
    if (item.chart === 'capital-ratio') { const ratio=capitalAdequacy({capital:5,riskWeightedAssets:45}); return `<div class="ratio-model"><div class="ratio-ring" style="--ratio:${ratio*360}deg"><strong>${(ratio*100).toFixed(2)}%</strong><span>资本 / 风险加权资产</span></div><div class="formula">5 / 45 = <strong>${(ratio*100).toFixed(2)}%</strong></div></div><p class="chart-footnote">分母是风险加权资产 45，不是资产总额。</p>`; }
    const d=durationNetWorthChange({assets:10000,liabilities:9000,assetDuration:4,liabilityDuration:3,rateChange:.02}); return `<div class="diverging-bars"><div style="--value:80"><span>资产市值变化（万元）</span><b>${d.assetChange.toFixed(0)}</b></div><div style="--value:54"><span>负债市值变化（万元）</span><b>${d.liabilityChange.toFixed(0)}</b></div><div class="net"><span>净值变化（万元）</span><b>${d.netWorthChange.toFixed(0)}</b></div></div><p class="chart-footnote">教学假定：资产 10000 万元、负债 9000 万元，给定的 4 年和 3 年是修正久期，利率上升 2 个百分点。因此使用 ΔV≈−D·Δi·V，不再除以 (1+i)。数值为页面教学模型，非课件原题给值。</p>`;
  }
  if (content.id === 'chapter13-central-bank' && item.chart === 'central-bank-balance') return `<div class="balance-grid">${ledger('中央银行（万元）','公开市场买入 100 万元',[['证券资产','+100'],['银行准备金负债','+100']])}${ledger('商业银行（万元）','与央行账项配对',[['准备金资产','+100'],['证券资产','−100']])}</div><p class="chart-footnote">来源边界：公开市场买入的账项方向依据本班 CH13 课件第 22 页；“100 万元”是为展示配对账项加入的页面教学设定，不是课件题面数值。不变量：每个主体借贷平衡；基础货币增加 100 万元。</p>`;
  if (content.id === 'chapter15-policy-tools' && ['reserve-supply','rate-corridor'].includes(item.chart)) { const s=reserveMarketScenario({initialReserves:300,purchase:200}); const x=r=>52+r/s.sample.at(-1).reserves*278; const y=i=>184-i/6*146; const path=s.sample.map((p,index)=>`${index?'L':'M'}${x(p.reserves).toFixed(1)} ${y(p.rate).toFixed(1)}`).join(' '); return `<div class="chart-axis-meta"><strong>纵轴：隔夜利率（%）</strong><span class="chart-legend"><span class="legend-item"><i class="legend-line demand"></i>准备金需求</span><span class="legend-item"><i class="legend-line supply-before"></i>买入前</span><span class="legend-item"><i class="legend-line supply-after"></i>买入后</span><span class="legend-item"><i class="legend-line corridor-key"></i>走廊上下限</span></span></div><svg class="model-chart" viewBox="0 0 360 210" role="img" aria-label="准备金供给右移后隔夜利率下降"><path class="axis" d="M52 24V184H330"/><path class="corridor" d="M52 ${y(s.ceiling)}H330 M52 ${y(s.floor)}H330"/><path class="curve" d="${path}"/><path class="supply before" d="M${x(s.beforeReserves)} 24V184"/><path class="supply after" d="M${x(s.afterReserves)} 24V184"/><circle cx="${x(s.beforeReserves)}" cy="${y(s.beforeRate)}" r="6"/><circle class="after-dot" cx="${x(s.afterReserves)}" cy="${y(s.afterRate)}" r="6"/><text x="42" y="${y(s.ceiling)+7}" text-anchor="end">${s.ceiling}%</text><text x="42" y="${y(s.floor)+7}" text-anchor="end">${s.floor}%</text><text x="${x(s.beforeReserves)}" y="203" text-anchor="middle">${s.beforeReserves}</text><text x="${x(s.afterReserves)}" y="203" text-anchor="middle">${s.afterReserves}</text></svg><div class="chart-axis-title">横轴：准备金 R（页面教学单位）</div><p class="chart-footnote">页面教学假定：利率的百分数值 r=max(1, min(5, 8−0.01R))，图中隔夜名义利率为 r%。例如 r=3 对应年率 3%，换成小数为 0.03。曲线由函数每 50 单位采样生成；供给线和均衡点共用同一坐标缩放。买入 200 使 R 从 300 到 500，i 从 ${s.beforeRate.toFixed(1)}% 降至 ${s.afterRate.toFixed(1)}%。</p>`; }
  if (content.id === 'chapter19-money-demand' && item.chart === 'quantity-velocity') { const v=quantityEquation({money:5,price:3,output:5}); return `<div class="identity-grid"><div><span>M（亿元）</span><strong>5</strong></div><i>×</i><div><span>V（次/年）</span><strong>${v.toFixed(1)}</strong></div><i>=</i><div><span>PY（亿元/年）</span><strong>15</strong></div></div><p class="chart-footnote">课件题给定名义 GDP=15 亿元/年、货币存量=5 亿元，因此 V=3 次/年。</p>`; }
  if (content.id === 'chapter19-money-demand' && item.chart === 'quantity-price') return `<div class="identity-grid"><div><span>M</span><strong>10 → 13</strong></div><i>×</i><div><span>V</span><strong>保持不变</strong></div><i>=</i><div><span>P</span><strong>+30%</strong></div><i>×</i><div><span>Y</span><strong>保持不变</strong></div></div><p class="chart-footnote">教学假定：同一时期口径下 V、Y 不变。MV=PY 是恒等式；“P 同比例上升”还依赖这两个额外假设。</p>`;
  if (content.id === 'chapter25-transmission' && ['interest-channel','credit-channel'].includes(item.chart)) { const full=transmissionShock({nominalBefore:.05,nominalAfter:.03,expectedInflation:.02,investmentSensitivity:2,baselineInvestment:100,bankPassThrough:1}); const tight=transmissionShock({nominalBefore:.05,nominalAfter:.03,expectedInflation:.02,investmentSensitivity:2,baselineInvestment:100,bankPassThrough:.35}); return `<div class="transmission-compare"><div><span>无额外信贷摩擦</span><b>+${full.deltaInvestment.toFixed(2)}</b><small>投资指数增量</small></div><div><span>信贷传导率 35%</span><b>+${tight.deltaInvestment.toFixed(2)}</b><small>投资指数增量</small></div></div><p class="chart-footnote">共同初始投资指数 ${full.beforeInvestment.toFixed(2)}。教学冲击：名义利率 5%→3%，预期通胀固定 2%，敏感度参数 2。35% 只作用于政策带来的 ΔI，不改写共同初态。</p>`; }
  return conceptVisual(item);
}

function chartFor(step, revealed) {
  const chart = content.steps[step].chart;
  if (content.id === 'chapter4-bond-pricing') return bondVisual(content.steps[step], revealed);
  if (content.id === 'chapter14-money-supply') return moneySupplyVisual(content.steps[step], revealed);
  if (['chapter3-money','chapter5-interest-behavior','chapter6-yield-curve','chapter7-stock-expectations'].includes(content.id)) return marketPriorityVisual(content.steps[step], revealed);
  if (['chapter8-financial-structure','chapter9-bank-management','chapter13-central-bank','chapter15-policy-tools','chapter19-money-demand','chapter25-transmission'].includes(content.id)) return priorityModelVisual(content.steps[step], revealed);
  if (chart === 'routes') return routeVisual();
  if (chart === 'deposit') return balanceVisual(1, revealed);
  if (chart === 'loan') return balanceVisual(2, revealed);
  if (content.id === 'financial-intermediation') return serviceVisual();
  return conceptVisual(content.steps[step]);
}

function chartTitle() {
  return ({
    bond: '现金流与计算',
    money: '货币口径与集合',
    'bond-market': '供求移动与利率',
    'yield-curve': '利差与期限利率',
    stock: '现金流、估值与信息',
    'money-supply': '基础货币与乘数',
    'causal-chain': '金融冲击因果链',
    'information-contract': '信息时点与合约工具',
    'bank-stress': '银行资产负债表压力',
    regulation: '监管目标与副作用',
    competition: '竞争边界与风险迁移',
    crisis: '危机反馈环',
    'central-bank': '央行账本与治理',
    'reserve-market': '准备金市场与政策工具',
    'policy-rule': '政策规则与判断',
    'foreign-exchange': '汇率与预期回报',
    'international-system': '干预账本与政策约束',
    'money-demand-theory': '数量方程与货币需求',
    'is-curve': '支出缺口与 IS',
    'mp-ad': '政策规则与总需求',
    'ad-as': '总供求冲击比较',
    'policy-theory': '冲击识别与政策权衡',
    expectations: '承诺、预期与可信度',
    transmission: '多渠道政策传导'
  })[content.kind] || '账本与关系图';
}

function predictionFeedback(correct) {
  const messages = {
    bond: ['判断正确。现在核对现金流、公式与数值。','先画出估值时点后的剩余现金流，再看贴现方向。'],
    money: ['判断正确。现在核对动作、集合口径和流动性边界。','先辨认题目描述的动作，再区分货币、财富与收入。'],
    'bond-market': ['判断正确。现在沿供求移动核对价格与利率。','先分别判断需求和供给，再利用债券价格与利率反向。'],
    'yield-curve': ['判断正确。现在核对比较口径、平均值和溢价。','先固定可比条件，再区分风险利差与期限溢价。'],
    stock: ['判断正确。现在核对现金流时点、贴现与使用边界。','先写出未来现金流，再检查分子时点和 k>g 条件。'],
    'money-supply': ['判断正确。现在核对基础货币构成与乘数计算。','先区分现金、准备金和存款，再判断总量与内部构成。']
  };
  const pair = messages[content.kind] || ['判断正确。现在核对关系图、数值和边界。','回到题设，先分清主体、时点和变化对象。'];
  return correct ? pair[0] : pair[1];
}

function prediction(step) {
  const p = content.steps[step].prediction;
  return `<fieldset class="predict"><legend id="predict-title">本步问题</legend><p>${esc(p.question)}</p><div class="choices">${p.choices.map(c=>`<label class="choice"><input type="radio" name="prediction" value="${esc(c.id)}" ${lessonState.choice===c.id?'checked':''}><span>${esc(c.text)}</span></label>`).join('')}</div>
    <button class="choice-submit" data-action="submit-prediction">提交预测</button><div class="feedback-line ${lessonState.feedback ? 'feedback '+(lessonState.feedback.correct?'correct':'wrong') : ''}" id="prediction-status" role="status">${lessonState.feedback?esc(lessonState.feedback.text):''}</div></fieldset>`;
}

function renderLesson() {
  const step = lessonState.step, item = content.steps[step], shown = lessonState.revealed;
  main.innerHTML = page(`<section aria-labelledby="lesson-title"><div class="lesson-head"><div><p class="eyebrow">${esc(content.chapter)} · 理解线</p>${manuscriptBanner(content)}<h1 id="lesson-title">${esc(content.title)}</h1></div></div>
    <details class="source-note compact-reference"><summary>本节出处与适用条件</summary><div>${esc(content.source.label)}<br>${esc(content.source.pages)}<p>${esc(content.source.note)}</p><ul>${content.conditions.map(c=>'<li>'+esc(c)+'</li>').join('')}</ul>${sourceLinks(content)}</div></details>
    <div class="lesson-shell"><article class="lesson-copy"><div class="step-kicker"><span>第 ${step+1} / ${content.steps.length} 步</span></div><h2 id="step-title" tabindex="-1">${esc(item.scene.title)}</h2><div class="question"><strong>题设</strong>${esc(item.scene.given)}</div>
    ${prediction(step)}</article>
    <aside class="chart-panel" tabindex="-1" id="lesson-chart" aria-label="本步教学图表"><div class="chart-heading"><h3>${chartTitle()}</h3><span>${shown?'已揭示状态':'等待预测'}</span></div><div class="chart-body">${shown ? chartFor(step,true) : '<p class="route-note">选择一个判断并提交，查看这一步的变化。</p>'}</div>
    ${shown?`<div class="step-explanation"><h3>${esc(item.title)}</h3><p>${esc(item.body)}</p><p class="focus">${esc(item.focus)}</p></div>`:''}</aside></div>
    <div class="step-controls"><button data-action="prev" ${step===0?'disabled':''}>← 上一步</button><button data-action="replay">重播本步</button>${step+1<content.steps.length?'<button class="next" data-action="next">下一步 →</button>':link('review/'+content.id,'进入复习','secondary')}</div>
    <div class="source-links">${link('practice/'+content.id,'打开本节练习与答案','source-link')}${sourceLinks(content)}</div></section>`);
}

function labPanel(kind,index=0) {
  const c=labCase(kind,index);
  const scenarios=labScenarios(kind);
  return `<section class="mini-lab" data-lab="${kind}" data-case="${index}"><h3>对照教材做一次判断</h3><p class="tiny">${esc(c.origin)}</p>
    <label class="jump-control">选择情境<select data-jump="lab">${scenarios.map((s,i)=>`<option value="${i}" ${i===index?'selected':''}>${esc(s.label)}</option>`).join('')}</select></label>
    <p><strong>题设</strong>　${esc(c.given)}</p><p><strong>本步问题</strong>　${esc(c.question)}</p>
    <div class="lab-choices">${c.choices.map((v,i)=>`<button data-action="lab-guess" data-option="${i}">${esc(v)}</button>`).join('')}</div>
    <p class="lab-feedback" role="status"></p><details class="lab-answer"><summary>直接查看完整答案</summary><dl>${c.values.map(([label,value])=>`<div><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl><p>${esc(c.why)}</p></details></section>`;
}

function renderReview() {
  const chapter = currentChapter(), sections = chapter.readings;
  const select = params().get('section'), book = getMaterial(textbookId);
  main.innerHTML = page(`<section aria-labelledby="review-title"><p class="eyebrow">${esc(content.chapter)} · 复习线</p>${manuscriptBanner(content)}<h1 id="review-title">${esc(content.title)}：考前复述</h1>
    <div class="review-layout"><aside class="review-sidebar"><h2>考前索引</h2><ol>${content.review.map((x,i)=>`<li><a href="#/review/${content.id}?card=${encodeURIComponent(x.id)}">${i+1}. ${esc(x.label)}</a></li>`).join('')}</ol>
      <label class="jump-control">按教材小节阅读<select data-jump="section"><option value="">选择小节</option>${sections.map(s=>`<option value="${s.id}" ${select===s.id?'selected':''}>${esc(s.title)} · ${s.page} 页</option>`).join('')}</select></label>
      ${sourceLinks(content)}</aside><div class="review-content">
    ${content.review.map(x=>`<section class="review-card" id="review-${esc(x.id)}" tabindex="-1"><h3>${esc(x.label)}</h3><p>${esc(x.text)}</p>${x.id==='balance'?link('lesson/'+content.id+'?step=2','回到图 · 看账项','ghost'):''}</section>`).join('')}
    <section class="reading-list"><div class="band-heading"><div><p class="eyebrow">第 12 版 · 印刷第 ${chapter.pages} 页</p><h2>按教材逐节复习</h2></div></div>
    ${sections.map(s=>`<details class="reading-card" id="reading-${s.id}" ${s.id===select?'open':''}><summary><span>${esc(s.title)}</span><small>第 ${s.page} 页</small></summary><div class="reading-copy"><p class="reading-origin">${s.origin==='本版补读'?'本版补读 · 依据所列教材页码独立撰写':'对照教材审校的讲解'}</p>${s.html}${materialLink(book,s.pdfPage,'读教材原页（PDF 第 '+s.pdfPage+' 页）')}${readingLab(chapter.no,s.id)?labPanel(readingLab(chapter.no,s.id)):''}</div></details>`).join('')}</section>
    <div class="practice-callout"><p><strong>本节练习</strong><br>${esc(content.practice.title)}</p>${link('practice/'+content.id,'去做练习','secondary')}</div></div></div></section>`);
}

function attemptText(record) {
  if (!record.first) return record.viewed ? '已看完整答案。' : '';
  const first = content.practice.choices.find(c=>c.id===record.first);
  const context = record.independent === true ? '首次独立作答' : record.independent === false ? '看过答案后首次作答' : '历史首次作答';
  return context+'选 '+String(first?.id || record.first).toUpperCase()+'。'+(record.viewed?'已看完整答案。':'');
}

function renderPractice() {
  const p = content.practice, record = practiceRecord(content.id), correct = p.choices.find(c=>c.id===p.correct);
  main.innerHTML = page(`<section aria-labelledby="practice-title"><p class="eyebrow">${esc(content.chapter)} · 练习</p>${manuscriptBanner(content)}<h1 id="practice-title">${esc(p.title)}</h1>
    <div class="practice-grid"><article class="practice-card"><div class="source-label">${esc(p.source)}${sourceLinks(content,true)}</div><div class="question"><strong>题目</strong>${esc(p.question)}</div><div class="choices">${p.choices.map(c=>`<label class="choice"><input type="radio" name="practice" value="${esc(c.id)}" ${(record.last || record.first)===c.id?'checked':''}><span>${c.id.toUpperCase()}. ${esc(c.text)}</span></label>`).join('')}</div>
    <button class="choice-submit" data-action="submit-practice">提交答案</button><button class="answer-btn" data-action="show-answer" aria-controls="answer-card" aria-expanded="false">直接查看完整答案</button>
    <div id="practice-feedback" class="practice-state" role="status">${esc(attemptText(record))}</div></article>
    <aside class="answer-card" id="answer-card" tabindex="-1" hidden><p class="eyebrow">完整答案</p><h2>${correct.id.toUpperCase()}. ${esc(correct.text)}</h2><ol class="answer-list">${p.answer.map((x,i)=>`<li>${esc(x)}${p.workings?.[i] || ''}</li>`).join('')}</ol>
    <div class="misconception"><strong>核对思路</strong><br>${esc(p.hint || '检查题设的主体、时点和单位。')}</div></aside></div></section>`);
}

function jumpTo(element, focus = true) {
  if (!element) return;
  if (focus) element.focus({preventScroll:true});
  element.scrollIntoView({behavior:'instant',block:'start'});
}

function moveStep(step, replay = false) {
  history.replaceState(null,'','#/lesson/'+content.id+'?step='+(step+1));
  recordStep(content.id,step);
  lessonState = {};
  selectUnit();
  if (replay) Object.assign(lessonState,{revealed:false,choice:null,feedback:null});
  renderLesson();
  jumpTo(document.querySelector('#step-title'));
}

function prepareMath() {
  main.querySelectorAll('.math-run').forEach(box=>{
    if (!box.clientWidth) return;
    const wide = box.scrollWidth > box.clientWidth+1;
    box.classList.toggle('math-scroll',wide);
    let hint = box.nextElementSibling;
    if (wide) {
      box.tabIndex=0;
      box.setAttribute('role','region');
      box.setAttribute('aria-label','长公式，可以左右滑动或使用左右方向键');
      if (!hint?.classList.contains('math-hint')) {
        hint=document.createElement('small');hint.className='math-hint';
        hint.textContent='左右滑动查看完整公式';
        box.after(hint);
      }
    } else {
      box.removeAttribute('tabindex');box.removeAttribute('role');box.removeAttribute('aria-label');
      if (hint?.classList.contains('math-hint')) hint.remove();
    }
  });
}

function handleAction(event) {
  if (event.target.closest('.skip-link')) {
    event.preventDefault(); jumpTo(main); return;
  }
  const button = event.target.closest('[data-action]');
  if (!button || !content) return;
  switch(button.dataset.action) {
    case 'lab-guess': {
      const panel=button.closest('.mini-lab'), current=labCase(panel.dataset.lab,Number(panel.dataset.case));
      panel.querySelector('.lab-feedback').textContent=Number(button.dataset.option)===current.correct?'判断正确。':'再核对一次题设。';
      panel.querySelector('.lab-answer').open=true;
      break;
    }
    case 'prev': moveStep(Math.max(0,lessonState.step-1)); break;
    case 'next': moveStep(Math.min(content.steps.length-1,lessonState.step+1)); break;
    case 'replay': moveStep(lessonState.step,true); break;
    case 'submit-prediction': {
      const selected = main.querySelector('input[name="prediction"]:checked')?.value;
      if (!selected) {main.querySelector('#prediction-status').textContent='先选择一个判断。'; main.querySelector('input[name="prediction"]').focus(); return;}
      Object.assign(lessonState,{choice:selected,revealed:true,feedback:feedbackFor(lessonState.step,selected)});
      recordStep(content.id,lessonState.step,selected);
      renderLesson();
      prepareMath(); jumpTo(main.querySelector('#lesson-chart'));
      break;
    }
    case 'submit-practice': {
      const selected = main.querySelector('input[name="practice"]:checked')?.value;
      const feedback = main.querySelector('#practice-feedback');
      if (!selected) {feedback.textContent='先选择一个判断。'; main.querySelector('input[name="practice"]').focus(); return;}
      const r=recordPractice(content.id,selected);
      feedback.textContent=(selected===content.practice.correct ? '判断正确。' : '再看题设。'+(content.practice.hint || ''))+attemptText(r);
      break;
    }
    case 'show-answer': {
      const card=main.querySelector('#answer-card');
      card.hidden=false;
      button.setAttribute('aria-expanded','true');
      recordAnswerView(content.id);
      main.querySelector('#practice-feedback').textContent=attemptText(practiceRecord(content.id));
      prepareMath(); jumpTo(card);
      break;
    }
  }
}

function render() {
  const [kind] = route();
  let valid = true;
  if (!kind) renderHome();
  else if (kind==='contents') renderContents();
  else if (kind==='labs') main.innerHTML = window.MoneyCourseUI.labs();
  else if (kind==='materials') renderMaterials();
  else if (['lesson','review','practice'].includes(kind) && selectUnit()) {
    ({lesson:renderLesson,review:renderReview,practice:renderPractice})[kind]();
  } else valid=false;
  if (!valid) main.innerHTML = page(`<div class="not-found"><h1>找不到这个单元</h1>${link('contents','回到目录')}</div>`);
  updateNav(kind);
  document.title=(main.querySelector('h1')?.textContent || '货币金融学')+' · 课程书房';
  const p=params();
  const target = kind==='review' && p.get('card') ? document.getElementById('review-'+p.get('card')) :
    kind==='review' && p.get('section') ? document.querySelector('#reading-'+CSS.escape(p.get('section'))+' > summary') :
    kind==='materials' && p.get('source') ? document.getElementById('material-'+p.get('source')) :
    kind==='contents' && p.get('chapter') ? document.getElementById('chapter-'+p.get('chapter')) : null;
  if (target) jumpTo(target);
  else {main.focus({preventScroll:true});window.scrollTo({top:0,behavior:'instant'});}
  prepareMath();
}

document.addEventListener('change',event=>{
  const mode=event.target.dataset.jump, value=event.target.value;
  if (mode==='lab') {
    const panel=event.target.closest('.mini-lab'), section=panel.closest('.reading-card');
    panel.outerHTML=labPanel(panel.dataset.lab,Number(value));
    section.querySelector('[data-jump="lab"]').focus({preventScroll:true});
    return;
  }
  if (!value || !mode) return;
  location.hash = mode==='chapter' ? '/contents?chapter='+value : '/review/'+content.id+'?section='+value;
});
document.addEventListener('toggle',event=>{if(event.target.matches('.reading-card[open]')) prepareMath();},true);
window.addEventListener('resize',prepareMath);

{
  units = unitData;
  bookMap = mapData;
  content = units[0];
  const footerStatus = document.querySelector('#course-status');
  if (footerStatus) footerStatus.textContent = `米什金第 12 版 · ${bookMap.chapters.length} 章 · ${units.length} 个互动单元`;
  render();
}
document.addEventListener('click', event => {
  const button = event.target.closest('[data-pick-source]');
  if (!button) return;
  const material = getMaterial(button.dataset.pickSource);
  if (!material) return;
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = material.pages ? '.pdf,application/pdf' : '.md,.txt,text/plain';
  input.addEventListener('change', () => {
    const file = input.files[0];
    if (!file) return;
    try {
      attachMaterial(material,file);
      for (const item of main.querySelectorAll('[data-pick-source]')) {
        if (item.dataset.pickSource !== material.id) continue;
        const wrapper = document.createElement('span');
        wrapper.innerHTML = materialLink(material, Number(item.dataset.sourcePage), item.dataset.sourceLabel);
        const anchor = wrapper.firstElementChild;
        item.replaceWith(anchor);
        if (item === button) anchor.focus();
      }
    } catch (error) {
      button.textContent = error.message + ' · 重新选取';
    }
  }, {once: true});
  input.click();
});
document.addEventListener('click', handleAction);
window.addEventListener('hashchange', render);
