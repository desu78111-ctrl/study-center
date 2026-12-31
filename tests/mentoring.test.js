const test=require('node:test'),assert=require('node:assert');
const M=require('../bestian-mentoring.js');
const W='2027-01-04'; // 월
test('등원일 읽기',()=>{
  const t={'기존':'','':'','1월 2일':'2027-01-02','01월 06일':'2027-01-06','1월 6-7일':'2027-01-06','1/25':'2027-01-25','12월 28일':'2026-12-28','2027-01-06':'2027-01-06','2월 31일':''};
  for(const k in t)assert.equal(M.parseStart(k),t[k],k)});
test('목표 시간은 나온 날만큼',()=>{
  assert.deepEqual(M.goal('',W),{days:6,hours:68});
  assert.deepEqual(M.goal('2027-01-04',W),{days:6,hours:68});
  assert.deepEqual(M.goal('2027-01-06',W),{days:4,hours:45});
  assert.deepEqual(M.goal('2027-01-09',W),{days:1,hours:11});
  assert.deepEqual(M.goal('2027-01-10',W),{days:0,hours:0});
  assert.deepEqual(M.goal('2027-01-25',W),{days:0,hours:0});
  assert.deepEqual(M.goal('2027-01-01','2026-12-28'),{days:2,hours:23})});
test('등록 확정만 넣고, 이미 있는 학생은 다시 넣지 않고, 신청 기록은 그대로',()=>{
  const rows=[{id:'a',name:'가',school:'하안고 2',status:'등록 확정'},{id:'b',name:'나',school:'하안고 2',status:'신청'},{id:'c',name:'다',school:'운산고등학교 1학년',status:'등록 확정'},{id:'d',name:'라',school:'광명고 1',status:'등록 확정'},{id:'e',name:'마',school:'광명고 1',status:'취소'}];
  const keep=JSON.stringify(rows);
  const st=[{name:'다',school:'운산고 1'},{name:'라',school:'하안고 1'}];
  assert.deepEqual(M.missing(rows,st).map(r=>r.id),['a','d']);
  const s=M.toStudent(rows[0],'t');assert.equal(s.start,'2027-01-01');assert.equal(s.preregId,'a');assert.equal(s.cls,'mentor');
  assert.deepEqual(M.missing(rows,[...st,s]).map(r=>r.id),['d']);
  assert.equal(JSON.stringify(rows),keep)});
test('오늘 상담: 내 학생만, 오래 못 한 순, 등원 전 제외',()=>{
  const S=(name,o)=>({id:name,name,cls:'mentor',mentorId:'m1',start:'',...o});
  const r=M.today({mentorId:'m1',today:'2027-01-11',
    students:[S('가'),S('나'),S('다'),S('라',{start:'2027-01-25'}),S('마',{mentorId:'m2'}),S('바',{cls:'general'}),S('사',{start:'2027-01-11'})],
    log:[{name:'가',role:'멘토',date:'2027-01-08',promise:'단어 30개'},{name:'다',role:'멘토',date:'2027-01-11'},{name:'나',role:'원장',date:'2027-01-11'}]});
  assert.deepEqual(r.todo.map(x=>[x.s.name,x.gap,x.late]),[['나',10,true],['가',3,false],['사',0,false]]);
  assert.equal(r.todo[1].last.promise,'단어 30개');
  assert.deepEqual(r.done.map(x=>x.s.name),['다']);assert.deepEqual(r.wait.map(x=>x.s.name),['라'])});
test('영단어 주간 점수',()=>{
  const v=(name,d,c)=>({name,correct:c,total:50,addedAt:d+'T10:00:00'});
  const L=[v('가','2027-01-04',40),v('가','2027-01-10',50),v('가','2027-01-11',0),v('나','2027-01-05',45)];
  assert.equal(M.vocab(L,'가',W),'평균 90점 (2회)');assert.equal(M.vocab(L,'나',W),'90점');assert.equal(M.vocab(L,'다',W),'')});
test('멘토·반 바꾸기: 일반반이면 멘토가 빠지고, 멘토를 정하면 멘토링반',()=>{
  const s={name:'가',cls:'mentor',mentorId:'m1'},g={name:'나',cls:'general',mentorId:''},keep=JSON.stringify([s,g]);
  assert.deepEqual(M.assign(s,{cls:'general'}),{mentorId:'',cls:'general'});
  assert.deepEqual(M.assign(s,{mentorId:'m2'}),{mentorId:'m2',cls:'mentor'});
  assert.deepEqual(M.assign(s,{mentorId:''}),{mentorId:'',cls:'mentor'});
  assert.deepEqual(M.assign(g,{mentorId:'m1'}),{mentorId:'m1',cls:'mentor'});
  assert.deepEqual(M.assign(g,{mentorId:''}),{mentorId:'',cls:'general'});
  assert.deepEqual(M.assign(g,{cls:'mentor'}),{mentorId:'',cls:'mentor'});
  assert.deepEqual(M.assign({name:'다'},{}),{mentorId:'',cls:'mentor'});
  assert.equal(JSON.stringify([s,g]),keep)});
