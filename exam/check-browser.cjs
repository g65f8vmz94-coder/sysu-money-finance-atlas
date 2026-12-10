'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');
const folder = path.resolve(__dirname);
const evidence = path.resolve(folder, '..', 'verification');
fs.mkdirSync(evidence, { recursive:true });
const data = JSON.parse(fs.readFileSync(path.join(folder, 'bank.js'), 'utf8').replace(/^window\.MONEY_EXAM = /,'').trim().replace(/;$/,''));
const local = file => pathToFileURL(path.join(folder,file)).href;

async function checkReviewMotion(page, width) {
  await page.goto(local('review.html'));
  const asset = page.locator('#asset');
  const summary = asset.locator('summary');
  assert.equal(await page.locator('details > summary').count(), 6);
  assert.equal(await asset.locator('.route-panel').count(), 1);
  const height = () => asset.evaluate(el => el.getBoundingClientRect().height);
  const closed = await height();
  const box = await summary.boundingBox();
  assert.ok(box.height >= 44, '速查标题触控高度不足');

  if (width < 500) await summary.tap();
  else await summary.click();
  assert.equal(await summary.evaluate(el => el.matches(':focus-visible')), false);
  const open = await height();
  assert.ok(open > closed + 40, '减少动态模式应在点击时显示正文');
  await summary.press('Space');
  assert.equal(await asset.evaluate(el => el.open), false, '空格应收起分段');
  assert.ok(Math.abs(await height() - closed) < 2, '减少动态模式应即时收起');
  await page.keyboard.press('Tab');
  assert.equal(await asset.evaluate(el => el.contains(document.activeElement)), false, '收起正文中的题目链接应跳过');
  await page.keyboard.press('Shift+Tab');
  assert.ok(await summary.evaluate(el => document.activeElement === el && el.matches(':focus-visible')));
  await summary.press('Enter');
  assert.equal(await asset.evaluate(el => el.open), true, '回车应展开分段');
  await page.keyboard.press('Tab');
  assert.ok(await asset.locator('.route-panel').evaluate(el => el.contains(document.activeElement)), '展开后的题目链接应可用键盘访问');
  await summary.click();

  await page.emulateMedia({reducedMotion:'no-preference'});
  const movement = await asset.evaluate(async (el, limits) => {
    const trigger = el.querySelector('summary');
    const nextFrame = () => new Promise(resolve => requestAnimationFrame(resolve));
    const measure = () => el.getBoundingClientRect().height;
    await nextFrame();
    trigger.click();
    let middle;
    for (let i = 0; i < 90; i++) {
      await nextFrame();
      const current = measure();
      if (current > limits.closed + (limits.open - limits.closed) * .24 && current < limits.open - 1) {
        middle = current;
        break;
      }
      if (current >= limits.open - 1) break;
    }
    if (middle === undefined) return {intermediate:false};
    trigger.click();
    const onReverse = measure();
    let descending = false;
    for (let i = 0; i < 90; i++) {
      await nextFrame();
      const current = measure();
      if (current < middle - 1 && current > limits.closed + 1) descending = true;
      if (Math.abs(current - limits.closed) < 1 && !el.open) break;
    }
    return {intermediate:true, continuous:Math.abs(onReverse-middle)<2, descending,
      closed: !el.open && Math.abs(measure()-limits.closed)<2};
  }, {closed, open});
  assert.deepEqual(movement, {intermediate:true, continuous:true, descending:true, closed:true}, '展开中再次点击时应从可见高度连续收回 '+width);
  await page.selectOption('#picker','policy');
  await page.locator('#jump').click();
  await page.waitForFunction(() => {
    const section = document.getElementById('policy');
    if (!section.open || section.querySelector('.route-panel').getAnimations().length) return false;
    const top = section.getBoundingClientRect().top;
    const margin = parseFloat(getComputedStyle(section).scrollMarginTop);
    const atBottom = document.documentElement.scrollHeight - innerHeight - scrollY < 2;
    return top >= margin - 2 && (top <= margin + 2 || atBottom);
  });
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto(local('review.html')+'#quantity');
  assert.equal(await page.locator('#quantity').evaluate(el=>el.open), true);
  return {width,keyboard:true, reducedMotion:true, interruptedMotion:true, directLink:true};
}

(async()=>{
  const browser=await chromium.launch({headless:true, ...(process.env.CHROME_BIN ? {executablePath:process.env.CHROME_BIN} : {})});
  const issues=[];
  const report={questions:0, numerical:0, reviewRoutes:0, reviewMotion:[], widths:[], screenshots:[], errors:issues};
  try{
    for(const width of [320,390,1440]){
      const ctx=await browser.newContext({offline:true,viewport:{width,height:880},hasTouch:width<500,reducedMotion:'reduce'});
      const page=await ctx.newPage();
      page.on('pageerror',e=>issues.push(e.message));
      page.on('console',m=>{if(m.type()==='error')issues.push(m.text());});
      page.on('request',r=>{if(/^https?:/.test(r.url()))issues.push(r.url());});
      page.on('requestfailed',r=>issues.push(r.failure().errorText));
      const fits=async()=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'horizontal overflow '+width);
      await page.goto(local('index.html'));
      assert.equal(await page.locator('.listitem').count(),data.length);
      if(width===1440){
        await page.goto(local('index.html')+'#F10');
        await page.locator('[data-action=solution]').click();
        await page.locator('#card').scrollIntoViewIfNeeded();
        const shot='1440-exam-practice.png';
        await page.screenshot({path:path.join(evidence,shot)});
        report.screenshots.push(shot);
      }
      await page.selectOption('#chapter','25');assert.equal(await page.locator('.listitem').count(),4);
      await page.selectOption('#chapter','');await page.selectOption('#source','历史 A 卷');assert.equal(await page.locator('.listitem').count(),6);
      await page.selectOption('#source','');await page.selectOption('#type','计算');assert.equal(await page.locator('.listitem').count(),18);
      await page.locator('[data-id="F09"]').click();await page.locator('#numeric').fill('0');await page.locator('[data-action=grade]').click();
      await page.reload();
      assert.equal(await page.locator('#numeric').inputValue(),'0');
      await page.selectOption('#record','wrong');assert.equal(await page.locator('.listitem').count(),1);
      await page.locator('[data-action=hint]').click();await page.locator('[data-action=hint]').click();assert.equal(await page.locator('.hint').count(),2);
      await page.locator('[data-action=solution]').click();
      await page.locator('#numeric').fill('110');await page.locator('[data-action=grade]').click();assert.match(await page.locator('.feedback').innerText(),/订正/);
      await page.locator('[data-action=retry]').click();await page.locator('#numeric').fill('110');await page.locator('[data-action=grade]').click();
      assert.match(await page.locator('#mastery').innerText(),/已掌握 1 \/ 60/);
      assert.match(await page.locator('#counts').innerText(),/首次独立答对 0/);
      await page.locator('[data-action=wrong]').click();assert.equal(await page.locator('.listitem').count(),0);
      await page.locator('[data-action=reset]').click();
      await fits();
      for(const q of (width===1440?data:data.filter(x=>['F03','F10','F51'].includes(x.id)))){
        await page.locator('[data-id="'+q.id+'"]').click();
        assert.equal(await page.locator('#card h2').innerText(),q.title);
        if(q.type==='计算'){
          await page.locator('#numeric').fill(String(q.answer));await page.locator('[data-action=grade]').click();
          if(width===1440)report.numerical++;
        }else if(q.choices){
          for(const i of q.key)await page.locator('input[name=choice]').nth(i).check();
          await page.locator('[data-action=grade]').click();
        }else{
          await page.locator('#essay').fill('先比较条件，再沿每个主体的账目或决策解释结论。');
          await page.locator('[data-action=solution]').click();await page.locator('[data-action=self-ok]').click();
        }
        assert.equal(await page.locator('.feedback').getAttribute('data-good'),'true',q.id);
        if(!await page.locator('.solution').count())await page.locator('[data-action=solution]').click();
        assert.equal(await page.locator('.solution li').count(),2);await fits();
        if(width===1440)report.questions++;
      }
      report.reviewMotion.push(await checkReviewMotion(page, width));
      await page.goto(local('review.html'));await fits();
      if(width===1440){
        await page.locator('#market').evaluate(el=>el.scrollIntoView({block:'start'}));
        const shot='1440-exam-review.png';
        await page.screenshot({path:path.join(evidence,shot)});
        report.screenshots.push(shot);
      }
      const entries=await page.locator('#picker option').evaluateAll(xs=>xs.map(x=>x.value));
      for(const id of entries){
        await page.selectOption('#picker',id);await page.locator('#jump').click();
        await page.waitForFunction(id=>document.getElementById(id).open,id,{timeout:3000}).catch(async e=>{throw Error(id+' · '+page.url()+' · '+await page.locator('#picker').inputValue()+' · '+await page.locator('#jump').getAttribute('href')+' · '+e.message);});await fits();
        if(width===390 && id==='asset'){
          await page.locator('#asset').evaluate(el=>el.scrollIntoView({block:'start'}));
          const shot='390-exam-review.png';
          await page.screenshot({path:path.join(evidence,shot)});
          report.screenshots.push(shot);
        }
        if(width===1440)report.reviewRoutes++;
      }
      await page.locator('a[href="index.html#F51"]').click();assert.equal(await page.locator('#card h2').innerText(),data.find(q=>q.id==='F51').title);
      report.widths.push(width);await ctx.close();
    }
    assert.equal(issues.length,0);
    const json=JSON.stringify(report,null,2);
    fs.writeFileSync(path.join(evidence,'exam-browser.json'),json+'\n');
    console.log(json);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
