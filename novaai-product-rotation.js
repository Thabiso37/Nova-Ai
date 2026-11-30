(function(){
  "use strict";
  const STORAGE_KEY="novaai_product_rotation_v1";
  const memory={};
  function readHistory(scope){
    try{
      const all=JSON.parse(localStorage.getItem(STORAGE_KEY)||"{}");
      const ids=all&&Array.isArray(all[scope])?all[scope]:[];
      return new Set(ids.map(String));
    }catch(error){
      return new Set(Array.isArray(memory[scope])?memory[scope].map(String):[]);
    }
  }
  function writeHistory(scope,ids){
    const clean=ids.map(String);
    memory[scope]=clean;
    try{
      const all=JSON.parse(localStorage.getItem(STORAGE_KEY)||"{}");
      const next=all&&typeof all==="object"&&!Array.isArray(all)?all:{};
      next[scope]=clean;
      const keys=Object.keys(next);
      if(keys.length>40)keys.slice(0,keys.length-40).forEach(key=>delete next[key]);
      localStorage.setItem(STORAGE_KEY,JSON.stringify(next));
    }catch(error){}
  }
  function shuffle(rows){
    const result=rows.slice();
    for(let i=result.length-1;i>0;i--){
      const j=Math.floor(Math.random()*(i+1));
      [result[i],result[j]]=[result[j],result[i]];
    }
    return result;
  }
  function rotate(rows,scope,batchSize){
    const source=Array.isArray(rows)?rows.slice():[];
    if(source.length<2)return source;
    const key=String(scope||"marketplace");
    const size=Math.max(1,Math.floor(Number(batchSize)||7));
    const previous=readHistory(key);
    const fresh=shuffle(source.filter(item=>!previous.has(String(item&&item.id))));
    const recentlyShown=shuffle(source.filter(item=>previous.has(String(item&&item.id))));
    const ordered=fresh.concat(recentlyShown);
    writeHistory(key,ordered.slice(0,Math.min(size,ordered.length)).map(item=>item&&item.id));
    return ordered;
  }
  window.NOVAAIProductRotation=Object.freeze({rotate:rotate});
})();