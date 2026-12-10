// De vragen na het tekenen. Pas ze hier gerust aan: tekst, opties of volgorde.
// type 'choice' = tikken op één optie · type 'text' = kort antwoord typen.
// showIf: vraag alleen tonen als een eerdere vraag een bepaald antwoord kreeg.
// Elke 'id' wordt een kolom in de CSV in het dashboard; verander een id dus niet meer na de eerste bezoekers.
export const QUESTIONS = [
  { id: 'spoor', q: 'Zag je jouw lichtspoor op de muur verschijnen?', type: 'choice', options: ['Ja', 'Twijfel', 'Nee'] },
  { id: 'bol', q: 'Heb je de plasmabol aangeraakt?', type: 'choice', options: ['Ja', 'Nee'] },
  { id: 'bolReactie', q: 'Had je door dat het beeld op jouw aanraking reageerde?', type: 'choice', options: ['Ja', 'Twijfel', 'Nee'], showIf: { bol: 'Ja' } },
  { id: 'muziek', q: 'Zag je het beeld meebewegen met de muziek?', type: 'choice', options: ['Ja', 'Een beetje', 'Nee'] },
  { id: 'gevoel', q: 'Welk woord past bij wat je voelde?', type: 'text', max: 40, placeholder: 'Eén woord' },
  { id: 'duur', q: 'Hoe lang ben je gebleven?', type: 'choice', options: ['< 2 min', '2–5 min', '5–10 min', '> 10 min'] },
  { id: 'extra', q: 'Nog iets kwijt?', type: 'text', max: 300, placeholder: 'Mag leeg blijven', long: true }
];
