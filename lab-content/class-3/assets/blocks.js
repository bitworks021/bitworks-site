/* AI Starter IDE (BITworks AI Lab, Class 3) — block library, word tables and missions.
   Desktop edition: everything runs on this computer, so the "Smart AI" blocks use the built-in offline brain.
   Each block: i icon, n name, c category, t kid explanation, f fields,
   run(data, cfg, ctx) → message string, py(cfg) → Python teaching snippet. */
'use strict';

const EM={'😊':'happy','😄':'joyful','❤':'love','😢':'sad','😡':'angry','🙏':'thank you','🎉':'celebrate','😱':'scared','👍':'good','😴':'sleepy','🍕':'pizza','🐶':'dog','⚽':'football','🌧':'rain','👋':'hello','🚀':'rocket','🌈':'rainbow','🎵':'music','🍦':'ice cream','🐱':'cat'};
const strip=s=>s.replace(/️/g,'');
const EMD=Object.fromEntries(Object.entries(EM).map(([k,v])=>[strip(k),v]));
const KW={happy:'😊',glad:'😊',fun:'😄',love:'❤️',sad:'😢',cry:'😢',angry:'😡',mad:'😡',party:'🎉',birthday:'🎉',thank:'🙏',please:'🙏',scared:'😱',pizza:'🍕',dog:'🐶',cat:'🐱',football:'⚽',rain:'🌧️',sleep:'😴',great:'👍',good:'👍',hello:'👋',hi:'👋',rocket:'🚀',space:'🚀',music:'🎵',song:'🎵',rainbow:'🌈','ice cream':'🍦'};
const EMO={happy:['happy','glad','fun','great','good','smile','joy'],love:['love','like','heart','friend'],sad:['sad','cry','lonely','miss'],angry:['angry','mad','hate','annoyed'],excited:['party','birthday','wow','win','excited','celebrate','amazing'],scared:['scared','afraid','fear','ghost']};
const EMOJI_OF={happy:'😊',love:'❤️',sad:'😢',angry:'😡',excited:'🎉',scared:'😱'};
const PITCH={happy:1.3,love:1.1,sad:.6,angry:.8,excited:1.5,scared:1.4};
const NUM=['zero','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve','thirteen','fourteen','fifteen','sixteen','seventeen','eighteen','nineteen','twenty'];
const ABBR={'Dr.':'Doctor','Mr.':'Mister','Mrs.':'Missus','AI':'A I','PM':'P M','AM':'A M'};
const STOP=new Set('the a an is am are was were i you it to and of in on at my me we so that this be for with he she they them his her its our your has have had do did does but or as by from'.split(' '));
const POS='love happy great good fun like awesome nice yay best wow joy smile thank thanks glad pizza amazing cool excited kind beautiful win'.split(' '),NEG='sad bad hate angry mad cry awful worst scared boring sorry lonely ugly tired sick lost hurt'.split(' ');
const MORSE={a:'.-',b:'-...',c:'-.-.',d:'-..',e:'.',f:'..-.',g:'--.',h:'....',i:'..',j:'.---',k:'-.-',l:'.-..',m:'--',n:'-.',o:'---',p:'.--.',q:'--.-',r:'.-.',s:'...',t:'-',u:'..-',v:'...-',w:'.--',x:'-..-',y:'-.--',z:'--..',0:'-----',1:'.----',2:'..---',3:'...--',4:'....-',5:'.....',6:'-....',7:'--...',8:'---..',9:'----.'};
const ES={hello:'hola',hi:'hola',i:'yo',am:'soy',a:'un',old:'viejo',years:'años',year:'año',and:'y',love:'amo',you:'tú',are:'eres',is:'es',the:'el',dog:'perro',cat:'gato',good:'bueno',friend:'amigo',happy:'feliz',sad:'triste',thank:'gracias',thanks:'gracias',yes:'sí',water:'agua',food:'comida',house:'casa',school:'escuela',my:'mi',name:'nombre',what:'qué',how:'cómo',today:'hoy',big:'grande',small:'pequeño',red:'rojo',blue:'azul',party:'fiesta',birthday:'cumpleaños',music:'música',book:'libro',sun:'sol',moon:'luna',we:'nosotros',like:'me gusta',morning:'mañana',night:'noche',pizza:'pizza',play:'jugar',fun:'divertido',very:'muy'};
const LANGS=[['es','Spanish'],['fr','French'],['de','German'],['hi','Hindi'],['te','Telugu'],['ta','Tamil'],['ja','Japanese'],['zh','Chinese'],['ar','Arabic'],['it','Italian'],['pt','Portuguese'],['ko','Korean'],['ru','Russian'],['sw','Swahili']];
const VOICE_LANG={es:'es-ES',fr:'fr-FR',de:'de-DE',hi:'hi-IN',te:'te-IN',ta:'ta-IN',ja:'ja-JP',zh:'zh-CN',ar:'ar-SA',it:'it-IT',pt:'pt-PT',ko:'ko-KR',ru:'ru-RU',sw:'sw-KE'};
const RANDOM={animals:['My dog loves to play in the rain.','The happy cat sleeps all day.','A tiny bird sang a great song this morning.'],space:['The rocket flew past the moon at night.','Stars are giant balls of hot gas.','I want to visit space one day!'],food:['I love pizza and ice cream at a party.','Hot soup is good on a cold day.','My friend made 3 cupcakes for my birthday.'],feelings:['I am so excited for the school trip!','I feel sad when it rains all day.','Thank you for being a kind friend.']};

const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const cz=(t,k)=>t.replace(/[a-z]/gi,c=>{const b=c<='Z'?65:97;return String.fromCharCode(((c.charCodeAt(0)-b+k)%26+26)%26+b)});
const words=t=>(t.toLowerCase().match(/[\p{L}\p{N}']+/gu)||[]);
const pyStr=s=>JSON.stringify(String(s??''));

class Skip extends Error{}
const NEED_MSG={text:'text',audio:'sound from a 🎤 Microphone',emojis:'emojis',words:'emoji meanings',tokens:'tokens'};
function need(d,k){if(d[k]==null||d[k]===false||d[k].length===0)throw new Error('This block needs '+(NEED_MSG[k]||k)+' from an earlier block!')}

/* --- small local "brains" used when the cloud AI is off --- */
function moodOf(text){const l=text.toLowerCase();let best='happy',n=0;for(const k in EMO){const c=EMO[k].filter(w=>new RegExp('\\b'+w).test(l)).length;if(c>n){n=c;best=k}}
 const t=words(text),score=t.filter(w=>POS.includes(w)).length-t.filter(w=>NEG.includes(w)).length;
 return{emotion:n?best:(score<0?'sad':'happy'),score}}
function summarizeLocal(text){const sents=text.match(/[^.!?]+[.!?]*/g)?.map(s=>s.trim()).filter(Boolean)||[text];
 if(sents.length<=1){const w=text.split(/\s+/);return w.length>14?w.slice(0,14).join(' ')+'…':text}
 const f={};words(text).forEach(w=>{if(!STOP.has(w))f[w]=(f[w]||0)+1});
 const ranked=sents.map((s,i)=>({s,i,v:words(s).reduce((a,w)=>a+(f[w]||0),0)/Math.sqrt(words(s).length||1)})).sort((a,b)=>b.v-a.v);
 const keep=ranked.slice(0,sents.length>4?2:1).sort((a,b)=>a.i-b.i);return keep.map(x=>x.s).join(' ')}
function calc(src){let i=0;const s=src.replace(/\s+/g,'').replace(/[x×]/g,'*').replace(/÷/g,'/');
 const num=()=>{if(s[i]==='('){i++;const v=add();if(s[i++]!==')')throw 0;return v}if(s[i]==='-'){i++;return -num()}const m=s.slice(i).match(/^\d+(\.\d+)?/);if(!m)throw 0;i+=m[0].length;return+m[0]};
 const mul=()=>{let v=num();while(s[i]==='*'||s[i]==='/'){const o=s[i++],r=num();v=o==='*'?v*r:v/r}return v};
 const add=()=>{let v=mul();while(s[i]==='+'||s[i]==='-'){const o=s[i++],r=mul();v=o==='+'?v+r:v-r}return v};
 const v=add();if(i!==s.length||!isFinite(v))throw 0;return Math.round(v*1e6)/1e6}
function chatLocal(text){const l=text.toLowerCase().trim();
 const m=l.match(/([\d(][\d\s+\-*/x×÷().]*\d\)?)/);if(m&&/[+\-*/x×÷]/.test(m[1])){try{return m[1].trim()+' = '+calc(m[1])+' 🧮'}catch(e){}}
 if(/\b(hi|hello|hey)\b/.test(l))return'Hi! I am Robo 🤖. Ask me a sum like 12 x 4, or what a word like "token" means.';
 if(/how are you/.test(l))return'I am a robot, so I feel electric ⚡ Thanks for asking!';
 if(/your name|who are you/.test(l))return'I am Robo, the helper robot inside Ai Starter IDE.';
 const q=l.match(/(?:what is|what's|what are|explain|define)\s+(?:a |an |the )?([a-z\s-]+)/);
 if(q){const hit=lookupTerm(q[1]);if(hit)return hit}
 const k=words(text).filter(w=>!STOP.has(w)&&w.length>2).slice(0,3);
 return k.length?'That sounds interesting! You talked about '+k.join(', ')+'. I am a small offline robot, so try a sum like 12 x 4 or ask "what is a token?"':'Tell me more! Try a sum like 12 x 4, or ask "what is a pipeline?"'}
function lookupTerm(q){q=q.trim().toLowerCase().replace(/s$/,'');if(!q)return null;
 for(const id in B){const tag=TG(id).toLowerCase(),nm=B[id].n.toLowerCase();if(nm.includes(q)||tag.includes(q))return B[id].i+' '+B[id].n+': '+B[id].t}
 const extra={ai:'AI (artificial intelligence) means computers that learn patterns from examples so they can make good guesses.',robot:'A robot is a machine that can sense, think with a computer, and move.',computer:'A computer is a machine that follows instructions very fast using 0s and 1s.',internet:'The internet is millions of computers connected so they can share messages.',algorithm:'An algorithm is a step-by-step recipe that tells a computer what to do.',pipeline:'A pipeline is a chain of steps where each step passes its result to the next one, like the blocks here!'};
 return extra[q]||null}
const STORY_SKIP=new Set('who what when where why how loves love likes like liked wants want very really about some just can will would could who\'s there their then than into onto'.split(' '));
function storyLocal(text,style){const k=words(text).filter(w=>!STOP.has(w)&&!STORY_SKIP.has(w)&&w.length>2&&!/^\d+$/.test(w));const a=k[0]||'robot',b=k[1],c=k[2];
 const open={adventure:'One sunny morning',funny:'Once upon a very silly Tuesday',bedtime:'When the stars came out',space:'Far away, on a tiny purple planet',mystery:'Nobody knew where the strange noise came from, until one day'}[style]||'Once upon a time';
 return open+', a brave little '+a+' set off to find '+(b?'the most amazing '+b+' in the world':'a hidden treasure')+'. '+(c?'On the way it met a friendly '+c+' who knew a shortcut. ':'On the way it made a new friend who knew a shortcut. ')+'They got lost twice, then found a map drawn in glitter. In the end they made it home, laughing all the way. The end! 🌟'}
function eli5Local(text){const l=text.toLowerCase();const hit=lookupTerm(l.replace(/^(what is|explain)\s+/,''));if(hit)return hit;
 for(const w of words(l)){const h=lookupTerm(w);if(h)return h}throw new Error('My offline brain doesn’t know this one yet. Try a tech word such as token, pipeline, robot or algorithm.')}

/* --- the blocks --- */
const B={
mic:{i:'🎤',n:'Microphone',c:'input',t:'A microphone turns sound waves from your voice into electric signals.',run:async d=>{d.audio=true;return'Sound captured (analog → digital)'},py:()=>'audio = microphone.record(seconds=5)'},
text:{i:'⌨️',n:'Type Text',c:'input',t:'Computers can read text you type on a keyboard.',f:[{k:'text',type:'textarea',def:'Hello! I am 5 years old and I love pizza.',inline:true,label:'Your text'}],run:async(d,c)=>{d.text=c.text;if(!d.text.trim())throw new Error('Type something in the box first!');return'Text: “'+d.text+'”'},py:c=>'text = '+pyStr(c.text)},
emojipick:{i:'😀',n:'Pick Emojis',c:'input',t:'Emojis are tiny pictures with meaning. Computers store them as special codes called Unicode.',f:[{k:'emojis',type:'emoji',def:'',inline:true,label:'Emojis'}],run:async(d,c)=>{d.raw=c.emojis;return'Emojis picked: '+(c.emojis||'none')},py:c=>'raw = '+pyStr(c.emojis)},
rand:{i:'🎲',n:'Random Sentence',c:'input',t:'Picks a surprise sentence, like rolling a dice. Great for testing!',f:[{k:'topic',type:'select',def:'animals',inline:true,label:'Topic',opts:Object.keys(RANDOM).map(k=>[k,k[0].toUpperCase()+k.slice(1)])}],run:async(d,c)=>{const l=RANDOM[c.topic]||RANDOM.animals;d.text=l[Math.floor(Math.random()*l.length)];return'Rolled: “'+d.text+'”'},py:c=>'text = random.choice(SENTENCES['+pyStr(c.topic)+'])'},

prep:{i:'🎛️',n:'Clean Sound',c:'process',t:'Noise reduction removes background noise. Normalization makes the volume even.',run:async d=>{need(d,'audio');return'Noise removed, volume balanced'},py:()=>'audio = normalize(denoise(audio))'},
clean:{i:'🧹',n:'Clean Text',c:'process',t:'Text preprocessing removes strange symbols and extra spaces so the AI is not confused.',run:async d=>{need(d,'text');d.text=d.text.replace(/[^\p{L}\p{N}\s.,!?']/gu,'').replace(/\s+/g,' ').trim();return'Cleaned: “'+d.text+'”'},py:()=>"text = re.sub(r\"[^\\w\\s.,!?']\", '', text).strip()"},
norm:{i:'🔢',n:'Say Numbers & Short Words',c:'process',t:'Text normalization changes “5” into “five” and “Dr.” into “Doctor” so it can be spoken.',run:async d=>{need(d,'text');let t=d.text;for(const k in ABBR)t=t.split(k).join(ABBR[k]);t=t.replace(/\b\d+\b/g,m=>+m<=20?NUM[+m]:m.split('').map(x=>NUM[+x]).join(' '));d.text=t;return'Normalized: “'+t+'”'},py:()=>'text = normalize_numbers(expand_abbreviations(text))'},
upper:{i:'📢',n:'Make Loud',c:'process',t:'Changing letters to CAPITALS is a simple text transformation. AI pipelines use steps like this to make text consistent.',f:[{k:'mode',type:'select',def:'upper',label:'Change to',opts:[['upper','LOUD CAPITALS'],['lower','quiet lowercase'],['title','Title Case']]}],run:async(d,c)=>{need(d,'text');const m=c.mode||'upper';d.text=m==='lower'?d.text.toLowerCase():m==='title'?d.text.toLowerCase().replace(/(^|\s)(\p{L})/gu,(a,s,l)=>s+l.toUpperCase()):d.text.toUpperCase();return'Changed: “'+d.text+'”'},py:c=>'text = text.'+(c.mode==='lower'?'lower':c.mode==='title'?'title':'upper')+'()'},
count:{i:'🧮',n:'Count Words',c:'process',t:'Counting words is the first step of many text-analysis tools.',run:async d=>{need(d,'text');d.count=d.text.trim().split(/\s+/).filter(Boolean).length;return d.count+' words, '+d.text.length+' characters · about '+Math.max(1,Math.round(d.count/3.3))+' s to read aloud'},py:()=>'count = len(text.split())'},
rev:{i:'🪞',n:'Flip Word Order',c:'process',t:'Programs can rearrange data. Here the words are put in reverse order.',run:async d=>{need(d,'text');d.text=d.text.split(/\s+/).reverse().join(' ');return'Flipped: “'+d.text+'”'},py:()=>"text = ' '.join(reversed(text.split()))"},
tok:{i:'✂️',n:'Split into Tokens',c:'process',t:'Cuts a sentence into small pieces called tokens, usually words.',run:async d=>{need(d,'text');d.tokens=words(d.text);need(d,'tokens');return d.tokens.length+' tokens: '+d.tokens.slice(0,8).join(' | ')+(d.tokens.length>8?' …':'')},py:()=>"tokens = re.findall(r\"[\\w']+\", text.lower())"},
stopw:{i:'🚫',n:'Remove Filler Words',c:'process',t:'Throws away tiny common words (the, is, a…) so only the meaningful words stay.',run:async d=>{need(d,'text');const w=d.text.split(/\s+/),k=w.filter(x=>!STOP.has(x.toLowerCase().replace(/[^a-z']/gi,'')));d.text=k.join(' ');return'Removed '+(w.length-k.length)+' filler words → “'+d.text+'”'},py:()=>"text = ' '.join(w for w in text.split() if w.lower() not in STOP_WORDS)"},
pig:{i:'🐷',n:'Pig Latin',c:'process',t:'A word game: move the first sounds of each word to the end and add “ay”.',run:async d=>{need(d,'text');d.text=d.text.replace(/[A-Za-z]+/g,w=>{const m=w.match(/^[^aeiou]+/i);return m?w.slice(m[0].length)+m[0].toLowerCase()+'ay':w+'way'});return'Pig Latin: “'+d.text+'”'},py:()=>'text = pig_latin(text)'},
enc:{i:'🔐',n:'Secret Code (Encrypt)',c:'process',t:'Scrambles every letter by moving it some steps forward in the alphabet, so only people with the key can read it.',f:[{k:'shift',type:'number',def:3,min:1,max:25,label:'Secret key (steps)',inline:true}],run:async(d,c)=>{need(d,'text');const k=+c.shift||3;d.text=cz(d.text,k);return'Encrypted with key '+k+': “'+d.text+'”'},py:c=>'text = caesar(text, shift='+(+c.shift||3)+')'},
dec:{i:'🔓',n:'Decode Secret',c:'process',t:'Moves every letter back by the key to unlock a secret message.',f:[{k:'shift',type:'number',def:3,min:1,max:25,label:'Secret key (steps)',inline:true}],run:async(d,c)=>{need(d,'text');const k=+c.shift||3;d.text=cz(d.text,-k);return'Decrypted with key '+k+': “'+d.text+'”'},py:c=>'text = caesar(text, shift=-'+(+c.shift||3)+')'},
morse:{i:'📡',n:'Morse Code',c:'process',t:'Turns letters into dots and dashes, the code used by old radios and telegraphs.',run:async d=>{need(d,'text');d.text=d.text.toLowerCase().split('').map(c=>c===' '?'/':MORSE[c]||'').filter(Boolean).join(' ');return'Morse: '+d.text},py:()=>"text = ' '.join(MORSE.get(c, '/') for c in text.lower())"},
bin:{i:'💻',n:'Text → Binary',c:'process',t:'Computers store every letter as a row of 0s and 1s. This shows those bits.',run:async d=>{need(d,'text');d.text=[...new TextEncoder().encode(d.text)].map(b=>b.toString(2).padStart(8,'0')).join(' ');return d.text.split(' ').length+' bytes: '+d.text.slice(0,50)+(d.text.length>50?' …':'')},py:()=>"text = ' '.join(f'{b:08b}' for b in text.encode('utf-8'))"},
replace:{i:'🔁',n:'Find & Replace',c:'process',t:'Finds a word and swaps it for another one everywhere in the text.',f:[{k:'find',type:'text',def:'pizza',inline:true,label:'Find'},{k:'with',type:'text',def:'tacos',inline:true,label:'Replace with'}],run:async(d,c)=>{need(d,'text');if(!c.find)throw new Error('Tell me which word to find!');const re=new RegExp(c.find.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'gi');const n=(d.text.match(re)||[]).length;d.text=d.text.replace(re,c.with||'');return'Replaced '+n+'× → “'+d.text+'”'},py:c=>'text = text.replace('+pyStr(c.find)+', '+pyStr(c.with)+')'},
repeat:{i:'🔂',n:'Repeat',c:'process',t:'A loop! It does the same thing again and again. Here it copies the text several times.',f:[{k:'times',type:'number',def:3,min:1,max:10,inline:true,label:'Times'}],run:async(d,c)=>{need(d,'text');const n=Math.max(1,Math.min(10,+c.times||1));d.text=Array(n).fill(d.text).join(' ');return'Repeated '+n+' times'},py:c=>"text = ' '.join([text] * "+(+c.times||1)+')'},
edetect:{i:'🔍',n:'Find Emojis',c:'process',t:'The computer looks for emoji symbols hidden in your input.',run:async d=>{const src=d.raw||d.text||'';d.emojis=src.match(/\p{Extended_Pictographic}️?/gu)||[];need(d,'emojis');return'Found '+d.emojis.length+': '+d.emojis.join(' ')},py:()=>'emojis = emoji_regex.findall(raw)'},

asr:{i:'🧠',n:'Speech Recognition AI',c:'ai',t:'An AI model (like Whisper) turns sound patterns into words. It learned from thousands of hours of speech!',f:[{k:'lang',type:'select',def:'en-US',label:'I will speak',opts:[['en-US','English (US)'],['en-IN','English (India)'],['hi-IN','Hindi'],['te-IN','Telugu'],['es-ES','Spanish'],['fr-FR','French']]}],run:async(d,c,x)=>{need(d,'audio');d.text=(await x.listen(c.lang||'en-US')).trim();if(!d.text)throw new Error('I didn’t get any words. Try again!');return'Heard: “'+d.text+'”'},py:()=>'text = whisper.transcribe(audio)'},
g2p:{i:'🔤',n:'Letters → Sounds (G2P)',c:'ai',t:'Grapheme-to-Phoneme: the AI turns letters into sound pieces so it knows how to pronounce words.',run:async d=>{need(d,'text');const p=d.text.split(/\s+/).slice(0,6).map(w=>(w.toLowerCase().match(/[^aeiouy]*[aeiouy]+[^aeiouy]*/g)||[w]).join('·'));return'Sound pieces: '+p.join(' | ')+(d.text.split(/\s+/).length>6?' …':'')},py:()=>'phonemes = g2p(text)'},
emean:{i:'📖',n:'Emoji Meaning',c:'ai',t:'The AI keeps a dictionary that connects each emoji to a meaning, like a picture dictionary.',run:async d=>{need(d,'emojis');d.words=d.emojis.map(e=>EMD[strip(e)]||'something fun');return d.emojis.map((e,i)=>e+'='+d.words[i]).join(', ')},py:()=>"words = [EMOJI_MEANING.get(e, 'something fun') for e in emojis]"},
sent:{i:'💬',n:'Make Sentence',c:'ai',t:'Natural Language Processing joins words into a sentence with good grammar.',run:async d=>{need(d,'words');const w=d.words;d.text='I feel '+(w.length>1?w.slice(0,-1).join(', ')+' and '+w[w.length-1]:w[0])+'!';return'Sentence: “'+d.text+'”'},py:()=>"text = 'I feel ' + ', '.join(words) + '!'"},
emo:{i:'❤️',n:'Emotion Detector',c:'ai',t:'The AI reads the words and guesses the feeling: happy, sad, angry, excited, love or scared.',run:async d=>{need(d,'text');const m=moodOf(d.text);d.emotion=m.emotion;return'Feeling: '+d.emotion+' '+EMOJI_OF[d.emotion]},py:()=>'emotion = emotion_classifier(text)'},
kw:{i:'🔑',n:'Keyword Finder',c:'ai',t:'Keywords are the most important words. The AI uses them to understand the topic.',run:async d=>{need(d,'text');const l=d.text.toLowerCase();d.keys=Object.keys(KW).filter(k=>new RegExp('\\b'+k).test(l));return'Keywords: '+(d.keys.join(', ')||'none')},py:()=>'keys = [k for k in KEYWORDS if k in text.lower()]'},
emap:{i:'🎯',n:'Match to Emoji',c:'ai',t:'The AI matches the feeling and keywords to the best emoji pictures.',run:async d=>{const s=new Set();if(d.emotion)s.add(EMOJI_OF[d.emotion]);(d.keys||[]).forEach(k=>s.add(KW[k]));d.emojis=[...s];need(d,'emojis');return'Matched: '+d.emojis.join(' ')},py:()=>'emojis = match_emojis(emotion, keys)'},
freq:{i:'📊',n:'Letter Counter',c:'ai',t:'Counts how often each letter appears and finds the most popular ones.',run:async d=>{need(d,'text');const f={};for(const c of d.text.toLowerCase())if(/[a-z]/.test(c))f[c]=(f[c]||0)+1;d.freq=Object.entries(f).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,8);need(d,'freq');return'Top letters: '+d.freq.slice(0,5).map(x=>x[0]+'×'+x[1]).join(', ')},py:()=>'freq = Counter(c for c in text.lower() if c.isalpha()).most_common(8)'},
pol:{i:'📈',n:'Mood Score',c:'ai',t:'Adds +1 for every happy word and −1 for every sad word to get a mood number.',run:async d=>{need(d,'text');d.score=moodOf(d.text).score;return'Mood score: '+(d.score>0?'+':'')+d.score},py:()=>'score = sum(w in POSITIVE for w in tokens) - sum(w in NEGATIVE for w in tokens)'},
trans:{i:'🌍',n:'Translate to Spanish',c:'ai',t:'Looks up each English word in a dictionary and swaps it for the Spanish word.',run:async d=>{need(d,'text');let n=0,m=0;d.text=d.text.replace(/[A-Za-z']+/g,w=>{m++;const x=ES[w.toLowerCase()];if(x)n++;return x||w});d.lang='es-ES';return n+' of '+m+' words translated → “'+d.text+'”'},py:()=>"text = ' '.join(ES_DICT.get(w.lower(), w) for w in text.split())"},

llm:{i:'🤖',n:'Ask AI (Chatbot)',c:'cloud',t:'A Large Language Model reads your message and writes an answer, word by word, like a super-powered autocomplete.',f:[{k:'instruction',type:'text',def:'Answer the question',label:'What should the AI do?',inline:true}],run:async(d,c,x)=>{need(d,'text');const r=await x.cloud('chat',d.text,{instruction:c.instruction});d.question=d.text;d.text=r?r.text:chatLocal(d.text);return(r?'☁️ ':'💻 ')+'Answer: “'+d.text+'”'},py:c=>'text = llm.chat(system='+pyStr(c.instruction)+', user=text)'},
aisum:{i:'🗜️',n:'AI Summary',c:'cloud',t:'Squeezes a long text into one or two short sentences that keep the main idea.',run:async(d,c,x)=>{need(d,'text');const r=await x.cloud('summarize',d.text);d.text=r?r.text:summarizeLocal(d.text);return(r?'☁️ ':'💻 ')+'Summary: “'+d.text+'”'},py:()=>'text = llm.summarize(text)'},
aitrans:{i:'🗺️',n:'AI Translate',c:'cloud',t:'Neural machine translation understands whole sentences, so the grammar comes out right in many languages.',f:[{k:'lang',type:'select',def:'es',inline:true,label:'Into',opts:LANGS}],run:async(d,c,x)=>{need(d,'text');const lang=c.lang||'es';const r=await x.cloud('translate',d.text,{lang});if(r)d.text=r.text;else if(lang==='es')d.text=d.text.replace(/[A-Za-z']+/g,w=>ES[w.toLowerCase()]||w);else throw new Error('Translating into '+(LANGS.find(l=>l[0]===lang)||[,lang])[1]+' needs a big online AI. This lab works offline: pick Spanish to use its built-in dictionary.');d.lang=VOICE_LANG[lang];return(r?'☁️ ':'💻 ')+'Translated: “'+d.text+'”'},py:c=>'text = translator.translate(text, target='+pyStr(c.lang)+')'},
story:{i:'📚',n:'Story Writer',c:'cloud',t:'A generative AI makes brand-new text. Give it a few words and it writes a short story!',f:[{k:'style',type:'select',def:'adventure',inline:true,label:'Kind of story',opts:[['adventure','Adventure'],['funny','Funny'],['bedtime','Bedtime'],['space','Space'],['mystery','Mystery']]}],run:async(d,c,x)=>{need(d,'text');const r=await x.cloud('story',d.text,{style:c.style});d.text=r?r.text:storyLocal(d.text,c.style);return(r?'☁️ ':'💻 ')+'Story written ('+d.text.split(/\s+/).length+' words)'},py:c=>'text = llm.generate(f"Write a '+(c.style||'adventure')+' story about {text}")'},
eli5:{i:'🧸',n:'Explain Simply',c:'cloud',t:'The AI explains a hard idea using easy words and an everyday example.',run:async(d,c,x)=>{need(d,'text');const r=await x.cloud('eli5',d.text);d.text=r?r.text:eli5Local(d.text);return(r?'☁️ ':'💻 ')+'Explained: “'+d.text+'”'},py:()=>'text = llm.explain_simply(text)'},
rewrite:{i:'🎭',n:'Change the Style',c:'cloud',t:'The AI keeps the meaning but changes how it sounds: pirate, poem, polite and more.',f:[{k:'tone',type:'select',def:'pirate',inline:true,label:'Style',opts:[['pirate','Pirate 🏴‍☠️'],['poem','Poem 🎵'],['formal','Polite 🎩'],['friendly','Friendly 😊']]}],run:async(d,c,x)=>{need(d,'text');const r=await x.cloud('rewrite',d.text,{tone:c.tone});if(r)d.text=r.text;else if(c.tone==='pirate')d.text='Arr! '+d.text.replace(/\bhello\b/gi,'ahoy').replace(/\bmy\b/gi,'me').replace(/\byou\b/gi,'ye').replace(/\bis\b/gi,'be')+' Yo-ho!';else throw new Error('This style needs a big online AI. This lab works offline: pick “Pirate” to use its built-in version.');return(r?'☁️ ':'💻 ')+'Restyled: “'+d.text+'”'},py:c=>'text = llm.rewrite(text, tone='+pyStr(c.tone)+')'},
aisent:{i:'🧭',n:'Smart Feeling',c:'cloud',t:'A smarter emotion model that also gives a mood score and says why.',run:async(d,c,x)=>{need(d,'text');const r=await x.cloud('sentiment',d.text);const m=r&&r.data&&EMOJI_OF[r.data.emotion]?{emotion:r.data.emotion,score:Math.round(+r.data.score||0),why:r.data.reason}:moodOf(d.text);d.emotion=m.emotion;d.score=m.score;return(r?'☁️ ':'💻 ')+'Feeling: '+m.emotion+' '+EMOJI_OF[m.emotion]+' · score '+(m.score>0?'+':'')+m.score+(m.why?' · '+m.why:'')},py:()=>'emotion, score = sentiment_model(text)'},

gate:{i:'🚦',n:'If… (Gate)',c:'logic',t:'A decision! The data only goes on when the rule is true. Programmers call this an “if” statement.',f:[{k:'rule',type:'select',def:'positive',inline:true,label:'Let it pass if',opts:[['positive','mood is happy'],['negative','mood is sad'],['contains','text contains…'],['longer','more words than…'],['shorter','fewer words than…']]},{k:'value',type:'text',def:'',inline:true,label:'Value (word or number)'}],run:async(d,c)=>{need(d,'text');const m=d.score!=null||d.emotion?{score:d.score??0,emotion:d.emotion}:moodOf(d.text);const happy=m.score>0||['happy','love','excited'].includes(m.emotion)&&m.score>=0;const n=d.text.split(/\s+/).filter(Boolean).length;
 const ok={positive:happy,negative:!happy,contains:!!c.value&&d.text.toLowerCase().includes(c.value.toLowerCase()),longer:n>(+c.value||0),shorter:n<(+c.value||0)}[c.rule||'positive'];
 const label={positive:'mood is happy',negative:'mood is sad',contains:'text contains “'+(c.value||'')+'”',longer:'more than '+(+c.value||0)+' words',shorter:'fewer than '+(+c.value||0)+' words'}[c.rule||'positive'];
 if(!ok)throw new Skip('🔴 Stopped: “'+label+'” is false');return'🟢 Passed: '+label+' is true'},py:c=>'if not check('+pyStr(c.rule)+', '+pyStr(c.value)+'): return'},
join:{i:'🔗',n:'Join Texts',c:'logic',t:'When two arrows come in, this glues their texts together into one.',f:[{k:'sep',type:'select',def:' ',inline:true,label:'Glue with',opts:[[' ','a space'],['\n','a new line'],[' and ','“and”'],[' | ','a bar |']]}],run:async(d,c)=>{const p=d.parts&&d.parts.length?d.parts:d.text?[d.text]:[];if(!p.length)throw new Error('Connect two text blocks into me!');d.text=p.join(c.sep??' ');return'Joined '+p.length+' parts → “'+d.text+'”'},py:c=>'text = '+pyStr(c.sep)+'.join(parts)'},

show:{i:'📺',n:'Show Text',c:'output',t:'Display the final text on the screen.',run:async(d,c,x)=>{need(d,'text');x.emit({kind:'text',text:d.text});return'Text shown on screen'},py:()=>'print(text)'},
showe:{i:'🖼️',n:'Show Emojis',c:'output',t:'Display the emoji answer on the screen.',run:async(d,c,x)=>{need(d,'emojis');x.emit({kind:'emoji',emojis:d.emojis});return'Emojis shown on screen'},py:()=>"print(' '.join(emojis))"},
stats:{i:'📋',n:'Show Stats',c:'output',t:'Shows numbers made by the counting and scoring blocks.',run:async(d,c,x)=>{const p=[];if(d.tokens)p.push(['Tokens ('+d.tokens.length+')',d.tokens.map(t=>'<code>'+esc(t)+'</code>').join(' ')]);if(d.count!=null)p.push(['Words',d.count]);if(d.freq)p.push(['Top letters',d.freq.slice(0,5).map(x=>x[0]+'×'+x[1]).join('  ')]);if(d.score!=null)p.push(['Mood score',(d.score>0?'+':'')+d.score+(d.score>0?' 😊 positive':d.score<0?' 😟 negative':' 😐 neutral')]);if(d.emotion)p.push(['Feeling',d.emotion+' '+EMOJI_OF[d.emotion]]);if(!p.length)throw new Error('This block needs numbers from a Tokens, Count, Letter or Mood block first!');x.emit({kind:'stats',rows:p});return'Stats shown ('+p.length+' items)'},py:()=>'print_stats(tokens, count, freq, score)'},
chart:{i:'📶',n:'Bar Chart',c:'output',t:'Draws bars so you can compare numbers with your eyes. Data scientists do this all the time!',run:async(d,c,x)=>{let bars;if(d.freq)bars=d.freq.map(([k,v])=>[k,v]);else if(d.tokens||d.text){const f={};(d.tokens||words(d.text)).forEach(w=>{if(!STOP.has(w))f[w]=(f[w]||0)+1});bars=Object.entries(f).sort((a,b)=>b[1]-a[1]).slice(0,8)}if(!bars||!bars.length)throw new Error('This block needs text, tokens or letter counts first!');x.emit({kind:'chart',bars,title:d.freq?'Most used letters':'Most used words'});return'Chart drawn with '+bars.length+' bars'},py:()=>'plt.bar(*zip(*counts)); plt.show()'},
wcloud:{i:'☁️',n:'Word Cloud',c:'output',t:'Shows words big or small depending on how often they appear.',run:async(d,c,x)=>{const t=d.tokens||(d.text?words(d.text):null);if(!t||!t.length)throw new Error('This block needs text or tokens first!');const f={};t.forEach(w=>{if(!STOP.has(w)&&w.length>1)f[w]=(f[w]||0)+1});const list=Object.entries(f).sort((a,b)=>b[1]-a[1]).slice(0,30);if(!list.length)throw new Error('Only filler words here. Try a longer sentence!');x.emit({kind:'cloud',words:list});return'Word cloud with '+list.length+' words'},py:()=>'WordCloud().generate(text).to_image()'},
speak:{i:'🔊',n:'Speak (Text-to-Speech)',c:'output',t:'A speech AI makes a sound wave from text. A vocoder turns it into audio for your speaker.',f:[{k:'rate',type:'select',def:'1',label:'Speed',opts:[['0.7','Slow 🐢'],['1','Normal'],['1.4','Fast 🐇']]}],run:async(d,c,x)=>{need(d,'text');if(!window.speechSynthesis)throw new Error('Speaking is not supported in this browser.');const u=new SpeechSynthesisUtterance(d.text);u.pitch=PITCH[d.emotion]||1;u.rate=+c.rate||1;if(d.lang)u.lang=d.lang;speechSynthesis.cancel();x.emit({kind:'speak',text:d.text});await new Promise(r=>{u.onend=u.onerror=r;speechSynthesis.speak(u);setTimeout(r,Math.min(25000,1500+d.text.length*90))});return'Speaking: “'+d.text+'”'+(d.emotion?' (voice pitch '+u.pitch+' for '+d.emotion+')':'')},py:()=>'tts.speak(text)'},
copy:{i:'📎',n:'Copy to Clipboard',c:'output',t:'Copies the text so you can paste it into any other app.',run:async(d,c,x)=>{need(d,'text');try{await navigator.clipboard.writeText(d.text)}catch(e){throw new Error('The browser blocked copying. Click the page first and try again.')}x.emit({kind:'note',text:'📋 Copied to clipboard!'});return'Copied to clipboard'},py:()=>'pyperclip.copy(text)'},
save:{i:'💾',n:'Save as TXT',c:'output',t:'Storing text in a file lets you keep it forever.',f:[{k:'name',type:'text',def:'my-text',label:'File name'}],run:async(d,c,x)=>{need(d,'text');const fn=(c.name||'my-text').replace(/[^\w-]+/g,'-')+'.txt';const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([d.text],{type:'text/plain'}));a.download=fn;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000);x.emit({kind:'note',text:'💾 Saved '+fn});return'Saved '+fn},py:c=>"open("+pyStr((c.name||'my-text')+'.txt')+", 'w').write(text)"},
};

/* Technical glossary: "short tag|longer explanation". */
const X={
mic:'ADC · PCM|A transducer turns sound pressure into an analog voltage. An ADC (analog-to-digital converter) samples it, e.g. 16,000 samples per second at 16 bits, giving a digital PCM waveform.',
prep:'Denoise · VAD|Noise suppression (spectral gating), normalization (peak or RMS gain) and VAD (voice activity detection) clean the waveform before the model sees it.',
asr:'ASR · Spectrogram · WER|Automatic Speech Recognition: audio → log-mel spectrogram → neural network (for example a Transformer such as Whisper) → tokens → text. Quality is measured by WER, the word error rate.',
text:'UTF-8 · String|Typed text is a string: a sequence of Unicode code points stored as UTF-8 bytes.',
emojipick:'Unicode · Code point|Every emoji is a Unicode code point (for example U+1F60A) stored as 1 to 4 bytes in UTF-8.',
rand:'Random sampling · Test data|Picking a random example from a dataset. Engineers use random samples to test pipelines on inputs they did not hand-pick.',
clean:'Regex · NFC|Preprocessing: a regular expression strips symbols, whitespace is collapsed, and Unicode can be normalized (NFC or NFKC).',
norm:'Text normalization|TN expands non-standard words (numerals, abbreviations, symbols) into their spoken form so a TTS front-end can read them.',
g2p:'G2P · Phoneme|Grapheme-to-Phoneme conversion maps letters to phonemes (ARPAbet or IPA) using a pronunciation lexicon plus a neural seq2seq model for unknown words.',
edetect:'Regex · Pictographic|A regular expression with the Unicode property Extended_Pictographic finds emoji code points inside a string.',
emean:'Lookup table · Embedding|A dictionary (key → value) maps each emoji token to a meaning. Real systems use learned embeddings (vectors) instead.',
sent:'NLG · Template|Natural Language Generation: a template plus grammar rules realizes a sentence from a list of words (surface realization).',
emo:'Classifier · Sentiment|Emotion classification: bag-of-words features → class label (happy, sad…). Production systems use fine-tuned Transformer classifiers.',
kw:'Keyword extraction|Tokenize the text, then match or rank salient terms (TF-IDF is the classic scoring method).',
emap:'Multi-label mapping|Maps features (emotion label plus keywords) to a set of output classes (emojis), a simple multi-label classification.',
upper:'Case normalization|A string transform (toUpperCase or casefold) that reduces variation so later steps see consistent input.',
count:'Tokenization · len()|Split on whitespace into tokens, then len(tokens) is the word count. Counting is the base of most text analytics.',
rev:'Array reversal · O(n)|Sequence manipulation: split the string into a token array and reverse it in linear time.',
tok:'Tokenizer · Vocabulary|A tokenizer splits text into tokens (words or sub-words). Language models never see raw text, only token IDs from a fixed vocabulary.',
stopw:'Stop words · Filtering|Stop-word removal filters high-frequency, low-information words to shrink noise before search or classification.',
freq:'Frequency analysis · Histogram|Counts occurrences per symbol into a histogram. Frequency analysis is how classical ciphers such as Caesar are broken.',
pig:'String transform|A deterministic rule-based transformation: move the leading consonant cluster to the end and append a suffix.',
enc:'Caesar cipher · Key|A substitution cipher: each letter is shifted by a key modulo 26. Real encryption such as AES works on bits with far larger keys.',
dec:'Decryption · Inverse key|Decryption applies the inverse operation (shift −key mod 26) to recover the plaintext from the ciphertext.',
morse:'Encoding · Variable length|Morse is a variable-length code: frequent letters get short codes (E is a single dot), an idea reused by Huffman coding.',
pol:'Lexicon sentiment · Polarity|Lexicon-based sentiment analysis: polarity score = (count of positive words) − (count of negative words).',
trans:'Machine translation · Lookup|Word-by-word dictionary lookup (the oldest MT method). Modern neural MT uses encoder-decoder Transformers with attention to handle grammar and context.',
bin:'ASCII · UTF-8 · Bits|Characters are encoded as bytes (8 bits). The letter A is 65 in ASCII, which is 01000001 in binary.',
replace:'Pattern substitution|A find-and-replace is a regular-expression substitution: every match of a pattern is swapped for a replacement string.',
repeat:'Loop · Iteration|A loop runs the same instructions N times. Loops are one of the three building blocks of all programs (with sequence and selection).',
llm:'LLM · Prompt · Tokens|A Large Language Model predicts the next token again and again. The instruction (system prompt) plus your text (user prompt) steer what it writes. Runs on a server via an API.',
aisum:'Abstractive summarization|The model writes a new, shorter text with the main idea. The offline version is extractive: it scores sentences by word frequency and keeps the best ones.',
aitrans:'Neural MT · Encoder-decoder|A Transformer reads the whole source sentence (encoder) and writes the target sentence token by token (decoder) using attention.',
story:'Generative AI · Sampling|Text generation samples one token at a time. Temperature controls how surprising each choice is.',
eli5:'Instruction following|The same model can explain, translate or summarize. It just follows a different instruction in the prompt.',
rewrite:'Style transfer|Rewriting text in a new style while keeping its meaning. LLMs do this with a single instruction.',
aisent:'Sentiment model · JSON output|The model is asked to answer in structured JSON so a program can read the label and score reliably.',
gate:'Conditional · Branching|An if statement checks a boolean condition. If it is false, the rest of this branch does not run, which is control flow.',
join:'Fan-in · Concatenation|When several branches meet, their results are merged. Joining strings with a separator is called concatenation.',
speak:'TTS · Vocoder · F0|Text-to-Speech: text → phonemes → acoustic model (mel-spectrogram) → vocoder → waveform. Pitch is the fundamental frequency F0.',
show:'DOM · Rendering|The presentation layer: the browser DOM renders the final string on the screen.',
showe:'DOM · Rendering|The presentation layer: emoji code points are drawn as glyphs by the font renderer.',
stats:'Aggregation · Metrics|Aggregates the metrics produced by earlier blocks (tokens, counts, histograms, scores) into one readable report.',
chart:'Data visualization|A bar chart maps each value to a length, the easiest visual encoding for people to compare accurately.',
wcloud:'Term frequency · Visualization|A word cloud sizes each word by how often it appears (its term frequency).',
save:'Serialization · Blob|Serialization turns a string into a Blob with a MIME type (text/plain, UTF-8), which the browser saves as a file.',
copy:'Clipboard API|The async Clipboard API writes text to the system clipboard. It needs a secure context (HTTPS) and a user gesture.'};
const TG=id=>(X[id]||'|').split('|')[0],LG=id=>(X[id]||'|').split('|')[1];

const CATS=[['input','Input','Where data comes from'],['process','Process','Change the data'],['ai','AI (offline)','Smart steps that run in your browser'],['cloud','Smart AI','Bigger AI ideas, small offline versions'],['logic','Logic','Decide and combine'],['output','Output','Show, speak or save']];

/* Missions. k is a stable key used for saves; s is the expected chain. */
const P=[
{k:'m1',n:'Speech → Text',e:'🎤→📝',m:'Make the computer listen to your voice and write what you said.',s:['mic','prep','asr','clean','show']},
{k:'m2',n:'Text → Speech',e:'📝→🔊',m:'Type a sentence and make the computer say it aloud.',s:['text','clean','norm','g2p','speak']},
{k:'m3',n:'Emoji → Speech',e:'😀→🔊',m:'Pick some emojis and let the AI say what they mean.',s:['emojipick','edetect','emean','sent','speak']},
{k:'m4',n:'Speech → Emoji',e:'🎤→😊',m:'Say how you feel and the AI shows emojis.',s:['mic','prep','asr','emo','kw','emap','showe']},
{k:'m5',n:'Shout It Out',e:'📝→📢',m:'Type a sentence, make it LOUD, and have the computer shout it.',s:['text','clean','upper','speak']},
{k:'m6',n:'Feeling Voice',e:'😢→🔊',m:'The AI finds the feeling in your text and changes its voice pitch to match.',s:['text','clean','emo','speak']},
{k:'m7',n:'Text → Emoji',e:'📝→😍',m:'Type a sentence and the AI picks emojis for the feeling.',s:['text','clean','emo','emap','showe']},
{k:'m8',n:'Word Detective',e:'🔑→🍕',m:'Find the important words in a sentence and turn them into emojis.',s:['text','clean','kw','emap','showe']},
{k:'m9',n:'Voice Counter',e:'🎤→🧮',m:'Say something and count your words.',s:['mic','prep','asr','clean','count','show']},
{k:'m10',n:'Backwards Talk',e:'🎤→🪞',m:'Say a sentence and the computer says it back with the words flipped.',s:['mic','prep','asr','clean','rev','speak']},
{k:'m11',n:'Emoji Shout',e:'😀→📢',m:'Turn emojis into a LOUD sentence.',s:['emojipick','edetect','emean','sent','upper','show']},
{k:'m12',n:'Voice Notes',e:'🎤→💾',m:'Speak a note and save it as a text file.',s:['mic','prep','asr','clean','save']},
{k:'m13',n:'Secret Message',e:'🔐',m:'Hide a message with a secret code.',s:['text','clean','enc','show']},
{k:'m14',n:'Spy Decoder',e:'🔐→🔓',m:'Encrypt a message and decode it again.',s:['text','enc','dec','show']},
{k:'m15',n:'Morse Radio',e:'📡',m:'Turn a sentence into dots and dashes.',s:['text','clean','upper','morse','show']},
{k:'m16',n:'Pig Latin Talk',e:'🐷→🔊',m:'Say a sentence in Pig Latin.',s:['text','clean','pig','speak']},
{k:'m17',n:'Tokenizer Lab',e:'✂️→📊',m:'Split a sentence into tokens like a language model does.',s:['text','clean','tok','count','stats']},
{k:'m18',n:'Filler Filter',e:'🚫',m:'Remove tiny filler words and keep the important ones.',s:['text','clean','stopw','count','show']},
{k:'m19',n:'Letter Detective',e:'🔎→📊',m:'Find the most popular letters in a sentence.',s:['text','clean','freq','stats']},
{k:'m20',n:'Mood Meter',e:'📈',m:'Score how positive or negative a sentence is.',s:['text','clean','pol','stats']},
{k:'m21',n:'Translator',e:'🌍→🔊',m:'Translate English to Spanish and speak it.',s:['text','clean','trans','speak']},
{k:'m22',n:'Binary Brain',e:'💻',m:'See your sentence the way a computer stores it.',s:['text','clean','bin','show']},
{k:'m23',n:'Voice Translator',e:'🎤→🌍',m:'Speak English and hear Spanish.',s:['mic','prep','asr','clean','trans','speak']},
{k:'m24',n:'Voice Mood',e:'🎤→📈',m:'Speak and get a mood score.',s:['mic','prep','asr','clean','pol','stats']},
{k:'m25',n:'Speech to Clipboard',e:'🎤→📋',m:'Speak and copy your words to paste anywhere.',s:['mic','prep','asr','clean','copy']},
{k:'m26',n:'Letter Chart',e:'📊→📶',m:'Count letters and draw them as a bar chart.',s:['text','clean','freq','chart']},
{k:'m27',n:'Word Cloud',e:'☁️',m:'Find the main words and draw a word cloud.',s:['rand','clean','stopw','tok','wcloud']},
{k:'m28',n:'Chat with Robo',e:'🤖💬',m:'Ask the chatbot a question and hear the answer. Try “what is 12 x 7?”',s:['text','llm','speak']},
{k:'m29',n:'Smart Summary',e:'🗜️',m:'Shrink a long text into one short sentence.',s:['text','clean','aisum','show']},
{k:'m30',n:'Story Machine',e:'📚✨',m:'Give the AI a few words and it writes a story.',s:['text','stopw','story','show']},
{k:'m31',n:'Happy Filter',e:'🚦😊',m:'Only speak the sentence if it is happy. Try a sad one too!',s:['text','aisent','gate','speak']},
{k:'m32',n:'World Translator',e:'🗺️🔊',m:'Translate into any language and hear it spoken.',s:['text','aitrans','speak']},
{k:'free',n:'Free Build',e:'🧪',m:'Build anything you like — there are no wrong answers! Try branching: one block can send arrows to many.',s:[]},
];
const MISSION_DEFAULTS={m28:{text:{text:'What is 12 x 7?'}},m29:{text:{text:'Bees are insects that live in big groups called colonies. They fly from flower to flower to collect nectar. Back at the hive they turn the nectar into honey. Bees also carry pollen, which helps plants make seeds and fruit. Without bees, many foods we love would be hard to grow.'}},m30:{text:{text:'a dragon who loves pizza'}},m31:{text:{text:'I love sunny days with my friends!'}},m32:{text:{text:'Good morning, my friend!'}},m26:{text:{text:'Peter Piper picked a peck of pickled peppers.'}}};
