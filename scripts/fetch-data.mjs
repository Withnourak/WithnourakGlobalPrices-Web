// يجلب بيانات Yahoo Finance (الأسهم والنحاس وسجل الأسعار) على خوادم GitHub وينشرها مع الموقع
import fs from 'fs';
const SYMS = ['AAPL','MSFT','NVDA','GOOGL','AMZN','META','TSLA','TSM','AVGO','JPM','NFLX','XOM','BRK-B','V','MA','WMT','ORCL','AMD','INTC','KO','PEP','DIS','NKE','IBM','ADBE','CRM','PLTR','UBER','COIN','BABA','MCD','2222.SR','EMAAR.AE','EMIRATESNBD.AE','DIB.AE','DEWA.AE','SALIK.AE','DU.AE','AIRARABIA.AE','EMAARDEV.AE','GC=F','SI=F','HG=F','BTC-USD'];
const COMBOS = [['1d','5m'],['1d','15m'],['5d','30m'],['1mo','60m'],['1y','1d'],['5y','1wk'],['10y','1mo'],['max','1mo']];
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36';
fs.mkdirSync('site/data/y', { recursive: true });
let ok = 0, fail = 0;
const jobs = [];
for (const s of SYMS) for (const [r, i] of COMBOS) {
  const futures = /=F$/.test(s);
  if (!futures && i === '15m') continue;
  if (!futures && s !== 'BTC-USD' && ['10y','max'].includes(r) && !SYMS.slice(0, 12).includes(s)) continue;
  jobs.push([s, r, i]);
}
async function one([s, r, i]) {
  for (const h of ['query1', 'query2']) {
    try {
      const res = await fetch(`https://${h}.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(s)}?range=${r}&interval=${i}&includePrePost=false`, { headers: { 'User-Agent': UA } });
      if (!res.ok) continue;
      const t = await res.text(); JSON.parse(t);
      fs.writeFileSync(`site/data/y/${s}_${r}_${i}.json`, t); ok++; return;
    } catch (_) {}
  }
  fail++;
}
for (let k = 0; k < jobs.length; k += 6) await Promise.all(jobs.slice(k, k + 6).map(one));
fs.writeFileSync('site/data/updated.json', JSON.stringify({ at: Date.now(), ok, fail }));
console.log('ok', ok, 'fail', fail);

// ---------- نسخة احتياطية كاملة من كل الأسعار (للدول التي تحجب بعض المصادر) ----------
// نشغّل محرك الأسعار نفسه المستخدم في البرنامج، فتطابق البيانات ما تتوقعه كل النسخ
try {
  globalThis.window = globalThis.window || {};
  new Function(fs.readFileSync('scripts/engine.js', 'utf8'))();
  const stocksList = SYMS.filter(s => !/=F$|^BTC-USD$|\.AE$/.test(s));
  const snap = await globalThis.window.api.fetchAll({ stocks: stocksList, crypto: ['BTC','ETH','SOL','XRP','BNB','DOGE','ADA','TON','TRX','AVAX','DOT','LINK','LTC','MATIC','SHIB'] });
  for (const k of Object.keys(snap)) if (Array.isArray(snap[k])) snap[k] = snap[k].filter(x => !x.snap); else if (snap[k] && snap[k].snap) snap[k] = { error: 'stale' };
  delete snap.snapUsed; delete snap.snapAt;
  fs.writeFileSync('site/data/snap.json', JSON.stringify(snap));
  console.log('snapshot', Object.entries(snap).map(([k, v]) => k + ':' + (v && v.error ? 'ERR ' + v.error : 'ok')).join(' '));
} catch (e) { console.log('snapshot failed', e.message); }
// نسخة من سعر الليرة على الموقع نفسه (مصدر ثانٍ إذا تعذّر raw.githubusercontent.com)
try {
  const r = await fetch('https://raw.githubusercontent.com/Withnourak/WithnourakGlobalPrices-Web/downloads/syp.json?t=' + Date.now());
  if (r.ok) fs.writeFileSync('site/data/syp.json', await r.text());
} catch (_) {}
process.exit(0);
