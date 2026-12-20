// One board per encounter. Keep it outside #app so route renders never reload
// the iframe. A staged board has no game state, input or enemy timer.
let stage;
export function discardBoard(){
  stage?.connect(null); // Release a pending start if saving failed before the iframe loaded.
  stage?.frame.remove();
  stage=undefined;
}
export function stageBoard(){
  if(stage && !stage.started)return stage;
  discardBoard();
  const frame=document.createElement('iframe');
  frame.title='回帰遊戯の戦闘';
  frame.className='expedition-duel';
  frame.inert=true;
  frame.src='./duel-dist/';
  let connect;
  const ready=new Promise(resolve=>{connect=resolve;});
  stage={frame,ready,connect,started:false};
  document.body.append(frame);
  return stage;
}
export function connectBoard(source,board){
  if(source===stage?.frame.contentWindow)stage.connect(board);
}
export async function startBoard(){
  const slot=stageBoard();
  slot.started=true;
  let timer;
  try{
    const timeout=new Promise((_,reject)=>{
      timer=setTimeout(()=>reject(Error('戦闘を開けませんでした。「続きから」で再開してください。')),20000);
    });
    const board=await Promise.race([slot.ready,timeout]);
    if(slot!==stage)return;
    await Promise.race([board.start(),timeout]);
    return (animated=false)=>{
      if(stage!==slot)return;
      slot.frame.inert=false;
      board.reveal(animated);
      slot.frame.focus({preventScroll:true});
    };
  }finally{clearTimeout(timer);}
}
