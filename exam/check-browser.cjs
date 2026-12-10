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
(async()=>{
  const browser=await chromium.launch({headless:true, ...(process.env.CHROME_BIN ? {executablePath:process.env.CHROME_BIN} : {})});
  const issues=[];
  const report={questions:0, numerical:0, reviewRoutes:0, widths:[], screenshots:[], errors:issues};
  try{
    for(const width of [320,390,1440]){
      const ctx=await browser.newContext({offline:true,viewport:{width,height:880},reducedMotion:'reduce'});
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
      await page.goto(local('review.html'));await fits();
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
