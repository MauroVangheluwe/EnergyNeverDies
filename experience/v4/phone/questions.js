// De vier vragen (vrijblijvend, via het eindscherm): één per pagina, één tik, dan meteen de volgende.
// Pas gerust tekst of opties aan. Elke 'id' wordt een kolom op de datapagina en in de CSV.
// Alles wat de telefoon automatisch meet (ook zonder antwoorden), staat in phone.js bij 'Meting'.
export const QUESTIONS = [
  { id: 'invloed', q: 'Hoeveel invloed had jij?', options: ['Veel', 'Een beetje', 'Geen'] },
  { id: 'herkend', q: 'Herkende je jouw tekening?', options: ['Meteen', 'Na even zoeken', 'Nee', 'Niet gekeken'] },
  { id: 'ontdekt', q: 'Hoe ontdekte je de interactie?', options: ['Zelf', 'Via het bord', 'Via anderen'] },
  { id: 'bol', q: 'Was het effect van de plasmabol duidelijk?', options: ['Ja', 'Nee', 'Niet geprobeerd'] }
];
