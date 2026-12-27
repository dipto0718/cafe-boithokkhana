// Everything people say in the Cafe Owner Simulator.
export const NAMES = { student: 'Rono', kurti: 'Mou', dadu: 'Haru dadu', kakima: 'Bulu kakima', office: 'Sandip', didi: 'Riya' };

export const SAY = {
  arrive: ['Dada, table achhe?', 'Bah, ki shundor!', 'Khide peyechhe!', 'Ekta table please', 'Adda dite eshechhi!'],
  soon: ['Hoye elo!', 'Cooking… 2 minute!', 'Ashchhe, ashchhe!'],
  wrong: ['Eta amar na!', 'Bhul table, boss!', 'Amar ta onno!'],
  served: ['Darun!', 'Uff, ki gondho!', 'Joldi! Bah!', 'Osadharon!'],
  late: ['Onek deri… ashi', 'Bus miss hobe, ashi', 'Onno din ashbo'],
  thanks: ['Abar ashbo!', 'Khub bhalo!', 'Mon bhore gelo!', 'Thank you!'],
  full: ['Haat full!', 'Only two plates!'],
  busy: ['2 minute, please!', 'Ektu boshi…', 'Ek chumuk cha!'],
  rest: ['Pa byatha… 2 minute boshi', 'Battery low!', 'Ektu dom nei'],
  restdone: ['Cholo, kaaj!', 'Full charge!', 'Ready!'],
  serious: ['Yes boss!', 'Kaaj cholchhe!', 'Ami to kaaj e chhilam!'],
  scold: ['Promith! Order ready!', 'Adda porey, kaaj agey!', 'Guest ra wait korchhe!', 'Seriousness on!', 'Cha thanda hochhe!'],
  shoo: ['Sorry didi!', 'Shesh, shesh!', 'Ekta last golpo…'],
  letrest: ['Rest nik, thik achhe'],
  sentself: ['Cholo, kaaj e jai!'],
  closing: 'Shutter half down. Last tables!',
};

// Promith and the guests, back and forth while an adda runs in Tiyasha's cafe.
export const CHATTER = [
  ['Promith da, ekta selfie!', 'Biceps shoho?'],
  ['Mohun Bagan na East Bengal?', 'Ami cha-er dole!'],
  ['Kal match dekhle?', 'Shesh over ta! Uff!'],
  ['Gym e koto din?', 'Tray tule tule!'],
  ['Biryani te aloo?', 'Aloo chhara biryani hoy?'],
  ['Pujo te ki plan?', 'Bhog, adda, repeat!'],
  ['Feluda na Byomkesh?', 'Duto-i. Shonge cha.'],
  ['Ekta gaan hobe?', 'Guitar ta dao!'],
];

// Adda: someone starts, Promith picks what to say, the table answers.
export const ADDAS = [
  { q: 'Bolo to dada, ilish na chingri?', a: [['Ilish, always', 'Ghoti table shocked. Half the cafe claps.'], ['Chingri, no debate', 'Bangal table stands up. Then orders cha.'], ['Whoever pays the bill is right', 'Everyone agrees. First time in history.']] },
  { q: 'Aloo in biryani: yes or no?', a: [['Biryani without aloo is just rice', 'Standing ovation from Table 1.'], ['Two aloo per plate, minimum', 'Kakima wants this in the law.'], ['I eat the aloo first', 'Silence. Then: “same, dada”.']] },
  { q: 'Winter came. Monkey cap or style?', a: [['Monkey cap IS style', 'Dadu slowly puts his on. Respect.'], ['Muscles keep me warm', 'Someone passes you a shawl anyway.'], ['Twelve degrees? That is Siberia', 'All of Kolkata nods.']] },
  { q: 'Best way to reach Netaji Nagar?', a: [['Metro, then walk like a hero', 'Good for health. Good for cha.'], ['Yellow taxi, window down', 'Old song starts by itself.'], ['Follow the smell of fish fingers', 'Works every time.']] },
  { q: 'How many cups of cha is too many?', a: [['That number is not found yet', 'Scientists at Table 3 agree.'], ['Stop when you can hear colours', 'Mou puts cup number six down.'], ['One cup. At a time.', 'Haru dadu calls you a philosopher.']] },
  { q: 'Dada, gym secret ta bolo!', a: [['Lift trays, not excuses', 'Rono lifts a tray. Puts it down fast.'], ['One roshogolla after every set', 'Three new gym members today.'], ['Carry the bazaar bags alone', 'Every kakima: “bhalo chhele”.']] },
  { q: 'Which is longer: the traffic or this adda?', a: [['Traffic ends one day. Adda does not', 'Someone writes it on a napkin.'], ['This adda started in 1998', 'Dadu: “1974, actually.”'], ['Ask again after this cup', 'Two more cups ordered.']] },
];

// Jokes: the set-up, and three ways to finish it (index of the good one).
export const JOKES = [
  { q: 'Why did the kulhad never tell secrets?', a: ['Because it always cracks', 'It was too hot', 'It does not like milk'], good: 0 },
  { q: 'Doctor told me: “less cha”. So…', a: ['I sleep early now', 'I changed the doctor', 'I drink water'], good: 1 },
  { q: 'What does a burger say at the gym?', a: ['“Hello”', '“I am late”', '“Nice buns, bro”'], good: 2 },
  { q: 'Why is our Wi-Fi like a Kolkata bus?', a: ['It is blue', 'Everyone hangs on to it', 'It has a door'], good: 1 },
  { q: 'Why did the fish finger go to school?', a: ['To count to five', 'For lunch', 'It was Monday'], good: 0 },
  { q: 'My umbrella and I broke up. Why?', a: ['It was old', 'I lost it in the metro', 'It could not handle the storm between us'], good: 2 },
  { q: 'What is a noodle that is not yours?', a: ['Table 4’s noodle', 'An impasta', 'Cold'], good: 1 },
];
export const LAUGH = ['The whole table falls over laughing!', 'Dadu laughs so much he orders again.', 'Even the kitchen heard that one.'];
export const GROAN = ['Silence. A spoon falls.', 'Someone coughs. Tough crowd.', '“Dada, stick to cha.”'];

export const OPEN = {
  adda: ['Promith pulls up a chair…', 'Wait. Where is Promith going?', 'Someone said “adda”.'],
  joke: ['Promith taps a spoon on a glass…', 'Oh no. He has a new joke.', '“Ekta kotha shono…”'],
  game: ['“Ek round, taratari!”', 'Sleeves up. It is on.', '“Hero hote chao?”'],
};
export const SERIOUS_UNDER = ['Tiyasha is here. Adda off, kaaj on.', 'She did not even say a word.', 'One finger. That was enough.'];

export const VERDICT = {
  p: ['Cha was good. Money, not so much.', 'Good day, boss!', 'Bah! Full house, full pocket!', 'Netaji Nagar is talking about you!'],
  t: ['A calm day. Tomorrow a little tighter.', 'Smooth day, didi!', 'Cafe calm, Promith busy. Magic.', 'Perfect day. Promith worked. Really!'],
};
