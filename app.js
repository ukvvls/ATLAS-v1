const $ = (s, root=document) => root.querySelector(s);
const $$ = (s, root=document) => [...root.querySelectorAll(s)];
const STORE_KEY = 'atlas_v1_data';
const MAX_PDF_BYTES = 500 * 1024 * 1024;
const DAYS = ['السبت','الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة'];
const SUBJECTS = [
 'اللغة العربية - نحو','اللغة العربية - صرف','اللغة العربية - بلاغة','اللغة العربية - أدب','اللغة العربية - نصوص','اللغة العربية - مطالعة',
 'اللغة الإنجليزية','اللغة الفرنسية','اللغة الألمانية','اللغة الإيطالية',
 'الجبر','الهندسة الفراغية','التفاضل والتكامل','الاستاتيكا','الديناميكا','الفيزياء','الكيمياء','الأحياء','الجيولوجيا',
 'التاريخ','الجغرافيا','الفلسفة والمنطق','علم النفس والاجتماع','الاقتصاد والإحصاء',
 'القرآن الكريم وتجويده','الفقه الحنفي','الفقه الشافعي','الفقه المالكي','الفقه الحنبلي','التفسير','الحديث','التوحيد','السيرة','الميراث','العروض والقافية'
];
const DEFAULT_DATA = {
 profile:{name:'طالب ATLAS',year:'الصف الثالث الثانوي',track:'عام'},
 theme:'gold',language:'ar',books:0,hours:0,lessons:0,rank:'مبتدئ',
 sourceText:'',sourceName:'',summary:'',points:[],mindMap:[],questions:[],studyChecks:[false,false,false],
 sessions:[],notifications:false,quizBest:0
};
let data = loadData();
let currentFile = null, pdfText = '', quiz = null, quizInterval = null, toastTimeout = null, vaultUnlocked = false, vaultPassword = 'ATLAS2026';
let decryptedGeminiKey = '';

function loadData(){
  try { const saved=JSON.parse(localStorage.getItem(STORE_KEY)||'{}'); return {...structuredClone(DEFAULT_DATA),...saved,profile:{...DEFAULT_DATA.profile,...(saved.profile||{})}}; }
  catch { return structuredClone(DEFAULT_DATA); }
}
function saveData(){ localStorage.setItem(STORE_KEY,JSON.stringify(data)); renderDashboard(); }
function toast(message){
  const el=$('#toast'); el.textContent=message; el.classList.add('show');
  clearTimeout(toastTimeout); toastTimeout=setTimeout(()=>el.classList.remove('show'),2600);
}
function escapeHTML(value=''){return String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function fmtBytes(bytes){if(bytes<1024*1024)return `${(bytes/1024).toFixed(1)} KB`;return `${(bytes/1024/1024).toFixed(1)} MB`;}
function navigate(page){
  const current=$('.page.active'); if(current?.id===`page-${page}`) return;
  current?.classList.remove('active');
  const target=$(`#page-${page}`); if(target){target.classList.remove('active'); void target.offsetWidth; target.classList.add('active');}
  $$('.nav-item').forEach(b=>b.classList.toggle('active',b.dataset.page===page));
  const titles={dashboard:['الرئيسية','Dashboard'],analyzer:['مختبر الكتب','PDF Analyzer'],studio:['استوديو المذاكرة','Study Studio'],schedule:['جدول الدراسة','Study Schedule'],settings:['الإعدادات','Settings']};
  $('#pageTitle').textContent=titles[page][data.language==='ar'?0:1];
  window.scrollTo({top:0,behavior:'smooth'});
}
function applyTheme(theme){
  data.theme=theme; document.body.dataset.theme=theme;
  $$('.theme-dot').forEach(b=>b.classList.toggle('selected',b.dataset.theme===theme)); saveData();
}
function applyLanguage(){
  const en=data.language==='en'; document.documentElement.lang=en?'en':'ar';document.documentElement.dir=en?'ltr':'rtl';
  const dict={
    dashboard:['الرئيسية','Dashboard'],analyzer:['مختبر الكتب','PDF Analyzer'],studio:['استوديو المذاكرة','Study Studio'],schedule:['جدول الدراسة','Study Schedule'],settings:['الإعدادات','Settings'],theme:['لون الخلفية','Background theme'],
    hello:['أهلاً،','Hello,'],startAnalyze:['ابدأ تحليل كتاب','Analyze a book'],overall:['الإنجاز العام','Overall progress'],stats:['نظرة على أدائك','Your performance'],savedLive:['حفظ تلقائي','Auto saved'],
    books:['الكتب المحللة','Books analyzed'],booksHint:['ملفات تمت معالجتها','Files processed'],hours:['ساعات المذاكرة','Study hours'],hoursHint:['وقت مذاكرة مسجل','Study time logged'],lessons:['الدروس المكتملة','Lessons completed'],lessonsHint:['إنجازاتك التعليمية','Learning achievements'],rank:['رتبتك الحالية','Current rank'],rankHint:['استمر في التقدم','Keep progressing'],quickActions:['اختصارات سريعة','Quick actions'],analyzeBook:['تحليل كتاب','Analyze a book'],analyzeBookSub:['استخرج المعرفة من PDF','Extract knowledge from PDF'],openStudio:['افتح الاستوديو','Open studio'],openStudioSub:['ملخصات وخرائط واختبارات','Summaries, maps and quizzes'],organizeTime:['نظّم وقتك','Organize your time'],organizeTimeSub:['خطط أسبوعك الدراسي','Plan your study week'],recentWork:['آخر نشاط','Recent activity'],
    analyzerTitle:['حوّل صفحات كتابك إلى معرفة','Turn pages into knowledge'],analyzerDesc:['ارفع ملف PDF وسيتم استخراج النص داخل جهازك، دون رفعه إلى خادم.','Upload a PDF and extract its text on your device — no server upload.'],dropTitle:['اسحب ملف PDF هنا','Drop your PDF here'],dropSub:['أو اضغط لاختيار ملف من جهازك','Or click to choose a file'],remove:['إزالة','Remove'],fromPage:['من صفحة','From page'],toPage:['إلى صفحة','To page'],analyzeNow:['حلّل الملف','Analyze PDF'],pdfHint:['تنبيه: قد تستغرق الملفات الكبيرة وقتًا أطول، ويعتمد الأداء على إمكانيات جهازك. يفضّل تحليل نطاق صفحات محدد.','Large PDFs may take longer depending on your device. Selecting a page range is recommended.'],extractedText:['النص المستخرج','Extracted text'],generateStudy:['أنشئ مادة للمذاكرة','Create study material'],clear:['مسح النص','Clear text'],
    studioTitle:['مساحة الفهم العميق','Your deep understanding space'],studioDesc:['ملخصات منظمة، مفاهيم أساسية، خريطة ذهنية واختبار تفاعلي.','Structured summaries, key concepts, mind maps and interactive quizzes.'],sourceText:['مصدر المذاكرة','Study source'],changeSource:['اختيار محتوى','Choose content'],studyProgress:['تقدم المذاكرة','Study progress'],readExplore:['اقرأ الملخص واستكشف الخريطة','Read the summary and explore the map'],readSummary:['قرأت الملخص','I read the summary'],exploreMap:['استكشفت الخريطة','I explored the map'],reviewPoints:['راجعت أهم النقاط','I reviewed key points'],summary:['الملخص المركز','Focused summary'],keyPoints:['أهم النقاط والمفاهيم','Key points and concepts'],mindMap:['الخريطة الذهنية','Mind map'],expectedQuestions:['أسئلة متوقعة وإجاباتها','Expected questions and answers'],quizTitle:['هل أنت مستعد للاختبار؟','Ready for the challenge?'],quizDesc:['أكمل خطوات المذاكرة الثلاث لفتح التحدي.','Complete all three study steps to unlock the challenge.'],locked:['مغلق — أكمل 100%','Locked — complete 100%'],startQuiz:['ابدأ الاختبار','Start quiz'],
    scheduleTitle:['خطتك الدراسية','Your study plan'],scheduleDesc:['رتّب حصصك، تابع إنجازك، واصنع إيقاعًا ثابتًا للمذاكرة.','Organize sessions and build a consistent study rhythm.'],addSession:['أضف حصة مذاكرة','Add a study session'],subject:['المادة','Subject'],sessionTitle:['عنوان الحصة','Session title'],day:['اليوم','Day'],time:['الوقت','Time'],duration:['المدة (دقيقة)','Duration (minutes)'],saveSession:['حفظ الحصة','Save session'],weeklySchedule:['الجدول الأسبوعي','Weekly schedule'],
    settingsTitle:['إعدادات تجربتك','Your experience settings'],settingsDesc:['خصص ATLAS ليناسب رحلتك الدراسية.','Customize ATLAS for your learning journey.'],profile:['الملف الشخصي','Student profile'],studentName:['اسم الطالب','Student name'],schoolYear:['السنة الدراسية','School year'],track:['الشعبة','Track'],saveChanges:['حفظ التغييرات','Save changes'],preferences:['التفضيلات','Preferences'],language:['لغة الواجهة','Interface language'],languageHint:['تبديل كامل بين العربية والإنجليزية','Switch between Arabic and English'],notifications:['الإشعارات','Notifications'],notificationsHint:['تذكير بمواعيد جلسات المذاكرة','Study session reminders'],notificationNote:['تعمل تنبيهات المتصفح حسب دعم المتصفح وصلاحيات الإشعارات. أبقِ الموقع مفتوحًا للتنبيهات الداخلية.','Browser notifications depend on browser support and permission. Keep the site open for in-app reminders.'],aiCore:['نواة الذكاء الاصطناعي (AI Core)','AI Core vault'],vaultDesc:['بوابة منفصلة لإعدادات الاتصال والتحليل الذكي.','A separate gateway for AI connection and analysis settings.'],vaultPassword:['كلمة مرور البوابة','Vault password'],unlock:['فتح البوابة','Unlock'],geminiKey:['مفتاح Gemini API','Gemini API key'],keyStorage:['يتم حفظ المفتاح محليًا بعد تشفيره بكلمة مرور البوابة.','The key is encrypted locally using your vault password.'],saveKey:['حفظ المفتاح','Save key'],changeVaultPass:['تغيير كلمة مرور البوابة','Change vault password'],changePassword:['تغيير كلمة المرور','Change password'],lock:['قفل البوابة','Lock vault'],securityNote:['تنبيه: أي سر داخل تطبيق Static يمكن الوصول إليه من صاحب الجهاز عبر أدوات المطور؛ التشفير هنا يقلل انكشاف المفتاح في التخزين ولا يوفر حماية ضد مستخدم محلي متقدم.','Warning: secrets in static apps can be accessed by someone with device/devtools access. Encryption reduces casual exposure but is not strong local security.'],dataManagement:['إدارة البيانات','Data management'],dataHint:['كل بياناتك الدراسية محفوظة في هذا المتصفح فقط.','Your study data is stored in this browser only.'],exportData:['تصدير نسخة احتياطية','Export backup'],resetData:['مسح بيانات ATLAS','Reset ATLAS data']
  };
  $$('[data-i18n]').forEach(el=>{
    const v=dict[el.dataset.i18n]; if(!v)return;
    const translated=v[en?1:0];
    const textNode=[...el.childNodes].find(node=>node.nodeType===Node.TEXT_NODE);
    if(textNode) textNode.nodeValue=translated;
    else if(el.children.length===0) el.textContent=translated;
    else el.insertBefore(document.createTextNode(translated),el.firstChild);
  });
  const titleMap={dashboard:['الرئيسية','Dashboard'],analyzer:['مختبر الكتب','PDF Analyzer'],studio:['استوديو المذاكرة','Study Studio'],schedule:['جدول الدراسة','Study Schedule'],settings:['الإعدادات','Settings']};
  const active=$('.page.active')?.id.replace('page-','')||'dashboard';$('#pageTitle').textContent=titleMap[active][en?1:0];
  $('#langBtn').textContent=en?'AR':'EN';$('#settingsLang').textContent=en?'Switch to Arabic':'التبديل إلى الإنجليزية';
  renderDashboard();renderSchedule();
}
function currentRank(score){if(score>=95)return 'أسطورة ATLAS';if(score>=85)return 'عبقري';if(score>=70)return 'متفوق';if(score>=50)return 'باحث';return 'مبتدئ';}
function renderDashboard(){
  const p=data.profile;$('#welcomeName').textContent=p.name;$('#sideName').textContent=p.name;$('#sideYear').textContent=`${p.year} • ${p.track}`;$('#welcomeMeta').textContent=`${p.year} — ${p.track} | رحلتك نحو التفوق تبدأ بخطوة صغيرة اليوم.`;$('#avatarInitial').textContent=(p.name||'A').trim()[0]||'A';$('#topAvatar').textContent=$('#avatarInitial').textContent;
  const done=data.sessions.filter(s=>s.done).length;data.lessons=done;
  const progress=Math.min(100,Math.round((data.studyChecks.filter(Boolean).length/3)*100));$('#overallProgress').textContent=`${progress}%`;$('#progressRing').style.strokeDashoffset=421-(421*progress/100);
  $('#statBooks').textContent=data.books;$('#statHours').textContent=Number(data.hours||0).toFixed(1);$('#statLessons').textContent=done;$('#statRank').textContent=data.rank||'مبتدئ';
  const recent=data.sourceName?`آخر ملف: ${data.sourceName}`:(data.sessions.length?`لديك ${data.sessions.length} حصة في جدولك.`:'لا يوجد نشاط بعد. ابدأ بتحليل أول كتاب لك.');$('#recentActivity').textContent=recent;
}
function initPdf(){
  const input=$('#pdfInput'),drop=$('#dropzone');
  input.addEventListener('change',e=>setPdfFile(e.target.files[0]));
  ['dragenter','dragover'].forEach(ev=>drop.addEventListener(ev,e=>{e.preventDefault();drop.classList.add('dragover');}));
  ['dragleave','drop'].forEach(ev=>drop.addEventListener(ev,e=>{e.preventDefault();drop.classList.remove('dragover');}));
  drop.addEventListener('drop',e=>setPdfFile(e.dataTransfer.files[0]));
  $('#removeFile').addEventListener('click',()=>{currentFile=null;input.value='';$('#fileRow').classList.add('hidden');$('#analyzeBtn').disabled=true;});
  $('#analyzeBtn').addEventListener('click',analyzePdf);
  $('#sendToStudio').addEventListener('click',()=>{const text=$('#extractedText').value.trim();if(!text)return;data.sourceText=text;data.sourceName=currentFile?.name||data.sourceName||'نص مستورد';saveData();navigate('studio');generateStudyMaterial(text);});
  $('#clearText').addEventListener('click',()=>{$('#extractedText').value='';updateCharCount();$('#sendToStudio').disabled=true;});
  $('#extractedText').addEventListener('input',updateCharCount);
}
function setPdfFile(file){
  if(!file)return;
  if(file.type!=='application/pdf'&&!file.name.toLowerCase().endsWith('.pdf'))return toast('من فضلك اختر ملف PDF صالحًا.');
  if(file.size>MAX_PDF_BYTES)return toast('حجم الملف أكبر من الحد الأقصى 500MB.');
  currentFile=file;$('#fileName').textContent=file.name;$('#fileMeta').textContent=`${fmtBytes(file.size)} • PDF`;$('#fileRow').classList.remove('hidden');$('#analyzeBtn').disabled=false;
}
function updatePdfProgress(percent,label){$('#pdfProgressWrap').classList.remove('hidden');$('#pdfProgress').style.width=`${percent}%`;$('#pdfPercent').textContent=`${Math.round(percent)}%`;$('#pdfStatus').textContent=label;}
async function analyzePdf(){
  if(!currentFile)return;
  const btn=$('#analyzeBtn');btn.disabled=true;pdfText='';
  try{
    const pdfjs=await import('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.4.168/pdf.min.mjs');
    pdfjs.GlobalWorkerOptions.workerSrc='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.4.168/pdf.worker.min.mjs';
    const transport=new LocalFileRangeTransport(currentFile,pdfjs.PDFDataRangeTransport);
    updatePdfProgress(1,'جارٍ فتح ملف PDF...');
    const pdf=await pdfjs.getDocument({range:transport,rangeChunkSize:1024*1024,disableStream:true,disableAutoFetch:true}).promise;
    const from=Math.max(1,Math.min(pdf.numPages,Number($('#pageFrom').value)||1));
    const to=Math.max(from,Math.min(pdf.numPages,Number($('#pageTo').value)||pdf.numPages));
    $('#pageFrom').max=pdf.numPages;$('#pageTo').max=pdf.numPages;$('#pageTo').value=to;
    const pieces=[];
    for(let pageNo=from;pageNo<=to;pageNo++){
      const page=await pdf.getPage(pageNo);const content=await page.getTextContent();
      const line=content.items.map(item=>item.str||'').join(' ').replace(/\s+/g,' ').trim();
      if(line)pieces.push(`\n[صفحة ${pageNo}]\n${line}`);
      const pct=((pageNo-from+1)/(to-from+1))*100;
      updatePdfProgress(pct,`استخراج الصفحة ${pageNo} من ${to}...`);
      if(pageNo%3===0)await new Promise(resolve=>setTimeout(resolve,0));
      page.cleanup();
    }
    pdfText=pieces.join('\n').trim();$('#extractedText').value=pdfText;updateCharCount();$('#sendToStudio').disabled=!pdfText;
    data.books+=1;data.sourceName=currentFile.name;data.sourceText=pdfText;saveData();
    updatePdfProgress(100,`اكتمل استخراج ${to-from+1} صفحة.`);toast('تم استخراج النص بنجاح.');
  }catch(err){console.error(err);toast(`تعذر تحليل الملف: ${err.message||'خطأ غير معروف'}`);updatePdfProgress(0,'فشل التحليل. جرّب ملفًا آخر أو نطاق صفحات أصغر.');}
  finally{btn.disabled=false;}
}
class LocalFileRangeTransport {
  constructor(file, Base){
    const transport = new Base(file.size, new Uint8Array(0));
    transport.requestDataRange = (begin,end) => {
      file.slice(begin,end).arrayBuffer()
        .then(buf => transport.onDataRange(begin,new Uint8Array(buf)))
        .catch(err => console.error('PDF range read failed',err));
    };
    return transport;
  }
}
function updateCharCount(){$('#charCount').textContent=`${$('#extractedText').value.length.toLocaleString()} chars`;}
function tokenize(text){return (text.toLowerCase().match(/[\u0600-\u06ff]{3,}|[a-z]{4,}/g)||[]).filter(w=>!STOP_WORDS.has(w));}
const STOP_WORDS=new Set(('من في على إلى عن مع هذا هذه ذلك التي الذي هو هي كان كانت يتم تم قد أو ثم كما حيث عند بين بعد قبل كل بعض أكثر أقل جدًا أيضا فإن إن أن لا ما لم لن سوف يمكن تكون يكون وهي وهو them they with from that this have were will into your about there which their then than when what where also such very have has are was for and the you').split(/\s+/));
function localAnalyze(text){
  const sentences=text.replace(/\s+/g,' ').split(/(?<=[.!؟?])\s+|(?<=[؛;])\s+/).map(s=>s.trim()).filter(s=>s.length>45);
  const words=tokenize(text),freq={};words.forEach(w=>freq[w]=(freq[w]||0)+1);
  const topWords=Object.entries(freq).sort((a,b)=>b[1]-a[1]).slice(0,12).map(x=>x[0]);
  const scored=sentences.map((s,i)=>{const ts=tokenize(s);return {s,i,score:ts.reduce((n,w)=>n+(freq[w]||0),0)/(Math.sqrt(ts.length)||1)};}).sort((a,b)=>b.score-a.score);
  const summary=scored.slice(0,Math.min(7,Math.max(3,Math.ceil(sentences.length*.12)))).sort((a,b)=>a.i-b.i).map(x=>x.s);
  const points=topWords.slice(0,8).map((w,i)=>({title:w,detail:`ظهر هذا المفهوم بشكل متكرر في النص (${freq[w]} مرات تقريبًا).`}));
  const branches=[];
  for(let i=0;i<topWords.length;i+=3)branches.push({title:topWords.slice(i,i+3).join(' • '),children:topWords.slice(i,i+3).map(w=>`مفهوم مرتبط بـ ${w}`)});
  const questions=points.slice(0,6).map((p,i)=>({q:`ما الفكرة أو المصطلح الذي يتناوله النص والمتعلق بـ «${p.title}»؟`,a:`يرتبط «${p.title}» بالمحتوى الذي ورد في النص، ويُنصح بمراجعة الفقرة المرتبطة به لفهم تعريفه وسياقه.`}));
  return {summary:summary.join('\n\n')||text.slice(0,1200),points,mindMap:branches,questions,keywords:topWords};
}
async function getGeminiKey(){
  if(decryptedGeminiKey)return decryptedGeminiKey;
  const saved=localStorage.getItem('atlas_gemini_cipher');if(!saved)return '';
  if(!vaultPassword)return '';
  try{return await decryptSecret(saved,vaultPassword);}catch{return '';}
}
async function generateStudyMaterial(text){
  if(!text.trim())return toast('لا يوجد نص لتحليله.');
  $('#summaryContent').textContent='جارٍ تحليل المحتوى...';$('#keyPointsContent').innerHTML='<li>جارٍ استخراج المفاهيم...</li>';
  let result=null,mode='المحلل المحلي';
  try{
    const key=await getGeminiKey();
    if(key){result=await geminiAnalyze(text,key);mode='Gemini 2.5 Flash';}
  }catch(err){console.warn('Gemini fallback:',err);toast('تعذر الاتصال بـ Gemini؛ سيتم استخدام المحلل المحلي.');}
  if(!result)result=localAnalyze(text);
  data.summary=result.summary;data.points=result.points;data.mindMap=result.mindMap;data.questions=result.questions;data.sourceText=text;saveData();
  renderStudyMaterial();$('#studioSourceLabel').textContent=`${data.sourceName||'نص مستورد'} • ${mode}`;toast(`تم تجهيز مادة المذاكرة باستخدام ${mode}.`);
}
async function geminiAnalyze(text,key){
  const endpoint=`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(key)}`;
  const prompt=`حلل النص الدراسي التالي باللغة العربية وأعد JSON فقط بالشكل: {"summary":"ملخص من 4 إلى 7 فقرات قصيرة","points":[{"title":"مفهوم","detail":"شرح موجز"}],"mindMap":[{"title":"فرع","children":["نقطة"]}],"questions":[{"q":"سؤال","a":"إجابة","options":["أ","ب","ج","د"],"correct":0}]}. اجعل الأسئلة مبنية على النص ولا تخترع حقائق. أعد 6 أسئلة اختيار من متعدد. النص:\n${text.slice(0,90000)}`;
  const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({contents:[{parts:[{text:prompt}]}],generationConfig:{temperature:.35,responseMimeType:'application/json'}})});
  if(!response.ok)throw new Error(`Gemini HTTP ${response.status}`);
  const payload=await response.json();const raw=payload.candidates?.[0]?.content?.parts?.map(p=>p.text||'').join('')||'';
  const parsed=JSON.parse(raw.replace(/^```(?:json)?/,'').replace(/```$/,'').trim());
  if(!parsed.summary||!Array.isArray(parsed.questions))throw new Error('Invalid AI response');
  parsed.points=Array.isArray(parsed.points)?parsed.points:[];parsed.mindMap=Array.isArray(parsed.mindMap)?parsed.mindMap:[];return parsed;
}
function renderStudyMaterial(){
  $('#summaryContent').textContent=data.summary||'لم يتم إنشاء ملخص بعد.';
  $('#keyPointsContent').innerHTML=(data.points||[]).map(p=>`<li><b>${escapeHTML(p.title)}</b> — ${escapeHTML(p.detail||'')}</li>`).join('')||'<li class="muted">لا توجد نقاط بعد.</li>';
  const branches=(data.mindMap||[]).slice(0,8);
  $('#mindMap').innerHTML=branches.length?`<div class="mind-node mind-root">${escapeHTML((data.sourceName||'موضوع الدرس').replace(/\.pdf$/i,''))}</div><div class="mind-branches">${branches.map(b=>`<div class="mind-branch"><div class="mind-node">${escapeHTML(b.title)}</div><div class="mind-children">${(b.children||[]).slice(0,5).map(c=>`<div class="mind-child">${escapeHTML(c)}</div>`).join('')}</div></div>`).join('')}</div>`:'<div class="muted">لا توجد خريطة بعد.</div>';
  $('#expectedQuestions').innerHTML=(data.questions||[]).map((q,i)=>`<div class="question-item"><b>${i+1}. ${escapeHTML(q.q)}</b><p>${escapeHTML(q.a)}</p></div>`).join('')||'لا توجد أسئلة بعد.';
  data.studyChecks.forEach((v,i)=>{const ids=['readSummary','exploreMap','reviewPoints'];$( '#'+ids[i]).checked=!!v;});
  updateStudyProgress();renderQuizAvailability();
}
function updateStudyProgress(){
  data.studyChecks=[$('#readSummary').checked,$('#exploreMap').checked,$('#reviewPoints').checked];
  const pct=Math.round(data.studyChecks.filter(Boolean).length/3*100);$('#studyPercent').textContent=`${pct}%`;$('#studyProgressBar').style.width=`${pct}%`;
  renderQuizAvailability();saveData();
}
function renderQuizAvailability(){
  const pct=data.studyChecks.filter(Boolean).length/3*100;$('#startQuiz').disabled=pct<100||!data.questions.length;
  $('#quizLock').textContent=pct===100?'✦ التحدي مفتوح':'🔒 مغلق — أكمل 100%';
}
function buildQuizQuestions(){
  const source=data.questions||[];
  return source.map((q,i)=>{
    const opts=Array.isArray(q.options)&&q.options.length>=2?q.options:[q.a,'إجابة غير دقيقة','معلومة غير واردة في النص','لا شيء مما سبق'];
    const correct=Number.isInteger(q.correct)?q.correct:0;
    return {q:q.q,options:opts.slice(0,4),correct:Math.max(0,Math.min(opts.length-1,correct)),explain:q.a};
  }).slice(0,10);
}
function startQuiz(){
  const questions=buildQuizQuestions();if(!questions.length)return;
  quiz={questions,index:0,hearts:3,score:0,answered:false,time:20};$('#quizPanel').classList.remove('hidden');$('#quizPanel').scrollIntoView({behavior:'smooth',block:'center'});showQuizQuestion();
}
function showQuizQuestion(){
  clearInterval(quizInterval);quiz.answered=false;quiz.time=20;
  const q=quiz.questions[quiz.index];$('#quizQuestionNo').textContent=`السؤال ${quiz.index+1} / ${quiz.questions.length}`;$('#quizHearts').textContent='♥ '.repeat(quiz.hearts);$('#quizTimer').textContent=quiz.time;$('#quizBar').style.width=`${quiz.index/quiz.questions.length*100}%`;$('#quizQuestion').textContent=q.q;$('#quizFeedback').textContent='';$('#nextQuestion').classList.add('hidden');
  $('#quizAnswers').innerHTML=q.options.map((o,i)=>`<button class="answer-btn" data-answer="${i}">${escapeHTML(o)}</button>`).join('');
  $$('.answer-btn').forEach(b=>b.addEventListener('click',()=>answerQuiz(Number(b.dataset.answer))));
  quizInterval=setInterval(()=>{quiz.time--;$('#quizTimer').textContent=quiz.time;if(quiz.time<=0)answerQuiz(-1);},1000);
}
function answerQuiz(index){
  if(!quiz||quiz.answered)return;quiz.answered=true;clearInterval(quizInterval);
  const q=quiz.questions[quiz.index],correct=index===q.correct;
  if(correct)quiz.score++;else quiz.hearts--;
  $$('.answer-btn').forEach((b,i)=>{b.disabled=true;if(i===q.correct)b.classList.add('correct');else if(i===index)b.classList.add('wrong');});
  $('#quizHearts').textContent='♥ '.repeat(quiz.hearts);$('#quizFeedback').textContent=correct?'إجابة صحيحة! أحسنت.':`ليست الإجابة الصحيحة. ${q.explain||''}`;
  $('#nextQuestion').classList.remove('hidden');$('#nextQuestion').textContent=(quiz.index===quiz.questions.length-1||quiz.hearts<=0)?'عرض النتيجة':'السؤال التالي';
}
function nextQuiz(){
  if(!quiz)return;
  if(quiz.index===quiz.questions.length-1||quiz.hearts<=0)return finishQuiz();
  quiz.index++;showQuizQuestion();
}
function finishQuiz(){
  clearInterval(quizInterval);const pct=Math.round(quiz.score/quiz.questions.length*100);data.quizBest=Math.max(data.quizBest||0,pct);data.rank=currentRank(data.quizBest);saveData();
  $('#quizPanel').classList.add('hidden');$('#resultTitle').textContent=pct>=85?'إنجاز رائع!':pct>=60?'أداء جيد!':'استمر في التدريب';$('#resultText').textContent=`نتيجتك ${quiz.score} من ${quiz.questions.length} (${pct}%). رتبتك الحالية: ${data.rank}.`;$('#celebration').classList.remove('hidden');
}
function initSchedule(){
  $('#subjectSelect').innerHTML=SUBJECTS.map(s=>`<option>${escapeHTML(s)}</option>`).join('');
  $('#daySelect').innerHTML=DAYS.map(d=>`<option>${d}</option>`).join('');
  $('#sessionForm').addEventListener('submit',e=>{e.preventDefault();const session={id:crypto.randomUUID(),subject:$('#subjectSelect').value,title:$('#sessionTitle').value.trim(),day:$('#daySelect').value,time:$('#timeSelect').value,duration:Number($('#durationSelect').value),done:false};if(!session.title)return;data.sessions.push(session);$('#sessionTitle').value='';saveData();renderSchedule();toast('تمت إضافة الحصة إلى جدولك.');});
  renderSchedule();
}
function renderSchedule(){
  if(!$('#weekList'))return;
  const sessions=[...data.sessions].sort((a,b)=>DAYS.indexOf(a.day)-DAYS.indexOf(b.day)||a.time.localeCompare(b.time));
  $('#sessionCount').textContent=`${sessions.length} حصص`;
  if(!sessions.length){$('#weekList').innerHTML='<div class="empty-state">لا توجد حصص بعد. أضف أول حصة من النموذج.</div>';return;}
  $('#weekList').innerHTML=DAYS.map(day=>{const items=sessions.filter(s=>s.day===day);if(!items.length)return '';return `<div class="day-group"><h4>${day}</h4>${items.map(s=>`<div class="session-item ${s.done?'done':''}"><input class="session-check" type="checkbox" data-done="${s.id}" ${s.done?'checked':''} aria-label="مكتمل"><div class="session-info"><div class="session-title">${escapeHTML(s.title)}</div><div class="session-meta">${escapeHTML(s.subject)} • ${s.time} • ${s.duration} دقيقة</div></div><div class="session-actions"><button data-edit="${s.id}" title="تعديل">✎</button><button data-delete="${s.id}" title="حذف">×</button></div></div>`).join('')}</div>`;}).join('');
  $$('[data-done]').forEach(el=>el.addEventListener('change',()=>{const s=data.sessions.find(x=>x.id===el.dataset.done);if(s){s.done=el.checked;saveData();renderSchedule();}}));
  $$('[data-delete]').forEach(el=>el.addEventListener('click',()=>{data.sessions=data.sessions.filter(x=>x.id!==el.dataset.delete);saveData();renderSchedule();toast('تم حذف الحصة.');}));
  $$('[data-edit]').forEach(el=>el.addEventListener('click',()=>{const s=data.sessions.find(x=>x.id===el.dataset.edit);if(!s)return;const title=prompt('عنوان الحصة الجديد:',s.title);if(title===null)return;const time=prompt('الوقت بصيغة HH:MM:',s.time);if(time===null)return;if(!/^\d{2}:\d{2}$/.test(time))return toast('صيغة الوقت غير صحيحة.');s.title=title.trim()||s.title;s.time=time;saveData();renderSchedule();}));
}
async function deriveKey(password,salt){
  const enc=new TextEncoder();const material=await crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveKey']);
  return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:180000,hash:'SHA-256'},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
function toB64(bytes){return btoa(String.fromCharCode(...bytes));}
function fromB64(str){return Uint8Array.from(atob(str),c=>c.charCodeAt(0));}
async function encryptSecret(secret,password){
  const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12)),key=await deriveKey(password,salt);
  const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,new TextEncoder().encode(secret));
  return JSON.stringify({salt:toB64(salt),iv:toB64(iv),cipher:toB64(new Uint8Array(cipher))});
}
async function decryptSecret(payload,password){
  const obj=JSON.parse(payload),key=await deriveKey(password,fromB64(obj.salt));
  const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:fromB64(obj.iv)},key,fromB64(obj.cipher));
  return new TextDecoder().decode(plain);
}
function initVault(){
  $('#unlockVault').addEventListener('click',async()=>{
    const pass=$('#vaultPassword').value;
    if(localStorage.getItem('atlas_vault_check')){
      try{await decryptSecret(localStorage.getItem('atlas_vault_check'),pass);}catch{return toast('كلمة المرور غير صحيحة.');}
    }else if(pass!==vaultPassword)return toast('كلمة المرور غير صحيحة.');
    vaultPassword=pass;vaultUnlocked=true;$('#vaultLocked').classList.add('hidden');$('#vaultContent').classList.remove('hidden');
    try{decryptedGeminiKey=await getGeminiKey();$('#geminiKey').value=decryptedGeminiKey;}catch{toast('تعذر فك تشفير المفتاح.');}
  });
  $('#saveGeminiKey').addEventListener('click',async()=>{
    if(!vaultUnlocked)return;const key=$('#geminiKey').value.trim();
    if(!key)return toast('أدخل مفتاح Gemini أولًا.');
    const encrypted=await encryptSecret(key,vaultPassword);
    localStorage.setItem('atlas_gemini_cipher',encrypted);
    if(!localStorage.getItem('atlas_vault_check'))localStorage.setItem('atlas_vault_check',await encryptSecret('ATLAS_VAULT_OK',vaultPassword));
    decryptedGeminiKey=key;toast('تم تشفير المفتاح وحفظه محليًا.');
  });
  $('#changeVaultPassword').addEventListener('click',async()=>{
    if(!vaultUnlocked)return;const next=$('#newVaultPassword').value;
    if(next.length<8)return toast('استخدم 8 أحرف على الأقل.');
    const oldKey=await getGeminiKey();vaultPassword=next;
    if(oldKey)localStorage.setItem('atlas_gemini_cipher',await encryptSecret(oldKey,next));
    localStorage.setItem('atlas_vault_check',await encryptSecret('ATLAS_VAULT_OK',next));
    $('#newVaultPassword').value='';toast('تم تغيير كلمة مرور البوابة.');
  });
  $('#lockVault').addEventListener('click',()=>{vaultUnlocked=false;decryptedGeminiKey='';$('#geminiKey').value='';$('#vaultContent').classList.add('hidden');$('#vaultLocked').classList.remove('hidden');$('#vaultPassword').value='';});
}
function initSettings(){
  $('#studentName').value=data.profile.name;$('#schoolYear').value=data.profile.year;$('#track').value=data.profile.track;$('#notificationsToggle').checked=data.notifications;
  $('#profileForm').addEventListener('submit',e=>{e.preventDefault();data.profile={name:$('#studentName').value.trim()||'طالب ATLAS',year:$('#schoolYear').value,track:$('#track').value};saveData();toast('تم حفظ الملف الشخصي.');});
  $('#langBtn').addEventListener('click',()=>{data.language=data.language==='ar'?'en':'ar';applyLanguage();saveData();});
  $('#settingsLang').addEventListener('click',()=>{data.language=data.language==='ar'?'en':'ar';applyLanguage();saveData();});
  $('#notificationsToggle').addEventListener('change',async e=>{
    data.notifications=e.target.checked;
    if(data.notifications&&'Notification'in window){const permission=await Notification.requestPermission();if(permission!=='granted'){data.notifications=false;e.target.checked=false;toast('لم يتم منح إذن الإشعارات.');}}
    saveData();
  });
  $('#notifyBtn').addEventListener('click',()=>{if(!('Notification'in window))return toast('المتصفح لا يدعم الإشعارات.');Notification.requestPermission().then(p=>toast(p==='granted'?'تم تفعيل الإشعارات.':'لم يتم منح الإذن.'));});
  $('#exportData').addEventListener('click',()=>{const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='atlas-backup.json';a.click();URL.revokeObjectURL(url);});
  $('#resetData').addEventListener('click',()=>{if(!confirm('هل تريد مسح جميع بيانات ATLAS من هذا المتصفح؟'))return;localStorage.removeItem(STORE_KEY);localStorage.removeItem('atlas_gemini_cipher');localStorage.removeItem('atlas_vault_check');location.reload();});
  initVault();
}
function reminderLoop(){
  const notified=new Set();
  setInterval(()=>{
    if(!data.notifications)return;const now=new Date(),day=DAYS[(now.getDay()+1)%7],time=`${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`;
    data.sessions.filter(s=>s.day===day&&s.time===time&&!s.done).forEach(s=>{
      const key=`${s.id}-${now.toDateString()}-${time}`;if(notified.has(key))return;notified.add(key);
      toast(`موعد مذاكرتك الآن: ${s.title}`);
      if('Notification'in window&&Notification.permission==='granted')new Notification('ATLAS — تذكير مذاكرة',{body:`حان وقت ${s.title} (${s.subject})`});
    });
  },30000);
}
function init(){
  document.body.dataset.theme=data.theme||'gold';$$('.theme-dot').forEach(b=>b.classList.toggle('selected',b.dataset.theme===data.theme));
  $$('.nav-item').forEach(b=>b.addEventListener('click',()=>navigate(b.dataset.page)));
  $$('[data-go]').forEach(b=>b.addEventListener('click',()=>navigate(b.dataset.go)));
  $$('.theme-dot').forEach(b=>b.addEventListener('click',()=>applyTheme(b.dataset.theme)));
  $('#readSummary').addEventListener('change',updateStudyProgress);$('#exploreMap').addEventListener('change',updateStudyProgress);$('#reviewPoints').addEventListener('change',updateStudyProgress);
  $('#startQuiz').addEventListener('click',startQuiz);$('#nextQuestion').addEventListener('click',nextQuiz);$('#closeCelebration').addEventListener('click',()=>$('#celebration').classList.add('hidden'));
  initPdf();initSchedule();initSettings();applyLanguage();renderStudyMaterial();renderDashboard();reminderLoop();
  $('#todayLabel').textContent=new Intl.DateTimeFormat(data.language==='ar'?'ar-EG':'en-US',{weekday:'long',day:'numeric',month:'long'}).format(new Date()).toUpperCase();
  if(data.sourceText){$('#extractedText').value=data.sourceText;updateCharCount();$('#sendToStudio').disabled=false;$('#studioSourceLabel').textContent=data.sourceName||'نص محفوظ';}
}
init();
