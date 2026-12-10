import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {chromium} from 'playwright';

const root = fileURLToPath(new URL('../',import.meta.url));
const base = process.argv[2] ? resolve(process.argv[2]) : root;
const save = !process.argv[2];
const folder = resolve(root,'verification');
const browser = await chromium.launch({executablePath:process.env.CHROME_BIN || undefined});
const issues = [];
const report = [];
const labs = {
  bond: {
    field: 'yield', title:'同一张债券', expected:v => [v===0?1240:80*(1-(1+v/100)**-3)/(v/100)+1000*(1+v/100)**-3,80],
    init:8
  },
  curve: {
    field:'start', title:'收益率曲线', expected:v=>[(v+5)/2+1,(v+5)/2,1],init:3
  },
  money: {
    field:'rr',title:'基础货币',expected:v=>{const deposits=100/((v+5+20)/100);return [deposits*1.2,deposits,deposits*1.2/100]},init:10
  },
  reserves: {
    field:'initial',title:'央行买入证券',expected:v=>{const f=r=>Math.min(5,Math.max(1,8-r/100));return[f(v),f(v+100),100*(f(v+100)-f(v))]},init:400
  }
};
try{
  if(save)await mkdir(folder,{recursive:true});
  for(const width of [320,390,1440]){
    const context = await browser.newContext({viewport:{width,height:900},offline:true,reducedMotion:'reduce'});
    const page = await context.newPage();
    page.on('console',m=>{if(m.type()==='error')issues.push(m.text())});
    page.on('pageerror',e=>issues.push(e.message));
    page.on('request',r=>{if(/^https?:/.test(r.url()))issues.push(r.url())});
    page.on('requestfailed',r=>issues.push(r.failure()?.errorText||r.url()));
    for(const [name,lab] of Object.entries(labs)){
      await page.goto(pathToFileURL(resolve(base,'labs/index.html')).href+'#'+name);
      const slider=page.locator('#field-'+lab.field);
      await slider.waitFor();
      assert.ok((await page.locator('#experiment').innerText()).includes(lab.title));
      assert.ok(await page.locator('math').isVisible());
      assert.ok(await page.locator('.switch a[aria-current]').getAttribute('href')==='#'+name);
      const read=async()=> (await page.locator('#metrics strong').allTextContents()).map(t=>parseFloat(t.replaceAll(',','')));
      const assertValues=async()=>{const v=Number(await slider.inputValue());const actual=await read();const expected=lab.expected(v);expected.forEach((n,i)=>assert.ok(Math.abs(n-actual[i])<=.0051,[name,v,n,actual[i]].join(' ')))};
      await assertValues();
      const before=await page.locator('#plot').innerHTML();
      await slider.scrollIntoViewIfNeeded();
      const box=await slider.boundingBox();
      await page.mouse.move(box.x+box.width*.54,box.y+box.height/2);
      await page.mouse.down();await page.mouse.move(box.x+box.width*.78,box.y+box.height/2,{steps:9});await page.mouse.up();
      assert.notEqual(Number(await slider.inputValue()),lab.init);
      assert.notEqual(await page.locator('#plot').innerHTML(),before);
      await assertValues();
      await slider.focus();await slider.press('Home');await assertValues();await slider.press('End');await assertValues();
      await page.locator('#reset').click();assert.equal(Number(await slider.inputValue()),lab.init);await assertValues();
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'overflow '+name+width);
      if(save&&(width===390||width===1440)){await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:resolve(folder,width+'-lab-'+name+'.png')});}
      report.push({width,lab:name,drag:true,independentNumericChecks:4,reset:true});
    }
    await context.close();
  }
  assert.deepEqual(issues,[]);
  if(save)await writeFile(resolve(folder,'labs.json'),JSON.stringify({passed:true,checks:report,issues},null,2)+'\n');
  console.log(report.length+' 个离线实验页面通过，48 组指标核算，12 次真实拖动，零外部请求、页面错误或溢出。');
}finally{await browser.close();}
