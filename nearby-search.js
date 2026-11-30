(function(){
"use strict";
var URL="https://nxplffvklkopwfjaqexo.supabase.co";
var KEY="sb_publishable_dsWU7vWNRN2Nzi5D8JzH3g_W9vNsafQ";
var client=null,market="all",searchDataCache=null,searchDataCacheAt=0,searchDataPromise=null,searchRunId=0,manualSearchTimer=null;
function el(id){return document.getElementById(id)}
function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
function money(n){return "R "+new Intl.NumberFormat("en-ZA",{maximumFractionDigits:2}).format(Number(n)||0)}
function pageMarket(){var requested=new URLSearchParams(location.search).get("market");if(requested==="motors"||requested==="property")return requested;if(document.body.classList.contains("motors-mode"))return "motors";if(document.body.classList.contains("property-mode"))return "property";if(location.pathname.endsWith("retail.html")||location.pathname.endsWith("seller-motors-houses.html"))return "retail";return "all"}
function styles(){if(el("novaNearbyStyles"))return;var s=document.createElement("style");s.id="novaNearbyStyles";s.textContent="#novaNearbyOpen{border:0;border-radius:9px;background:#f5b900;color:#10284b;padding:8px 10px;font-size:12px;font-weight:850;white-space:nowrap}#novaNearbyModal{position:fixed;inset:0;z-index:20000;background:#07152dcc;display:none;align-items:flex-end;justify-content:center}#novaNearbyModal.open{display:flex}.nova-nearby-panel{width:min(100%,760px);max-height:94vh;overflow:auto;background:#f5f7fb;border-radius:22px 22px 0 0;padding:17px;color:#172033}.nova-nearby-head{display:flex;align-items:center;justify-content:space-between;gap:10px}.nova-nearby-head h2{font-size:20px;color:#10284b;margin:0}.nova-nearby-close{border:0;background:#e8eef7;border-radius:50%;width:38px;height:38px;font-size:22px;color:#10284b}.nova-nearby-fields{display:grid;grid-template-columns:1fr 1fr;gap:9px;margin-top:14px}.nova-nearby-fields input,.nova-nearby-fields select{width:100%;min-width:0;padding:11px;border:1px solid #dce3ed;border-radius:10px;background:#fff}.nova-nearby-wide{grid-column:1/-1}.nova-nearby-actions{display:flex;gap:8px;margin-top:10px}.nova-nearby-actions button{flex:1;border:0;border-radius:10px;padding:12px;font-weight:850}#novaNearbySearch{background:#174ea6;color:#fff}#novaNearbyStatus{font-size:12px;color:#5d6b80;line-height:1.5;margin:10px 2px}.nova-nearby-results{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin-top:10px}.nova-nearby-card{min-width:0;background:#fff;border:1px solid #e3e8f0;border-radius:13px;overflow:hidden}.nova-nearby-card img{width:100%;height:150px;object-fit:contain;background:#fff;display:block}.nova-nearby-card-body{padding:10px}.nova-nearby-card h3{font-size:13px;line-height:1.35;margin:0 0 6px;color:#172033}.nova-nearby-price{font-size:17px;font-weight:900;color:#10284b}.nova-nearby-meta{font-size:11px;line-height:1.5;color:#657187;margin-top:5px}.nova-nearby-wa{display:block;text-align:center;background:#16834a;color:#fff;border-radius:8px;padding:9px;margin-top:9px;font-size:12px;font-weight:850}@media(max-width:420px){.nova-nearby-fields{grid-template-columns:1fr}.nova-nearby-wide{grid-column:auto}.nova-nearby-card img{height:125px}.nova-nearby-panel{padding:14px}}";document.head.appendChild(s)}
function modal(){if(el("novaNearbyModal"))return;var m=document.createElement("div");m.id="novaNearbyModal";m.innerHTML='<section class="nova-nearby-panel" role="dialog" aria-modal="true" aria-labelledby="novaNearbyTitle"><div class="nova-nearby-head"><h2 id="novaNearbyTitle">Search by Area</h2><button class="nova-nearby-close" id="novaNearbyClose" aria-label="Close">×</button></div><div class="nova-nearby-fields"><input id="novaNearbyQuery" class="nova-nearby-wide" type="search" placeholder="Search products, vehicles or properties"><select id="novaNearbyProvince" aria-label="Province"><option value="">All provinces</option><option value="Eastern Cape">Eastern Cape</option><option value="Free State">Free State</option><option value="Gauteng">Gauteng</option><option value="KwaZulu-Natal">KwaZulu-Natal</option><option value="Limpopo">Limpopo</option><option value="Mpumalanga">Mpumalanga</option><option value="North West">North West</option><option value="Northern Cape">Northern Cape</option><option value="Western Cape">Western Cape</option></select><input id="novaNearbyCity" type="search" placeholder="Town / city (optional)"><input id="novaNearbySuburb" class="nova-nearby-wide" type="search" placeholder="Suburb / area (required)"></div><div class="nova-nearby-actions"><button id="novaNearbySearch" type="button">Search listings</button></div><p id="novaNearbyStatus" aria-live="polite">Choose your suburb to find approved listings in that suburb. Town and province can narrow the results. No GPS or device location is used.</p><div id="novaNearbyResults" class="nova-nearby-results"></div></section>';m.addEventListener("click",function(e){if(e.target===m)close()});document.body.appendChild(m);el("novaNearbyClose").onclick=close;el("novaNearbySearch").onclick=search;el("novaNearbyQuery").onkeydown=el("novaNearbyCity").onkeydown=el("novaNearbySuburb").onkeydown=function(e){if(e.key==="Enter")search()};["novaNearbyProvince","novaNearbyCity","novaNearbySuburb"].forEach(function(id){el(id).addEventListener("change",function(){scheduleManualSearch(true)});el(id).addEventListener("input",function(){scheduleManualSearch(false)})})}
function close(){el("novaNearbyModal").classList.remove("open")}
function scheduleManualSearch(immediate){if(manualSearchTimer){clearTimeout(manualSearchTimer);manualSearchTimer=null}searchDataCache=null;searchDataCacheAt=0;if(immediate){search();return}manualSearchTimer=setTimeout(function(){manualSearchTimer=null;search()},450)}
function normalizePlace(value){return String(value==null?"":value).normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLocaleLowerCase("en-ZA").replace(/\s+/g," ").trim()}
function open(){market=pageMarket();el("novaNearbyModal").classList.add("open");el("novaNearbyStatus").textContent="Choose a suburb to search. Results must match that suburb exactly; the search will not expand to nearby towns or other suburbs."}
function which(c){c=String(c||"").toLowerCase();if(c==="auto"||c==="motors & vehicles")return "motors";if(c==="property for sale"||c==="property to rent")return "property";return "retail"}
function photo(p){var u=p.image_url||"";if(!u&&Array.isArray(p.images)){for(var i=0;i<p.images.length;i++){if(typeof p.images[i]==="string"){u=p.images[i];break}if(p.images[i]&&p.images[i].url){u=p.images[i].url;break}}}try{var x=new URL(u);return x.protocol==="http:"||x.protocol==="https:"?x.href:""}catch(e){return ""}}
async function fetchApprovedNearbyProducts(){
 var pageSize=500,rows=[];
 for(var from=0;;from+=pageSize){
  var result=await client.from("Products").select("id,name,description,price,category,image_url,images,seller_name,seller_id,status").eq("status","approved").order("created_at",{ascending:false}).range(from,from+pageSize-1);
  if(result.error)throw result.error;
  var page=result.data||[];rows=rows.concat(page);
  if(page.length<pageSize)break;
 }
 return {data:rows,error:null};
}
async function search(){
 var status=el("novaNearbyStatus"),box=el("novaNearbyResults"),q=normalizePlace(el("novaNearbyQuery").value),city=normalizePlace(el("novaNearbyCity").value),suburb=normalizePlace(el("novaNearbySuburb").value),province=normalizePlace(el("novaNearbyProvince").value),runId=++searchRunId,searchButton=el("novaNearbySearch");
 box.innerHTML="";
 if(!suburb){status.textContent="Enter a suburb or area first. Nearby search always requires a suburb and will not fall back to town or province results.";return}
 status.textContent="Searching approved listings in "+el("novaNearbySuburb").value.trim()+"…";if(searchButton)searchButton.textContent="Searching…";
 try{
  if(!window.supabase)throw new Error("Marketplace connection is unavailable.");client=client||window.supabase.createClient(URL,KEY);
  var data;
  if(searchDataCache&&Date.now()-searchDataCacheAt<30000)data=searchDataCache;
  else{
   if(!searchDataPromise){searchDataPromise=Promise.all([fetchApprovedNearbyProducts(),client.from("seller_public_locations").select("user_id,province,city,suburb,public_location_enabled,approval_status").eq("public_location_enabled",true).eq("approval_status","approved"),client.from("seller_stores").select("user_id,store_name,whatsapp_phone,status").eq("status","approved")]).then(function(res){if(res[0].error)throw res[0].error;if(res[1].error)throw res[1].error;if(res[2].error)throw res[2].error;return res}).finally(function(){searchDataPromise=null})}
   data=await searchDataPromise;searchDataCache=data;searchDataCacheAt=Date.now();
  }
  if(runId!==searchRunId)return;
  var locs=new Map((data[1].data||[]).map(function(x){return [String(x.user_id),x]})),stores=new Map((data[2].data||[]).map(function(x){return [String(x.user_id),x]}));
  var rows=(data[0].data||[]).filter(function(p){
   if(market!=="all"&&which(p.category)!==market)return false;var st=stores.get(String(p.seller_id));if(!st)return false;
   if(q&&!(String(p.name||"")+" "+String(p.category||"")+" "+String(p.description||"")+" "+String(st.store_name||p.seller_name||"")).toLowerCase().includes(q))return false;
   var l=locs.get(String(p.seller_id));if(!l||normalizePlace(l.suburb)!==suburb)return false;
   if(city&&normalizePlace(l.city)!==city)return false;if(province&&normalizePlace(l.province)!==province)return false;
   p._location=l;p._store=st;return true;
  });
  rows.sort(function(a,b){return String(a.name||"").localeCompare(String(b.name||""))});
  if(!rows.length){box.innerHTML='<div style="grid-column:1/-1;padding:18px;color:#667085;font-size:13px;background:#fff;border-radius:12px"><strong style="display:block;color:#10284b;margin-bottom:6px">No listings in this suburb</strong>No approved listings match the selected suburb'+(city?" and town/city":"")+(province?" and province":"")+'. Results are not expanded to other suburbs or the wider town. Try another suburb or check again when a seller in this suburb has an approved public location.</div>';status.textContent="No exact suburb matches. The search stayed within your selected suburb.";return}
  box.innerHTML=rows.map(function(p){
   var l=p._location,st=p._store,loc=[l&&l.suburb,l&&l.city,l&&l.province].filter(Boolean).join(", "),phone=String(st.whatsapp_phone||"").replace(/\D/g,"").replace(/^0/,"27"),wa=phone?"https://wa.me/"+phone+"?text="+encodeURIComponent("Hi, I saw your NOVAAI listing: "+(p.name||"your listing")):"",img=photo(p),html='<article class="nova-nearby-card">';
   html+=img?'<img src="'+esc(img)+'" alt="'+esc(p.name||"Listing")+'" loading="lazy">':'<div style="height:150px;display:grid;place-items:center;background:#f0f3f8;color:#8290a5;font-size:12px">Image unavailable</div>';
   html+='<div class="nova-nearby-card-body"><h3>'+esc(p.name||"Listing")+'</h3><div class="nova-nearby-price">'+money(p.price)+'</div><div class="nova-nearby-meta">Seller: '+esc(st.store_name||p.seller_name||"Approved seller")+'<br>Location: '+esc(loc)+'</div>'+(wa?'<a class="nova-nearby-wa" href="'+wa+'" target="_blank" rel="noopener">WhatsApp seller</a>':'<div class="nova-nearby-meta">WhatsApp contact not provided</div>')+'</div></article>';return html
  }).join("");
  status.textContent=rows.length+" approved "+(market==="all"?"marketplace":market)+" listing(s) found in "+el("novaNearbySuburb").value.trim()+". Only exact suburb matches are shown.";
 }catch(e){if(runId!==searchRunId)return;status.textContent="Search could not be completed: "+(e.message||"Please try again.")}finally{if(runId===searchRunId&&searchButton)searchButton.textContent="Search listings"}
}
function attach(){
 styles();modal();var old=el("homeUseLocation")||el("retailNearMe")||el("motorsNearMe");
 if(old){var fresh=old.cloneNode(true);old.replaceWith(fresh);fresh.disabled=false;fresh.textContent="📍 Nearby";fresh.setAttribute("aria-label","Nearby");fresh.addEventListener("click",function(e){e.preventDefault();open()})}
 else{var head=document.querySelector("header .head");if(head){var b=document.createElement("button");b.id="novaNearbyOpen";b.type="button";b.textContent="📍 Nearby";b.setAttribute("aria-label","Nearby");b.onclick=open;head.appendChild(b)}}
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",attach);else attach();
window.NOVAAIOpenNearbySearch=open;
})();