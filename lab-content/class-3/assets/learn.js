/* AI Starter IDE (BITworks AI Lab, Class 3): study guide topics, quiz and badges.
   LESSONS: [emoji, title, html, mission key to try, "remember" line]
   QUIZ:    [question, options, index of the right option, explanation]
   BADGES:  [key, emoji, name, how to earn it]  (awarded in app.js) */
'use strict';

const LESSONS=[
['🤖','What is AI?',
 `<p><b>AI</b> stands for <b>Artificial Intelligence</b>. It means a computer doing something that usually needs a thinking person: understanding words, hearing a voice, answering a question.</p>
  <p>AI does not really “think” like you. It has learned <b>patterns</b> from lots and lots of examples, so it can make good <b>guesses</b>.</p>
  <div class="key"><b>AI you may already know</b><ul><li>🗣 A phone that types what you say</li><li>🌍 An app that translates a sign into your language</li><li>🎵 A music app that guesses songs you will like</li><li>🤖 A chatbot that answers questions</li></ul></div>
  <p>In this lab you build these AIs yourself, one block at a time.</p>`,
 'm28','AI learns patterns from examples and makes good guesses. It can still be wrong.'],
['🧩','Pipelines: Input → Process → Output',
 `<p>Every AI in this lab is a <b>pipeline</b>: a chain of blocks. Each block does one small job and passes its result along the arrow to the next block.</p>
  <div class="key"><b>The three kinds of step</b><ol><li><b>Input</b> 🟢 brings data in: typing, the microphone, emojis.</li><li><b>Process</b> 🟡 and <b>AI</b> 🟣 change the data: clean it, count it, find feelings.</li><li><b>Output</b> 🔴 shows the answer: on the screen, out loud, or in a file.</li></ol></div>
  <p>Order matters! You cannot <i>speak</i> a sentence before you have <i>typed</i> it. Press <b>⏭ Step</b> to watch the data move one block at a time, and open <b>🔍 Steps</b> to see what each block made.</p>`,
 'm5','A pipeline is a chain of steps: input → process → output. The order matters.'],
['🎤','How a computer hears',
 `<p>When you speak, your voice makes <b>sound waves</b> in the air. The <b>microphone</b> turns them into electric signals, then into <b>numbers</b> the computer can store.</p>
  <p>The <b>Clean Sound</b> block takes away background noise. Then a <b>Speech Recognition AI</b> looks at the patterns in those numbers and guesses the words. It learned this by listening to thousands of hours of people talking!</p>
  <div class="key"><b>Try it</b>: speak clearly, close to the microphone, in a quiet room. Noise makes the AI guess wrong, just like it is harder for you to hear a friend at a noisy party.</div>
  <p class="hint">If this computer cannot listen, the lab lets you type the words instead. The rest of the pipeline still works.</p>`,
 'm1','Microphone → numbers → the AI matches sound patterns to words.'],
['🔊','How a computer talks',
 `<p><b>Text-to-Speech</b> turns writing into a voice. Before it can speak, the computer gets the text ready:</p>
  <ol><li><b>Clean Text</b> removes strange symbols.</li><li><b>Say Numbers & Short Words</b> changes “5” into “five” and “Dr.” into “Doctor”.</li><li><b>Letters → Sounds</b> splits words into sound pieces, so it knows how to say them.</li><li><b>Speak</b> makes the sound wave and plays it.</li></ol>
  <div class="key">The <b>Feeling Voice</b> mission changes the <b>pitch</b> (high or low voice) to match the feeling: happy is higher, sad is lower.</div>`,
 'm2','Text-to-speech: clean the text, turn numbers into words, find the sounds, then speak.'],
['💻','Text is really numbers',
 `<p>A computer only stores <b>0s and 1s</b>, called <b>bits</b>. Eight bits make a <b>byte</b>. Every letter has its own number: capital <b>A</b> is 65, which is <code>01000001</code> in bits.</p>
  <p>Emojis are numbers too! Each emoji has a special code called <b>Unicode</b>, so 😊 looks the same on every phone and computer in the world.</p>
  <div class="key">Try the <b>Binary Brain</b> mission: type your name and see the bits the computer really keeps.</div>`,
 'm22','Computers store every letter and emoji as numbers made of 0s and 1s.'],
['✂️','Tokens: how AI reads',
 `<p>An AI does not read a whole sentence at once. First a <b>tokenizer</b> cuts it into small pieces called <b>tokens</b>, usually words.</p>
  <p>“I love pizza!” becomes <code>i</code> | <code>love</code> | <code>pizza</code>.</p>
  <p>Some words like <i>the, is, a</i> appear in almost every sentence and tell us very little. They are called <b>filler words</b> (or stop words). The <b>Remove Filler Words</b> block throws them away so the important words stand out.</p>
  <div class="key">Big chatbots read tokens too. They never see your letters, only token numbers!</div>`,
 'm17','A tokenizer cuts text into tokens. Filler words can be removed to keep the important ones.'],
['😀','Emojis and meanings',
 `<p>How does a computer know that 🍕 means <i>pizza</i>? It keeps a <b>dictionary</b>, like a picture dictionary, that links each emoji to a word.</p>
  <p>The <b>Emoji → Speech</b> mission uses four steps: pick emojis → find them → look up their meaning → make a sentence. Then the computer says it out loud.</p>
  <div class="key">A dictionary only knows what someone put in it. An emoji that is not in the dictionary becomes “something fun”. AI is only as good as what it was given!</div>`,
 'm3','A lookup table (dictionary) links each emoji to a meaning.'],
['❤️','Finding feelings in words',
 `<p>An <b>Emotion Detector</b> reads the words and guesses the feeling: happy, sad, angry, excited, love or scared.</p>
  <p>The <b>Mood Score</b> block is simpler: it adds <b>+1</b> for every happy word and <b>−1</b> for every sad word.</p>
  <div class="key"><b>Work it out</b>: “I love pizza but I am sad today.”<br>love <b>+1</b>, sad <b>−1</b> → mood score <b>0</b> (neutral).</div>
  <p>The AI can be fooled! “I am <i>not</i> happy” still has the word <i>happy</i> in it. Try it and see what happens.</p>`,
 'm20','Mood score = happy words minus sad words. AI can be fooled by words like “not”.'],
['🔐','Secret codes',
 `<p>A <b>Caesar cipher</b> moves every letter forward in the alphabet. With the key <b>3</b>, A becomes D and B becomes E, so <b>CAT</b> becomes <b>FDW</b>.</p>
  <p>To <b>decode</b>, move every letter back by the same key. Only someone who knows the key can read the message easily.</p>
  <p><b>Morse code</b> turns letters into dots and dashes. <b>E</b> is just one dot <code>.</code> because it is the most common letter in English.</p>
  <div class="key">Real computers use much stronger secret codes to keep your messages and passwords safe.</div>`,
 'm14','Encrypt = move letters forward by the key. Decrypt = move them back by the same key.'],
['🌍','Translating languages',
 `<p>The simple <b>Translate to Spanish</b> block swaps each English word for a Spanish word from a dictionary: <i>dog</i> → <i>perro</i>, <i>happy</i> → <i>feliz</i>.</p>
  <p>Word-by-word translation often gets the grammar wrong, because languages put words in different orders. Big translation AIs read the <b>whole sentence</b> first, so they sound much more natural.</p>
  <div class="key">Try <b>Translator</b>, then <b>Voice Translator</b>: speak English and hear Spanish!</div>`,
 'm21','Word-by-word translation uses a dictionary. Smarter AIs read the whole sentence.'],
['📚','Chatbots, summaries and stories',
 `<p>A <b>chatbot</b> like Robo reads your message and writes an answer. Big chatbots are <b>Large Language Models</b>: they guess the next word again and again, like a super-powered autocomplete.</p>
  <p><b>Generative AI</b> makes something new: a story, a poem, a picture. The <b>Story Writer</b> block takes a few words and writes a little story.</p>
  <p>A <b>summary</b> squeezes a long text into one short sentence that keeps the main idea.</p>
  <div class="key">In this lab these blocks use a small offline brain that lives on this computer, so it is simpler than the big online AIs. Notice where it does well and where it does not!</div>`,
 'm30','Chatbots guess the next word again and again. Generative AI makes new text.'],
['🚦','Decisions and loops',
 `<p>Programs make <b>decisions</b> with <b>if</b>: <i>if the mood is happy, then speak</i>. The <b>If… (Gate)</b> block only lets data through when its rule is true. If the rule is false, the blocks after it are skipped.</p>
  <p>A <b>loop</b> does the same thing again and again. The <b>Repeat</b> block copies the text as many times as you choose.</p>
  <div class="key">Every program in the world is built from three ideas: <b>sequence</b> (steps in order), <b>selection</b> (if) and <b>loops</b> (repeat).</div>`,
 'm31','“If” lets data through only when a rule is true. A loop repeats.'],
['📶','Pictures from numbers',
 `<p>Numbers are easier to understand as pictures. Data scientists draw them all the time!</p>
  <ul><li>A <b>bar chart</b> draws a longer bar for a bigger number, so you can compare with your eyes.</li><li>A <b>word cloud</b> draws common words big and rare words small.</li></ul>
  <div class="key">Try <b>Letter Chart</b> with “Peter Piper picked a peck of pickled peppers.” Which letter wins?</div>`,
 'm26','Charts turn numbers into pictures so we can compare them quickly.'],
['🛡','Using AI safely and kindly',
 `<ul><li>🔒 <b>Keep it private.</b> Never type your address, phone number or passwords into an AI.</li><li>🤔 <b>AI can be wrong.</b> Check important answers with a grown-up or a book.</li><li>🙋 <b>Ask first</b> before recording a friend’s voice.</li><li>💛 <b>Be kind.</b> Never use AI to tease, trick or copy someone.</li><li>🧑‍🏫 <b>People decide.</b> AI can help, but a person should check big decisions.</li></ul>
  <div class="key">Good AI builders always ask: “Is it fair? Is it safe? Who could it hurt?”</div>`,
 'free','Keep personal details private, check AI answers, ask before recording, be kind.'],
];

const QUIZ=[
['What does AI stand for?',['Artificial Intelligence','Animal Information','Automatic Internet','Apple Ice-cream'],0,'AI means Artificial Intelligence: computers that learn patterns from examples.'],
['A pipeline goes in which order?',['Input → Process → Output','Output → Input → Process','Process → Output → Input','Any order works'],0,'Data comes in, gets changed, then is shown or spoken.'],
['Which block is an INPUT block?',['🎤 Microphone','🔊 Speak','📺 Show Text','📶 Bar Chart'],0,'The microphone brings your voice into the computer. The others are outputs.'],
['What does a microphone do?',['Turns sound waves into electric signals','Turns text into pictures','Makes the computer faster','Stores emojis'],0,'Sound waves → electric signals → numbers the computer can use.'],
['Inside a computer, every letter is stored as…',['Numbers made of 0s and 1s','Tiny paintings','Real ink','Sound waves'],0,'Capital A is 65, which is 01000001 in bits.'],
['A tokenizer cuts “I love pizza” into…',['i | love | pizza','ilovepizza','I love | pizza!!!','pizza love I'],0,'Tokens are the small pieces, usually words, that an AI reads.'],
['Which of these is a FILLER word?',['the','dragon','pizza','rocket'],0,'Filler (stop) words like the, is and a tell us very little.'],
['Mood score: “I love fun days but I feel sad.” (love +1, fun +1, sad −1)',['+1','+3','−1','0'],0,'+1 + 1 − 1 = +1, so the mood is a little positive.'],
['With a secret key of 1, the word CAT becomes…',['DBU','BZS','CAT','TAC'],0,'Move each letter forward by 1: C→D, A→B, T→U.'],
['To decode a message made with key 3, you move every letter…',['Back by 3','Forward by 3','Back by 1','It cannot be decoded'],0,'Decoding uses the same key, in the opposite direction.'],
['The 🚦 If… (Gate) block stops the data when…',['Its rule is false','The computer is hot','There are emojis','You press Run'],0,'An “if” only lets the data through when its rule is true.'],
['The 🔂 Repeat block is an example of a…',['Loop','Microphone','Chart','Dictionary'],0,'A loop does the same thing again and again.'],
['How does the simple translator turn “dog” into “perro”?',['It looks the word up in a dictionary','It asks the teacher','It guesses randomly','It draws a picture'],0,'Each English word is swapped for the Spanish word from a dictionary.'],
['A chatbot gave you an answer for your homework. What should you do?',['Check it, because AI can be wrong','Trust it completely','Copy it without reading','Share your password with it'],0,'AI makes mistakes. Always check important answers.'],
['Which is safe to type into an AI block?',['“I like pizza and dragons”','Your home address','Your phone number','Your password'],0,'Never share personal details with an AI.'],
];
const QUIZ_PASS=12;

const BADGES=[
['run','🚀','First run','Run any pipeline'],
['first','🌱','First mission','Complete your first mission'],
['five','⭐','Rising star','Complete 5 missions'],
['ten','🌟','Super builder','Complete 10 missions'],
['twenty','💫','AI engineer','Complete 20 missions'],
['all','🏆','Pipeline master','Complete all 32 missions'],
['voice','🎤','Voice explorer','Complete a mission that uses the microphone'],
['spy','🕵️','Secret agent','Complete Secret Message, Spy Decoder and Morse Radio'],
['world','🌍','World traveller','Complete Translator, Voice Translator and World Translator'],
['data','📊','Data scientist','Complete Tokenizer Lab, Letter Detective, Letter Chart and Word Cloud'],
['stepper','⏭️','Debugger','Run a whole pipeline with ⏭ Step'],
['coder','🐍','Code peeker','Look at your pipeline’s Python code'],
['inventor','🧪','Inventor','In Free Build, run a pipeline of 3 or more blocks with an output'],
['bookworm','📖','Bookworm','Read every topic in the study guide'],
['quiz','🏅','Quiz master','Score '+QUIZ_PASS+' or more in the quiz'],
];
const VOICE_MISSIONS=['m1','m4','m9','m10','m12','m23','m24','m25'];
const BADGE_SETS={spy:['m13','m14','m15'],world:['m21','m23','m32'],data:['m17','m19','m26','m27']};
