/**
 * What each character says when it has your attention: one line, in its own voice, about what it is afraid of or longs for.
 * Nobody here is a villain. The person is always «вы», and a character never gives away whether it is he or she.
 */
import type { Mood } from '../cosmos/world';

type Line = [en: string, ru: string];
const CRITIC: Line = ['I mean no harm. I am just very afraid for you.', 'Я ведь не со зла. Я просто очень за вас боюсь.'];
const PLEASER: Line = ['Is this good for you? Or this? I can be different!', 'Вам так удобно? А так? Я могу и по-другому!'];
const PLAYER: Line = ['And what is in there? Let us look!', 'А что там? Давайте посмотрим!'];
/** By the name inside a part's id (cosmos/who.ts). */
export const VOICES: Record<string, Line> = {
  'seed-planner': ['Ticked off. What is next in the plan?', 'Галочка стоит. Что дальше по плану?'],
  'seed-critic': CRITIC,
  'seed-pleaser': PLEASER,
  'seed-guardian': ['I keep the feelings under water, so that they do not flood you.', 'Я держу чувства под водой, чтобы вас не накрыло.'],
  'seed-scroller': ['Just a little more scrolling… Honest.', 'Ещё чуть-чуть полистаю… Честно-честно.'],
  'seed-sweet': ['Here is something sweet. The storm will pass.', 'Вот вам сладенькое. Буря пройдёт.'],
  'seed-rage': ['I am loud because someone is hurting you!', 'Я громкая, потому что вас обижают!'],
  'seed-binge': ['Too much came at once! The hatch had to open.', 'Всего стало слишком много! Пришлось открыть люк.'],
  'seed-little': ['Will you take me with you?', 'А вы возьмёте меня с собой?'],
  'seed-hidden': ['Oh, you found me… Can I stay under the blanket a bit?', 'Ой, нашли… Можно я ещё посижу под одеялом?'],
  'seed-grief': ['I keep the love that had nowhere to go.', 'Я берегу любовь, которой некуда было деться.'],
  'seed-first': ['It still hurts here. May I show you?', 'Здесь до сих пор болит. Можно показать?'],
  'seed-self': ['There is room and warmth for everyone here.', 'Здесь всем хватит места и тепла.'],
  'seed-witness': ['I only look. And it gets quieter.', 'Я просто смотрю. И становится тише.'],
  'seed-coach': ['And what do you want for yourself?', 'А чего вы хотите для себя?'],

  taskmaster: ['If we stop, who will we be? Let us do one more.', 'Если остановимся, кем мы будем? Давайте ещё одно дело.'],
  perfectionist: ['One more touch, and nobody will find a fault.', 'Ещё разок поправлю, и никто не придерётся.'],
  controller: ['If I hold on to everything, nothing will fall on you.', 'Если держать всё, на вас ничего не упадёт.'],
  worrier: ['What if…? I think of it first, so that it cannot surprise you.', 'А вдруг?.. Я думаю об этом заранее, чтобы вас не застало врасплох.'],
  scanner: ['I watch their faces. I will know before they speak.', 'Я слежу за лицами. Я пойму раньше, чем они скажут.'],
  inner_critic: CRITIC,
  rebel: ['Nobody tells us what to do. I will not let you disappear.', 'Нам никто не указ. Я не дам вам исчезнуть.'],
  superior: ['From up here it hurts less.', 'Отсюда, сверху, не так больно.'],
  blamer: ['It is their fault! Otherwise it hurts too much.', 'Это они виноваты! Иначе слишком больно.'],
  underminer: ['I am only joking. Saying it straight is frightening.', 'Да я просто шучу. Прямо сказать страшновато.'],
  pleaser: PLEASER,
  caretaker: ['Is everyone fed? Is everyone warm? And I… can wait.', 'Все сыты? Всем тепло? А я… потом.'],
  chameleon: ['Tell me who to be, and I will be that.', 'Скажите, кем быть, и я буду.'],
  martyr: ['Never mind me, I can bear it. Only notice, please.', 'Ничего, я потерплю. Только заметьте, пожалуйста.'],
  charmer: ['Look at me! While you smile, you stay.', 'Смотрите на меня! Пока вы улыбаетесь, вы рядом.'],
  clinger: ['Do not go yet. Just a little longer?', 'Не уходите пока. Ещё чуть-чуть, ладно?'],
  helpless: ['I cannot manage without you. Will you help?', 'Мне без вас не справиться. Поможете?'],
  hermit: ['It is quiet in here. Come in, but softly.', 'Здесь тихо. Заходите, только негромко.'],
  analyst: ['Let us take it apart. Then we need not feel it.', 'Давайте разберём по полочкам. Тогда можно не чувствовать.'],
  avoider: ['Later. It will surely be easier later.', 'Потом. Потом точно будет легче.'],
  numb: ['It got too loud for you, so I turn the sound down.', 'Вам стало слишком громко, и я убавляю звук.'],
  soother: ['Here, something nice. It will let go in a moment.', 'Вот вам что-нибудь приятное. Сейчас отпустит.'],
  thrill_seeker: ['Faster! While we fly, nothing hurts.', 'Быстрее! Пока летим, ничего не болит.'],
  bypasser: ['It is all for the best! It is… is it not?', 'Всё к лучшему! Ведь… правда?'],
  rationaliser: ['There is a sensible reason for it. I have three.', 'Этому есть разумное объяснение. У меня их целых три.'],
  minimiser: ['It is nothing. A tiny thing. Like me.', 'Да ерунда. Мелочь. Вот как я.'],
  funster: ['Knock, knock! While you laugh, you do not cry.', 'Тук-тук! Пока вы смеётесь, вы не плачете.'],
  dreamer: ['Close your eyes. In there all is well already.', 'Закройте глаза. Там всё уже хорошо.'],

  frightened: ['Is it gone? Will you stay near?', 'Оно ушло? Вы побудете рядом?'],
  betrayed: ['I would like to trust. Slowly, please.', 'Мне хочется верить. Только не торопите.'],
  abandoned: ['You will come back, will you not?', 'Вы ведь вернётесь?'],
  outsider: ['Is there room here for me too?', 'А мне здесь тоже найдётся место?'],
  unseen: ['You… see me?', 'Вы… меня видите?'],
  ashamed: ['Do not look. Or… look, but kindly.', 'Не смотрите. Или… смотрите, только по-доброму.'],
  powerless: ['May I say no? Truly?', 'А мне можно сказать «нет»? Правда можно?'],
  stifled: ['There is so much in me. Is that allowed?', 'Во мне так много всего. Это можно?'],

  guardian: ['I stand between you and the harm. I believe you.', 'Я стою между вами и бедой. Я вам верю.'],
  companion: ['I am here. You need not say anything.', 'Я рядом. Можно ничего не говорить.'],
  mirror: ['How good that you exist!', 'Как хорошо, что вы есть!'],
  blesser: ['You are loved, without conditions.', 'Вас любят просто так, без условий.'],
  mentor: ['You can do it. And you may say no.', 'Вы справитесь. И вы вправе сказать «нет».'],
  playmate: ['Come and play! It does not have to turn out well.', 'Пойдёмте играть! Получиться не обязано.'],

  maker: ['Look what is coming out! Shall we go on?', 'Смотрите, что получается! Продолжим?'],
  steward: ['I can see the road ahead. There is no hurry.', 'Дорогу видно. Можно идти не спеша.'],
  warrior: ['Here is our line. I will say it calmly.', 'Вот наша граница. Я скажу о ней спокойно.'],
  caregiver: ['There is warmth for everyone. And for you first.', 'Тепла хватит всем. И вам в первую очередь.'],
  reacher: ['Help me, please. You see, asking is not so scary.', 'Помогите, пожалуйста. Видите, просить не так страшно.'],
  sage: ['Let us look from the Moon. It is all there, only smaller.', 'Давайте посмотрим с Луны. Всё то же самое, только меньше.'],
  player: PLAYER,
  explorer: PLAYER,
  meaningMaker: ['Even this will find its place in your story.', 'И этому найдётся место в вашей истории.'],
};
/** The first thing it says when it is touched. */
export const GREETINGS: Record<Mood, Line> = {
  calm: ['I feel good when you are near.', 'Мне хорошо, когда вы рядом.'], happy: ['Yay, you came!', 'Ура, вы пришли!'], dreamy: ['Oh… My thoughts were far away.', 'Ой… Мысли были далеко-далеко.'],
  eager: ['I am trying so hard! Can you tell?', 'Я так стараюсь! Видно?'], shy: ['Oh… You are looking at me.', 'Ой… Вы на меня смотрите.'], sly: ['I know something. Not telling.', 'Я кое-что знаю. Но не скажу.'],
  brave: ['I am here. What do we do?', 'Я на месте. Что делаем?'], sleepy: ['Five more minutes…', 'Ещё пять минуточек…'], numb: ['…Mm? Oh. Hello.', '…М? А. Здравствуйте.'],
  grumpy: ['Hm. Fine, I suppose.', 'Хм. Ну, допустим.'], scared: ['What was that?!', 'Что это было?!'], sad: ['Will you sit with me?', 'Посидите со мной?'], angry: ['It is all wrong! All of it!', 'Всё не так! Совсем не так!'],
};
/** A protector shows who it keeps behind it. */
export const KEEPS: Line = ['And this is my little moon: {name}. I keep it safe.', 'А это мой маленький спутник: «{name}». Я берегу его покой.'];
