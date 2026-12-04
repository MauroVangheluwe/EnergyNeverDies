// Eén onderwerp tegelijk. Tests kunnen bij meerdere onderwerpen horen.
export const dashboardFilters=[
 {id:'all',label:'Alles'},
 {id:'webcam',label:'Webcam',tests:['01','02','03','04','05','06','07']},
 {id:'audio',label:'Audio analysis',tests:['08','11']},
 {id:'visuals',label:'Reactive visuals',tests:['06','09','10','11','13','14','15','17']},
 {id:'timeline',label:'Timeline & performance',tests:['12','15','16']},
 {id:'physical',label:'Fysieke tests'}
];
export function matchesFilter(test,id){if(id==='all')return true;if(id==='physical')return Boolean(test.physicalKey);const filter=dashboardFilters.find(f=>f.id===id);return Boolean(filter&&(filter.tests.includes(test.id)||test.filters?.includes(id)));}
