const ASSISTANT_ID_DEFAULT = "g-WhMNZ5Yb8-test-c-r";
const i18n = {
  de: {
    hello: "Guten Morgen! Ich begleite Sie durch Ihren täglichen Check-in. Bitte wählen Sie zuerst die Sprache.",
    askCode: "Bitte geben Sie Ihren Patienten-Code ein (z. B. P-103).",
    notEmergency: "Hinweis: Dies ist kein Notfallkanal. Bei akuten Beschwerden bitte Praxis oder Notruf (112) kontaktieren.",
    askWellbeing: "Wie geht es Ihnen heute insgesamt? (0 = sehr gut, 10 = sehr schlecht)",
    askPain: "Wie stark sind Ihre Schmerzen heute? (0 = keine, 10 = stärkste Schmerzen)",
    askNausea: "Wie stark ist Ihre Übelkeit heute?",
    askAppetite: "Wie ist Ihr Appetit heute?",
    askFatigue: "Wie müde/erschöpft fühlen Sie sich heute?",
    askMood: "Wie ist Ihre Stimmung heute?",
    askTemp: "Wie war Ihre Temperatur heute?",
    askMeds: "Haben Sie Ihre Medikamente wie verordnet eingenommen?",
    askNotes: "Möchten Sie noch etwas ergänzen? (z. B. Schlaf, Gedanken, Wünsche)",
    thanks: "Vielen Dank, ich erstelle jetzt die Zusammenfassung für Ihr Praxisteam.",
    sendOk: "Gesendet – vielen Dank!",
    quickNausea: ["Keine","Leicht","Mittel","Stark"],
    quickAppetite: ["Gut","Reduziert","Kein"],
    quickFatigue: ["Keine","Leicht","Mittel","Stark"],
    quickMood: ["Stabil","Etwas belastet","Stark belastet"],
    quickTemp: ["< 37,5 °C","37,5–38,2 °C","≥ 38,3 °C"],
    quickYesNo: ["Ja","Nein"],
    placeholder: "Antwort eingeben…",
    docTitle: "Tagesdokument"
  },
  en: {
    hello: "Good morning! I will guide you through your daily check-in. Please pick a language first.",
    askCode: "Please enter your patient code (e.g., P-103).",
    notEmergency: "Note: This is not an emergency channel. For urgent symptoms, contact your clinic or local emergency services.",
    askWellbeing: "How are you overall today? (0 = very good, 10 = very poor)",
    askPain: "How strong is your pain today? (0 = none, 10 = very strong)",
    askNausea: "How is your nausea today?",
    askAppetite: "How is your appetite today?",
    askFatigue: "How tired/fatigued do you feel today?",
    askMood: "How is your mood today?",
    askTemp: "What was your temperature today?",
    askMeds: "Did you take your medication as prescribed?",
    askNotes: "Would you like to add anything? (sleep, thoughts, wishes)",
    thanks: "Thank you. I’m generating the summary for your care team now.",
    sendOk: "Submitted — thank you!",
    quickNausea: ["None","Mild","Moderate","Severe"],
    quickAppetite: ["Good","Reduced","No appetite"],
    quickFatigue: ["None","Mild","Moderate","Severe"],
    quickMood: ["Stable","Slightly burdened","Strongly burdened"],
    quickTemp: ["< 37.5 °C","37.5–38.2 °C","≥ 38.3 °C"],
    quickYesNo: ["Yes","No"],
    placeholder: "Type your answer…",
    docTitle: "Daily document"
  }
};
const chat = document.getElementById('chat');
const input = document.getElementById('input');
const quick = document.getElementById('quickReplies');
const form = document.getElementById('composer');
const langSel = document.getElementById('langSel');
const statusEl = document.getElementById('statusText');
let STATE = { lang: 'de', data: {}, step: 0 };

function msg(text, who='agent') {
  const div = document.createElement('div');
  div.className = 'msg ' + who;
  div.innerHTML = text;
  chat.appendChild(div);
  chat.scrollTop = chat.scrollHeight;
}
function setQuick(options) {
  // Put option into input on click, but DO NOT auto-submit (user must press Senden)
  quick.innerHTML = '';
  options.forEach(o=>{
    const b = document.createElement('button');
    b.type='button'; b.textContent=o;
    b.addEventListener('click',()=>{ input.value = o; input.focus(); });
    quick.appendChild(b);
  });
}
function clearQuick(){ quick.innerHTML = ''; }
function t(key){ return (i18n[STATE.lang]||i18n.de)[key]; }

function start(){
  msg(`<div><span class="badge">Test C+R</span></div>`);
  msg(t('hello'));
  msg(`<span class="meta">${t('notEmergency')}</span>`);
  askCode();
}
function askCode(){ STATE.step=1; msg(t('askCode')); setQuick([]); input.placeholder=t('placeholder'); }
function askWellbeing(){ STATE.step=2; msg(t('askWellbeing')); setQuick(Array.from({length:11},(_,i)=>String(i))); }
function askPain(){ STATE.step=3; msg(t('askPain')); setQuick(Array.from({length:11},(_,i)=>String(i))); }
function askNausea(){ STATE.step=4; msg(t('askNausea')); setQuick(t('quickNausea')); }
function askAppetite(){ STATE.step=5; msg(t('askAppetite')); setQuick(t('quickAppetite')); }
function askFatigue(){ STATE.step=6; msg(t('askFatigue')); setQuick(t('quickFatigue')); }
function askMood(){ STATE.step=7; msg(t('askMood')); setQuick(t('quickMood')); }
function askTemp(){ STATE.step=8; msg(t('askTemp')); setQuick(t('quickTemp')); }
function askMeds(){ STATE.step=9; msg(t('askMeds')); setQuick(t('quickYesNo')); }
function askNotes(){ STATE.step=10; msg(t('askNotes')); clearQuick(); }
function normalize(val){ return String(val||'').trim(); }

langSel.addEventListener('change', ()=>{ STATE.lang = langSel.value; });

form.addEventListener('submit', async (e)=>{
  e.preventDefault();
  const v = normalize(input.value);
  if(!v) return;
  msg(v,'user');
  input.value=''; clearQuick();

  const lastStep = STATE.step;

  switch(STATE.step){
    case 1: STATE.data.patientId=v; break;
    case 2: STATE.data.wellbeing=Number(v); break;
    case 3: STATE.data.pain=Number(v); break;
    case 4: STATE.data.nausea=v; break;
    case 5: STATE.data.appetite=v; break;
    case 6: STATE.data.fatigue=v; break;
    case 7: STATE.data.mood=v; break;
    case 8: STATE.data.temperature=v; break;
    case 9: STATE.data.meds=v; break;
    case 10: STATE.data.notes=v||''; break;
    default: break;
  }

  // Micro "Zwischenton" via GPT (or fallback), then proceed
  try{
    const microRes = await fetch('/api/micro', {
      method:'POST', headers:{'Content-Type':'application/json'},
      body: JSON.stringify({
        lang: STATE.lang,
        step: lastStep,
        data: STATE.data,
        lastAnswer: v
      })
    });
    if (microRes.ok) {
      const micro = await microRes.json();
      if (micro?.utterance) msg(micro.utterance, 'agent');
    }
  }catch{ /* non fatal */ }

  // Next step
  switch(lastStep){
    case 1: askWellbeing(); break;
    case 2: askPain(); break;
    case 3: askNausea(); break;
    case 4: askAppetite(); break;
    case 5: askFatigue(); break;
    case 6: askMood(); break;
    case 7: askTemp(); break;
    case 8: askMeds(); break;
    case 9: askNotes(); break;
    case 10: await finalize(); break;
    default: askCode();
  }
});

async function finalize(){
  const today = new Date().toISOString().slice(0,10);
  msg(t('thanks'));
  const payload = {
    ...STATE.data,
    id: Date.now().toString(),
    lang: STATE.lang,
    date: today,
    consent: true,
    userAgent: navigator.userAgent
  };
  try{
    const res = await fetch('/api/submit', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(payload) });
    if(!res.ok) throw new Error('Server error '+res.status);
    const json = await res.json().catch(()=>({}));
    // Render "Dokument" block in-chat
    if (json?.body) {
      const wrap = document.createElement('div');
      wrap.className = 'msg agent';
      wrap.innerHTML = `<div class="doc"><h3>${t('docTitle')} – ${payload.patientId} – ${payload.date}</h3><div>${json.body.replace(/\n/g,'<br/>')}</div></div>`;
      chat.appendChild(wrap);
      chat.scrollTop = chat.scrollHeight;
    }
    msg(`<div class="meta">${t('sendOk')}<br/>${json.subject?('Betreff: '+json.subject):''}</div>`);
  }catch(e){
    msg(`<div class="meta">Fehler beim Senden: ${e.message}</div>`);
  }
}

function updateOnlineStatus(){
  const online = navigator.onLine;
  statusEl.textContent = online ? 'Online – Chat nutzbar.' : 'Offline – wird später gesendet.';
}
window.addEventListener('online',updateOnlineStatus);
window.addEventListener('offline',updateOnlineStatus);
updateOnlineStatus();

if('serviceWorker' in navigator){ navigator.serviceWorker.register('/sw.js').catch(console.error); }
start();
