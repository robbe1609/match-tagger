/* Into the Half-Space – templates for the hands-on editor.
   GRAPHICS: one graphic per template, made from the graphics of videos 1 to 3 (boards, cards, screenshots).
   Timings are in seconds; click a word of the narration in the editor to tie an element to that word.
   FORMATIONS: player positions in metres (x 0..105 towards the opponent's goal, y 0..68 from the top touchline).
   VIDEOS: slide line-ups for a new video, following the structure of the videos already made. */
const YTT=(function(){
  "use strict";
  const T=(text,pos,size,o)=>Object.assign({type:'text',text,pos,size},o||{});
  const FORMATIONS={
    '4-4-2':[[4,34,'GK'],[20,10,'LB'],[18,26,'LCB'],[18,42,'RCB'],[20,58,'RB'],[36,12,'LM'],[34,28,'LCM'],[34,40,'RCM'],[36,56,'RM'],[50,28,'ST'],[50,40,'ST']],
    '4-2-3-1':[[4,34,'GK'],[20,10,'LB'],[18,26,'LCB'],[18,42,'RCB'],[20,58,'RB'],[32,27,'DM'],[32,41,'DM'],[46,12,'LW'],[46,34,'AM'],[46,56,'RW'],[58,34,'ST']],
    '4-3-3':[[4,34,'GK'],[20,10,'LB'],[18,26,'LCB'],[18,42,'RCB'],[20,58,'RB'],[30,34,'DM'],[38,24,'CM'],[38,44,'CM'],[54,12,'LW'],[58,34,'ST'],[54,56,'RW']],
    '3-5-2':[[4,34,'GK'],[18,20,'LCB'],[16,34,'CB'],[18,48,'RCB'],[36,8,'LWB'],[30,34,'DM'],[38,24,'CM'],[38,44,'CM'],[36,60,'RWB'],[52,28,'ST'],[52,40,'ST']],
    '5-4-1':[[4,34,'GK'],[16,8,'LWB'],[14,20,'LCB'],[13,34,'CB'],[14,48,'RCB'],[16,60,'RWB'],[28,12,'LM'],[28,27,'CM'],[28,41,'CM'],[28,56,'RM'],[42,34,'ST']],
    '3-2-5 (attack)':[[8,34,'GK'],[26,18,'LCB'],[24,34,'CB'],[26,50,'RCB'],[40,27,'DM'],[40,41,'DM'],[62,6,'LW'],[60,21,'L8'],[64,34,'ST'],[60,47,'R8'],[62,62,'RW']],
  };
  const LINES={'Low block':-8,'Mid block':0,'High press':10};
  // players for a formation: team "united" (our team, attacks to the right) or "opponent" (mirrored, attacks to the left)
  function formation(name,team,line,labels){
    const sh=LINES[line]||0, opp=team==='opponent';
    return (FORMATIONS[name]||FORMATIONS['4-4-2']).map(([x,y,l],i)=>{ const gx=l==='GK'?x:x+sh; const p={team,pos:opp?[105-gx,68-y]:[gx,y],at:+(0.15+0.06*i).toFixed(2)}; if(labels!==false&&!opp) p.label=l; return p; });
  }

  const GRAPHICS=[
    /* ---- title, hook and section cards ---- */
    {id:'title',group:'Cards',name:'Title card',desc:'Logo, kicker, big green title and a subtitle (video 3 title).',g:{kind:'card',brand_tag:false,items:[
      {type:'logo',pos:[960,290],size:300,at:0},T("THE PREMIER LEAGUE'S",[960,600],60,{colour:'grey',at:0.4}),T('FORM CRISIS',[960,710],140,{weight:'Black',colour:'green',at:0.7,rise:40}),T('Why nobody can put a run together',[960,840],42,{weight:'Medium',at:1.2})]}},
    {id:'hook-number',group:'Cards',name:'Hook: one big number',desc:'Count-up number, what it means, and a statement banner.',g:{kind:'card',items:[
      T('MANCHESTER UNITED THIS SEASON',[960,150],50,{weight:'Black',at:0.1}),{type:'number',value:32,pos:[960,450],size:280,colour:'orange',at:0.5,count:1.4},
      T('goals conceded in 15 league games',[960,640],44,{weight:'Bold',at:1}),{type:'banner',text:'ONLY TWO TEAMS HAVE LET IN MORE',pos:[960,860],box:[1100,90],colour:'orange',at:2.5}]}},
    {id:'section',group:'Cards',name:'Section: reason / chapter',desc:'Chapter heading with a big number and one line (video 3 reasons).',g:{kind:'card',items:[
      T('REASON 1',[960,300],60,{weight:'Black',colour:'green',at:0.1}),T('THE GREAT RESET',[960,440],130,{weight:'Black',at:0.4,rise:40}),
      {type:'number',value:10,pos:[960,660],size:150,colour:'orange',at:1.2,count:1},T('clubs changed manager since last season',[960,780],40,{weight:'Bold',at:1.4})]}},
    {id:'tiles',group:'Cards',name:'Stat tiles',desc:'Three stat tiles that count up one by one.',g:{kind:'card',items:[
      T('WORLD CUP PLAYERS PER CLUB',[960,140],56,{weight:'Black',at:0.1}),{type:'tiles',y:540,tile_width:330,size:130,tiles:[
        {value:19,label:'Man City',colour:'green',at:0.6},{value:15,label:'Arsenal',colour:'green',at:1.4},{value:12,label:'Chelsea',colour:'green',at:2.2}]},
      {type:'banner',text:'THE BIG CLUBS ARE THE MOST TIRED',pos:[960,920],box:[1050,80],colour:'orange',at:3.5}]}},
    {id:'table',group:'Cards',name:'Table',desc:'Rows that slide in, last column highlighted (per-90 data, results).',g:{kind:'card',items:[
      T('DEFENSIVE ACTIONS PER 90',[960,140],56,{weight:'Black',at:0.1}),{type:'table',y:300,at:0.4,header:['PLAYER','TACKLES','INTERCEPTIONS','DUELS WON'],
        rows:[['Tielemans','1.9','0.8','48%'],['Mainoo','2.4','1.1','55%'],['Santos','3.1','1.4','61%']],row_at:[0.8,1.4,2.0],highlight_row:0,highlight_at:3}]}},
    {id:'bars',group:'Cards',name:'Bar chart',desc:'Bars grow one by one; one can flash.',g:{kind:'card',items:[
      T('GOALS CONCEDED, LAST FOUR SEASONS',[960,140],52,{weight:'Black',at:0.1}),{type:'bars',base_y:860,unit:9,bar_width:150,gap:70,bars:[
        {label:'2023',value:43,colour:'grey',at:0.5},{label:'2024',value:51,colour:'grey',at:1},{label:'2025',value:54,colour:'grey',at:1.5},{label:'2026',value:58,colour:'orange',at:2,flash:2.6}]}]}},
    {id:'compare',group:'Cards',name:'Player comparison',desc:'Same data for each player, best and worst lit up (video 1).',g:{kind:'card',items:[
      T('SAME DATA, THREE MIDFIELDERS',[960,120],52,{weight:'Black',at:0.1}),{type:'compare',y:300,row_height:200,
        players:[{name:'Tielemans'},{name:'Mainoo'},{name:'Santos'}],metrics:[
        {label:'Tackles won',sub:'per 90',values:[1.2,1.6,2.1],at:0.6,flag:0,note:'Lowest',decimals:1},
        {label:'Interceptions',sub:'per 90',values:[0.8,1.1,1.4],at:1.6,flag:0,decimals:1},
        {label:'Duels won',sub:'per 90',values:[3.9,5.2,6.0],at:2.6,flag:0,decimals:1}],source:'Data: per 90 minutes, Premier League 2026-27'}]}},
    {id:'quote',group:'Cards',name:'Quote',desc:'A quote whose words light up while the narrator reads it.',g:{kind:'card',items:[
      T('\u201C',[960,250],220,{weight:'Black',colour:'green',at:0}),{type:'quote',text:'The space either side of you, and the space behind you. That is what a holding midfielder protects.',start:0.5,end:5,y:540,size:60,author:'Steven Gerrard'}]}},
    {id:'debate',group:'Cards',name:'Two opinions',desc:'Two quote blocks side by side (video 3 debate).',g:{kind:'card',items:[
      T('IS THIS A BAD THING?',[960,110],64,{weight:'Black',at:0.1}),
      T('\u201C',[520,340],260,{weight:'Black',colour:'orange',at:0.5}),{type:'banner',text:'THE QUALITY HAS DROPPED',pos:[520,470],box:[720,100],size:42,colour:'orange',at:0.9},T('PUNDIT ONE',[520,590],40,{weight:'Black',at:0.5}),T('Pundit',[520,640],28,{weight:'SemiBold',colour:'grey',at:0.5}),
      T('\u201C',[1400,340],260,{weight:'Black',colour:'green',at:2}),{type:'banner',text:'GOOD FOR THE LEAGUE',pos:[1400,470],box:[720,100],size:42,colour:'green',at:2.4},T('PUNDIT TWO',[1400,590],40,{weight:'Black',at:2}),T('Pundit',[1400,640],28,{weight:'SemiBold',colour:'grey',at:2})]}},
    {id:'names',group:'Cards',name:'People (names)',desc:'Players or managers as name boxes with club crest; they shrink to a row (no face photos).',g:{kind:'card',items:[
      {type:'header',club:'MCI',y:90,at:0.1},{type:'names',y:520,dot_y:300,shrink_at:4,persons:[
        {name:'Rodri',club:'MCI',at:0.6,label:'Left'},{name:'Bernardo Silva',club:'MCI',at:1.2,label:'Left'},{name:'John Stones',club:'MCI',at:1.8,label:'Left'}]},
      {type:'banner',text:'THE SPINE OF A TEAM THAT WON EVERYTHING',pos:[960,700],box:[1200,84],colour:'orange',at:4.6}]}},
    {id:'club',group:'Cards',name:'Club page',desc:'Crest and club name on top, last five results, key facts as tags.',g:{kind:'card',items:[
      {type:'header',club:'ARS',y:90,at:0.1},{type:'form',results:'DDDDW',pos:[960,420],size:120,at:0.7,label:'Last five league games (left = oldest)'},
      {type:'tags',y:760,tags:[{text:'5 draws in a row',colour:'orange',at:2},{text:'Fewer goals',colour:'grey',at:2.6},{text:'Still top',colour:'green',at:3.2}]}]}},
    {id:'results',group:'Cards',name:'Results',desc:'Match results as rows with both crests.',g:{kind:'card',items:[
      T('THE LAST THREE GAMES',[960,120],56,{weight:'Black',at:0.1}),{type:'results',y:330,row_height:150,results:[
        {home:'CRY',hs:2,as:1,away:'MUN',at:0.5},{home:'MUN',hs:0,as:0,away:'EVE',at:1.1},{home:'NEW',hs:3,as:1,away:'MUN',at:1.7,note:'Three goals through midfield'}]}]}},
    {id:'standings',group:'Cards',name:'League table',desc:'Table with crests, points and form; one club highlighted.',g:{kind:'card',items:[
      T('PREMIER LEAGUE AFTER 15 GAMES',[960,80],56,{weight:'Black',at:0.1}),{type:'standings',y:220,row_height:80,x:300,col_x:[0,1000,1110,1220,1330,1460,1600],header:['','P','W','D','L','GD','PTS'],at:0.3,
        rows:[{club:'ARS',cols:[15,10,4,1,'+13',34]},{club:'MCI',cols:[15,8,4,3,'+10',28]},{club:'BHA',cols:[15,8,3,4,'+17',27]},{club:'LIV',cols:[15,7,5,3,'+6',26]},{club:'BRE',cols:[15,6,7,2,'+15',25]}],
        highlight:[{club:'ARS',colour:'green',at:1.6}]}]}},
    {id:'calendar',group:'Cards',name:'Timeline of dates',desc:'Months on a line, spans and events popping in, a moving playhead.',g:{kind:'card',items:[
      T('A SUMMER WITHOUT A BREAK',[960,120],56,{weight:'Black',at:0.1}),{type:'calendar',start:'2026-06-01',end:'2026-12-15',x:[170,1720],y:560,at:0.3,
        spans:[{from:'2026-06-11',to:'2026-07-19',label:'WORLD CUP',colour:'green',at:0.8,dy:150},{from:'2026-07-19',to:'2026-08-22',label:'5 WEEKS',colour:'orange',at:1.8,dy:150}],
        events:[{date:'2026-07-19',label:'FINAL',sub:'19 July',colour:'green',at:1.2,length:230},{date:'2026-08-22',label:'SEASON STARTS',sub:'22 August',colour:'orange',at:2.4,length:120},{date:'2026-12-15',label:'NOW',sub:'tired legs',colour:'orange',at:3.2,length:170}],
        playhead:{from:'2026-08-22',to:'2026-12-15',at:3.2,dur:2.5}}]}},
    {id:'tags',group:'Cards',name:'List of reasons',desc:'Heading and reasons as boxes popping in, a conclusion banner.',g:{kind:'card',items:[
      T('FOUR REASONS',[960,200],80,{weight:'Black',at:0.1}),{type:'tags',y:520,size:40,tags:[{text:'Manager reset',colour:'green',at:0.6},{text:'Tired legs',colour:'green',at:1.2},{text:'Europe midweek',colour:'green',at:1.8},{text:'A stronger league',colour:'green',at:2.4}]},
      {type:'banner',text:'NOBODY CAN WIN TWO IN A ROW',pos:[960,800],box:[1000,84],colour:'orange',at:3.4}]}},
    {id:'picture',group:'Cards',name:'Picture',desc:'Any picture from your images folder in a box, with a caption.',g:{kind:'card',items:[
      T('HEADLINE ABOVE THE PICTURE',[960,110],52,{weight:'Black',at:0.1}),{type:'picture',file:'',pos:[960,560],box:[1200,676],at:0.3,caption:'Source: ...'}]}},
    {id:'verdict',group:'Cards',name:'Verdict',desc:'The conclusion: one big statement and what it means.',g:{kind:'card',items:[
      T('THE VERDICT',[960,220],60,{weight:'Black',colour:'green',at:0.1}),T('THE PROBLEM IS THE SPACE,',[960,440],90,{weight:'Black',at:0.6}),T('NOT THE PLAYER',[960,560],90,{weight:'Black',colour:'orange',at:1.4}),
      T('Fix the structure and the numbers follow',[960,720],40,{weight:'Medium',colour:'grey',at:2.4})]}},
    {id:'outro',group:'Cards',name:'Outro',desc:'Logo, question for the comments and the subscribe line.',g:{kind:'card',brand_tag:false,items:[
      {type:'logo',pos:[960,330],size:300,at:0},T('WHAT DO YOU THINK?',[960,620],80,{weight:'Black',at:0.5}),T('Tell me in the comments',[960,710],40,{weight:'Medium',colour:'grey',at:0.9}),
      {type:'banner',text:'SUBSCRIBE: SEE THE GAME BETWEEN THE LINES',pos:[960,860],box:[1200,84],colour:'green',at:1.6}]}},
    /* ---- tactics boards ---- */
    {id:'board-shape',group:'Boards',name:'Two shapes',desc:'Our 4-2-3-1 against their 4-4-2, ready to move players around.',g:{kind:'board',title:'Title of the board',subtitle:'One line that says what to look at.',
      players:[...formation('4-2-3-1','united','Mid block'),...formation('4-4-2','opponent','Mid block').map(p=>Object.assign(p,{at:+(p.at+0.8).toFixed(2)}))]}},
    {id:'board-gap',group:'Boards',name:'The gap',desc:'Two pivots slide, the far half-space opens, the free man runs into it (video 1).',g:{kind:'board',title:'Space either side',subtitle:'Both pivots slide to the ball. The far half-space is left empty.',
      zones:[{from:[26,43.15],to:[44,54.15],colour:'orange',label:'EMPTY',label_pos:'bottom',at:3}],lanes:[{at:3,to_x:60}],
      players:[{label:'GK',pos:[3,34]},{label:'LB',pos:[18,12]},{label:'LCB',pos:[18,26]},{label:'RCB',pos:[18,40]},{label:'RB',pos:[18,54]},
        {label:'Pivot 1',pos:[34,29],ring:1.6,ring_until:3,ghost:true,moves:[{at:2,to:[37,17],dur:1.2}]},{label:'Pivot 2',pos:[34,39],ring:1.6,ring_until:3,ghost:true,moves:[{at:2,to:[40,26],dur:1.2}]},
        {pos:[50,12]},{pos:[52,34]},{pos:[50,56]},{pos:[62,32]},
        {team:'opponent',pos:[55,22],at:0.8},{team:'opponent',pos:[46,7],at:0.9},{team:'opponent',pos:[70,44],at:1},{team:'opponent',label:'Free man',above:true,pos:[58,46],at:1.1,ring:4.2,ring_colour:'orange',moves:[{at:4,to:[37,48],dur:1.4}]}],
      arrows:[{type:'run',from:[34,29],to:[37,17],at:2,dur:1,colour:'united',opacity:0.7},{type:'run',from:[34,39],to:[40,26],at:2,dur:1,colour:'united',opacity:0.7},{type:'run',from:[58,46],to:[37,48],at:4,dur:1.4},{type:'pass',from:[55,22],to:[46,7],at:1.6,dur:0.5}],
      ball:[{pos:[55,22],at:0.8,moves:[{at:1.6,to:[46,7],dur:0.6}]}]}},
    {id:'board-move',group:'Boards',name:'One move',desc:'A pass (solid) and a run (dashed) with the ball following, a callout at the end.',g:{kind:'board',title:'How the goal was made',subtitle:'Solid line = pass, dashed line = run.',
      players:[...formation('4-4-2','united','Mid block').map(p=>Object.assign(p,{label:undefined})),{team:'opponent',pos:[62,30],at:0.9,label:'10'},{team:'opponent',pos:[58,52],at:1,ring:2.4,ring_colour:'orange',moves:[{at:2.2,to:[40,44],dur:1.2}]},{team:'opponent',pos:[74,20],at:1.1}],
      arrows:[{type:'pass',from:[62,30],to:[44,42],at:2.6,dur:0.6},{type:'run',from:[58,52],to:[40,44],at:2.2,dur:1.2}],
      ball:[{pos:[62,30],at:0.9,moves:[{at:2.6,to:[42,43],dur:0.7}]}],
      callouts:[{text:'NOBODY TRACKS HIM',pos:[70,60],point_to:[42,46],at:3.6}]}},
    {id:'board-press',group:'Boards',name:'Pressing trap',desc:'High press shape, a green zone where we win the ball, a note on the pitch.',g:{kind:'board',title:'The pressing trap',subtitle:'Show them inside, then close the door.',
      players:[...formation('4-4-2','united','High press'),...formation('4-3-3','opponent','Low block')],zones:[{from:[52,20],to:[68,48],colour:'green',label:'WIN IT HERE',at:2}],notes:[{text:'TRAP',pos:[60,56],at:3,colour:'green'}]}},
    {id:'split',group:'Boards',name:'Now vs the fix',desc:'Two boards side by side (video 2): the problem left, the fix right.',g:{kind:'split',title:'From 4-2-3-1 to 3-2-5',subtitle:'The same players, a different structure.',right_at:3,
      left:{kind:'board',players:formation('4-2-3-1','united','Mid block')},right:{kind:'board',players:formation('3-2-5 (attack)','united','Mid block')},
      captions:[{text:'NOW',pos:[484,900],colour:'orange',at:0.5},{text:'THE FIX',pos:[1436,900],colour:'green',at:3.2}]}},
    /* ---- screenshots ---- */
    {id:'shot',group:'Screenshots',name:'Screenshot with markings',desc:'Your screenshot with a slow zoom, a ring and label on a player, a run and a pass.',g:{kind:'shot',file:'',focus:[960,540],zoom:1.2,capture:'Drop a screenshot from the match on this slide.',notes:[
      {kind:'ring',pos:[900,600],label:'PLAYER',sub:'what he does wrong',colour:'orange',label_offset:[220,-120],at:0.8},{kind:'run',from:[1100,500],to:[800,640],at:1.8},{kind:'pass',from:[1300,420],to:[1000,560],at:2.6,colour:'text'}]}},
    /* ---- end ---- */
    {id:'endscreen',group:'End',name:'End screen (20 s)',desc:'Logo for the subscribe button and two video slots, inside YouTube\'s safe area.',hold:20,g:{kind:'endscreen',heading:'KEEP WATCHING',subscribe:'SUBSCRIBE FOR MORE TACTICS',tagline:'SEE THE GAME BETWEEN THE LINES',slot1_label:'WATCH NEXT',slot2_label:'MORE TACTICS'}},
  ];
  const byId=id=>GRAPHICS.find(g=>g.id===id);
  const copy=o=>JSON.parse(JSON.stringify(o));

  // new elements for the editor's "+" buttons
  const ADD={
    board:{
      player:()=>({team:'united',label:'',pos:[40,34],at:0.3}),
      opponent:()=>({team:'opponent',pos:[65,34],at:0.3}),
      pass:()=>({type:'pass',from:[40,30],to:[55,24],at:1,dur:0.6}),
      run:()=>({type:'run',from:[45,40],to:[60,46],at:1,dur:1}),
      zone:()=>({from:[40,24],to:[55,44],colour:'orange',label:'GAP',at:1}),
      ball:()=>({pos:[45,34],at:0.5}),
      note:()=>({text:'TOO LATE',pos:[52,58],at:1.5}),
      callout:()=>({text:'LOOK HERE',pos:[80,58],point_to:[52,34],at:1.5}),
      lanes:()=>({at:1,from_x:0,to_x:105}),
    },
    card:{
      text:()=>T('NEW TEXT',[960,540],60,{weight:'Black',at:0.3}),
      number:()=>({type:'number',value:10,pos:[960,500],size:220,colour:'orange',at:0.5,count:1.2}),
      banner:()=>({type:'banner',text:'A STATEMENT',pos:[960,860],box:[900,84],colour:'orange',at:1}),
      tiles:()=>({type:'tiles',y:540,tiles:[{value:1,label:'One',colour:'green',at:0.5},{value:2,label:'Two',colour:'green',at:1}]}),
      table:()=>copy(byId('table').g.items[1]),
      bars:()=>copy(byId('bars').g.items[1]),
      compare:()=>copy(byId('compare').g.items[1]),
      quote:()=>copy(byId('quote').g.items[1]),
      names:()=>({type:'names',y:540,persons:[{name:'Player one',club:'MUN',at:0.5},{name:'Player two',club:'MUN',at:1}]}),
      header:()=>({type:'header',club:'MUN',y:90,at:0.1}),
      badge:()=>({type:'badge',club:'MUN',pos:[960,480],size:120,name:true,at:0.5}),
      form:()=>({type:'form',results:'WDLWW',pos:[960,540],size:110,at:0.5}),
      tags:()=>copy(byId('tags').g.items[1]),
      results:()=>copy(byId('results').g.items[1]),
      standings:()=>copy(byId('standings').g.items[1]),
      calendar:()=>copy(byId('calendar').g.items[1]),
      picture:()=>({type:'picture',file:'',pos:[960,560],box:[1200,676],at:0.3}),
      box:()=>({type:'box',pos:[960,540],box:[700,300],colour:'green',at:0.3}),
      board:()=>({type:'board',pos:[960,560],width:1000,at:0.3,players:formation('4-4-2','united','Mid block')}),
      logo:()=>({type:'logo',pos:[960,300],size:260,at:0}),
    },
    shot:{
      ring:()=>({kind:'ring',pos:[960,600],label:'PLAYER',colour:'orange',label_offset:[200,-110],at:0.8}),
      run:()=>({kind:'run',from:[900,600],to:[700,700],at:1.5}),
      pass:()=>({kind:'pass',from:[1100,500],to:[900,600],at:1.5,colour:'text'}),
      label:()=>({kind:'label',pos:[960,300],label:'LABEL',colour:'orange',at:1}),
      zone:()=>({kind:'zone',from:[700,400],to:[1100,700],colour:'orange',at:1}),
    },
  };

  // slide line-ups for a new video: [title, type, what to show, what to say, graphic template]
  const VIDEOS={
    tactical:{name:'Tactical deep dive',desc:'Like videos 1 and 2: one problem, the players, the numbers, three boards, the fix.',slides:[
      ['Hook','hook','The moment or number that shows the problem.','Open with the surprise in one or two sentences. End on a question.','hook-number'],
      ['Title','title','Channel title card with the video title.','Say what we look at today, in one sentence.','title'],
      ['Context','data','Table or results: where the team is now.','The situation in numbers. One number per sentence.','results'],
      ['The players','data','The players involved, as name boxes with the crest.','Who plays the role we look at.','names'],
      ['The job','board','The shape and the role: what the player should do.','Explain the job in simple words. Solid line = pass, dashed = run.','board-shape'],
      ['The numbers','data','Same data for every player, side by side.','What the data says, and what it does not say.','compare'],
      ['Problem 1','board','The first gap on the board.','The first problem, step by step.','board-gap'],
      ['Proof','clip','A screenshot from a match with the player ringed.','Show it happening in a real game.','shot'],
      ['Problem 2','board','The second problem on the board.','The second problem.','board-move'],
      ['The fix','board','Now against the fix, side by side.','What the coach should change.','split'],
      ['Verdict','text','The conclusion in one big statement.','The answer to the question from the hook.','verdict'],
      ['Outro','text','Logo, question for the comments, subscribe.','Ask a question for the comments and invite them to subscribe.','outro'],
      ['End screen','endscreen','20 seconds, no narration.','','endscreen']]},
    story:{name:'Big-picture story',desc:'Like video 3: a league-wide question, the table, the clubs one by one, the reasons, a debate.',slides:[
      ['Hook','hook','The strange fact, big on screen.','The surprising fact and a question.','hook-number'],
      ['Title','title','Channel title card.','What we look at today.','title'],
      ['The table','data','League table, highlight the club that matters.','Where everyone stands, one number per sentence.','standings'],
      ['Club 1','data','Crest and name on top, last five results, key facts.','The first club and what happened.','club'],
      ['Club 2','data','Crest and name on top, the people who left or arrived.','The second club.','names'],
      ['Reasons','data','The list of reasons.','Name the reasons you will go through.','tags'],
      ['Reason 1','data','Chapter card with the key number.','The first reason with one strong number.','section'],
      ['Reason 2','data','Dates on a timeline.','The second reason, told along the dates.','calendar'],
      ['Reason 3','data','Stat tiles.','The third reason in numbers.','tiles'],
      ['The debate','text','Two opinions side by side.','What people say for and against.','debate'],
      ['Verdict','text','The conclusion.','Your answer.','verdict'],
      ['Outro','text','Logo, question, subscribe.','Question for the comments.','outro'],
      ['End screen','endscreen','20 seconds, no narration.','','endscreen']]},
    blank:{name:'Blank',desc:'Hook, title, outro and end screen only.',slides:[
      ['Hook','hook','','','hook-number'],['Title','title','','','title'],['Outro','text','','','outro'],['End screen','endscreen','','','endscreen']]},
  };
  return {GRAPHICS,FORMATIONS,LINES,formation,ADD,VIDEOS,byId,copy};
})();
