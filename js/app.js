'use strict';
/* hkstock.observer — vanilla JS app
Data flow: Docker job → data/*
 (committed to GitHub) → Cloudflare Pages rebuild.
Counter:   /api/counter (functions/api/counter.js + KV binding COUNTER).            */
(function () {

/* ---------- helpers ---------- */
function $(s, r) { return (r || document).querySelector(s); }
function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
var RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
var store = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
};
var savedLang = store.get('hkp-lang');
var defaultLang = ((navigator.language || '').toLowerCase().indexOf('zh') === 0 ? 'zh' : 'en');
var state = { lang: savedLang || defaultLang, tab: 'overview' };
function L() { return state.lang; }
function fmt(n, d) { if (d == null) d = 2; return Number(n).toLocaleString(L() === 'zh' ? 'zh-HK' : 'en-US', { minimumFractionDigits: d, maximumFractionDigits: d }); }
function fmtB(n) { var s = n < 0 ? '-' : '', a = Math.abs(n); return L() === 'zh' ? s + fmt(a, 1) + ' 億' : s + 'HK$' + fmt(a / 10, 1) + 'B'; }
function sgn(n) { return n >= 0 ? '+' : ''; }
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function pick(o) { return (o && typeof o === 'object') ? (o[L()] != null ? o[L()] : '') : (o || ''); }
function isDark() { return document.documentElement.dataset.theme === 'dark'; }
function css(v) { return getComputedStyle(document.documentElement).getPropertyValue(v).trim(); }
function t(k) { return (I18N[L()] && I18N[L()][k]) || k; }

/* ---------- i18n ---------- */
var I18N = {
zh:{
'skip':'跳到主要内容','brand.tag':'港股數據研究站','common.afterhours':'更新於','common.asOf':'數據截至','common.reload':'重新載入數據',
'nav.overview': '大市總覽','nav.overview.cap':'Market Overview','nav.factors':'藍籌五層因子分析','nav.factors.cap':'Factor Matrix',
'nav.ai':'AI 港股分析','nav.ai.cap':'AI Insights','nav.data':'市場數據','nav.data.cap':'Market Data','nav.quotes':'投資格言','nav.quotes.cap':'Investment Wisdom',
's1.kick':'大市總覽','s1.title':'恒指走勢與核心指標','s1.sub':'即時掌握大市脈搏:指數走勢、成交、北水與市場廣度。','s1.hsi':'恒生指數','s1.prev':'前收',
's1.open':'開市','s1.high':'最高','s1.low':'最低','s1.dashNote':'虛線為前收市價','s1.breadth':'市場廣度(恆指成分股)',
's1.up':'上升','s1.down':'下跌','s1.flat':'平盤','s1.today':'今日要點','s1.note1t':'數據更新','s1.note2t':'沽空比率',
's1.note2b':'高於五年中位數,短線留意淡倉回補。','s1.ttT':'時間','s1.ttP':'指數','s1.ttC':'較前收','s1.ttF':'期指','s1.ttV':'成交額',
's1.opts':'期權行使價牆 (HSI)',
's1.hsiShort':'恒指','s1.hsiFut':'恒指期貨',
'kpi.south.title': '北水連續 {0} 日淨流入','kpi.south.note': '今日淨流入',
's1.opts.m0': '當月 (M0)', 's1.opts.m1': '下月 (M1)', 's1.opts.m2': '下下月 (M2)',
'kpi.hstech':'恒生科技指數','kpi.hscei':'國企指數','kpi.turnover':'大市成交額','kpi.turnoverNote':'全日','kpi.south':'北水連續淨流入',
's2.kick':'藍籌分析','s2.title':'五因子五角雷達',
's2.sub':'以資金流向、經紀掛單、基本面、技術面、量價形態五個維度掃描恒指成份股。點擊欄位排序，點擊個股查看五角雷達與觸發信號。',
's2.method':'方法：五因子加權評分（資金 30%・經紀 20%・基本面 20%・技術面 20%・量價 10%），評分 0–10；數據於收市後更新。',
's2.stock':'股票','s2.px':'價格 · 變動','s2.comp':'綜合','s2.score':'綜合評分','s2.note':'信號摘要',
'flt.all':'全部',
's3.kick':'AI 研究','s3.title':'AI 港股分析','s3.sub':'由大型語言模型生成、經編輯校閱的研究摘要與市場情緒量度。',
's3.sent':'AI 綜合情緒指數','s3.oneliner':'今日 AI 觀點','s3.regen':'換一句','s3.read':'閱讀全文','s3.bull':'偏多',
's3.bear':'偏淡','s3.neutral':'中性','s3.caut':'審慎','s3.conf':'模型信心',
's3.min':'分鐘',
's4.kick':'市場數據','s4.title':'利率、匯率與資金流','s4.sub':'宏觀與市場結構一覽:拆息、聯繫匯率、商品、沽空與集資。','g.rates':'港美利率',
'g.fx':'匯率','g.global':'環球商品與風險','g.struct':'港股結構','g.perf':'指數階段表現',
'g.sector':'熱門概念成交排行',
'd.sectorNote':'橫條長度 = 該概念今日成交額;顏色 = 概念升跌幅。','d.leader':'龍頭',
'd.hO':'隔夜','d.h1':'1個月',
'd.h3':'3個月','d.pegb':'強方保證 7.75','d.pegs':'弱方保證 7.85','d.usdhkd':'美元兌港元','d.usdcnh':'美元兌離岸人民幣',
'd.us3':'美債 3 個月','d.us2':'美債 2 年期','d.us10':'美債 10 年期',
'd.gold':'紐約期金 (US$/oz)','d.brent':'布蘭特期油 (US$)','d.vix':'VIX 波動指數','d.dxy':'美元指數','d.short':'沽空比率',
'd.sbY':'北水年初至今','d.sb':'北水淨流入',
'd.m1':'1個月','d.m3':'3個月','d.ytd':'年初至今',
's5.kick':'投資格言','s5.title':'前輩智慧,簡短記取','s5.sub':'從經典投資格言中提煉的簡短智慧,中英對照。','s5.seal':'格言',
'f.apps':'開發者應用','f.appsBadge':'安卓版免費','f.appsBody':'同一團隊打造的實用手機應用, 歡迎體驗 (安卓版免費)。','f.appsSup':'應用支援頁','f.appsSupSub':'全部應用一覽',
'f.appsVid':'YouTube 示範影片','f.appsVidSub':'示範影片 · Watch demos','f.links':'快速連結','f.contact':'聯絡我們',
'f.coffee':'請我喝杯咖啡','f.coffeeSub':'支持獨立開發與伺服器維護',
'f.disc':'免責聲明','f.discShort':'本網站內容僅供參考,不構成任何投資建議。投資涉及風險。',
'f.discLink':'閱讀完整免責聲明 →','f.dataNote':'數據於每個交易日收市後由自動化流程生成並更新。',
'f.discLong':'本網站所載一切內容僅供參考及教育用途,並不構成任何投資建議、要約、招攬或推薦。證券及衍生工具價格可升可跌,投資者或會損失全部本金。過往表現並非未來表現的指標。閣下應按本身的投資目標、財務狀況及風險承受能力,尋求獨立專業意見。本網站概不就因使用本網站內容而引致的任何損失承擔責任。',
'f.visits':'累計訪客','f.today':'今日到訪','f.riskShort':'投資涉及風險,證券價格可升可跌,過往表現並非未來表現的指標。',
'f.dataUpdate':'數據於開市前、午市收市後及收市後自動更新。期權數據、南向資金及短倉數據於收市後晚間更新，顯示上一個交易日收市數據。',
'f.rights':'保留所有權利','f.made':'以 Vanilla JS 建構 · Built with vanilla JS','f.cf':'資金流向','f.bq':'經紀掛單','f.fn':'基本面','f.tc':'技術面','f.vp':'量價形態',
'flt.cf':'資金之選','flt.bq':'機構支撐','flt.fn':'價值首選','flt.tc':'趨勢突破','flt.vp':'量價異動',
's2.signals':'觸發信號',
'm.disc.title':'免責聲明及風險警告',
'toast.reload':'已重新載入數據',
'nav.dugu':'揸沽十三式','nav.dugu.cap':'Long Short 13 Forms',
's6.kick':'心法秘籍','s6.title':'揸沽十三式','s6.sub':'中長線投資真經:四大心法、十三招式,中英對照,銘記於心。',
'm.disc.p1':'本網站所有內容(包括但不限於圖表、因子評分、AI 生成摘要及市場數據)僅供參考及教育用途,並不構成任何投資建議、要約、招攬、推薦或認購任何證券的邀請。',
'm.disc.p2':'投資涉及風險。證券及衍生工具的價格可升可跌,投資者可能損失全部本金。過往表現並非未來表現的指標。本網站數據於收市後更新,並非即時報價,可能存在延遲、錯誤或遺漏。',
'm.disc.p3':'閣下在作出任何投資決定前,應細閱有關產品的銷售文件,並按本身的投資目標、財務狀況及風險承受能力,徵詢獨立專業意見。本網站及其營運者概不就因使用或依賴本網站內容而直接或間接引致的任何損失或損害承擔責任。',
'nav.prediction': '預測陰陽',
'nav.prediction.cap': 'HSI Futures Prediction',
'pred.kick': 'AI 預測',
'pred.title': '恒指期貨每日陰陽預測',
'pred.sub': '基於歷史數據、期權牆信息與量價特徵的機器學習模型，綜合全天三個時間點加權預測當日恒指收市陰陽燭，並嚴格追蹤歷史勝率。',
'pred.latest': '最新預測 (加權綜合)',
'pred.winrate': '歷史勝率追蹤',
'pred.hist': '近期預測記錄',
'pred.date': '日期',
'pred.pred': '模型預測',
'pred.actual': '實際收市',
'pred.result': '結果',
'pred.prob': '置信度',
'pred.correct': ' 正確', 
'pred.incorrect': ' 錯誤', 
'pred.notCounted': '不計入',
'pred.neutral': '震盪', 
'pred.confLabel': '置信度: ',
'pred.bull': '陽',
'pred.bear': '陰',
'pred.wr7d': '近 7 日',
'pred.wr30d': '近 30 日',
'pred.wrAll': '累計',
'pred.confPrefix': '置信度',
'pred.pending': '待驗證',
'pred.method': '方法：于開市前預計當天 16:30 收市價減 09:15 開市價的正負號，正值為陽（看漲），負值為陰（看跌）。',
'nav.reports': '尋龍點金：個股深探',
'nav.reports.cap': 'Stock Deep-Dive',
's7.kick': 'AI 深度研究',
's7.title': '個股深度分析報告',
's7.sub': '由 AI 生成的詳細個股分析報告，涵蓋基本面、技術面、估值與操作建議。',
's7.timeline': '報告時間線',
's7.noReport': '請從時間線選擇報告',
's7.search': '搜尋股票代碼或名稱...',
's7.all': '全部',
's7.rating': '評級',
's7.target': '目標價',
's7.readFull': '閱讀完整報告',
's7.vote.kick': '社區投票',
's7.vote.title': '提名下週深度分析股票',
's7.vote.sub': '每週精選一隻股票進行深度分析，由社區投票決定。',
's7.vote.btn': '投票',
's7.vote.voted': '已投票',
's7.vote.count': '{0} 票',
's7.vote.label': '提名股票:',
's7.vote.criteria': '(港股上市 > 3年，市值 > 50億，日均成交額 > 1000萬)',
's7.vote.hint': '每週一票，可更改提名。投票僅代表研究興趣，不構成投資建議。',
's7.vote.placeholder': '輸入股票代碼或名稱...',
's7.vote.success': '投票成功！',
's7.vote.changed': '提名已更改！',
's7.vote.eligible': '此股票 90 日內已有報告，暫不接受提名。',
's7.vote.invalid': '請選擇有效的股票。',
's7.disc': '⚠️ 免責聲明：本報告由 AI 自動生成，僅供參考及教育用途，不構成任何投資建議。股市有風險，投資需謹慎。',
's7.past.kick': '過往紀錄',
's7.past.title': '過往每週精選',
's7.past.winner': '本週精選',
's7.past.votes': '{0} 票 / {1} 總票',
's7.past.read': '閱讀報告 →',
's7.past.pending': '投票進行中...',
's7.past.empty': '暫無過往紀錄',
'nav.dividend': '好息之途',
'nav.dividend.cap': 'High Dividend',
'div.kick': '好息之途',
'div.title': '高息股安全篩選器',
'div.sub': '嚴選股息率豐厚、派息穩定且估值合理的長線收息股。安全評分基於當前股息率、5年平均息率、市盈率、市值及派息比率綜合計算。',
'div.method': '方法：五維度安全評分 (25/25/20/15/15)；點擊表頭可排序。',
'c.code': '代號',
'c.name': '名稱',
'c.price': '現價',
'c.yield': '股息率',
'c.avg5y': '5年平均息率',
'c.payout': '派息比率',
'c.pe': '市盈率',
'c.mcap': '市值(億)',
'c.score': '安全評分',
'f.yield': '最低股息率',
'f.score': '最低安全評分',
'f.search': '搜尋代號或名稱',
'f.any': '任何',
'c.dist_high': '距52W高',
'c.dist_low': '距52W低',
},
en:{
'skip':'Skip to content','brand.tag':'Hong Kong Equities Research','common.afterhours':'Updated on','common.asOf':'Data as of',
'common.reload':'Reload data','nav.overview':'Market Overview','nav.overview.cap':'大市總覽','nav.factors':'Blue-chip Factor Matrix',
'nav.factors.cap':'藍籌五層因子','nav.ai':'AI Insights','nav.ai.cap':'AI 港股分析','nav.data':'Market Data','nav.data.cap':'市場數據',
'nav.quotes':'Investment Wisdom','nav.quotes.cap':'投資格言','s1.kick':'MARKET OVERVIEW','s1.title':'HSI Trend & Core Indicators',
's1.sub':'Track the broad market: index trend, turnover, southbound flows and breadth.','s1.hsi':'Hang Seng Index','s1.prev':'Prev Close',
's1.open':'Open','s1.high':'High','s1.low':'Low','s1.dashNote':'Dashed line = previous close',
's1.breadth':'Market Breadth (HSI Const.)','s1.up':'Advancers','s1.down':'Decliners','s1.flat':'Unchanged','s1.today': "Today's Highlights",
's1.note1t':'Data updates','s1.note2t':'Short-selling Ratio','s1.note2b':'Above the 5-year median; watch for short covering.',
's1.ttT':'Time','s1.ttP':'Index','s1.ttC':'vs Prev','s1.ttF':'HSI Fut','s1.ttV':'Turnover',
's1.opts':'HSI Options Strike Wall & OI',
's1.hsiShort':'HSI','s1.hsiFut':'HSI Futures',
'kpi.south.title': 'Southbound Net Streak ({0} Days)','kpi.south.note': "Today's net inflow",
's1.opts.m0': 'Current (M0)', 's1.opts.m1': 'Next (M1)', 's1.opts.m2': 'Next+1 (M2)',
'kpi.hstech':'HSTECH Index','kpi.hscei':'HSCEI (China Enterprises)','kpi.turnover':'Market Turnover','kpi.turnoverNote':'Full day',
'kpi.south':'Southbound Net Streak','s2.kick':'BLUE-CHIP FACTORS','s2.title':'Five-layer Factor Matrix',
's2.sub':'Scan HSI constituents across five dimensions — capital flow, broker queue, fundamentals, technicals and volume-price. Click headers to sort; click a stock for its pentagon radar and triggered signals.',
's2.method':'Method: five-factor weighted score (Flow 30% · Broker 20% · Fundamentals 20% · Technicals 20% · Vol-Price 10%), scaled 0–10; refreshed after market close.',
's2.stock':'Stock','s2.px':'Price · Chg','s2.comp':'Composite','s2.score':'Composite Score','s2.note':'Signal Summary',
'flt.all':'All',
's3.kick':'AI RESEARCH','s3.title':'AI-powered HK Insights','s3.sub':'Model-generated, editor-reviewed research briefs and sentiment gauges.',
's3.sent':'AI Composite Sentiment','s3.oneliner': "Today's AI take",'s3.regen':'Another take','s3.read':'Read report','s3.bull':'Bullish',
's3.bear':'Bearish','s3.neutral':'Neutral','s3.caut':'Cautious','s3.conf':'Model confidence',
's3.min':'min',
's4.kick':'MARKET DATA','s4.title':'Rates, FX & Flows','s4.sub':'Macro and market structure at a glance: HIBOR, the peg, commodities, shorting and IPOs.',
'g.rates':'HK & US Rates','g.fx':'Foreign Exchange','g.global':'Global & Risk','g.struct':'HK Market Structure',
'g.perf':'Index Performance',
'g.sector':'Concept Turnover Leaders',
'd.sectorNote':'Bar length = concept turnover today; colour = change.', 'd.leader':'Leader',
'd.hO':'Overnight','d.h1':'1 Month','d.h3':'3 Months',
'd.pegb':'Strong-side 7.75','d.pegs':'Weak-side 7.85','d.usdhkd':'USD/HKD','d.usdcnh':'USD/CNH',
'd.us3':'US 3-Month','d.us2':'US 2-Year','d.us10':'US 10-Year',
'd.gold':'Gold Futures (US$/oz)','d.brent':'Brent Futures (US$)','d.vix':'VIX','d.dxy':'Dollar Index','d.short':'Short-selling ratio',
'd.sbY':'Southbound YTD','d.sb':'Southbound Net Inflow',
'd.m1':'1M','d.m3':'3M','d.ytd':'YTD',
's5.kick':'INVESTMENT WISDOM','s5.title':'Timeless lessons, briefly kept',
's5.sub':'Bite-size wisdom from classic investing maxims, side by side in Chinese and English.','s5.seal':'格言',
'f.apps':'Apps by the Developer','f.appsBadge':'Free:Android','f.appsBody':'Practical mobile apps by the same team — try them for free (on Android).',
'f.appsSup':'App Support Page','f.appsSupSub':'Browse all apps',
'f.appsVid':'YouTube Demo Videos','f.appsVidSub':'Watch demos in action','f.links':'Quick Links','f.contact':'Contact Us',
'f.coffee':'Buy Me a Coffee','f.coffeeSub':'Support indie dev & server costs',
'f.disc':'Disclaimer','f.discShort':'Content is for reference only and is not investment advice. Investment involves risks.',
'f.discLink':'Read full disclaimer →','f.dataNote':'Data is generated and updated automatically after each trading day closes.',
'f.discLong':'All content on this website is provided for reference and educational purposes only and does not constitute investment advice, an offer, solicitation or recommendation. Prices of securities and derivatives may go up or down; investors may lose their entire capital. Past performance is not indicative of future results. You should seek independent professional advice suited to your objectives, financial situation and risk tolerance. The website and its operators accept no liability for any loss arising from the use of its content.',
'f.visits':'Total visitors','f.today':'Visitors today',
'f.riskShort':'Investment involves risks. Prices may go up or down; past performance is not indicative of future results.',
'f.dataUpdate':'Data are refreshed automatically before day open, after lunch closing & day closing. Options data, southbound flows & short-selling data are updated after market close, so they show last business-day figures.',
'f.rights':'All rights reserved','f.made':'Built with vanilla JS','f.cf':'Capital Flow','f.bq':'Broker Queue','f.fn':'Fundamentals','f.tc':'Technicals','f.vp':'Volume-Price',
'flt.cf':'Capital Picks','flt.bq':'Inst. Support','flt.fn':'Value Picks','flt.tc':'Trend Breakouts','flt.vp':'Vol-Price Anomaly',
's2.signals':'Triggered Signals',
'm.disc.title':'Disclaimer & Risk Warning',
'toast.reload':'Data reloaded',
'nav.dugu':'Long Short Thirteen Forms','nav.dugu.cap':'揸沽十三式',
's6.kick':'THE CODEX','s6.title':'The Long Short Thirteen Forms','s6.sub':'The mid-to-long-term investing codex: four heart-methods, thirteen forms, bilingual, to be kept in the heart.',
'err.fallback':'Could not load data/market.json — showing built-in demo data','err.fatal':'Script error',
'm.disc.p1':'All content on this website (including but not limited to charts, factor scores, AI-generated summaries and market data) is for reference and educational purposes only and does not constitute investment advice, an offer, solicitation, recommendation or invitation to subscribe for any securities.',
'm.disc.p2':'Investment involves risks. Prices of securities and derivatives may go up or down and investors may lose your entire capital. Past performance is not indicative of future results. Data on this site is refreshed after market close, is not live quotes, and may contain delays, errors or omissions.',
'm.disc.p3':'Before making any investment decision, read the relevant offering documents and seek independent professional advice suited to your objectives, financial situation and risk tolerance. The website and its operators accept no liability for any direct or indirect loss arising from use of, or reliance on, this content.',
'nav.prediction': 'Daily Candle Prediction',
'nav.prediction.cap': 'HSI Futures Prediction',
'pred.kick': 'AI Prediction',
'pred.title': 'Daily HSI Futures Candle Prediction',
'pred.sub': 'A machine learning model based on historical data, option walls and price-volume features. It uses a weighted average of three intraday time points to predict the daily HSI closing candle (Yang/Yin) and strictly tracks historical win rates.',
'pred.latest': 'Latest Prediction (Weighted)',
'pred.winrate': 'Historical Win Rate',
'pred.hist': 'Recent Prediction History',
'pred.date': 'Date',
'pred.pred': 'Model Prediction',
'pred.actual': 'Actual Close',
'pred.result': 'Result',
'pred.prob': 'Confidence',
'pred.correct': ' Correct', 
'pred.incorrect': ' Incorrect', 
'pred.notCounted': 'Not Counted',
'pred.neutral': ' Neutral', 
'pred.confLabel': 'Confidence: ',
// INSERT after 'pred.confLabel': 'Confidence: ' in the en dictionary:
'pred.bull': 'Bullish',
'pred.bear': 'Bearish',
'pred.wr7d': 'Last 7 Days',
'pred.wr30d': 'Last 30 Days',
'pred.wrAll': 'All Time',
'pred.confPrefix': 'Confidence',
'pred.pending': 'Pending',
'pred.method': 'Method: Predict the sign of 16:30 closing price minus the 09:15 opening price before market start. A positive value indicates a Bullish candle; a negative value indicates a Bearish candle.',
'nav.reports': 'Stock Deep-Dive',
'nav.reports.cap': '尋龍點金：個股深探',
's7.kick': 'AI DEEP-DIVE',
's7.title': 'Individual Stock Deep-Dive Reports',
's7.sub': 'Detailed AI-generated stock analysis reports covering fundamentals, technicals, valuation and action plans.',
's7.timeline': 'Report Timeline',
's7.noReport': 'Select a report from the timeline',
's7.search': 'Search ticker or name...',
's7.all': 'All',
's7.rating': 'Rating',
's7.target': 'Target',
's7.readFull': 'Read Full Report',
's7.vote.kick': 'COMMUNITY VOTE',
's7.vote.title': 'Vote for Next Week Deep-Dive',
's7.vote.sub': 'Each week we deep-dive one stock, chosen by community vote.',
's7.vote.btn': 'Vote',
's7.vote.voted': 'Voted',
's7.vote.count': '{0} votes',
's7.vote.label': 'Nominate a stock:',
's7.vote.criteria': '(Listed in HK > 3 yrs, Market Cap > 5B, Avg Daily Turnover > 10M)',
's7.vote.hint': 'One vote per week, changeable. Voting signals research interest only, not investment advice.',
's7.vote.placeholder': 'Search ticker or name...',
's7.vote.success': 'Vote recorded!',
's7.vote.changed': 'Nomination changed!',
's7.vote.eligible': 'This stock was covered within 90 days and is not eligible yet.',
's7.vote.invalid': 'Please select a valid stock.',
's7.disc': '⚠️ DISCLAIMER: This report is AI-generated for reference and educational purposes only. It does not constitute investment advice. Investment involves risks.',
's7.past.kick': 'PAST RECORDS',
's7.past.title': 'Previous Weekly Picks',
's7.past.winner': 'Weekly Pick',
's7.past.votes': '{0} / {1} votes',
's7.past.read': 'Read report →',
's7.past.pending': 'Voting in progress...',
's7.past.empty': 'No past records yet',
'nav.dividend': 'High Dividend',
'nav.dividend.cap': '好息之途',
'div.kick': 'HIGH DIVIDEND',
'div.title': 'Dividend Safety Screener',
'div.sub': 'Screening for high-yield, stable-payout, and reasonably valued long-term dividend stocks. Safety score is based on yield, 5Y avg yield, PE, market cap, and payout ratio.',
'div.method': 'Method: 5-Pillar Safety Score (25/25/20/15/15); click table headers to sort.',
'c.code': 'Code',
'c.name': 'Name',
'c.price': 'Price',
'c.yield': 'Div Yield',
'c.avg5y': '5Y Avg Yield',
'c.payout': 'Payout Ratio',
'c.pe': 'PE Ratio',
'c.mcap': 'Mkt Cap(B)',
'c.score': 'Safety Score',
'f.yield': 'Min Yield',
'f.score': 'Min Score',
'f.search': 'Search code or name',
'f.any': 'Any',
'c.dist_high': 'Dist 52W High',
'c.dist_low': 'Dist 52W Low',
}
};

/* ---------- built-in fallback (used only if data/*.json is unavailable) ---------- */
var FALLBACK = {
    asOf: null,
    ticker: [
        { code:'HSI', zh:'恒生指數', en:'HSI', px:25838.62, chg:1.24, prev:25521.37 },
        { code:'HSTECH', zh:'恒生科技', en:'HSTECH', px:5672.40, chg:1.86, prev:5568.8 },
        { code:'0700', zh:'騰訊', en:'Tencent', px:458.20, chg:2.15, prev:448.6 },
        { code:'USDHKD', zh:'美元兌港元', en:'USD/HKD', px:7.812, chg:-0.02, prev:7.812, d:3 }
    ],
    hsi: { px:25838.62, chg:1.24, prev:25521.37, open:25560.20, high:25871.90, low:25533.10 },
    kpis: { hstech:{px:5672.40,chg:1.86}, hscei:{px:9156.33,chg:0.92}, turnover:2134, south:92.4, southDays:9 },
    breadth: { up:34, flat:13, down:21 },
    highlights: { zh:['內置示範數據:北水連續九日淨流入。','內置示範數據:成交額連續五日突破二千億。'],
        en:['Built-in demo: nine straight days of southbound net buying.','Built-in demo: turnover above HK$200B for five sessions.'] },
    stocks: [
        { c:'0700', zh:'騰訊控股', en:'Tencent', px:458.2, chg:2.15, v:8, m:9, q:9, t:8, tags:{zh:['AI 概念'],en:['AI theme']}, note:{zh:'內置示範數據。',en:'Built-in demo data.'} },
        { c:'1299', zh:'友邦保險', en:'AIA', px:62.85, chg:0.88, v:6, m:5, q:9, t:5, tags:{zh:['質素之選'],en:['Quality']}, note:{zh:'內置示範數據。',en:'Built-in demo data.'} }
    ],
    ai: { score:64,
        lines:{ zh:['內置示範:模型顯示短線動能轉強,估值仍處十年中位數以下。'], en:['Built-in demo: short-term momentum improving; valuation below its 10-year median.'] },
        reports:[ { date:'2026-08-05', model:'Qwen3-Max', sent:'bull', conf:62, read:6,
            zhT:'內置示範報告:恒指情境推演', enT:'Built-in demo report: HSI scenarios',
            zhA:'未能載入數據檔時顯示的示範內容。', enA:'Placeholder shown when the data file cannot be loaded.',
            tags:{zh:['示範'],en:['Demo']} } ] },
    macro: {
    hibor:{o:3.92,m1:3.86,m3:3.71}, us3:{v:4.05,c:0.0}, us2:{v:3.92,c:-0.1}, us10:{v:4.28,c:-0.4}, usdhkd:7.812, usdcnh:7.14,
    gold:{v:2412.5,c:0.4}, brent:{v:78.4,c:-0.6}, vix:{v:14.2,c:-3.1}, dxy:{v:102.8,c:0.1},
    short:16.8, sbT:92.4, sbY:6128,
    perf:{ HSI:{m1:3.2,m3:8.9,ytd:14.6}, HSTECH:{m1:5.1,m3:12.4,ytd:21.3}, HSCEI:{m1:2.8,m3:7.5,ytd:12.9} },
    sectors:[ {zh:'半導體',en:'Semiconductors',c:1.8,tv:4.2e10},{zh:'黃金',en:'Gold',c:0.6,tv:3.1e10},{zh:'加密貨幣',en:'Crypto',c:-0.4,tv:2.2e10},{zh:'鋰電池',en:'Lithium Battery',c:-0.8,tv:1.5e10} ]
    },
    options: null,
    hsi_hist: null,
    fut_hist: null
};

var DATA = FALLBACK, usingFallback = true;

function normalize(j) {
    var d = Object.assign({}, FALLBACK, j);
    d.stocks = (d.stocks || []).map(function (s) {
        s.comp = +(((s.v||0)+(s.m||0)+(s.q||0)+(s.t||0))/4).toFixed(1);
        return s;
    });
    return d;
}

var DATA_FILES = { overview: 'data/overview.json', factors: 'data/factors.json', ai: 'data/ai.json', macro: 'data/macro.json' };

function loadData() {
    return Promise.all(Object.keys(DATA_FILES).map(function (k) {
        return fetch(DATA_FILES[k], { cache: 'no-cache' })
            .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
            .catch(function (e) { console.warn('[data] ' + k + ' unavailable, using built-in slice:', e); return null; });
    })).then(function (res) {
        var ov = res[0], fa = res[1], ai = res[2], ma = res[3];
        var merged = Object.assign({}, FALLBACK);
        if (ov) Object.assign(merged, ov);
        if (fa) {
            Object.assign(merged, fa);
            merged.verdict = {
            score: fa.hsi_score != null ? +fa.hsi_score : 0,
            decision: fa.decision || 'neutral',
            emoji: fa.decision_emoji || '🟡',
            zh: fa.decision_label || '中性',
            en: fa.decision_label_en || 'Neutral',
            dir: fa.today_dir || 'neutral'
            };
        }
        if (ai) merged.ai = ai;
        if (ma) merged.macro = ma;
        merged.asOf = (ov && ov.asOf) || merged.asOf || null;
        DATA = normalize(merged);
        usingFallback = !ov && !fa && !ai && !ma;
    });
}

/* ---------- theme / language ---------- */
function setTheme(th) {
    document.documentElement.dataset.theme = th;
    store.set('hkp-theme', th);
    renderFactorRows(); renderMarket(); drawChart(1);
    animateTab(state.tab);
}

function applyI18n() {
    document.documentElement.lang = L() === 'zh' ? 'zh-HK' : 'en';
    document.title = L() === 'zh' ? 'hkstock.observer — 港股數據研究站' : 'hkstock.observer — HK Equities Research';
    $$('[data-i18n]').forEach(function (el) { el.textContent = t(el.dataset.i18n); });

    // Append vote criteria text dynamically
    var labelEl = $('[data-i18n="s7.vote.label"]');
    if (labelEl) {
        var next = labelEl.nextElementSibling;
        if (!next || !next.classList.contains('s7-criteria-text')) {
            var span = document.createElement('span');
            span.className = 's7-criteria-text';
            span.style.cssText = 'font-size:11px;color:var(--muted);margin-left:6px;font-weight:normal;';
            labelEl.insertAdjacentElement('afterend', span);
        }
        labelEl.nextElementSibling.textContent = ' ' + t('s7.vote.criteria');
    }

$('#langBtn').textContent = L() === 'zh' ? 'EN' : '中文';
    if (state.tab === 'prediction' && PRED_DATA) {
        renderPredictions(PRED_DATA);
    }
    if (state.tab === 'reports' && REPORTS_DATA) {
        renderReports();
        renderVoteChart();
        /* Swap iframe src if a report is selected */
        if (S7_SELECTED) {
            var reports = (REPORTS_DATA && REPORTS_DATA.reports) || [];
            var report = reports.find(function(r) {
                return r.ticker === S7_SELECTED.ticker && r.report_date === S7_SELECTED.date;
            });
            if (report) {
                var iframe = $('#s7Iframe');
                var filename = L() === 'zh' ? report.filename_zh : report.filename_en;
                if (iframe) iframe.src = 'public/reports/' + filename;
            }
        }
    }
}



/* ---------- reveal + count-up ---------- */
var io = new IntersectionObserver(function (es) {
    es.forEach(function (en) {
        if (!en.isIntersecting) return;
        en.target.classList.add('in');
        $$('.count', en.target).forEach(runCount);
        if (en.target.classList.contains('count')) runCount(en.target);
        io.unobserve(en.target);
    });
}, { threshold: .12 });
function observe(root) { $$('.rv,.count', root).forEach(function (el) { if (!el.classList.contains('in')) io.observe(el); }); }
function runCount(el) {
    if (el.dataset.done) return; el.dataset.done = '1';
    var to = parseFloat(el.dataset.to), dec = +(el.dataset.dec || 0), t0 = performance.now(), dur = RM ? 1 : 950;
    (function step(now) {
        var p = clamp((now - t0) / dur, 0, 1), e = 1 - Math.pow(1 - p, 3);
        el.textContent = fmt(to * e, dec);
        if (p < 1) requestAnimationFrame(step);
    })(t0);
}

function animateTab(id) {
    if (id === 'overview') requestAnimationFrame(function () { fitCanvas(); animateChart(); });
    if (id === 'ai') requestAnimationFrame(function () { animateGauge(); animateConf(); });
    if (id === 'data') requestAnimationFrame(animateMdBars);
}
/* ---------- tabs ---------- */
var TABS = ['overview', 'factors', 'ai', 'data', 'prediction', 'reports', 'dividend', 'quotes', 'dugu'];
function setTab(id, push) {
    if (TABS.indexOf(id) < 0) id = 'overview';
    state.tab = id;
    $$('.tab').forEach(function (b) { b.setAttribute('aria-selected', b.dataset.tab === id ? 'true' : 'false'); });
    $$('.panel').forEach(function (p) { p.classList.toggle('active', p.id === 'panel-' + id); });
    if (push !== false) { try { history.replaceState(null, '', '#' + id); } catch (e) {} }
    observe($('#panel-' + id));
    animateTab(id); 
    //initAds();
    window.scrollTo({ top: 0, behavior: RM ? 'auto' : 'smooth' });
    if (id === 'overview') requestAnimationFrame(function () { fitCanvas(); animateChart(); });
    if (id === 'ai') requestAnimationFrame(function () { animateGauge(); animateConf(); });
    if (id === 'data') requestAnimationFrame(animateMdBars);
    if (id === 'prediction') {
        // Delay slightly to ensure panel is visible and canvas has dimensions
        setTimeout(function() {
            if (typeof PRED_DATA !== 'undefined' && PRED_DATA) {
                renderPredictions(PRED_DATA);
            } else {
                loadPredictions();
            }
        }, 100);
    }
    if (id === 'reports') {loadReports();}
    window.scrollTo({ top: 0, behavior: RM ? 'auto' : 'smooth' });
}

/* ---------- ticker (Point 1: show absolute value + %) ---------- */
function renderTicker() {
    var one = (DATA.ticker || []).map(function (d) {
        var up = d.chg >= 0;
        /* XAU & FX rates: chg is always 0 → hide the ▲/▼ (+x.xx%) part */
        var cd = String(d.code || ''), en = String(d.en || '');
        var isStatic = cd === 'XAU' || cd.indexOf('USD') === 0 || en.indexOf('USD') === 0 || /gold/i.test(en);
        var chgHtml = '';
        if (!isStatic) {
            var diffStr = '';
            if (d.prev != null && d.px != null && d.px !== d.prev) {
                var diff = d.px - d.prev;
                var sign = diff >= 0 ? '+' : '';
                diffStr = ' ' + sign + fmt(diff, d.d != null ? d.d : 2);
            }
            chgHtml = ' <span style="color:' + (up ? 'var(--up)' : 'var(--down)') + '">' +
                (up ? '▲' : '▼') + diffStr + ' (' + (up ? '+' : '') + fmt(d.chg, 2) + '%)' +
                '</span>';
        }
        return '<span class="titem"><span class="nm">' + pick(d) + '</span> <b>' + fmt(d.px, d.d != null ? d.d : 2) + '</b>' + chgHtml + '</span>';
    }).join('');
    $('#tickerTrack').innerHTML = one + one;
}

/* ---------- overview ---------- */
function fmtAsOf() {
    var el = $('#asOf'); if (!el) return;
    if (!DATA.asOf) { el.textContent = '—'; return; }
    var d = new Date(DATA.asOf);
    el.textContent = isNaN(d.getTime()) ? DATA.asOf :
        d.toLocaleString(L() === 'zh' ? 'zh-HK' : 'en-GB', { year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit' });
}

/* Point 1: chgPill now shows absolute value + % */
function chgPill(el, c, px, prev) {
    if (!el) return;
    el.className = 'chg ' + (c >= 0 ? 'up' : 'down');
    var diffStr = '';
    if (px != null && prev != null) {
        var diff = px - prev;
        var sign = diff >= 0 ? '+' : '';
        diffStr = sign + fmt(diff, 2) + ' ';
    }
    el.textContent = (c >= 0 ? '▲ ' : '▼ ') + diffStr + '(' + (c >= 0 ? '+' : '') + fmt(Math.abs(c), 2) + '%)';
}

function renderOverview() {
    var h = DATA.hsi, k = DATA.kpis, b = DATA.breadth;
    function txt(sel, v) { var el = $(sel); if (el) el.textContent = v; }

    txt('#hsiName', t('s1.hsi'));
    txt('#hsiPx', fmt(h.px));
    chgPill($('#hsiChg'), h.chg, h.px, h.prev);
    txt('#mPrev', fmt(h.prev)); txt('#mOpen', fmt(h.open));
    txt('#mHigh', fmt(h.high)); txt('#mLow', fmt(h.low));
    /* #mVol 已自 HTML 移除，不再寫入 */

    txt('#kHstech', fmt(k.hstech.px));
    chgPill($('#kHstechChg'), k.hstech.chg, k.hstech.px, DATA.hstech ? DATA.hstech.prev : null);
    txt('#kHscei', fmt(k.hscei.px));
    chgPill($('#kHsceiChg'), k.hscei.chg, k.hscei.px, DATA.hscei ? DATA.hscei.prev : null);
    // 北水 (Southbound) — single source: macro.json (fetch_south_from_feather)
    var sb = DATA.macro || {};
    var sbT = (sb.sbT != null) ? sb.sbT : k.south;
    var sbDays = (sb.sbDays != null) ? sb.sbDays : (k.southDays || 0);
    var southTitleEl = $('#kSouthTitle');
    if (southTitleEl) {
    southTitleEl.textContent = t('kpi.south.title').replace('{0}', sbDays);
    }
    txt('#kSouth', sgn(sbT) + fmtB(sbT)); txt('#kTurn', fmtB(k.turnover));
    var sbY = sb.sbY != null ? sb.sbY : 0;
    txt('#kSouthYtd', t('d.sbY') + ' ' + sgn(sbY) + fmtB(sbY));
    var kSouthEl = $('#kSouth');
    if (kSouthEl) kSouthEl.className = 'kpi-val ' + (sbT >= 0 ? 'up' : 'down');
    txt('#kSouthDays', String(sbDays));

    var tot = b.up + b.flat + b.down || 1;
    var bu = $('#bUpBar'), bf = $('#bFlatBar'), bd = $('#bDownBar');
    if (bu) bu.style.width = (b.up / tot * 100) + '%';
    if (bf) bf.style.width = (b.flat / tot * 100) + '%';
    if (bd) bd.style.width = (b.down / tot * 100) + '%';
    txt('#bUp', b.up); txt('#bFlat', b.flat); txt('#bDown', b.down);

    var hl = $('#hlList');
    if (hl) hl.innerHTML = (pick(DATA.highlights) || []).map(function (s) { return '<li>' + s + '</li>'; }).join('');
    txt('#mnShort', fmt(DATA.macro.short, 1) + '%');
    txt('#rangeLabel', chart.range);
    fmtAsOf();

    var badge = $('#dataBadge');
    if (badge) {
        badge.classList.toggle('warn', usingFallback);
        if (usingFallback) badge.textContent = t('err.fallback'); else applyI18nBadge();
    }
    if (typeof renderOptions === 'function') renderOptions();
}

/* Point 2: show "Updated on yyyy-mm-dd hh:mm" behind badge (two rows on mobile) */
function applyI18nBadge() {
    if (!usingFallback) {
        var dateStr = '';
        if (DATA.asOf) {
            var d = new Date(DATA.asOf);
            if (!isNaN(d.getTime())) {
                var y = d.getFullYear();
                var mo = String(d.getMonth() + 1).padStart(2, '0');
                var day = String(d.getDate()).padStart(2, '0');
                var hh = String(d.getHours()).padStart(2, '0');
                var mm = String(d.getMinutes()).padStart(2, '0');
                dateStr = y + '-' + mo + '-' + day + ' ' + hh + ':' + mm;
            }
        }
        $('#dataBadge').innerHTML = '<span class="asof-l">' + t('common.afterhours') + '</span>' +
            (dateStr ? '<span class="asof-d">' + dateStr + '</span>' : '');
    }
}

/* Point 10: options strike wall (rev9: fixed legend layout and wall height) */
function renderOptions() {
    var card = $('#optCard'); if (!card) return;
    var o = DATA.options;
    if (!o) { card.style.display = 'none'; return; }
    card.style.display = '';
    card.style.height = 'auto'; card.style.overflow = 'visible';
    var h = DATA.hsi;
    var months = [t('s1.opts.m0'), t('s1.opts.m1'), t('s1.opts.m2')];
    
    /* symmetric scale → HSI line at exactly 50% */
    var dev = 0, i;
    for (i = 0; i < 3; i++) {
        var keys = ['a', 'b'];
        for (var k = 0; k < 2; k++) {
            var suffix = keys[k];
            if (o['call_strike_' + i + suffix] != null) dev = Math.max(dev, Math.abs(o['call_strike_' + i + suffix] - h.px));
            if (o['put_strike_' + i + suffix] != null)  dev = Math.max(dev, Math.abs(o['put_strike_' + i + suffix] - h.px));
        }
    }
    dev = (dev || 500) * 1.15;
    var minS = h.px - dev, range = dev * 2;
    function pos(v) { return (v - minS) / range * 100; }
    
    /* Emoji characters for legend */
    var ICON_A = '▌'; // Thick bar for A wall
    var ICON_B = '│'; // Thin bar for B wall
    //function getArrow(v) { return v > 0 ? '▲' : (v < 0 ? '▼' : '—'); }
    function getArrow(v) { return v > 0 ? '↑' : (v < 0 ? '↓' : '—'); }

    
    //var MONO = 'font-family:IBM Plex Mono,ui-monospace,monospace;font-size:10.5px;font-weight:600;letter-spacing:-.2px;color:var(--ink)';
    var MONO = 'font-family:Lucida Console,ui-monospace,monospace;font-size:11px;font-weight:400;letter-spacing:-0.1px;color:var(--ink)';
    var GRAD = 'linear-gradient(90deg,' +
        'color-mix(in srgb, var(--down) 16%, transparent) 0%,' +
        'color-mix(in srgb, var(--down) 55%, transparent) 50%,' +
        'color-mix(in srgb, var(--up) 55%, transparent) 50%,' +
        'color-mix(in srgb, var(--up) 14%, transparent) 100%)';
        
    var rows = $('#optRows');
    rows.style.cssText = 'position:relative;display:flex;flex-direction:column;gap:24px;padding:20px 0;height:auto;overflow:visible';
    
    /* HSI dashed line */
    var html = '<div style="position:absolute;top:10px;bottom:0;left:50%;width:0;border-left:2px dashed var(--accent);z-index:2;pointer-events:none">' +
        '<span style="position:absolute;top:-18px;left:0;transform:translateX(-50%);white-space:nowrap;color:var(--accent);font-weight:700;font-size:11px">HSI ' + fmt(h.px, 0) + '</span></div>';
        
    for (i = 0; i < 3; i++) {
        html += '<div style="position:relative;height:auto;overflow:visible">';
        html += '<div style="position:static;margin:0 0 8px;font-size:12px;color:var(--muted);letter-spacing:.4px">' + months[i] + '</div>';
        
        /* 1. Collect and sort all walls for this month */
        var walls = [];
        var csA = o['call_strike_' + i + 'a'], csB = o['call_strike_' + i + 'b'];
        var psA = o['put_strike_' + i + 'a'], psB = o['put_strike_' + i + 'b'];
        var cOiA = o['call_oi_chg_' + i + 'a'], cOiB = o['call_oi_chg_' + i + 'b'];
        var pOiA = o['put_oi_chg_' + i + 'a'], pOiB = o['put_oi_chg_' + i + 'b'];
        
        if (csA != null) walls.push({type:'call', strike:csA, oi:cOiA, id:'A'});
        if (csB != null) walls.push({type:'call', strike:csB, oi:cOiB, id:'B'});
        if (psA != null) walls.push({type:'put', strike:psA, oi:pOiA, id:'A'});
        if (psB != null) walls.push({type:'put', strike:psB, oi:pOiB, id:'B'});
        walls.sort(function(x, y) { return x.strike - y.strike; });
        
        /* Bar background (Walls are now INSIDE this div) */
        html += '<div style="position:relative;height:16px;border-radius:9px;background:' + GRAD + '">';
        
        /* 2. Render walls as absolute vertical lines */
        for (var w = 0; w < walls.length; w++) {
            var wall = walls[w];
            var isA = wall.id === 'A';
            var p = pos(wall.strike);
            var wallColor = isA ? 'var(--ink)' : 'var(--muted)';
            var wallWidth = isA ? '4px' : '2px'; 
            var wallOpacity = isA ? 0.85 : 0.5;
            // top:0 and bottom:0 now correctly stretch to 16px because parent is 16px
            var wallStyle = 'position:absolute;top:0;bottom:0;width:' + wallWidth + ';margin-left:-' + (isA ? '1px' : '0.5px') + ';border-radius:1px;background:' + wallColor + ';opacity:' + wallOpacity + ';left:' + p.toFixed(2) + '%';
            html += '<span style="' + wallStyle + '"></span>';
        }
        
        html += '</div>'; /* end bar */
        
        /* 3. Render Fixed Legend below the bar */
        var leftWalls = walls.slice(0, 2);
        var rightWalls = walls.slice(2, 4);
        
        html += '<div style="display:flex;justify-content:space-between;margin-top:6px;' + MONO + '">';
        
        /* Left side (first 2 strikes) */
        html += '<div style="display:flex;gap:16px;">';
        leftWalls.forEach(function(wall) {
            var icon = wall.id === 'A' ? ICON_A : ICON_B;
            var arrow = getArrow(wall.oi);
            var oiStr = Math.abs(wall.oi || 0);
            html += '<span style="white-space:nowrap">' + icon + Math.round(wall.strike) + ' ' + arrow + oiStr + '</span>';
        });
        html += '</div>';
        
        /* Right side (last 2 strikes) */
        html += '<div style="display:flex;gap:16px;">';
        rightWalls.forEach(function(wall) {
            var icon = wall.id === 'A' ? ICON_A : ICON_B;
            var arrow = getArrow(wall.oi);
            var oiStr = Math.abs(wall.oi || 0);
            html += '<span style="white-space:nowrap">' + icon + Math.round(wall.strike) + ' ' + arrow + oiStr + '</span>';
        });
        html += '</div>';
        
        html += '</div>'; /* end legend */
        html += '</div>'; /* end month row */
    }
    
    rows.innerHTML = html;
}
/* ---------- canvas chart (Point 6, 8: candlestick + futures line + turnover histogram, daily only) ---------- */
var cvs = $('#chartCv'), ctx = cvs ? cvs.getContext('2d') : null, wrapEl = $('#chartWrap'), tip = $('#chartTip');
var chart = { range: '1Y', data: [], ohlc: [], futData: [], labels: [], dates: [], vols: [], prev: 25521.37 };
/* Point 8: range buttons are now 1M, 3M, 6M, 1Y, 2Y */
var RCFG = { '1M':{n:22}, '3M':{n:66}, '6M':{n:132}, '1Y':{n:252}, '2Y':{n:504} };

function genSeries() {
    var cfg = RCFG[chart.range] || RCFG['1Y'];
    var n = cfg.n;
    var fullHist = DATA.hsi_hist || [];
    var fullFut = DATA.fut_hist || [];

    /* If real history data is available, use it */
    if (fullHist.length >= 2) {
        var hist = fullHist.slice(-n);
        var fut = fullFut.slice(-n);
        chart.ohlc = hist;
        chart.data = hist.map(function (d) { return d.c; });
        chart.futData = fut.map(function (d) { return d.c; });
        chart.vols = hist.map(function (d) { return d.v || 0; });
        chart.dates = hist.map(function (d) { return d.t; });           /* yyyy-mm-dd (tooltip) */
        chart.labels = hist.map(function (d) { return d.t.slice(5); }); /* MM-DD (axis only) */
        chart.prev = DATA.hsi.prev;
        return;
    }

    /* Fallback: generate random walk (demo mode only) */
    var end = DATA.hsi.px, arr = [end], p = end, i;
    for (i = 1; i < n; i++) { p = p / (1 + (Math.random() - .484) * .016); arr.unshift(p); }
    chart.data = arr;
    chart.ohlc = arr.map(function (c, idx) {
        var o = idx > 0 ? arr[idx - 1] : c;
        return { o: o, h: Math.max(o, c) * 1.003, l: Math.min(o, c) * 0.997, c: c };
    });
    chart.futData = [];
    chart.vols = Array.from({ length: n }, function () { return Math.random(); });

    var lbl = [], dts = [], now = new Date();
    for (i = 0; i < n; i++) {
      var d = new Date(now);
      d.setDate(d.getDate() - Math.round(n - 1 - i));
      dts.push(d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'));
      lbl.push((d.getMonth() + 1) + '/' + d.getDate());
    }
    chart.dates = dts;
    chart.labels = lbl;
    chart.prev = DATA.hsi.prev;
}

function fitCanvas() {
    if (!cvs || !ctx || !wrapEl) return;
    var d = devicePixelRatio || 1, w = wrapEl.clientWidth, h = wrapEl.clientHeight;
    cvs.width = w * d; cvs.height = h * d; ctx.setTransform(d, 0, 0, d, 0, 0);
}

function drawChart(prog, hov) {
    if (!ctx || !wrapEl || !tip) return;
    if (prog == null) prog = 1; if (hov == null) hov = -1;
    var w = wrapEl.clientWidth, h = wrapEl.clientHeight; if (w < 10) return;
    ctx.clearRect(0, 0, w, h);

    var d = chart.data, ohlc = chart.ohlc, n = d.length;
    if (n < 2) return;
    var vis = Math.max(2, Math.ceil(n * prog));
    var padL = 6, padR = 58, padT = 14, volH = h * .14, xlabH = 20, plotH = h - padT - volH - xlabH - 8;

    /* Y-range from OHLC + futures + prev close */
    var allP = [];
    for (var i = 0; i < vis; i++) {
        if (ohlc[i]) { allP.push(ohlc[i].h, ohlc[i].l); } else { allP.push(d[i]); }
        if (chart.futData[i] != null) allP.push(chart.futData[i]);
    }
    allP.push(chart.prev);
    var mn = Math.min.apply(null, allP), mx = Math.max.apply(null, allP);
    var pad = (mx - mn) * .08 || 1; mn -= pad; mx += pad;

    var X = function (i) { return padL + i * (w - padL - padR) / (n - 1); };
    var Y = function (v) { return padT + (mx - v) / (mx - mn) * plotH; };
    var cLine = css('--line'), cMut = css('--muted'), cUp = css('--up'), cDn = css('--down'), cAcc = css('--accent');

    /* Grid lines */
    ctx.font = '10.5px IBM Plex Mono'; ctx.textAlign = 'left';
    for (var g = 0; g <= 4; g++) {
        var gv = mn + (mx - mn) * g / 4, gy = Y(gv);
        ctx.strokeStyle = cLine; ctx.globalAlpha = .55; ctx.setLineDash([3, 4]);
        ctx.beginPath(); ctx.moveTo(padL, gy); ctx.lineTo(w - padR + 8, gy); ctx.stroke();
        ctx.setLineDash([]); ctx.globalAlpha = 1;
        ctx.fillStyle = cMut; ctx.fillText(fmt(gv, 0), w - padR + 14, gy + 3);
    }

    /* Previous close dashed line */
    var yp = Y(chart.prev);
    ctx.strokeStyle = cMut; ctx.setLineDash([6, 5]);
    ctx.beginPath(); ctx.moveTo(padL, yp); ctx.lineTo(w - padR + 8, yp); ctx.stroke(); ctx.setLineDash([]);

    /* Turnover histogram (bottom) */
    var vb = plotH + padT + 10;
    var maxVol = Math.max.apply(null, chart.vols) || 1;
    for (i = 0; i < vis; i++) {
        var bw = Math.max(1, (w - padL - padR) / n * .62);
        var isUp = ohlc[i] ? ohlc[i].c >= ohlc[i].o : (d[i] >= (d[i - 1] != null ? d[i - 1] : d[i]));
        ctx.fillStyle = isUp ? cUp : cDn;
        ctx.globalAlpha = .45;
        var vh = (chart.vols[i] / maxVol) * volH;
        ctx.fillRect(X(i) - bw / 2, vb + volH - vh, bw, vh);
        ctx.globalAlpha = 1;
    }

    /* Candlesticks for HSI */
    bw = Math.max(2, (w - padL - padR) / n * .62);
    for (i = 0; i < vis; i++) {
        var bar = ohlc[i];
        if (!bar) continue;
        var x = X(i);
        var up = bar.c >= bar.o;
        ctx.strokeStyle = ctx.fillStyle = up ? cUp : cDn;
        /* Wick */
        ctx.beginPath(); ctx.moveTo(x, Y(bar.h)); ctx.lineTo(x, Y(bar.l)); ctx.lineWidth = 1; ctx.stroke();
        /* Body */
        var yO = Y(bar.o), yC = Y(bar.c);
        var bodyH = Math.max(1, Math.abs(yC - yO));
        ctx.fillRect(x - bw / 2, Math.min(yO, yC), bw, bodyH);
    }

    /* Blue line for HSI Futures */
    if (chart.futData && chart.futData.length >= vis) {
        ctx.beginPath();
        ctx.strokeStyle = '#4da6ff';
        ctx.lineWidth = 1.5;
        var started = false;
        for (i = 0; i < vis; i++) {
            if (chart.futData[i] != null) {
                var fx = X(i), fy = Y(chart.futData[i]);
                if (!started) { ctx.moveTo(fx, fy); started = true; }
                else ctx.lineTo(fx, fy);
            }
        }
        ctx.stroke();
        ctx.lineWidth = 1;
    }

    /* Last point glow */
    if (prog >= 1) {
        var lx = X(vis - 1), ly = Y(d[vis - 1]);
        ctx.beginPath(); ctx.arc(lx, ly, 4, 0, 7); ctx.fillStyle = cAcc; ctx.fill();
        ctx.beginPath(); ctx.arc(lx, ly, 9, 0, 7); ctx.strokeStyle = cAcc; ctx.globalAlpha = .35; ctx.stroke(); ctx.globalAlpha = 1;
    }

    /* X-axis labels */
    ctx.fillStyle = cMut; ctx.textAlign = 'center';
    for (g = 0; g <= 5; g++) {
        var li = Math.round((n - 1) * g / 5);
        ctx.fillText(chart.labels[li] || '', padL + li * (w - padL - padR) / (n - 1), h - 6);
    }

    /* Hover tooltip */
    if (hov >= 0 && hov < n) {
        var hx = X(hov), hy = Y(d[hov]);
        ctx.strokeStyle = cMut; ctx.setLineDash([4, 4]);
        ctx.beginPath(); ctx.moveTo(hx, padT); ctx.lineTo(hx, padT + plotH + volH + 6); ctx.stroke(); ctx.setLineDash([]);
        ctx.beginPath(); ctx.arc(hx, hy, 4.5, 0, 7); ctx.fillStyle = css('--gold'); ctx.fill();
        var chg = (d[hov] - chart.prev) / chart.prev * 100;
        tip.style.display = 'block';
        var fv = chart.futData[hov], tv = chart.vols[hov];
        tip.innerHTML = '<div class="tr"><span>' + t('s1.ttT') + '</span> <b>' + (chart.dates[hov] || chart.labels[hov] || '') + '</b></div>' +
          '<div class="tr"><span>' + t('s1.hsiShort') + '</span> <b>' + fmt(d[hov]) + '</b></div>' +
          (fv != null ? '<div class="tr"><span>' + t('s1.ttF') + '</span> <b>' + fmt(fv) + '</b></div>' : '') +
          (tv ? '<div class="tr"><span>' + t('s1.ttV') + '</span> <b>' + fmtB(tv / 1e8) + '</b></div>' : '');
        tip.style.left = clamp(hx + 14, 4, w - tip.offsetWidth - 8) + 'px';
        tip.style.top = Math.max(6, hy - 70) + 'px';
    } else tip.style.display = 'none';
}

function animateChart() {
    if (RM) { drawChart(1); return; }
    var t0 = performance.now(), dur = 680;
    (function f(now) { var p = clamp((now - t0) / dur, 0, 1); drawChart(1 - Math.pow(1 - p, 3)); if (p < 1) requestAnimationFrame(f); })(t0);
}

/* ---------- factor matrix (Tab 2) ---------- */
var FACTOR_KEYS = ['cf', 'bq', 'fn', 'tc', 'vp'];
var fSort = { k:'comp', dir:1 }, fFilter = 'all', fSel = '';

function renderFactors() {
    var dec = DATA.decision || 'neutral', emoji = DATA.decision_emoji || '🟡';
    var labelZh = DATA.decision_label || '中性', labelEn = DATA.decision_label_en || 'Neutral';
    var score = DATA.hsi_score || 0, overall = DATA.overall || '';
    $('#fVerdict').innerHTML =
        '<div class="v-emoji">' + emoji + '</div>' +
        '<div class="v-text"><h2>' + (L()==='zh' ? '大市判決：' + labelZh : 'Market Verdict: ' + labelEn) + '</h2>' +
        '<p>' + overall + '</p></div>' +
        '<div class="v-score"><div class="num ' + (score >= 0 ? 'up' : 'down') + '">' + (score >= 0 ? '+' : '') + fmt(score, 2) + '</div>' +
        '<div class="lbl">HSI Score</div></div>';
    renderFactorRows();
}

function renderFactorHead() {
    function arr(k) {
        if (fSort.k !== k) return '';
        var asc = (k === 'c') ? (fSort.dir === 1) : (fSort.dir === -1);
        return ' <span class="arr">' + (asc ? '▲' : '▼') + '</span>';
    }
    var h = '<th data-k="c">' + t('s2.stock') + arr('c') + '</th><th>' + t('s2.px') + '</th>';
    FACTOR_KEYS.forEach(function (k) {
        h += '<th data-k="' + k + '">' + t('f.' + k) + arr(k) + '</th>';
    });
    h += '<th data-k="comp" style="color:var(--gold)">' + t('s2.comp') + arr('comp') + '</th>';
    $('#fHead').innerHTML = h;
}

function filteredStocks() {
    var list = (DATA.stocks || []).slice();
    if (fFilter !== 'all') {
        list.sort(function (a, b) { return (b[fFilter] || 0) - (a[fFilter] || 0); });
        list = list.slice(0, 10);
    }
    var k = fSort.k, dir = fSort.dir;
    list.sort(function (a, b) {
        if (k === 'c') return String(a[k] || '').localeCompare(String(b[k] || '')) * dir;
        return ((b[k] || 0) - (a[k] || 0)) * dir;
    });
    return list;
}

function renderFactorRows() {
    renderFactorHead();
    $('#fBody').innerHTML = filteredStocks().map(function (s) {
        var up = s.chg >= 0;
        return '<tr data-c="' + s.c + '" class="' + (s.c === fSel ? 'sel' : '') + '">' +
            '<td class="nm"><b>' + pick(s) + '</b> <i>' + s.c + '.HK</i></td>' +
            '<td><span class="num">' + fmt(s.px) + '</span> <span class="chg ' + (up ? 'up' : 'down') + '">' + (up ? '▲' : '▼') + fmt(Math.abs(s.chg), 2) + '%</span></td>' +
            FACTOR_KEYS.map(function (k) { return '<td><span class="heat" style="' + heat(s[k] || 5) + '">' + fmt(s[k] || 5, 1) + '</span></td>'; }).join('') +
            '<td><span class="comp-badge" style="color:var(--gold)">' + fmt(s.comp, 2) + '</span></td></tr>';
    }).join('');
}

function heat(score) {
    var tt = score / 10, hue = 145 - 137 * tt;
    return isDark()
        ? 'background:hsl(' + hue + ' 75% 52% / .2);color:hsl(' + hue + ' 90% 72%)'
        : 'background:hsl(' + hue + ' 72% 45% / .15);color:hsl(' + hue + ' 72% 30%)';
}

/* ---------- Radar Chart Canvas ---------- */
function drawRadar(canvas, scores, labels) {
    var ctx2 = canvas.getContext('2d');
    var dpr = window.devicePixelRatio || 1;
    var rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr; canvas.height = rect.height * dpr;
    ctx2.scale(dpr, dpr);
    var w = rect.width, h = rect.height, cx = w / 2, cy = h / 2;
    var r = Math.min(w, h) / 2 - 40;
    ctx2.clearRect(0, 0, w, h);
    var n = 5, angleStep = (Math.PI * 2) / n, startAngle = -Math.PI / 2;
    function getPoint(i, val) {
        var angle = startAngle + i * angleStep, dist = (val / 10) * r;
        return { x: cx + dist * Math.cos(angle), y: cy + dist * Math.sin(angle) };
    }
    ctx2.strokeStyle = css('--line'); ctx2.lineWidth = 1;
    for (var level = 1; level <= 3; level++) {
        ctx2.beginPath();
        for (var i = 0; i < n; i++) {
            var p = getPoint(i, level * (10 / 3));
            if (i === 0) ctx2.moveTo(p.x, p.y); else ctx2.lineTo(p.x, p.y);
        }
        ctx2.closePath(); ctx2.stroke();
    }
    for (i = 0; i < n; i++) {
        p = getPoint(i, 10);
        ctx2.beginPath(); ctx2.moveTo(cx, cy); ctx2.lineTo(p.x, p.y); ctx2.stroke();
    }
    ctx2.beginPath();
    for (i = 0; i < n; i++) {
        p = getPoint(i, scores[i]);
        if (i === 0) ctx2.moveTo(p.x, p.y); else ctx2.lineTo(p.x, p.y);
    }
    ctx2.closePath();
    ctx2.fillStyle = css('--gold') + '33'; ctx2.fill();
    ctx2.strokeStyle = css('--gold'); ctx2.lineWidth = 2.5; ctx2.stroke();
    ctx2.font = 'bold 13px ' + css('--body');
    ctx2.textAlign = 'center'; ctx2.textBaseline = 'middle';
    for (i = 0; i < n; i++) {
        p = getPoint(i, scores[i]);
        ctx2.beginPath(); ctx2.arc(p.x, p.y, 4, 0, Math.PI * 2);
        ctx2.fillStyle = css('--gold'); ctx2.fill();
        var lp = getPoint(i, 11.5);
        ctx2.fillStyle = css('--ink'); ctx2.fillText(labels[i], lp.x, lp.y);
    }
}

function openRadarModal(stock) {
    if (!$('#modalRadar')) return;
    $('#radarTitle').textContent = pick(stock) + ' (' + stock.c + '.HK)';
    openModal('#modalRadar');
    var scores = FACTOR_KEYS.map(function (k) { return stock[k] || 5; });
    var labels = FACTOR_KEYS.map(function (k) { return t('f.' + k); });
    setTimeout(function () { drawRadar($('#radarCv'), scores, labels); }, 50);
    var sigs = stock.signals || [];
    if (sigs.length) {
        $('#radarSignals').innerHTML = '<h4>' + t('s2.signals') + '</h4><ul>' +
            sigs.map(function (s) {
                var parts = s.match(/(.+) \(([+-]?\d+\.\d+)\)/);
                var msg = parts ? parts[1] : s, pts = parts ? parts[2] : '';
                var cls = parseFloat(pts) > 0 ? 'up' : (parseFloat(pts) < 0 ? 'down' : '');
                return '<li><span class="sig-msg">' + msg + '</span> <span class="sig-pts ' + cls + '">' + (pts ? (pts > 0 ? '+' : '') + pts : '') + '</span></li>';
            }).join('') + '</ul>';
    } else {
        $('#radarSignals').innerHTML = '<p style="color:var(--muted)">' + (L() === 'zh' ? '暫無明顯信號' : 'No significant signals') + '</p>';
    }
}

/* ---------- AI ---------- */
var aiIdx = 0, typeTimer = null;
function renderAI() {
    var ai = DATA.ai || FALLBACK.ai, sc = ai.score || 50;
    $('#gWord').textContent = sc >= 60 ? t('s3.bull') : (sc >= 45 ? t('s3.neutral') : t('s3.bear'));
    $('#gWord').className = 'g-word ' + (sc >= 60 ? 'up' : (sc < 45 ? 'down' : ''));
    $('#aiCards').innerHTML = (ai.reports || []).map(function (r) {
        var sk = r.sent === 'bull' ? 's3.bull' : r.sent === 'bear' ? 's3.bear' : r.sent === 'caut' ? 's3.caut' : 's3.neutral';
        var cls = r.sent === 'bull' ? 'bull' : r.sent === 'bear' ? 'bear' : 'neutral';
        return '<div class="card report rv">' +
            '<div class="top"><span class="sent ' + cls + '">' + t(sk) + '</span> <span class="model-badge">' + r.model + '</span></div>' +
            '<h4>' + pick({ zh: r.zhT, en: r.enT }) + '</h4>' +
            '<p>' + pick({ zh: r.zhA, en: r.enA }) + '</p>' +
            '<div><div style="display:flex;justify-content:space-between;font-size:11px;color:var(--muted);margin-bottom:4px"><span>' + t('s3.conf') + '</span> <b class="num">' + r.conf + '%</b></div><div class="conf"><i data-w="' + r.conf + '"></i></div></div>' +
            '<div class="meta"><span>📅 ' + r.date + '</span> <span>⏱ ' + r.read + ' ' + t('s3.min') + '</span>' + 
            (pick(r.tags) || []).map(function (g) { return ' <span>#' + g + '</span>'; }).join('') + 
            '</div>' +
            '</div>';
    }).join('');
    observe($('#panel-ai'));
    typeLine();
}

function animateGauge() {
    var sc = (DATA.ai || FALLBACK.ai).score || 50;
    $('#gFill').style.strokeDashoffset = 251.3 * (1 - sc / 100);
    $('#gNeedle').style.transform = 'rotate(' + (-90 + sc * 1.8) + 'deg)';
    $('#gScore').textContent = sc;
}

function animateConf() {
    requestAnimationFrame(function () {
        $$('#aiCards .conf i').forEach(function (i) { i.style.width = i.dataset.w + '%'; });
    });
}

function typeLine() {
    clearInterval(typeTimer);
    var lines = (DATA.ai || FALLBACK.ai).lines[L()] || [];
    var line = lines[aiIdx % lines.length] || '';
    var el = $('#aiLine');
    if (RM) { el.textContent = line; return; }
    el.textContent = ''; var i = 0;
    typeTimer = setInterval(function () {
        el.textContent = line.slice(0, ++i);
        if (i >= line.length) clearInterval(typeTimer);
    }, 18);
}

/* ---------- market data ---------- */
function renderMarket() {
    var m = DATA.macro, k = DATA.kpis, g = $('#mdGrid');
    var sbTv = (m.sbT != null) ? m.sbT : (k.south || 0), sbYv = m.sbY || 0;
    function srow(l, v, extra) { return '<div class="stat-row"><span class="l">' + l + '</span><span class="v">' + v + '</span>' + (extra || '') + '</div>'; }
    function pill(c) { return '<span class="spill" style="color:' + (c >= 0 ? 'var(--up)' : 'var(--down)') + '">' + (c >= 0 ? '▲' : '▼') + fmt(Math.abs(c), 1) + '%</span>'; }
    function yr(x) { return (x && typeof x === 'object') ? x : { v: x || 0, c: 0 }; }
    var pegPos = clamp((m.usdhkd - 7.75) / (0.1) * 100, 0, 100);

    g.innerHTML =
    '<div class="card half"><h3>' + t('g.rates') + '</h3>' +
    [['d.hO', m.hibor.o], ['d.h1', m.hibor.m1], ['d.h3', m.hibor.m3]].map(function (r) {
        return '<div class="hrow"><span>' + t(r[0]) + '</span><div class="track"><div class="fill" data-w="' + clamp(r[1] / 6 * 100, 0, 100) + '"></div></div><span class="v">' + fmt(r[1], 2) + '%</span></div>';
    }).join('') +
    srow(t('d.us3'), fmt(yr(m.us3).v, 2) + '%', pill(yr(m.us3).c)) +
    srow(t('d.us2'), fmt(yr(m.us2).v, 2) + '%', pill(yr(m.us2).c)) +
    srow(t('d.us10'), fmt(yr(m.us10).v, 2) + '%', pill(yr(m.us10).c)) + '</div>' +

    '<div class="card half"><h3>' + t('g.fx') + '</h3>' +
    srow(t('d.usdhkd'), fmt(m.usdhkd, 3)) +
    '<div class="peg"><div class="peg-scale"><div class="peg-dot" style="left:' + pegPos + '%"></div></div><div class="peg-lb"><span>' + t('d.pegb') + '</span><span>' + t('d.pegs') + '</span></div></div>' +
    srow(t('d.usdcnh'), fmt(m.usdcnh, 2)) + '</div>' +

    '<div class="card half"><h3>' + t('g.global') + '</h3>' +
    srow(t('d.gold'), fmt(m.gold.v, 1), pill(m.gold.c)) +
    srow(t('d.brent'), fmt(m.brent.v, 1), pill(m.brent.c)) +
    srow(t('d.vix'), fmt(m.vix.v, 1), pill(m.vix.c)) +
    srow(t('d.dxy'), fmt(m.dxy.v, 1), pill(m.dxy.c)) + '</div>' +

    '<div class="card half"><h3>' + t('g.struct') + '</h3><div class="tiles">' +
    '<div class="tile"><div class="l">' + t('d.short') + '</div><div class="v">' + fmt(m.short, 1) + '%</div><div class="s">' + t('s1.note2b') + '</div></div>' +
    '<div class="tile"><div class="l">' + t('d.sb') + '</div><div class="v">' + sgn(sbTv) + fmtB(sbTv) + '</div><div class="s">' + t('d.sbY') + ' ' + sgn(sbYv) + fmtB(sbYv) + '</div></div>' +
    '</div></div>' +

    '<div class="card full"><h3>' + t('g.sector') + '</h3>' +
    '<p class="md-note">' + t('d.sectorNote') + '</p><div>' +
    (function () {
        var maxTv = 1;
        m.sectors.forEach(function (s) { if ((s.tv || 0) > maxTv) maxTv = s.tv; });
        return m.sectors.map(function (s) {
            var up = (s.c || 0) >= 0;
            var ld = s.leader || null;
            var ldr = '';
            if (ld) {
                var ldrName = L() === 'zh' ? ld.zh : (ld.en || ld.zh);
                ldr = '<div class="crow-ldr"><b>' + t('d.leader') + '</b><span class="ldr-c">' + (ld.c || '') + '</span><span>' + ldrName + ' · ' + fmtB((ld.tv || 0) / 1e8) + '</span></div>';
            }
            return '<div class="crow"><span class="l">' + pick(s) + '</span>' +
            '<div class="track"><div class="fill" data-w="' + clamp((s.tv || 0) / maxTv * 100, 4, 100) + '" style="background:' + (up ? 'var(--up)' : 'var(--down)') + '"></div></div>' +
            '<span class="v">' + fmtB((s.tv || 0) / 1e8) + ' ' + pill(s.c || 0) + '</span></div>' +
            ldr;
        }).join('');
    })() + '</div></div>';

    observe($('#panel-data'));
}

function animateMdBars() {
    requestAnimationFrame(function () {
        $$('#mdGrid .fill').forEach(function (f) { f.style.width = f.dataset.w + '%'; });
    });
}

var PRED_DATA = null;

function loadPredictions() {
    if (PRED_DATA) { renderPredictions(PRED_DATA); return; }
    fetch('data/predictions.json', { cache: 'no-cache' })
    .then(function(res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
    })
    .then(function(data) {
        if (!data || !data.latest) throw new Error('Invalid prediction data');
        PRED_DATA = data;
        renderPredictions(data);
    })
    .catch(function(e) {
        console.warn('[predictions] load failed:', e);
    });
}

function renderPredictions(data) {
    try {
        var latest = data.latest || {};
        var dirEl = document.getElementById('predLatestDir');
        if (dirEl) {
            var dir = latest.direction;
            var label = dir === 1 ? t('pred.bull') : (dir === -1 ? t('pred.bear') : (t('pred.neutral') || '—'));
            dirEl.textContent = label;
            dirEl.className = dir === 1 ? 'up' : (dir === -1 ? 'down' : '');
        }
        var dateEl = document.getElementById('predLatestDate');
        if (dateEl) dateEl.textContent = latest.date || '—';
        var probEl = document.getElementById('predLatestProb');
        if (probEl && latest.prob != null) {
            probEl.textContent = t('pred.confLabel') + (latest.prob * 100).toFixed(1) + '%';
        }
        
        drawWinRateChart(data.win_rates || {});
        
        var tbody = document.getElementById('predHistBody');
        if (tbody && Array.isArray(data.history)) {
            var html = '';
            for (var i = 0; i < data.history.length; i++) {
                var row = data.history[i];
                if (!row) continue;
                var predDir = row.direction;
                var actualDir = row.actual_direction;
                var hasActual = actualDir != null && row.actual_zh != null && row.actual_zh !== '';
                
                var predLabel = predDir === 1 ? t('pred.bull') : (predDir === -1 ? t('pred.bear') : (t('pred.neutral') || '—'));
                var predClass = predDir === 1 ? 'up' : (predDir === -1 ? 'down' : '');
                
                var actualLabel, actualClass, resultHtml;
                if (!hasActual) {
                    actualLabel = '⏳ ' + t('pred.pending');
                    actualClass = '';
                    resultHtml = '<span style="color:var(--muted)">⏳ ' + t('pred.pending') + '</span>';
                } else if (predDir === 0) {
                    actualLabel = actualDir === 1 ? t('pred.bull') : t('pred.bear');
                    actualClass = actualDir === 1 ? 'up' : 'down';
                    resultHtml = '<span style="color:var(--muted)">⚪ ' + t('pred.notCounted') + '</span>';
                } else {
                    actualLabel = actualDir === 1 ? t('pred.bull') : t('pred.bear');
                    actualClass = actualDir === 1 ? 'up' : 'down';
                    var isCorrect = row.is_correct === 1;
                    if (isCorrect) {
                        resultHtml = '<span><span style="color:var(--up)">✅</span> <span style="color:var(--ink)">' + t('pred.correct') + '</span></span>';
                    } else {
                        resultHtml = '<span><span style="color:var(--down)">❌</span> <span style="color:var(--ink)">' + t('pred.incorrect') + '</span></span>';
                    }
                }
                html += '<tr>' +
                    '<td style="text-align:left;font-family:var(--mono)">' + (row.date || '') + '</td>' +
                    '<td class="' + predClass + '" style="font-weight:700">' + predLabel + '</td>' +
                    '<td class="' + actualClass + '" style="font-weight:700">' + actualLabel + '</td>' +
                    '<td>' + resultHtml + '</td>' +
                    '<td style="font-family:var(--mono)">' + (row.prob != null ? (row.prob * 100).toFixed(1) + '%' : '—') + '</td>' +
                '</tr>';
            }
            tbody.innerHTML = html;
        }
    } catch (err) {
        console.warn('[predictions] render error:', err);
    }
}

function drawWinRateChart(winRates) {
    var canvas = document.getElementById('wrChart');
    if (!canvas) return;
    var ctx = canvas.getContext('2d');
    var dpr = window.devicePixelRatio || 1;
    var rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);
    var w = rect.width, h = rect.height;
    ctx.clearRect(0, 0, w, h);
    var labels = [t('pred.wr7d') || '7d', t('pred.wr30d') || '30d', t('pred.wrAll') || 'All'];
    var values = [
        (winRates['7d'] || 0) * 100,
        (winRates['30d'] || 0) * 100,
        (winRates['all'] || 0) * 100
    ];
    var padding = { top: 24, bottom: 36, left: 40, right: 16 };
    var chartW = w - padding.left - padding.right;
    var chartH = h - padding.top - padding.bottom;
    ctx.font = '11px IBM Plex Mono, monospace';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = css('--muted');
    ctx.strokeStyle = css('--line');
    ctx.lineWidth = 1;
    for (var i = 0; i <= 4; i++) {
        var val = i * 25;
        var y = padding.top + chartH - (val / 100) * chartH;
        ctx.fillText(val + '%', padding.left - 8, y);
        ctx.beginPath();
        ctx.setLineDash([3, 3]);
        ctx.moveTo(padding.left, y);
        ctx.lineTo(w - padding.right, y);
        ctx.stroke();
        ctx.setLineDash([]);
    }
    var barCount = values.length;
    var gap = chartW / (barCount + 1);
    var barWidth = Math.min(gap * 0.6, 60);
    var colors = [css('--gold'), css('--accent'), css('--up')];
    ctx.textAlign = 'center';
    for (var j = 0; j < barCount; j++) {
        var x = padding.left + gap * (j + 1) - barWidth / 2;
        var barH = Math.max(2, (values[j] / 100) * chartH);
        var yBar = padding.top + chartH - barH;
        ctx.fillStyle = colors[j];
        ctx.globalAlpha = 0.85;
        var r = 4;
        ctx.beginPath();
        ctx.moveTo(x, yBar + r);
        ctx.arcTo(x, yBar, x + r, yBar, r);
        ctx.arcTo(x + barWidth, yBar, x + barWidth, yBar + r, r);
        ctx.lineTo(x + barWidth, padding.top + chartH);
        ctx.lineTo(x, padding.top + chartH);
        ctx.closePath();
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.fillStyle = css('--ink');
        ctx.font = 'bold 13px IBM Plex Mono, monospace';
        ctx.textBaseline = 'bottom';
        ctx.fillText(values[j].toFixed(0) + '%', x + barWidth / 2, yBar - 4);
        ctx.fillStyle = css('--muted');
        ctx.font = '12px Noto Sans HK, sans-serif';
        ctx.textBaseline = 'top';
        ctx.fillText(labels[j], x + barWidth / 2, padding.top + chartH + 10);
    }
}

/* ---------- Tab 6: Individual Stock Reports (尋龍點金：個股深探) ---------- */
var REPORTS_DATA = null;
var VOTE_DATA = null;
var CURRENT_VOTES = { tallies: {} };
var MY_VOTED_TICKER = '';
var S7_SELECTED = null;
var S7_FILTER = '';
var PAST_WEEKS_DATA = null;

function s7z(zh, en) { return L() === 'zh' ? zh : en; }
function s7esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
}

function getHKTWeekId() {
    var now = new Date();
    var formatter = new Intl.DateTimeFormat('en-US', {
        timeZone: 'Asia/Hong_Kong',
        year: 'numeric', month: 'numeric', day: 'numeric',
        hour: 'numeric', hour12: false
    });
    var p = formatter.formatToParts(now).reduce(function(acc, part) {
        if (part.type !== 'literal') acc[part.type] = parseInt(part.value, 10);
        return acc;
    }, {});
    var hkt = new Date(p.year, p.month - 1, p.day, p.hour, 0, 0);
    if (hkt.getDay() === 1 && hkt.getHours() < 9) {
        hkt.setDate(hkt.getDate() - 7);
    }
    var day = hkt.getDay(); 
    var diff = (day === 0) ? -6 : 1 - day;
    hkt.setDate(hkt.getDate() + diff);
    var y = hkt.getFullYear();
    var m = String(hkt.getMonth() + 1).padStart(2, '0');
    var d = String(hkt.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + d;
}

/* Helper: countdown to Sunday 00:00 HKT. Returns null if voting is closed. */
function s7Countdown() {
    var now = new Date();
    var nowUtc = now.getTime();
    
    // Current time in HKT milliseconds (UTC + 8 hours)
    var nowHktMs = nowUtc + (8 * 3600 * 1000);
    var nowHkt = new Date(nowHktMs);
    
    var dayOfWeek = nowHkt.getUTCDay(); // 0=Sun, 1=Mon, ..., 6=Sat
    var hours = nowHkt.getUTCHours();
    var minutes = nowHkt.getUTCMinutes();
    
    // 1. If it's Sunday (any time), voting is closed
    if (dayOfWeek === 0) {
        return null;
    }
    
    // 2. If it's Monday before 09:30 HKT, voting is closed
    if (dayOfWeek === 1) {
        if (hours < 9 || (hours === 9 && minutes < 30)) {
            return null;
        }
    }
    
    // Calculate time until Sunday 00:00 HKT
    var daysUntilSunday = (7 - dayOfWeek) % 7;
    if (daysUntilSunday === 0) daysUntilSunday = 7;
    
    // Create target Sunday 00:00:00 in HKT representation
    var targetHkt = new Date(nowHktMs);
    targetHkt.setUTCDate(nowHkt.getUTCDate() + daysUntilSunday);
    targetHkt.setUTCHours(0, 0, 0, 0);
    
    // Convert target HKT back to true UTC milliseconds
    var targetUtcMs = targetHkt.getTime() - (8 * 3600 * 1000);
    
    var diff = targetUtcMs - nowUtc;
    if (diff < 0) return null; // Already past Sunday 00:00
    
    var days = Math.floor(diff / (1000 * 60 * 60 * 24));
    var hoursLeft = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    var mins = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    
    var parts = [];
    if (days > 0) parts.push(days + (L() === 'zh' ? '日' : 'd'));
    if (hoursLeft > 0 || days > 0) parts.push(hoursLeft + (L() === 'zh' ? '時' : 'h'));
    parts.push(mins + (L() === 'zh' ? '分' : 'm'));
    
    return parts.join(' ');
}

/* Check if current time is within voting window: Mon 09:30 HKT to Sun 00:00 HKT */
function isVotingOpen() {
    var now = new Date();
    // Robustly get current time components in Hong Kong timezone
    var hktDate = new Date(now.toLocaleString('en-US', { timeZone: 'Asia/Hong_Kong' }));
    
    var day = hktDate.getDay();    // 0=Sun, 1=Mon, ..., 6=Sat
    var hours = hktDate.getHours();
    var minutes = hktDate.getMinutes();
    
    // Sunday (0): Closed (voting ends at 00:00 Sunday)
    if (day === 0) return false;
    
    // Monday (1): Opens at 09:30
    if (day === 1) {
        if (hours < 9) return false;
        if (hours === 9 && minutes < 30) return false;
    }
    
    // Tue (2) to Sat (6): Open
    return true;
}

/* Update Vote Button Text and State based on time and user status */
function updateVoteButtonState() {
    var btn = document.getElementById('s7VoteBtn');
    if (!btn) return;
    
    if (!isVotingOpen()) {
        btn.disabled = true;
        btn.textContent = s7z('投票已結束', 'Voting Closed');
        btn.style.opacity = '0.5';
        btn.style.cursor = 'not-allowed';
    } else if (MY_VOTED_TICKER) {
        btn.disabled = false;
        btn.textContent = s7z('更改投票', 'Change Vote');
        btn.style.opacity = '1';
        btn.style.cursor = 'pointer';
    } else {
        btn.disabled = false;
        btn.textContent = s7z('投票', 'Vote');
        btn.style.opacity = '1';
        btn.style.cursor = 'pointer';
    }
}

function updatePlaceholders() {
    var searchInput = $('#s7Search');
    var voteInput = $('#s7VoteInput');
    if (searchInput) searchInput.placeholder = L() === 'zh' ? '搜尋股票代碼或名稱...' : 'Search ticker or name...';
    if (voteInput) voteInput.placeholder = L() === 'zh' ? '輸入股票代碼或名稱...' : 'Enter ticker or name...';
}

function loadReports() {
    if (REPORTS_DATA) { renderReports(); renderVoteChart(); return; }
    
    Promise.all([
        fetch('data/stock_reports.json', { cache: 'no-cache' }).then(function(r) { return r.ok ? r.json() : null; }).catch(function() { return null; }),
        fetch('data/vote_universe.json', { cache: 'no-cache' }).then(function(r) { return r.ok ? r.json() : null; }).catch(function() { return null; }),
        // ✅ 修改：从 API 实时获取当前周的票数统计
        fetch('/api/votes?week_id=' + encodeURIComponent(getHKTWeekId()), { cache: 'no-store' })
            .then(function(r) { return r.ok ? r.json() : null; }).catch(function() { return { tallies: {} }; })
    ]).then(function(res) {
        REPORTS_DATA = res[0] || { reports: [] };
        VOTE_DATA = res[1] || { stocks: [] };
        CURRENT_VOTES = res[2] || { tallies: {} }; // 现在是来自 D1 的实时数据
        
        renderReports();
        renderVoteChart();
        populateVoteDropdown();
        renderPastWeeks();
        updatePlaceholders();
        checkMyVoteStatus();
    });
}

function renderReports() {
    var list = $('#s7TimelineList');
    if (!list) return;
    var reports = (REPORTS_DATA && REPORTS_DATA.reports) || [];
    var filtered = reports.filter(function(r) {
        if (!S7_FILTER) return true;
        var q = S7_FILTER.toLowerCase();
        return (r.ticker || '').toLowerCase().indexOf(q) >= 0 ||
               (r.name_zh || '').toLowerCase().indexOf(q) >= 0 ||
               (r.name_en || '').toLowerCase().indexOf(q) >= 0;
    });
    if (filtered.length === 0) {
        list.innerHTML = '<div class="s7-empty">' + (L() === 'zh' ? '沒有符合條件的報告' : 'No matching reports') + '</div>';
        return;
    }
    list.innerHTML = filtered.map(function(r) {
        var isActive = S7_SELECTED && S7_SELECTED.ticker === r.ticker && S7_SELECTED.date === r.report_date;
        var name = L() === 'zh' ? r.name_zh : r.name_en;
        var summary = L() === 'zh' ? r.summary_zh : r.summary_en;
        var rating = L() === 'zh' ? r.rating_zh : r.rating_en;
        var target = r.target_price_hkd != null ? fmt(r.target_price_hkd, 2) : '';
        return '<div class="s7-timeline-card' + (isActive ? ' active' : '') + '" data-ticker="' + r.ticker + '" data-date="' + r.report_date + '">' +
            '<div class="s7-card-date">' + r.report_date + '</div>' +
            '<span class="s7-card-ticker">' + r.ticker + '</span>' +
            '<span style="font-size:13px;font-weight:600">' + name + '</span>' +
            '<div class="s7-card-summary">' + summary + '</div>' +
            '<div class="s7-card-meta">' +
            (rating ? '<span class="s7-card-rating">' + rating + '</span>' : '') +
            (target ? '<span class="s7-card-target">' + t('s7.target') + ' HK$' + target + '</span>' : '') +
            '</div></div>';
    }).join('');
}

function selectReport(ticker, date) {
    var reports = (REPORTS_DATA && REPORTS_DATA.reports) || [];
    var report = reports.find(function(r) { return r.ticker === ticker && r.report_date === date; });
    if (!report) return;
    S7_SELECTED = { ticker: ticker, date: date };
    var iframe = $('#s7Iframe');
    var placeholder = $('#s7Placeholder');
    var title = $('#s7ViewerTitle');
    var printBtn = $('#s7PrintBtn');
    var filename = L() === 'zh' ? report.filename_zh : report.filename_en;
    var name = L() === 'zh' ? report.name_zh : report.name_en;
    iframe.src = 'public/reports/' + filename;
    iframe.style.display = 'block';
    placeholder.style.display = 'none';
    if (printBtn) printBtn.style.display = '';
    if (title) {
        title.innerHTML = '<span class="s7-card-ticker">' + ticker + '</span> ' + name + '  <span style="color:var(--muted);font-size:12px">(' + date + ')</span>';
    }
    renderReports();
}

function renderVoteChart() {
    var chart = $('#s7VoteChart');
    if (!chart) return;
    var universe = (VOTE_DATA && VOTE_DATA.stocks) || [];
    var tallies = (CURRENT_VOTES && CURRENT_VOTES.tallies) || {};
    var mine = MY_VOTED_TICKER;
    var wk = getHKTWeekId();
    var rows = Object.keys(tallies)
        .filter(function (k) { return tallies[k] > 0; })
        .map(function (k) { return { ticker: k, count: Number(tallies[k]) || 0 }; })
        .sort(function (a, b) {
            if (b.count !== a.count) return b.count - a.count;
            return a.ticker < b.ticker ? -1 : (a.ticker > b.ticker ? 1 : 0);
        });
    var countdownVal = s7Countdown();
    var countdownHtml = '<div class="s7-countdown" style="font-size:11px;color:var(--muted);margin-top:6px;font-family:var(--mono)">' +
    (countdownVal 
        ? s7z('距截止', 'Closes in') + ' <b style="color:var(--gold)">' + countdownVal + '</b>'
        : s7z('<b style="color:var(--danger)">投票已結束</b>', '<b style="color:var(--danger)">Voting Closed</b>')
    ) + '</div>';
    var html = '<div class="s7-vote-meta" style="font-size:11px;color:var(--muted);margin-bottom:10px">' +
        s7z('本週起始', 'Week of') + ' <b class="num">' + wk + '</b> · ' +
        s7z('投票時間由星期一09:30 開始到星期日00:00 結束', 'Voting time start from Mon 09:30 and end at Sun 00:00.') +
        countdownHtml + '</div>';
    if (!rows.length) {
        var emptyMsg = isVotingOpen() 
            ? s7z('本週尚未有提名。', 'No nominations this week yet.')
            : s7z('本週投票已結束。', 'Voting closed for this week.');
        chart.innerHTML = html + '<div class="s7-empty">' + emptyMsg + '</div>';
        return;
    }
    var max = rows[0].count || 1;
    var top = rows.slice(0, 8);
    if (mine && !top.some(function (v) { return v.ticker === mine; })) {
        top.push({ ticker: mine, count: Number(tallies[mine]) || 0 });
    }
    html += top.map(function (v) {
        var stock = universe.filter(function (s) { return s.code === v.ticker; })[0];
        var name = stock ? (L() === 'zh' ? stock.zh : stock.en) : v.ticker;
        var isMine = v.ticker === mine;
        var pct = Math.max(2, v.count / max * 100).toFixed(1);
        return '<div class="s7-vote-bar' + (isMine ? ' mine' : '') + '" data-ticker="' + s7esc(v.ticker) + '">' +
            '<div class="s7-vote-ticker" title="' + s7esc(name) + '">' + s7esc(v.ticker) + '</div>' +
            '<div class="s7-vote-track"><div class="s7-vote-fill" style="width:' + pct + '%">' + v.count + '</div></div>' +
            '<div class="s7-vote-count">' + t('s7.vote.count').replace('{0}', v.count) + '</div>' +
        '</div>';
    }).join('');
    chart.innerHTML = html;
}

/* Check if user already voted this week (API) */
function checkMyVoteStatus() {
    var weekId = getHKTWeekId();
    fetch('/api/vote_me?week_id=' + encodeURIComponent(weekId))
        .then(function(r) { return r.ok ? r.json() : { voted: false, voted_for: [] }; })
        .then(function(data) {
            if (data.voted && data.voted_for && data.voted_for.length > 0) {
                MY_VOTED_TICKER = data.voted_for[0];
            } else {
                MY_VOTED_TICKER = '';
            }
            updateVoteButtonState(); // <-- Update button text/state
            renderVoteChart();
        })
        .catch(function(err) { console.warn('checkMyVoteStatus error:', err); });
}

function castVote(ticker) {
    if (!/^\d{5}$/.test(String(ticker))) {
        toast(s7z('請輸入有效的5位股票代碼', 'Please enter a valid 5-digit ticker'));
        return;
    }
    
    var universe = (VOTE_DATA && VOTE_DATA.stocks) || [];
    var stock = universe.find(function (s) { return s.code === ticker; });
    
    // FIX: Explicitly reject stocks that are NOT in the universe
    if (!stock) {
        toast(s7z('找不到此股票，請從下拉選單選擇或輸入有效的股票代碼。', 'Stock not found in the eligible universe.'));
        return;
    }
    
    if (stock.eligible === false) {
        toast(s7z('此股票 90 日內已有報告，暫不接受提名。', 'This stock was covered within 90 days.'));
        return;
    }
    
    var weekId = getHKTWeekId();
    var buttons = document.querySelectorAll('#s7VoteChart .s7-vote-btn, #s7VoteBtn');
    for (var i = 0; i < buttons.length; i++) buttons[i].disabled = true;
    
    fetch('/api/vote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ report_id: ticker, week_id: weekId })
    })
    .then(function (r) {
        if (r.status === 409) {
            toast(s7z('您已投選此股票。', 'You have already voted for this stock.'));
            return null;
        }
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
    })
    .then(function (data) {
        if (data && data.success) {
            toast(s7z('投票已記錄。', 'Vote recorded.'));
            if (!CURRENT_VOTES.tallies) CURRENT_VOTES.tallies = {};
            CURRENT_VOTES.tallies[ticker] = (CURRENT_VOTES.tallies[ticker] || 0) + 1;
            MY_VOTED_TICKER = ticker;
            renderVoteChart();
            checkMyVoteStatus();
        }
    })
    .catch(function (err) {
        console.error("Vote API Error:", err);
        toast(s7z('投票失敗，請稍後再試。', 'Voting failed, please try again later.'));
    })
    .finally(function () {
        var buttons = document.querySelectorAll('#s7VoteChart .s7-vote-btn, #s7VoteBtn');
        for (var i = 0; i < buttons.length; i++) buttons[i].disabled = false;
    });
}

function populateVoteDropdown() {
    var datalist = $('#s7VoteList');
    if (!datalist) return;
    var universe = (VOTE_DATA && VOTE_DATA.stocks) || [];
    var isZh = L() === 'zh';
    datalist.innerHTML = universe.map(function(s) {
        var name = isZh ? s.zh : s.en;
        var eligible = s.eligible !== false;
        var status = !eligible ? ' (' + (isZh ? '已覆蓋' : 'Covered') + ')' : '';
        return '<option value="' + s.code + ' - ' + name + status + '" data-code="' + s.code + '"' + (!eligible ? ' disabled' : '') + '></option>';
    }).join('');
}

function renderPastWeeks() {
    var container = $('#s7PastList');
    if (!container) return;
    if (!PAST_WEEKS_DATA) {
        fetch('data/votes_history.json', { cache: 'no-cache' })
            .then(function(r) {
                if (!r.ok) throw new Error('HTTP ' + r.status);
                return r.json();
            })
            .then(function(data) {
                PAST_WEEKS_DATA = data || { weeks: [] };
                renderPastWeeks();
            })
            .catch(function(err) {
                console.warn('[reports] votes_history.json load failed:', err);
                PAST_WEEKS_DATA = { weeks: [] };
                renderPastWeeks();
            });
        return;
    }
    var weeks = (PAST_WEEKS_DATA && PAST_WEEKS_DATA.weeks) || [];
    if (weeks.length === 0) {
        container.innerHTML = '<div class="s7-empty" style="padding:20px">' +
            (L() === 'zh' ? '暫無過往紀錄' : 'No past records yet') + '</div>';
        return;
    }
    var reports = (REPORTS_DATA && REPORTS_DATA.reports) || [];
    var universe = (VOTE_DATA && VOTE_DATA.stocks) || [];
    container.innerHTML = weeks.slice(0, 12).map(function(week) {
        var ticker = week.winner_ticker || '';
        var stock = universe.filter(function(s) { return s.code === ticker; })[0];
        var name = stock ? (L() === 'zh' ? stock.zh : stock.en) : ticker;
        var totalVotes = week.total_votes || 0;
        var winnerVotes = week.winner_votes || 0;
        var weekStart = week.week_start || '';
        var report = reports.filter(function(r) {
            return r.ticker === ticker && r.report_date >= weekStart;
        })[0];
        var statusHtml = '';
        if (report) {
            var filename = L() === 'zh' ? report.filename_zh : report.filename_en;
            statusHtml = '<a class="s7-past-link" href="public/reports/' + filename + '" target="_blank">' +
                (L() === 'zh' ? '閱讀報告 →' : 'Read report →') + '</a>';
        } else if (week.status === 'in_progress') {
            statusHtml = '<span class="s7-past-pending">' +
                (L() === 'zh' ? '投票進行中...' : 'Voting in progress...') + '</span>';
        } else {
            statusHtml = '<span class="s7-past-pending">—</span>';
        }
        var votesLabel = t('s7.past.votes')
            .replace('{0}', winnerVotes)
            .replace('{1}', totalVotes);
        return '<div class="s7-past-row">' +
            '<div class="s7-past-week">' +
                '<div class="s7-past-date">' + weekStart + '</div>' +
                '<div class="s7-past-label">' + t('s7.past.winner') + '</div>' +
            '</div>' +
            '<div class="s7-past-stock">' +
                '<span class="s7-card-ticker">' + ticker + '</span>' +
                '<span style="font-weight:700">' + name + '</span>' +
            '</div>' +
            '<div class="s7-past-votes">' + votesLabel + '</div>' +
            '<div class="s7-past-action">' + statusHtml + '</div>' +
        '</div>';
    }).join('');
}

var s7VoteBtn = $('#s7VoteBtn');
if (s7VoteBtn) {
    s7VoteBtn.addEventListener('click', function() {
        var input = $('#s7VoteInput');
        if (!input) return;
        var val = input.value.trim();
        var match = val.match(/(\d{5})/);
        if (!match) {
            toast(t('s7.vote.invalid'));
            return;
        }
        var ticker = match[1];
        castVote(ticker);
        input.value = '';
    });
}
/* ---------- quotes ---------- */
var QUOTES = [
{ zh:'人棄我取,人取我予。', en:'Buy what others discard; sell what others chase.', zs:'司馬遷・《史記・貨殖列傳》', es:'Sima Qian · Records of the Grand Historian',
  za:'這是最古老的逆向投資原則。當市場極度恐慌、資產被拋售至低於內在價值時，正是長線建倉良機；反之，當散戶盲目追高時，機構往往正在出貨。', ea:'The oldest contrarian principle. When panic drives assets below intrinsic value, it is time to accumulate; when retail blindly chases highs, institutions are often distributing.' },
{ zh:'別人恐懼時我貪婪,別人貪婪時我恐懼。', en:'Be fearful when others are greedy, and greedy when others are fearful.', zs:'華倫・巴菲特', es:'Warren Buffett',
  za:'巴菲特此語道破市場情緒的鐘擺效應。成功的投資不在於預測宏觀經濟，而在於利用群眾的非理性情緒，在定價錯誤時果斷出手。', ea:'Buffett captures the pendulum of market sentiment. Success lies not in predicting the macroeconomy, but in exploiting crowd irrationality to capitalize on mispricing.' },
{ zh:'時間在市場中,勝過預測市場進出。', en:'Time in the market beats timing the market.', zs:'華爾街格言', es:'Wall Street maxim',
  za:'頻繁進出市場不僅產生高昂的交易成本與稅項，更易錯失決定長期回報的少數「暴漲日」。複利的威力需要時間來展現。', ea:'Frequent trading incurs high costs and taxes, and easily misses the few "best days" that drive long-term returns. The power of compounding requires time to manifest.' },
{ zh:'牛市在悲觀中誕生,在懷疑中成長,在樂觀中成熟,在狂熱中死亡。', en:'Bull markets are born on pessimism, grow on skepticism, mature on optimism, and die on euphoria.', zs:'鄧普頓爵士', es:'Sir John Templeton',
  za:'牛市的生命週期與人類心理完美契合。最大的超額回報誕生於熊市末期的絕望中，而最大的風險則隱藏於牛市末期的狂熱裡。', ea:'The bull market lifecycle perfectly mirrors human psychology. The greatest alpha is born in the despair of a bear market\'s end, while the greatest risk hides in the euphoria of a bull market\'s peak.' },
{ zh:'截斷虧損,讓利潤奔跑。', en:'Cut your losses short and let your profits run.', zs:'交易第一課', es:'Trading 101',
  za:'這是趨勢跟蹤與風險管理的鐵律。讓虧損擴大是人性弱點（不願認錯），而截斷虧損則需要嚴格的紀律與停損機制。', ea:'The iron rule of trend-following and risk management. Letting losses run is a human flaw (reluctance to admit error); cutting them requires strict discipline and stop-loss mechanisms.' },
{ zh:'不要把所有雞蛋放在同一個籃子裡。', en:'Don’t put all your eggs in one basket.', zs:'分散風險原則', es:'The diversification principle',
  za:'現代投資組合理論的基石。分散投資於相關性低的資產（如不同板塊、股債配置），能在不顯著降低預期回報的情況下，大幅降低波動風險。', ea:'The cornerstone of modern portfolio theory. Diversifying across low-correlation assets drastically reduces volatility without significantly sacrificing expected returns.' },
{ zh:'風險來自你不知道自己在做什麼。', en:'Risk comes from not knowing what you are doing.', zs:'華倫・巴菲特', es:'Warren Buffett',
  za:'風險並非來自市場本身的波動，而是來自投資者對標的商業模式、護城河與財務狀況的無知。深入研究是消除風險的唯一途徑。', ea:'Risk stems not from market volatility, but from the investor\'s ignorance of the target\'s business model, moat, and financials. Deep research is the only way to eliminate risk.' },
{ zh:'市場保持非理性的時間,可以比你保持償付能力的時間更長。', en:'The market can stay irrational longer than you can stay solvent.', zs:'凱恩斯', es:'J. M. Keynes',
  za:'即使你正確判斷了資產泡沫，做空也極其危險，因為保證金要求與軋空風險可能讓你在泡沫破裂前破產。順勢而為往往比逆势做空更安全。', ea:'Even if you correctly identify a bubble, shorting is extremely dangerous; margin calls and short squeezes can bankrupt you before the bubble bursts. Trading with the trend is often safer than fighting it.' },
{ zh:'市場短期是投票機,長期是稱重機。', en:'In the short run, the market is a voting machine but in the long run, it is a weighing machine.', zs:'班傑明・葛拉漢', es:'Benjamin Graham',
  za:'短期價格由資金流與情緒（投票）決定，長期價格則由企業創造的真實自由現金流（稱重）決定。價值投資者只關注後者。', ea:'Short-term prices are driven by cash flows and sentiment (voting); long-term prices are driven by the actual free cash flow the business generates (weighing). Value investors focus only on the latter.' },
{ zh:'賺大錢的功夫不在買賣,而在等待。', en:'The big money is not in the buying or the selling, but in the waiting.', zs:'查理・蒙格', es:'Charlie Munger',
  za:'投資的大部分時間應該是無聊的。真正的獵手花費 90% 的時間在觀察與等待極端定價錯誤的機會，而非頻繁扣動扳機。', ea:'Investing should be boring most of the time. True hunters spend 90% of their time observing and waiting for extreme mispricings, rather than constantly pulling the trigger.' },
{ zh:'知道你持有什麼,並且知道為什麼持有。', en:'Know what you own, and know why you own it.', zs:'彼得・林奇', es:'Peter Lynch',
  za:'彼得・林奇強調「買你所懂」。如果你無法用三句話解釋一家公司如何賺錢及其核心競爭優勢，你就不應該持有它的股票。', ea:'Peter Lynch emphasizes "buy what you know". If you cannot explain how a company makes money and its core competitive advantage in three sentences, you should not own its stock.' },
{ zh:'投資者最大的問題,甚至最強的敵人,很可能就是他自己。', en:'The investor’s chief problem—and even his worst enemy—is likely to be himself.', zs:'班傑明・葛拉漢', es:'Benjamin Graham',
  za:'投資最大的敵人不是熊市，而是投資者的情緒：恐懼、貪婪、從眾與過度自信。建立系統化的交易規則，是為了戰勝自己的人性弱點。', ea:'The greatest enemy in investing is not the bear market, but the investor\'s emotions: fear, greed, herd mentality, and overconfidence. Systematic trading rules are built to defeat human frailty.' }
];
var qIdx = 0, qTimer = null, QD = 7000;
function showQuote(i) {
    qIdx = ((i % QUOTES.length) + QUOTES.length) % QUOTES.length;
    var q = QUOTES[qIdx];
    var isZh = L() === 'zh';
    $('#qText').textContent = '「' + (isZh ? q.zh : q.en) + '」';
    $('#qEn').textContent = isZh ? q.en : '「' + q.zh + '」';
    $('#qSrc').textContent = '— ' + (isZh ? q.zs : q.es);
    var analysisEl = document.getElementById('qAnalysis');
    if (analysisEl) analysisEl.textContent = isZh ? q.za : q.ea;
    var p = $('#qProg');
    p.classList.remove('run'); void p.offsetWidth; p.style.setProperty('--qd', QD + 'ms');
    if (!RM) { p.classList.add('run'); clearTimeout(qTimer); qTimer = setTimeout(function () { showQuote(qIdx + 1); }, QD); }
}
function renderQuotes() {
    showQuote(qIdx);
    $('#quoteChips').innerHTML = QUOTES.map(function (q, i) {
        var qt = L() === 'zh' ? q.zh : q.en, qs = L() === 'zh' ? q.zs : q.es;
        return '<div class="card qchip rv" data-i="' + i + '"><p>「' + qt + '」</p><span>' + qs + '</span></div>';
    }).join('');
    observe($('#panel-quotes'));
}

/* ---------- 揸沽十三式 (Tab 6) ---------- */
var CN = ['一','二','三','四','五','六','七','八','九','十','十一','十二','十三'];
var DUGU = {
    creed: ['總綱','The Grand Creed'],
    poem: [['揸沽天下勢為先 龍頭一出萬劍偏','九層築台分批入 古井無波勝神仙'],
           ['First, the tide that rules the realm; when the true leader draws, ten thousand swords turn.','Raise your tower in nine tiers, enter tranche by tranche; a heart like an ancient well, unrippled, outshines the immortals.']],
    chapters: [
        { ic:'🌌', nz:'觀天象', ne:'Reading the Heavens', cz:'第一心法:觀天象(大勢篇)', ce:'Heart Method I · Reading the Heavens (The Great Tide)', forms: [
            ['乾坤定鼎','The Sovereign Tripod','大盤不活不出手','No living market, no drawn blade.','觀股海之牛熊交替。熊市末期萬籟俱寂時暗中播種,牛市高潮人聲鼎沸時拂袖收割。','Watch the bull-and-bear tides of the sea of stocks. When the bear\u2019s end falls utterly silent, sow seeds in secret; when the bull\u2019s climax roars with crowds, sweep your sleeve and reap.'],
            ['御風隨行','Ride the Wind','順應天道不對抗','Follow the Way of Heaven; never defy it.','熊市末期萬籟俱寂時暗中播種,牛市高潮人聲鼎沸時拂袖收割。不與天爭,只與時偕。','Sow in secret when the bear\u2019s end is hushed; reap with a sweep of your sleeve at the bull\u2019s roaring peak. Never wrestle with heaven — move with time.'],
            ['滄海尋蹤','Sound the Sea','量水深淺知行情','Measure the water\u2019s depth to know the tide.','水大魚大,水乾魚亡。無量之市(缺乏資金關注)絕不落子,在市場最寂靜無聲處尋找長線良機。','Deep water breeds big fish; dry water kills them. Never place a piece in a volume-less market starved of capital\u2019s attention; hunt long-term chances where the market is at its most silent.'] ]},
        { ic:'🔍', nz:'擇優劣', ne:'Weighing the Worthy', cz:'第二心法:擇優劣(選股篇)', ce:'Heart Method II · Weighing the Worthy (Stock Selection)', forms: [
            ['擒王斬旗','Seize the King','炒股必炒龍頭股','To trade stocks, trade only the great leaders.','天下武功,唯尊至強。龍頭企業擁有金剛不壞的「護城河」,抗風險能力最強,統領江湖。','Among all arts under heaven, only the strongest is honoured. Champion firms possess an indestructible moat and the greatest shield against risk — they command the jianghu.'],
            ['照妖顯形','The Demon Mirror','業績為骨看真金','Earnings are the bone; look for true gold.','莫聽市井故事之誘惑。以營收增長、高ROE、健康現金流為內功根基,骨骼精奇者方可入選。','Heed not the tavern storytellers. Take revenue growth, high ROE and healthy cash flow as the inner-gong foundation; only the marvellous-boned may be chosen.'],
            ['避凶除殘','Flee the Ominous','垃圾爛股不沾手','Touch not rotten garbage stocks.','邪魔歪道,避之唯恐不及。基本面有問題的垃圾股多拿一日,便是自廢武功一步。','Crooked evils are to be fled, not courted. Each extra day held in a fundamentally rotten stock is one step of self-crippled kung fu.'] ]},
        { ic:'♟️', nz:'佈陣盤', ne:'Laying the Formation', cz:'第三心法:佈陣盤(策略篇)', ce:'Heart Method III · Laying the Formation (Strategy)', forms: [
            ['神龍探水','The Dragon Tests the Water','好價不來耐心等','No good price? Wait with patience.','頂尖高手過招,靜待對方露出破綻。好公司遇到估值過高之時,寧可錯過,也絕不盲目追高。','When grandmasters duel, they wait for a flaw to appear. When a fine company\u2019s valuation runs too high, rather miss the move than blindly chase the height.'],
            ['九層築台','The Nine-Tier Tower','建倉分批金字塔','Build positions in tranches, pyramid-wise.','不求一劍封喉。逢低分段將好股納入囊中,跌越深買越穩,拉低平均成本,攻守兼備。','Seek not to end it with one thrust. Gather fine stocks in segments as they fall; the deeper the drop the steadier the buy — lowering average cost, armed for attack and defence alike.'],
            ['借水推舟','Borrow the Water','紅利滾動利疊利','Let dividends roll, profit upon profit.','此乃長線複利之最高內功。將收到的股息紅利化為內力再投入,讓財富雪球越滾越大。','The supreme inner-gong of long-term compounding: turn every dividend into inner strength and reinvest it; let the snowball of wealth roll ever larger.'] ]},
        { ic:'🧘', nz:'修內力', ne:'Cultivating Inner Power', cz:'第四心法:修內力(心態篇)', ce:'Heart Method IV · Cultivating Inner Power (Mindset)', forms: [
            ['強弩留弦','Leave the Bow Unbent','空倉三成備不虞','Keep three-tenths cash against the unforeseen.','拉得太滿的弓弦最易折斷。手中永遠留有三分現金和保守投資,遇市場暴跌方能從容抄底。','A bow drawn too full snaps soonest. Keep ever three parts of cash and conservative holdings in hand; only then can you calmly scoop the bottom when the market crashes.'],
            ['金蟬脫殼','The Cicada Sheds Its Shell','基本變壞果斷離','Fundamentals turn bad? Depart at once.','長線非頑固死扛,此非盲目信仰。若企業根基(基本面)已壞,當使此式,斷然割愛,保全真氣。','Long-term holding is not stubborn clinging; it is no blind faith. If the company\u2019s foundation is broken, unleash this form — cut the love decisively, preserve your true qi.'],
            ['古井無波','The Ancient Well','屏蔽雜音心如水','Shut out the noise; heart like still water.','任憑耳邊風浪起,我自端坐泰山頂。屏蔽市場日常波動與小道消息,拿得住好股,耐得住寂寞。','Let winds and waves rage at your ears; you sit enthroned atop Mount Tai. Screen out daily tremors and alley rumours — hold the good stock, endure the loneliness.'],
            ['閉關思過','The Closed-Door Reckoning','月月追蹤排陣盤','Track monthly; re-arrange the formation.','一日三省吾身。每月細查核心持股之財報,若企業戰略或競爭力有變,隨時調整陣法。','Thrice daily examine yourself. Each month scrutinise the financials of your core holdings; should strategy or competitiveness shift, adjust the formation at once.'] ]}
    ]
};

function renderDugu() {
    var zh = L() === 'zh', P = zh ? 0 : 1, S = zh ? 1 : 0, n = 0;
    var h = '<div class="card dg-poem rv"><div class="seal">揸沽</div><h3>' + DUGU.creed[P] + ' · ' + DUGU.creed[S] + '</h3>' +
        '<div class="dg-lines">' + DUGU.poem[P].map(function (l) { return '<p>' + l + '</p>'; }).join('') + '</div>' +
        '<div class="dg-lines alt">' + DUGU.poem[S].map(function (l) { return '<p>' + l + '</p>'; }).join('') + '</div></div>';
    h += '<div class="dg-nav rv">' + DUGU.chapters.map(function (c, i) {
        return '<button class="fbtn" data-dg="' + i + '">' + c.ic + ' ' + (zh ? c.nz : c.ne) + '</button>'; }).join('') + '</div>';
    DUGU.chapters.forEach(function (c, ci) {
        h += '<div class="dg-chapter rv" id="dg-' + ci + '"><h3><span>' + c.ic + '</span>' + (zh ? c.cz : c.ce) + '</h3><div class="dg-grid">';
        c.forms.forEach(function (f) {
            h += '<div class="card dg-form rv"><div class="dg-med">' + CN[n] + '</div>' +
                '<h4>' + f[0] + ' <i>' + f[1] + '</i></h4>' +
                '<div class="dg-mantra"><b>' + (zh ? '口訣' : 'MANTRA') + '</b>' + (zh ? f[2] : f[3]) + '</div>' +
                '<p class="dg-secret">' + (zh ? f[4] : f[5]) + '</p>' +
                '<div class="dg-alt"><div class="dg-mantra"><b>' + (zh ? 'MANTRA' : '口訣') + '</b>' + (zh ? f[3] : f[2]) + '</div>' +
                '<p class="dg-secret">' + (zh ? f[5] : f[4]) + '</p></div></div>';
            n++;
        });
        h += '</div></div>';
    });
    $('#duguBody').innerHTML = h;
    observe($('#panel-dugu'));
}

/* ---------- footer / counter / modals / toast ---------- */
function renderFooterLinks() {
    var pages = [
        ['/about', L() === 'zh' ? '關於本站 · About' : 'About this site'],
        ['/methodology', L() === 'zh' ? '研究方法 · Methodology' : 'Methodology'],
        ['/privacy', L() === 'zh' ? '私隱政策 · Privacy' : 'Privacy policy'],
        ['/notes/options-strike-wall', L() === 'zh' ? '研究筆記:期權行使價牆' : 'Note: Options Strike Wall'],
        ['/notes/broker-queue', L() === 'zh' ? '研究筆記:經紀掛單' : 'Note: Broker Queue']
    ];
    $('#fLinks').innerHTML = TABS.map(function (id) {
        return '<li><a href="#' + id + '" data-goto="' + id + '">' + t('nav.' + id) + '</a></li>';
    }).join('') +
    pages.map(function (p) { return '<li><a href="' + p[0] + '">' + p[1] + '</a></li>'; }).join('') +
    '<a href="#" id="lnDisc">' + t('f.disc') + '</a>\n';
    $('#lnDisc').onclick = function (e) { e.preventDefault(); openModal('#modalDisc'); };
}

function odo(el, val) {
    var s = String(val).padStart(6, '0');
    el.innerHTML = s.split('').map(function (d) { return '<span>' + d + '</span>'; }).join('');
    if (RM) return;
    $$('.odo span', el.parentElement).forEach(function (sp, i) {
        sp.animate([{ transform: 'translateY(-60%)', opacity: 0 }, { transform: 'none', opacity: 1 }],
            { duration: 420 + i * 90, easing: 'cubic-bezier(.3,1.2,.4,1)' });
    });
}

function loadCounter() {
    fetch('/api/counter', { cache: 'no-store' })
        .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
        .then(function (j) {
            var elTotal = document.getElementById('odoTotal');
            var elToday = document.getElementById('odoToday');
            if (elTotal) odo(elTotal, j.total || 0);
            if (elToday) elToday.textContent = ' ' + (j.today != null ? j.today : '—');
        })
        .catch(function (err) {
            console.warn('Counter API fallback:', err);
            var v = (+store.get('hkp-visits') || 0) + 1; store.set('hkp-visits', String(v));
            var elTotal = document.getElementById('odoTotal');
            var elToday = document.getElementById('odoToday');
            if (elTotal) odo(elTotal, 86512 + v * 3);
            if (elToday) elToday.textContent = ' —';
        });
}

function openModal(sel) { var m = $(sel); m.classList.add('open'); $('.x', m).focus(); document.body.style.overflow = 'hidden'; }
function closeModal(m) { m.classList.remove('open'); document.body.style.overflow = ''; }
function toast(msg) {
    if (!msg) return;
    var d = document.createElement('div'); d.className = 'toast'; d.textContent = msg;
    $('#toastWrap').appendChild(d);
    setTimeout(function () { d.style.opacity = '0'; d.style.transition = 'opacity .4s'; setTimeout(function () { d.remove(); }, 400); }, 2600);
}
function showFatal(msg) {
    var b = $('#errBanner');
    if (b) {
        var isMobile = window.innerWidth <= 720;
        var hint = isMobile ? '' : ' (F12 → Console)';
        b.hidden = false;
        b.textContent = '⚠ ' + (t('err.fatal') || 'Script error') + ': ' + (msg || 'unknown') + hint;
        // Auto-hide after 8s on mobile so it doesn't block the UI
        if (isMobile) {
            setTimeout(function() { b.hidden = true; }, 8000);
        }
    }
}
/* ---------- render all ---------- */
function renderAll() {
    renderTicker(); renderOverview(); renderFactors(); renderAI(); renderMarket(); renderQuotes(); renderDugu(); renderFooterLinks();
}

/* ---------- events ---------- */
function bindEvents() {
    $$('.tab').forEach(function (b) { b.onclick = function () { setTab(b.dataset.tab); }; });
    /* ---------- desktop drag-to-scroll for tabs ---------- */
    var tabsEl = document.querySelector('.tabs');
    if (tabsEl) {
        var isDown = false, startX, scrollLeft, hasMoved = false;
        tabsEl.addEventListener('mousedown', function(e) {
            isDown = true;
            hasMoved = false;
            startX = e.pageX - tabsEl.offsetLeft;
            scrollLeft = tabsEl.scrollLeft;
            tabsEl.style.cursor = 'grabbing';
        });
        tabsEl.addEventListener('mousemove', function(e) {
            if (!isDown) return;
            e.preventDefault();
            var x = e.pageX - tabsEl.offsetLeft;
            var walk = (x - startX) * 1.5; // 1.5x scroll speed multiplier
            if (Math.abs(walk) > 5) hasMoved = true; // 5px threshold to distinguish click vs drag
            tabsEl.scrollLeft = scrollLeft - walk;
        });
        tabsEl.addEventListener('mouseup', function() {
            isDown = false;
            tabsEl.style.cursor = 'grab';
            // If user was dragging, suppress the resulting 'click' event so it doesn't accidentally switch tabs
            if (hasMoved) {
                tabsEl.addEventListener('click', function stopClick(ev) {
                    ev.stopPropagation();
                    tabsEl.removeEventListener('click', stopClick, true);
                }, true);
            }
        });
        tabsEl.addEventListener('mouseleave', function() {
            isDown = false;
            tabsEl.style.cursor = 'grab';
        });
    }
    addEventListener('hashchange', function () { setTab(location.hash.slice(1), false); });
    document.addEventListener('click', function (e) {
        var g = e.target.closest('[data-goto]');
        if (g) { e.preventDefault(); setTab(g.dataset.goto); }
    });
    $('#themeBtn').onclick = function () { setTheme(isDark() ? 'light' : 'dark'); };
    $('#langBtn').onclick = function () {
        state.lang = L() === 'zh' ? 'en' : 'zh';
        store.set('hkp-lang', state.lang);
        applyI18n();
        renderAll();
        animateTab(state.tab);
        // Re-render predictions with new language if data is cached
        if (PRED_DATA && state.tab === 'prediction') {
            renderPredictions(PRED_DATA);
        }
        // Fix Tab 6 language switch: reload iframe and re-render components
        updatePlaceholders();
        if (state.tab === 'reports' && S7_SELECTED) {
            populateVoteDropdown();
            renderVoteChart();
            renderPastWeeks();
            updateVoteButtonState(); // <-- Fixes button label reverting
            if (S7_SELECTED) selectReport(S7_SELECTED.ticker, S7_SELECTED.date);
        }
    };
    var rb = $('#reloadBtn');
    if (rb) rb.onclick = function () {
        rb.disabled = true;
        loadData().then(function () {
            chart.prev = DATA.hsi.prev; genSeries(); fitCanvas(); animateChart();
            renderAll(); toast(t('toast.reload')); rb.disabled = false;
        });
    };
    /* chart range */
    $('#rangeGroup').addEventListener('click', function (e) {
        var b = e.target.closest('button[data-r]'); if (!b) return;
        $$('#rangeGroup button').forEach(function (x) { x.classList.toggle('on', x === b); });
        chart.range = b.dataset.r; $('#rangeLabel').textContent = chart.range;
        genSeries(); fitCanvas(); animateChart();
    });
    if (cvs) {
      cvs.addEventListener('pointermove', function (e) {
          var r = cvs.getBoundingClientRect(), n = chart.data.length;
          var i = Math.round(clamp((e.clientX - r.left - 6) / (r.width - 64), 0, 1) * (n - 1));
          drawChart(1, i);
      });
      cvs.addEventListener('pointerleave', function () { drawChart(1); });
    }
    addEventListener('resize', function () { fitCanvas(); drawChart(1); });
    /* factor table */
    $('#fHead').addEventListener('click', function (e) {
        var th = e.target.closest('th[data-k]'); if (!th) return;
        var k = th.dataset.k;
        if (fSort.k === k) fSort.dir *= -1; else { fSort.k = k; fSort.dir = 1; }
        renderFactorRows();
    });
    $('#fBody').addEventListener('click', function (e) {
        var tr = e.target.closest('tr[data-c]'); if (!tr) return;
        var c = tr.dataset.c;
        var stock = (DATA.stocks || []).find(function (s) { return s.c === c; });
        if (stock) openRadarModal(stock);
    });
    $('#fFilters').addEventListener('click', function (e) {
        var b = e.target.closest('.fbtn'); if (!b) return;
        $$('.fbtn').forEach(function (x) { x.classList.toggle('on', x === b); });
        fFilter = b.dataset.f;
        fSort = { k: fFilter === 'all' ? 'comp' : fFilter, dir: 1 };
        renderFactorRows();
    });
    /* AI */
    $('#regenBtn').onclick = function () { aiIdx++; typeLine(); };

    /* Tab 6: Reports timeline click */
    document.addEventListener('click', function (e) {
        var card = e.target.closest('.s7-timeline-card');
        if (card) {
            var ticker = card.dataset.ticker;
            var date = card.dataset.date;
            if (ticker && date) selectReport(ticker, date);
        }
        var voteBtn = e.target.closest('.s7-vote-btn');
        if (voteBtn && !voteBtn.disabled) {
            var bar = voteBtn.closest('.s7-vote-bar');
            if (bar) castVote(bar.dataset.ticker);
        }
    });

    /* Tab 6: Search input */
    var s7Search = $('#s7Search');
    if (s7Search) {
        s7Search.addEventListener('input', function (e) {
            S7_FILTER = e.target.value.trim();
            renderReports();
        });
    }

    /* Tab 6: Print button */
    var s7PrintBtn = $('#s7PrintBtn');
    if (s7PrintBtn) {
        s7PrintBtn.addEventListener('click', function () {
            var iframe = $('#s7Iframe');
            if (iframe && iframe.src) {
                try {
                    iframe.contentWindow.print();
                } catch (err) {
                    console.warn('[reports] print failed:', err);
                    toast(L() === 'zh' ? '列印失敗，請稍後再試' : 'Print failed, please try again');
                }
            }
        });
    }
    
    
    /* quotes */
    $('#qPrev').onclick = function () { showQuote(qIdx - 1); };
    $('#qNext').onclick = function () { showQuote(qIdx + 1); };
    $('#quoteChips').addEventListener('click', function (e) {
        var c = e.target.closest('.qchip'); if (!c) return;
        showQuote(+c.dataset.i);
    });
    $('#duguBody').addEventListener('click', function (e) {
        var b = e.target.closest('[data-dg]'); if (!b) return;
        var el = $('#dg-' + b.dataset.dg);
        if (el) el.scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'start' });
    });
    /* modals */
    $$('.mback').forEach(function (m) {
        m.addEventListener('click', function (e) {
            if (e.target === m || e.target.closest('[data-close]')) closeModal(m);
        });
    });
    addEventListener('keydown', function (e) {
        if (e.key === 'Escape') $$('.mback.open').forEach(closeModal);
    });
    $('#btnDisc').onclick = function () { openModal('#modalDisc'); };
    /* back to top */
    addEventListener('scroll', function () { $('#toTop').classList.toggle('show', scrollY > 600); }, { passive: true });
    $('#toTop').onclick = function () { scrollTo({ top: 0, behavior: RM ? 'auto' : 'smooth' }); };
}

// ── TAB 7: DIVIDEND STOCKS ──
(function() {
  let divData = [];
  let divSortCol = 'score';
  let divSortAsc = false;

  function fmtPct(val, d) { return (val === null || val === undefined || isNaN(val)) ? '—' : (val * 100).toFixed(d) + '%'; }
  
  // NEW: Color-coded percentage for 52W distances (Red=Up, Green=Down)
  function fmtPctColor(val, d) { 
    if (val === null || val === undefined || isNaN(val)) return '—'; 
    let str = (val * 100).toFixed(d) + '%';
    let cls = val >= 0 ? 'up' : 'down';
    return `<span class="${cls}"><b>${str}</b></span>`; 
  }
  
  function fmtPE(pe) { return (pe === null || pe === undefined || isNaN(pe)) ? '—' : pe.toFixed(2); }
  function fmtMcap(cap, lang) { 
      if (!cap) return '—'; 
      // Chinese uses 億 (1e8), English uses Billion (1e9). 1B = 10 億.
      const divisor = (lang === 'zh') ? 1e8 : 1e9;
      return (cap / divisor).toFixed(1); 
  }
  function getBadge(s, l) { const i = {high:'🟢', mid:'🟡', low:'🔴'}; return `<span class="score-badge ${l}">${i[l]||'⚪'} ${s}</span>`; }

  function renderDivTable() {
    const tbody = document.getElementById('divTableBody');
    if (!tbody) return;
    const lang = localStorage.getItem('hkp-lang') || 'zh';
    const minY = parseFloat(document.getElementById('divFilterYield').value) / 100;
    const minS = parseInt(document.getElementById('divFilterScore').value);
    const q = document.getElementById('divSearchInput').value.toLowerCase();

    let filtered = divData.filter(d => {
      if (d.yield < minY || d.score < minS) return false;
      const nZh = d.name_zh || d.name || '';
      const nEn = d.name_en || d.name || '';
      if (q && !d.code.toLowerCase().includes(q) && !nZh.toLowerCase().includes(q) && !nEn.toLowerCase().includes(q)) return false;
      return true;
    });

    filtered.sort((a, b) => {
      let va = a[divSortCol], vb = b[divSortCol];
      if (va === null || va === undefined) va = divSortAsc ? Infinity : -Infinity;
      if (vb === null || vb === undefined) vb = divSortAsc ? Infinity : -Infinity;
      if (typeof va === 'string') return divSortAsc ? va.localeCompare(vb) : vb.localeCompare(va);
      return divSortAsc ? va - vb : vb - va;
    });

    if (filtered.length === 0) {
      tbody.innerHTML = `<tr><td colspan="10" style="text-align:center;padding:40px;color:var(--muted)">沒有符合條件的股票 / No stocks match</td></tr>`;
      return;
    }

    tbody.innerHTML = filtered.map(d => {
      const nZh = d.name_zh || d.name || 'Unknown';
      const nEn = d.name_en || d.name || 'Unknown';
      const dn = lang === 'zh' ? nZh : nEn;
      const ds = lang === 'zh' ? nEn : nZh;
      const avg = d.avg_yield_5y || d.avg_yield_3y || null;
      const priceStr = d.price ? d.price.toFixed(2) : '—';
      
      return `<tr>
        <td><b class="num">${d.code}</b><br><span class="num" style="font-size:12px;color:var(--ink2)">${priceStr}</span></td>
        <td class="nm"><b>${dn}</b><i>${ds}</i></td>
        <td class="num up"><b>${fmtPct(d.yield, 3)}</b></td>
        <td class="num">${fmtPct(avg, 3)}</td>
        <td class="num">${fmtPct(d.payout_ratio, 1)}</td>
        <td class="num">${fmtPE(d.pe)}</td>
        <td class="num">${fmtMcap(d.market_cap, lang)}</td>
        <td class="num">${fmtPctColor(d.dist_52w_high, 1)}</td>
        <td class="num">${fmtPctColor(d.dist_52w_low, 1)}</td>
        <td>${getBadge(d.score, d.label)}</td>
      </tr>`;
    }).join('');
  }

  async function loadDivData() {
    try {
      const res = await fetch('data/dividend_stocks.json');
      if (res.ok) { divData = (await res.json()).stocks || []; renderDivTable(); }
    } catch (e) { console.error('Dividend data load error:', e); }
  }

  document.addEventListener('DOMContentLoaded', () => {
    loadDivData();
    document.getElementById('divFilterYield')?.addEventListener('change', renderDivTable);
    document.getElementById('divFilterScore')?.addEventListener('change', renderDivTable);
    document.getElementById('divSearchInput')?.addEventListener('input', renderDivTable);
    document.querySelectorAll('#panel-dividend th[data-sort]').forEach(th => {
      th.addEventListener('click', () => {
        const col = th.getAttribute('data-sort');
        if (divSortCol === col) divSortAsc = !divSortAsc;
        else { divSortCol = col; divSortAsc = false; }
        renderDivTable();
      });
    });
    const langObs = new MutationObserver(() => { if(divData.length) renderDivTable(); });
    langObs.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  });
})();

/* ---------------- AdSense slots ---------------- */
function initAds() {
 requestAnimationFrame(function () {
 $$('.ad-slot').forEach(function (el) {
 if (el.dataset.pushed) return;
 if (el.offsetParent === null) return; /* hidden panel */
 if ((el.clientWidth || 0) === 0) return; /* not laid out yet */
 try { (window.adsbygoogle = window.adsbygoogle || []).push({}); el.dataset.pushed = '1'; } catch (e) {} 
 });
 });
}
//addEventListener('load', function () { initAds(); });

/* ---------- init ---------- */
function init() {
    applyI18n();
    bindEvents();
    loadData().then(function () {
        if (!DATA.stocks.some(function (s) { return s.c === fSel; })) fSel = (DATA.stocks[0] || {}).c || '';
        chart.prev = DATA.hsi.prev;
        genSeries(); fitCanvas();
        renderAll();
        loadPredictions(); // Load prediction tab data
        setTab(location.hash.slice(1) || 'overview', false);
    });
    loadCounter();
}

addEventListener('error', function (e) {
    var m = String(e.message || ''), f = String(e.filename || '');
    
    // 1. Ignore AdSense specific errors
    if (m.indexOf('adsbygoogle') >= 0 || f.indexOf('adsbygoogle') >= 0) return;
    
    // 2. Ignore A-Ads (Anonymous Ads) errors
    if (m.indexOf('a-ads') >= 0 || f.indexOf('a-ads') >= 0 || m.indexOf('anonymousads') >= 0) return;
    
    // 3. Ignore generic "Script error" without a filename (Brave Shields / AdBlocker signature)
    if (m === 'Script error.' && !f) return;
    
    // 4. Ignore Web3 / Ethereum provider errors (Triggered by crypto ad scripts on Brave iOS)
    if (m.indexOf('window.ethereum') >= 0 || m.indexOf('ethereum') >= 0 || m.indexOf('selectedAddress') >= 0) return;

    showFatal(m || 'unknown');
});
 
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();

})();