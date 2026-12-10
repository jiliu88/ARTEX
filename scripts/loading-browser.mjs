import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const { chromium }=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const root=path.resolve('web/out');
const server=createServer(async(req,res)=>{
  const pathname=decodeURIComponent(new URL(req.url,'http://local').pathname);
  for(const candidate of [pathname,pathname+'/index.html',pathname+'.html']) {
    const file=path.resolve(root,'.'+candidate);
    if(!file.startsWith(root+'/'))continue;
    try{if(!(await stat(file)).isFile())continue;
      const ext=path.extname(file);res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml'})[ext]||'application/octet-stream');
      res.end(await readFile(file));return;
    }catch{}
  }res.writeHead(404);res.end();
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const browser=await chromium.launch({headless:true});
const page=await browser.newPage();
await page.addInitScript(()=>{
 if(!/^\/login\/?$/.test(location.pathname))localStorage.setItem('artex_token','synthetic-browser-only');
});
let mode='stats-hang';const errors=[];
let listStarts=0,listActive=0,listMax=0,listDeleted=false,deleteAttempts=0;
page.on('pageerror',e=>errors.push(e.message));
const fixture={id:'1',name:'合成加载回归任务',description:'合成加载回归任务',goal:'验证加载',status:'paused',paused:true,created_at:1,worker_count:1,goals_total:0,goals_met:0,source_tasks:[],llm_profile_ids:[]};
const reportTime = '2026-12-10T06:00:00Z';
const taskDescription = 'https://shop.example.test/a-long-task-description';
const findingReports = Array.from({length: 12}, (_, index) => ({
  id: String(index + 1),
  finding_id: String(index + 1),
  name: `合成上报 ${index + 1}`,
  vulnclass: '示例类型',
  severity: 'high',
  status: 'pending',
  summary: '浏览器验收记录',
  evidence: '',
  task_id: index === 1 ? '2' : '1',
  task_description: taskDescription,
  ts: reportTime,
  assets: index === 0 ? [
    {id: '11', type: 'endpoint', label: 'GET https://shop.example.test/catalog/item'},
    {id: '10', type: 'root_domain', label: 'example.test'},
    {id: '12', type: 'subdomain', label: 'shop.example.test'},
  ] : index === 1 ? [
    {id: '13', type: 'endpoint', label: 'GET https://store.example.test/catalog/item'},
  ] : [],
}));
const severityCounts = {critical: 0, high: 12, medium: 0, low: 0};
const distinctStats = {...severityCounts, total: 10, reports: 12, high: 10};
const caseGroup = {
  ...severityCounts, id: '101', task_id: '1', title: '合成合并组', high: 3, count: 3,
  active: true, version: 1, report_version: 1, created_at: reportTime,
};
const paginated = (items, query) => {
  const page = Number(query.get('page')) || 1;
  const pageSize = Number(query.get('limit')) || 20;
  return {items: items.slice((page - 1) * pageSize, page * pageSize), total: items.length, page, page_size: pageSize};
};
await page.route('**/api/**',async route=>{
 const url=new URL(route.request().url());
 const query = url.searchParams;
 switch (url.pathname) {
  case '/api/exploration/findings': {
   const taskId = query.get('task_id');
   const assetScope = query.get('asset_scope');
   const reports = findingReports.filter((report) =>
    (!taskId || report.task_id === taskId) && (!assetScope || report.assets.some((asset) => `a:${asset.id}` === assetScope)),
   );
   await route.fulfill({json: paginated(reports, query)});
   return;
  }
  case '/api/exploration/findings/stats':
   await route.fulfill({json: {
    ...severityCounts, total: 12, pending: 12, distinct: distinctStats, vulnclasses: ['示例类型'],
    tasks: [
     {id: 1, name: '示例任务', description: taskDescription, count: 11},
     {id: 2, description: taskDescription, count: 1},
    ],
   }});
   return;
  case '/api/exploration/findings/groups':
   await route.fulfill({json: {
    ...paginated([{
     ...severityCounts, task_id: 1, task_name: '示例任务', task_description: taskDescription,
     task_status: 'paused', count: 11, high: 11, last_found_at: reportTime,
    }], query),
    finding_total: 11,
   }});
   return;
  case '/api/exploration/findings/asset-tree':
   await route.fulfill({json: {
    nodes: [{...severityCounts, key: 'a:10', kind: 'root_domain', label: 'example.test', self: 1, total: 1, high: 1}],
    finding_total: 12, truncated: false,
   }});
   return;
  case '/api/exploration/finding-cases': {
   const rows = [
    {case: caseGroup, matched_ids: [1, 3, 4]},
    ...findingReports.filter(({id}) => !['1', '3', '4'].includes(id)).map((finding) => ({finding, matched_ids: []})),
   ];
   await route.fulfill({json: {...paginated(rows, query), stats: distinctStats}});
   return;
  }
  case '/api/exploration/finding-case-review':
  case '/api/exploration/finding-case-suggestions':
   await route.fulfill({json: []});
   return;
  case '/api/exploration/findings/retests/active':
   await route.fulfill({json: {retests: []}});
   return;
 }
 if(url.pathname==='/api/tasks') {
  listStarts++;listActive++;listMax=Math.max(listMax,listActive);
  const tasks=listDeleted?[]:[fixture];
  try {
   if(mode==='task-list-slow')await new Promise(resolve=>setTimeout(resolve,12000));
   await route.fulfill({json:{tasks,active:''}});
  } finally {listActive--;}
  return;
 }
 if(url.pathname==='/api/task-categories'){await route.fulfill({json:[]});return;}
 if(url.pathname==='/api/tasks/1'&&route.request().method()==='DELETE') {
  deleteAttempts++;
  if(deleteAttempts===1){await route.fulfill({status:409,json:{error:'删除因等待其他操作或执行超时已取消，请稍后重试'}});return;}
  listDeleted=true;
  await route.fulfill({json:{deleted:'1',assets_deleted:0,assets_detached:0,traffic_deleted:0,files_deleted:false,findings_deleted:0,llm_records_deleted:0}});return;
 }
 if(url.pathname==='/api/traffic') {
  if(mode==='traffic-hang'){await new Promise(r=>setTimeout(r,17000));await route.abort().catch(()=>{});return;}
  await route.fulfill({json:{enabled:true,exchanges:[],total:0,page:0,size:100}});return;
 }
 if(url.pathname==='/api/stats' && mode==='stats-hang') {await new Promise(r=>setTimeout(r,17000));await route.abort().catch(()=>{});return;}
 if(url.pathname==='/api/tasks/2') {await route.fulfill({json:{...fixture,id:'2',name:'第二个合成任务',description:'第二个合成任务'}});return;}
 if(url.pathname==='/api/tasks/1') {
  if(mode==='offline'){await route.abort('internetdisconnected');return;}
  if(mode==='401'){await route.fulfill({status:401,json:{error:'未授权'}});return;}
  if(mode==='task-hang'){await new Promise(r=>setTimeout(r,17000));await route.abort().catch(()=>{});return;}
  if(mode==='404'||mode==='500'){await route.fulfill({status:Number(mode),json:{error:mode==='404'?'task not found':'合成服务器故障'}});return;}
  await route.fulfill({json:fixture});return;
 }
 const body=url.pathname==='/api/auth/status'?{initialized:true}:url.pathname==='/api/intercept/pending/count'?{count:0}:url.pathname==='/api/tasks/1/chat/status'?{running:false}:url.pathname==='/api/stats'?{engine_mode:'paused',exploration:{},active_task:fixture}:url.pathname.includes('llm/profiles')?[]:url.pathname.endsWith('/coverage')?{enabled:false,by_type:[]}:url.pathname.endsWith('/goals')?{goals:[]}:url.pathname.endsWith('/constraints')?{constraints:[]}:url.pathname.endsWith('/scope')?{scope:[]}:url.pathname.endsWith('/activity/history')?{items:[],has_more:false}:url.pathname.includes('/activity/stream')?'':url.pathname.includes('/intents')?{items:[],has_more:false}:url.pathname.endsWith('/tokens')?{workers:[],sessions:[],total:{}}:{items:[],pending:[],assets:[],models:[],scope:[],goals:[],constraints:[],count:0,total:0};
 await route.fulfill({json:body});
});
const url=`http://127.0.0.1:${server.address().port}/function/tasks/detail/?id=1&tab=assets`;
try {
 await page.goto(url);await page.getByText('合成加载回归任务',{exact:true}).first().waitFor({timeout:5000});
 console.log('PASS:统计挂起不阻止首屏');
 mode='404';await page.reload();await page.getByText('任务 1 已被删除、归档或不存在',{exact:true}).waitFor();
 mode='500';await page.reload();await page.getByRole('button',{name:'重试',exact:true}).waitFor();
 mode='ok';await page.getByRole('button',{name:'重试',exact:true}).click();await page.getByText('合成加载回归任务',{exact:true}).first().waitFor();
 console.log('PASS:404/500区分及重试恢复');
 mode='offline';await page.getByText('刷新失败：',{exact:false}).waitFor({timeout:8000});
 assert.ok(await page.getByText('合成加载回归任务',{exact:true}).first().isVisible());
 mode='ok';await page.getByRole('button',{name:'重试',exact:true}).click();
 await page.getByText('刷新失败：',{exact:false}).waitFor({state:'hidden',timeout:5000});
 console.log('PASS:断网保留内容并可恢复');
 mode='task-hang';await page.reload();await page.getByRole('button',{name:'重试',exact:true}).waitFor({timeout:16500});
 console.log('PASS:挂起任务15秒后停止加载并允许重试');
 await page.evaluate(()=>history.pushState({},'', '/function/tasks/detail/?id=2&tab=assets'));
 await page.getByText('第二个合成任务',{exact:true}).first().waitFor({timeout:5000});
 console.log('PASS:任务切换不显示旧请求结果');
 const trafficActive=new Set();let trafficMax=0,trafficStarts=0;
 page.on('request',request=>{if(new URL(request.url()).pathname==='/api/traffic'){trafficActive.add(request);trafficStarts++;trafficMax=Math.max(trafficMax,trafficActive.size);}});
 const trafficEnded=request=>trafficActive.delete(request);
 page.on('requestfinished',trafficEnded);page.on('requestfailed',trafficEnded);
 mode='traffic-hang';
 const trafficFailed=page.waitForEvent('requestfailed',{predicate:request=>new URL(request.url()).pathname==='/api/traffic',timeout:17000});
 await page.goto(url.replace('tab=assets','tab=traffic'));await trafficFailed;
 assert.equal(trafficStarts,1);assert.equal(trafficMax,1);
 mode='ok';await page.waitForResponse(response=>new URL(response.url()).pathname==='/api/traffic'&&response.status()===200,{timeout:7000});
 assert.equal(trafficMax,1);
 console.log('PASS:新增任务流量挂起时并发不超过1且超时后恢复');
 mode='task-list-slow';listStarts=0;
 const listResponse=page.waitForResponse(response=>new URL(response.url()).pathname==='/api/tasks');
 await page.goto(url.replace('/detail/?id=1&tab=assets','/'));
 await page.waitForTimeout(10500);
 assert.equal(listStarts,1);assert.equal(listMax,1);
 await listResponse;
 await page.getByRole('button',{name:'删除任务',exact:true}).click();
 const dialog=page.getByRole('alertdialog');
 await dialog.getByRole('button',{name:'删除',exact:true}).click();
 await page.getByText('删除失败：删除因等待其他操作或执行超时已取消，请稍后重试',{exact:true}).waitFor();
 await dialog.getByRole('button',{name:'删除',exact:true}).waitFor({state:'visible'});
 assert.equal(await dialog.getByRole('button',{name:'删除',exact:true}).isEnabled(),true);
 // 在删除成功前发出一次旧列表，验证迟到响应不会复活已删除的行。
 await page.waitForRequest(request=>new URL(request.url()).pathname==='/api/tasks',{timeout:12000});
 mode='ok';
 await dialog.getByRole('button',{name:'删除',exact:true}).click();
 await page.getByRole('link',{name:'合成加载回归任务',exact:true}).waitFor({state:'hidden'});
 await page.waitForTimeout(12500);
 assert.equal(await page.getByRole('link',{name:'合成加载回归任务',exact:true}).count(),0);
 assert.equal(listMax,1);
 console.log('PASS:任务列表慢请求不重叠、删除失败可重试、旧响应不复活已删除任务');

 await page.setViewportSize({width: 1600, height: 1000});
 await page.goto(new URL('/function/findings/', url).href);
 const selectFindingView = (name) => page.getByRole('tab', {name, exact: true}).click();
 const consolidatedReport = page.getByText('统一报告已生成', {exact: false});
 const findingTable = page.getByRole('table');
 const reportLinks = findingTable.getByRole('link', {name: /^合成上报 /});
 const firstReport = findingTable.getByRole('link', {name: '合成上报 1', exact: true});
 await consolidatedReport.waitFor();
 await selectFindingView('原始上报');
 await reportLinks.last().waitFor();
 assert.equal(await reportLinks.count(), 12);
 assert.equal(await consolidatedReport.count(), 0);
 assert.equal(await page.getByText('1–12 / 共 12 条', {exact: true}).count(), 1);
 await findingTable.getByRole('link', {name: '示例任务', exact: true}).first().waitFor();
 assert.equal(await findingTable.getByRole('link', {name: '示例任务', exact: true}).count(), 11);
 assert.equal(await findingTable.getByRole('link', {name: '任务 #2', exact: true}).count(), 1);
 const assets = findingTable.locator('td:nth-child(5)');
 assert.equal(await assets.nth(0).getByText('example.test', {exact: true}).count(), 1);
 assert.equal(await assets.nth(0).getByText('+2', {exact: true}).count(), 1);
 assert.equal(await assets.nth(1).innerText(), 'store.example.test');
 await page.screenshot({path: 'findings-browser.png'});
 console.log('PASS:原始上报 12 条逐条展示，任务短名称和编号回退，资产主域名与剩余数量');

 await page.getByRole('combobox').filter({hasText: /^100$/}).click();
 await page.getByRole('option', {name: '10', exact: true}).click();
 await page.getByText('1–10 / 共 12 条', {exact: true}).waitFor();
 assert.equal(await reportLinks.count(), 10);
 await page.getByRole('button', {name: '下一页'}).click();
 await page.getByText('11–12 / 共 12 条', {exact: true}).waitFor();
 assert.deepEqual(await reportLinks.allTextContents(), ['合成上报 11', '合成上报 12']);
 console.log('PASS:按 12 条上报分页，第一页 10 条，第二页 2 条');

 await selectFindingView('按任务分组');
 await page.getByRole('button', {name: /^示例任务（任务 #1）/}).click();
 await firstReport.waitFor();
 assert.equal(await reportLinks.count(), 11);
 assert.equal(await consolidatedReport.count(), 0);
 await selectFindingView('按资产');
 await page.getByRole('button', {name: 'example.test', exact: true}).click();
 await page.getByText('1–1 / 共 1 条', {exact: true}).waitFor();
 assert.equal(await reportLinks.count(), 1);
 assert.equal(await consolidatedReport.count(), 0);
 await selectFindingView('按漏洞');
 await consolidatedReport.waitFor();
 assert.equal(await page.getByRole('link', {name: '合成合并组', exact: true}).count(), 1);
 console.log('PASS:按任务和按资产显示原始上报，合并组和统一报告只在按漏洞显示');

 mode='401';await page.goto(url);await page.waitForURL(/\/login\/?$/,{timeout:5000});
 assert.equal(await page.evaluate(()=>localStorage.getItem('artex_token')),null);
 console.log('PASS:401跳转登录并清除失效会话');
 assert.deepEqual(errors,[]);
}finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
