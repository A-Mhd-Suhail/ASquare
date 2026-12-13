import type { LanguageId } from './languages';

/** The words on the classroom's own controls. English is the reference; Tamil and Telugu say the same thing. */
const ENGLISH = {
  gettingNext: 'One moment, getting the next part ready…', thinking: 'Let me think about that…',
  finished: 'That is the end of this part. Ask me anything about it.', idle: 'What shall we learn today?',
  nebulaThinking: 'Nebula is thinking', newLesson: 'New lesson', teacherVoice: 'Teacher voice', lessonNotes: 'Lesson notes',
  close: 'Close', notesEmpty: 'Questions and answers appear here.', tryAgain: 'Try again', backToLesson: 'Back to the lesson', stepBefore: 'One step before',
  skip: 'Skip', continue: 'Continue', pause: 'Pause', doubt: 'I have a doubt', replayStep: 'Replay this step',
  replayLesson: 'Replay the whole lesson', nextStep: 'Next step', soundOn: 'Turn sound on', soundOff: 'Turn sound off',
  typeQuestion: 'Type your question', typeDoubt: 'Type your doubt here', typeLearn: 'Type what you want to learn', ask: 'Ask', stopListening: 'Stop listening',
  askByVoice: 'Ask with your voice', done: 'Done', aiNotice: 'Nebula is a computer and can be wrong. Keep your full name, address and phone number private.',
  report: 'Report this answer', reported: 'Saved for a grown-up to read.', reportSent: 'Reported to the Nebula team. Saved for a grown-up to read.',
  stopWhenISpeak: 'Stop when I speak', greeting: (name: string) => `Namaste, ${name}! What shall we learn?`,
  yourQuestion: (n: number) => `Your question ${n}:`,
  moods: { speaking: 'Nebula is speaking', explaining: 'Nebula is explaining', listening: 'Nebula is listening', thinking: 'Nebula is getting ready', waiting: 'Nebula is waiting for you', paused: 'Lesson paused' },
};
export type UiText = typeof ENGLISH;

const TAMIL: UiText = {
  gettingNext: 'ஒரு நிமிடம், அடுத்த பகுதியைத் தயார் செய்கிறேன்…', thinking: 'நான் யோசிக்கிறேன்…',
  finished: 'இந்தப் பகுதி முடிந்தது. இதைப் பற்றி எதை வேண்டுமானாலும் கேள்.', idle: 'இன்று என்ன கற்றுக்கொள்வோம்?',
  nebulaThinking: 'நெபுலா யோசிக்கிறது', newLesson: 'புதிய பாடம்', teacherVoice: 'ஆசிரியர் குரல்', lessonNotes: 'பாடக் குறிப்புகள்',
  close: 'மூடு', notesEmpty: 'கேள்விகளும் பதில்களும் இங்கே தெரியும்.', tryAgain: 'மீண்டும் முயற்சி செய்', backToLesson: 'பாடத்துக்குத் திரும்பு', stepBefore: 'ஒரு படி முன்னிருந்து',
  skip: 'தாண்டு', continue: 'தொடர்', pause: 'நிறுத்து', doubt: 'எனக்கு ஒரு சந்தேகம்', replayStep: 'இந்தப் படியை மீண்டும் காட்டு',
  replayLesson: 'முழுப் பாடத்தையும் மீண்டும் காட்டு', nextStep: 'அடுத்த படி', soundOn: 'ஒலியை இயக்கு', soundOff: 'ஒலியை நிறுத்து',
  typeQuestion: 'உன் கேள்வியை எழுது', typeDoubt: 'உன் சந்தேகத்தை இங்கே எழுது', typeLearn: 'என்ன கற்க வேண்டும் என்று எழுது', ask: 'கேள்', stopListening: 'கேட்பதை நிறுத்து',
  askByVoice: 'குரலில் கேள்', done: 'முடிந்தது', aiNotice: 'நெபுலா ஒரு கணினி; அது தவறு செய்யலாம். உன் முழுப் பெயர், முகவரி, தொலைபேசி எண்ணை யாரிடமும் சொல்லாதே.',
  report: 'இந்தப் பதிலைப் புகார் செய்', reported: 'பெரியவர் படிப்பதற்காகச் சேமிக்கப்பட்டது.', reportSent: 'Nebula குழுவுக்கு அனுப்பப்பட்டது. பெரியவர் படிப்பதற்காகவும் சேமிக்கப்பட்டது.',
  stopWhenISpeak: 'நான் பேசினால் நிறுத்து', greeting: (name) => `வணக்கம், ${name}! இன்று என்ன கற்றுக்கொள்வோம்?`,
  yourQuestion: (n: number) => `உன் கேள்வி ${n}:`,
  moods: { speaking: 'நெபுலா பேசுகிறது', explaining: 'நெபுலா விளக்குகிறது', listening: 'நெபுலா கேட்கிறது', thinking: 'நெபுலா தயாராகிறது', waiting: 'நெபுலா உனக்காகக் காத்திருக்கிறது', paused: 'பாடம் நிறுத்தப்பட்டுள்ளது' },
};

const TELUGU: UiText = {
  gettingNext: 'ఒక్క నిమిషం, తర్వాతి భాగాన్ని సిద్ధం చేస్తున్నాను…', thinking: 'నేను ఆలోచిస్తున్నాను…',
  finished: 'ఈ భాగం పూర్తయింది. దీని గురించి ఏదైనా అడుగు.', idle: 'ఈ రోజు ఏం నేర్చుకుందాం?',
  nebulaThinking: 'నెబ్యులా ఆలోచిస్తోంది', newLesson: 'కొత్త పాఠం', teacherVoice: 'టీచర్ గొంతు', lessonNotes: 'పాఠం నోట్స్',
  close: 'మూసివేయి', notesEmpty: 'ప్రశ్నలు, జవాబులు ఇక్కడ కనిపిస్తాయి.', tryAgain: 'మళ్లీ ప్రయత్నించు', backToLesson: 'పాఠానికి తిరిగి వెళ్లు', stepBefore: 'ఒక అడుగు ముందు నుండి',
  skip: 'వదిలేయి', continue: 'కొనసాగించు', pause: 'ఆపు', doubt: 'నాకు ఒక సందేహం', replayStep: 'ఈ అడుగును మళ్లీ చూపించు',
  replayLesson: 'పాఠం మొత్తాన్ని మళ్లీ చూపించు', nextStep: 'తర్వాతి అడుగు', soundOn: 'శబ్దం ఆన్ చేయి', soundOff: 'శబ్దం ఆఫ్ చేయి',
  typeQuestion: 'నీ ప్రశ్నను రాయి', typeDoubt: 'నీ సందేహాన్ని ఇక్కడ రాయి', typeLearn: 'ఏం నేర్చుకోవాలో రాయి', ask: 'అడుగు', stopListening: 'వినడం ఆపు',
  askByVoice: 'గొంతుతో అడుగు', done: 'అయింది', aiNotice: 'నెబ్యులా ఒక కంప్యూటర్; అది తప్పు చెప్పవచ్చు. నీ పూర్తి పేరు, చిరునామా, ఫోన్ నంబర్ ఎవరికీ చెప్పకు.',
  report: 'ఈ జవాబును తెలియజేయి', reported: 'పెద్దలు చదవడానికి భద్రపరిచాను.', reportSent: 'Nebula బృందానికి పంపాను. పెద్దలు చదవడానికి కూడా భద్రపరిచాను.',
  stopWhenISpeak: 'నేను మాట్లాడితే ఆపు', greeting: (name) => `నమస్కారం, ${name}! ఈ రోజు ఏం నేర్చుకుందాం?`,
  yourQuestion: (n: number) => `నీ ప్రశ్న ${n}:`,
  moods: { speaking: 'నెబ్యులా మాట్లాడుతోంది', explaining: 'నెబ్యులా వివరిస్తోంది', listening: 'నెబ్యులా వింటోంది', thinking: 'నెబ్యులా సిద్ధమవుతోంది', waiting: 'నెబ్యులా నీ కోసం ఎదురు చూస్తోంది', paused: 'పాఠం ఆగింది' },
};

export const uiText = (language: LanguageId | undefined): UiText => (language === 'ta' ? TAMIL : language === 'te' ? TELUGU : ENGLISH);

/** Puts the student's chosen cartoon teacher in place of "Nebula", the name of the AI behind every teacher. */
export const asTeacher = (text: string, name: string) => text.replace(/Nebula|நெபுலா|నెబ్యులా/g, name);
