/* Standalone presentation layer. The original course supplies its bond pricing model. */
(() => {
  'use strict';

  const terms = {face: 1000, couponRate: .08, years: 3};
  const bounds = {left: 49, right: 387, top: 13, bottom: 136, low: 800, high: 1250};
  const formatMoney = new Intl.NumberFormat('zh-CN', {minimumFractionDigits: 2, maximumFractionDigits: 2});
  const escape = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));
  let priceBond;

  const topics = [
    ['bond','债券定价','把未来现金流折回今天，比较市价与到期收益率。'],
    ['curve','收益率曲线','拆开不同期限的利率，比较预期和期限溢价。'],
    ['money','货币乘数','改变公众持现与银行准备行为，观察存款和货币量。'],
    ['reserves','准备金市场','改变准备金条件，观察隔夜利率如何调整。']
  ];

  function setupShell() {
    const nav = document.querySelector('.site-nav');
    if (!nav) return;
    nav.innerHTML = [
      ['#/contents','章节目录','章节'],['../labs/index.html','模型实验','实验'],
      ['../exam/index.html','期末刷题','刷题'],['../exam/review.html','考前速查','速查'],
      ['#/materials','资料索引','资料']
    ].map(([href,full,short]) => '<a href="'+href+'" aria-label="'+full+'"><span class="nav-full">'+full+'</span><span class="nav-short" aria-hidden="true">'+short+'</span></a>').join('');
    const brand = document.querySelector('.brand');
    if (brand) brand.innerHTML = '<svg width="30" height="30" viewBox="0 0 32 32" aria-hidden="true"><rect x="1" y="1" width="30" height="30" rx="9" fill="currentColor"/><g fill="none" stroke="#fff" stroke-linecap="round" stroke-width="1.7"><path d="M7.5 21.5h17M8 11h16M8 15h12M8 18.5h9"/></g></svg><span class="brand-name">货金图谱</span>';
  }

  function point(rate, value) {
    return {
      x: bounds.left + rate / 16 * (bounds.right - bounds.left),
      y: bounds.bottom - (value - bounds.low) / (bounds.high - bounds.low) * (bounds.bottom - bounds.top)
    };
  }

  function unitNav(kind,id) {
    const links = [['lesson','理解课'],['review','复习页'],['practice','单元练习']];
    let nav = document.querySelector('.unit-switch');
    if (!links.some(([route])=>route===kind)) {
      if (nav) nav.remove();
      return;
    }
    if (!nav) {
      nav = document.createElement('nav');
      nav.className = 'unit-switch';
      nav.setAttribute('aria-label','本单元学习方式');
      document.querySelector('.site-header').insertAdjacentElement('afterend',nav);
    }
    nav.innerHTML = '<div><span class="unit-switch-label">本单元</span>'+links.map(([route,label])=>
      '<a href="#/'+route+'/'+encodeURIComponent(id)+'"'+(kind===route?' aria-current="page"':'')+'>'+label+'</a>').join('')+'</div>';
  }
  const price = rate => priceBond({...terms, yieldRate: rate / 100});

  function curveChart() {
    const pts = Array.from({length: 65}, (_, i) => {
      const r = i / 4, p = point(r, price(r));
      return (i ? 'L' : 'M') + p.x.toFixed(2) + ' ' + p.y.toFixed(2);
    }).join(' ');
    const labelsY = [850,1000,1150].map(t => {
      const y = point(0,t).y.toFixed(2);
      return '<path class="axis-guide" d="M49 '+y+' H387"/><text x="39" y="'+y+'" dy=".35em" text-anchor="end">'+t.toLocaleString('en-US')+'</text>';
    }).join('');
    const labelsX = [0,4,8,12,16].map(t => {
      const x = point(t,1000).x;
      return '<text x="'+x+'" y="157" text-anchor="middle">'+t+'%</text>';
    }).join('');
    const start = point(8, price(8));
    return '<svg class="quote-chart" viewBox="0 0 408 165" role="img" aria-label="三年期固定息票债券的价格随市场到期收益率上升而下降，横轴为收益率，纵轴为价格，单位为元"><defs><linearGradient id="quote-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#559980" stop-opacity=".20"/><stop offset="100%" stop-color="#559980" stop-opacity=".015"/></linearGradient></defs>'+labelsY+
      '<path d="'+pts+' L387 136 H49 Z" fill="url(#quote-fill)"/><path d="'+pts+'" class="quote-line"/>'+
      '<path class="quote-guide" data-quote-guide d="M'+start.x+' '+start.y+' V136"/><circle cx="'+start.x+'" cy="'+start.y+'" r="5.7" class="quote-point" data-quote-dot/>'+labelsX+'</svg>';
  }

  function quoteFigure() {
    return '<figure class="quote-figure"><figcaption><span class="quote-label">三年期固定息票债券</span><a href="../labs/index.html#bond">进入实验 <span aria-hidden="true">↗</span></a></figcaption>'+
      '<div class="quote-result"><span id="money-price">'+formatMoney.format(price(8))+'</span><span>元</span></div>'+
      '<p class="quote-terms">面值 1,000 元，每年末付息 80 元，到期还本。</p>'+
      curveChart()+
      '<div class="quote-controls"><label for="money-rate">市场到期收益率</label><output id="money-rate-label" for="money-rate">8%</output>'+
      '<input id="money-rate" type="range" min="0" max="16" step=".25" value="8" aria-valuetext="8%，债券价格 1,000.00 元"></div></figure>';
  }

  function home({units, bookMap, lastId, priceBond: model}) {
    priceBond = model;
    const returning = (lastId && units.find(u => u.id === lastId));
    const mainLink = returning ? '#/lesson/'+encodeURIComponent(returning.id) : '#/contents';
    const links = [
      ['#/contents','章节精讲',bookMap.chapters.length+' 章 · '+units.length+' 个互动单元'],
      ['../labs/index.html','模型实验','债券、期限结构、货币乘数与准备金'],
      ['../exam/index.html','期末题库','按考点筛选，分步提示与完整题解'],
      ['../exam/review.html','30 分钟速查','按时间复习公式、条件和传导机制']
    ];
    return '<div class="page finance-home"><section class="finance-hero" aria-labelledby="home-title"><div class="finance-intro"><p class="book-edition">米什金《货币金融学》 · 第 12 版</p>'+
      '<h1 id="home-title">货币金融学</h1><p class="intro-detail">从一张债券的价格，到银行账上的准备金。读懂利率、货币供给和政策传导，再用期末题检验自己的判断。</p>'+
      '<div class="home-actions"><a class="primary" href="'+mainLink+'">'+(returning?'继续上次学习':'打开章节目录')+' <span aria-hidden="true">→</span></a><a class="secondary" href="../exam/index.html">开始刷题</a></div>'+
      (returning?'<p class="last-topic">上次读到 · '+escape(returning.title)+'</p>':'')+'</div>'+quoteFigure()+'</section>'+
      '<section class="study-routes" aria-labelledby="routes-title"><h2 id="routes-title">复习入口</h2><div class="study-route-grid">'+links.map(([href,title,desc])=>'<a class="study-route" href="'+href+'"><strong>'+title+'</strong><span>'+desc+'</span><i aria-hidden="true">↗</i></a>').join('')+'</div></section>'+
      '<section class="class-scope"><div><h2>本班课件涉及的章节</h2><p>第 1–7、9、13–15、19、25 章。可按课件编排复习，其余章节也可从全书目录进入。</p></div><a href="#/materials">查资料索引 <span aria-hidden="true">→</span></a></section></div>';
  }

  function labs() {
    return '<div class="page finance-home"><p class="book-edition">模型与实验</p><h1>货金实验室</h1><div class="study-route-grid">'+topics.map(([id,name,desc])=>'<a class="study-route" href="../labs/index.html#'+id+'"><strong>'+name+'</strong><span>'+desc+'</span><i aria-hidden="true">↗</i></a>').join('')+'</div></div>';
  }

  document.addEventListener('input', event => {
    if (event.target.id !== 'money-rate' || !priceBond) return;
    const rate = Number(event.target.value), value = price(rate), p = point(rate,value);
    document.getElementById('money-price').textContent = formatMoney.format(value);
    document.getElementById('money-rate-label').textContent = rate+'%';
    event.target.setAttribute('aria-valuetext', rate+'%，债券价格 '+formatMoney.format(value)+' 元');
    const figure = event.target.closest('.quote-figure');
    const dot = figure.querySelector('[data-quote-dot]');
    dot.setAttribute('cx',p.x);
    dot.setAttribute('cy',p.y);
    figure.querySelector('[data-quote-guide]').setAttribute('d','M'+p.x+' '+p.y+' V136');
    event.target.style.setProperty('--progress', rate/16*100+'%');
  });

  if (document.querySelector('.site-nav')) setupShell();
  else document.addEventListener('DOMContentLoaded',setupShell,{once:true});
  window.MoneyCourseUI = {home, labs, unitNav};
})();
