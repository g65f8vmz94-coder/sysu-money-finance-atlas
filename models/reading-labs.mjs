// These examples accompany the original textbook pages. They are separate from the returned manuscripts.
const loanCases = [
  {label:'一笔新贷款',fixed:false},
  {label:'已签订的固定利率贷款',fixed:true}
];
const gdpCases = [
  {label:'只改变价格',price:3,quantity:100},
  {label:'只改变数量',price:2,quantity:110},
  {label:'同时改变两项',price:2.2,quantity:110}
];
const historical = [
  {label:'英国 · 油价上涨',given:'按图 22-17，从初始均衡出发。石油变贵，初期支出变化较小。',question:'短期产出和通胀会怎样变化？',choices:['产出下降，通胀上升','产出与通胀均下降','产出上升，通胀下降'],correct:0,
    values:[['需求 AD','暂时给定'],['短期供给 AS','向左上移动'],['短期结果','产出下降，通胀上升']],why:'生产成本上升使同一产出对应的通胀率更高。给定总需求，均衡从图中点 1 移到点 2。'},
  {label:'英国 · 危机加深',given:'按图 22-17，从点 2 出发。油价随后回落，雷曼破产后全球支出又明显收缩。',question:'在教材绘出的两种移动幅度下，点 3 相对点 2 怎样变化？',choices:['产出下降，通胀上升','产出进一步下降，通胀回落','产出上升，通胀不变'],correct:1,
    values:[['需求 AD','向左移动'],['短期供给 AS','回到原位'],['教材图中的结果','产出再降，通胀回落']],why:'供给改善与需求收缩都压低通胀，二者对产出的作用相反。图中的需求收缩足够强，因此这一段仍是产出下降。'},
  {label:'中国 · 出口需求下降',given:'按图 22-18，先只追踪出口下降，保持短期供给曲线不动。',question:'出口需求下降对应图中的哪种变化？',choices:['AD 左移，产出低于原路径，通胀回落','短期 AS 左移，通胀上升','AD 右移，产出与通胀均上升'],correct:0,
    values:[['冲击来源','海外需求收缩'],['需求 AD','由原位置左移'],['均衡','由点 1 移到点 2']],why:'净出口是总需求的一部分。图示产出低于原均衡；教材所列中国数据比较的是产出增速，增速放缓本身不能推出总产出负增长。'},
  {label:'中国 · 政策应对',given:'仍按图 22-18，从出口受冲击后的点 2 出发。加入书中的财政刺激与自主性货币宽松。',question:'教材用哪条路径表示政策应对？',choices:['短期 AS 继续左移','AD 进一步左移','AD 回移，经济靠近原长期均衡'],correct:2,
    values:[['政策变化','财政刺激与货币宽松'],['需求 AD','向右回移'],['教材图中的结果','由点 2 回到点 1']],why:'新增支出抵消了先前的需求收缩。回到点 1 是这张图展示的力度，其他时期的刺激未必恰好填补缺口。'}
];
export function readingLab(chapter, section) {
  if(chapter===1 && ['s5','s7'].includes(section)) return 'loan';
  if(chapter===1 && ['s8','s9','s10','s11'].includes(section)) return 'gdp';
  if(chapter===22 && section==='s7') return 'cycles';
  return null;
}
export function labScenarios(kind) {return kind==='loan'?loanCases:kind==='gdp'?gdpCases:historical;}
const n = value=>Number(value.toFixed(2));
export function labCase(kind,index) {
  const c=labScenarios(kind)[index];
  if (kind==='cycles') return {...c,origin:'教材图 22-17、22-18 的读图练习 · 印刷第 431—432 页'};
  if (kind==='loan') {
    const rate=c.fixed?4:6,principal=100000,interest=principal*rate/100;
    return {...c,origin:'依据印刷第 13—14 页职业决策情境设计的算例',given:'本金 10 万元，仅比较一年的单利，无手续费。市场报价由 4% 升到 6%。'+(c.fixed?'合同已按 4% 固定一年。':'企业尚未签约，将按新报价借款。'),
      question:'相对于按 4% 付息，这一年利息会增加多少？',choices:['不变','增加 2000 元','增加 6000 元'],correct:c.fixed?0:1,
      values:[['合同年利率',rate+'%'],['一年利息','100000 × '+rate+'% = '+interest+' 元'],['利息增量',(interest-4000)+' 元']],
      why:'先看合同是否重新定价，再把适用利率乘本金。融资时点、费用、现金流与风险也会影响实际决策。'};
  }
  const basePrice=2,baseQuantity=100,initial=basePrice*baseQuantity,nominal=n(c.price*c.quantity),real=basePrice*c.quantity;
  const deflator=n(100*nominal/real),growth=n(100*(real/initial-1));
  return {...c,origin:'依据印刷第 16—18 页定义设计的单一最终产品算例',given:'基期生产并售出 100 件，每件 2 元。本期生产并售出 '+c.quantity+' 件，每件 '+c.price+' 元；两期均无中间品、存货和跨境交易。',
    question:'按基期价格计算，本期实际产出增长多少？',choices:['0%','10%','50%'],correct:growth===0?0:1,
    values:[['本期名义 GDP',c.price+' × '+c.quantity+' = '+nominal+' 元'],['本期实际 GDP','2 × '+c.quantity+' = '+real+' 基期元'],['实际增长率','('+real+' / 200 − 1) × 100% = '+growth+'%'],['GDP 平减指数',nominal+' / '+real+' × 100 = '+deflator],['平减指数通胀率',(deflator-100)+'%（基期指数 100）']],
    why:'本期最终产品支出对应生产要素合计收入。固定基期价格，可以把数量变化从价格变化中分开。这里用 GDP 平减指数衡量物价，CPI 的消费篮子另有定义。'};
}
