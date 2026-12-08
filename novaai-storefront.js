(function(){
"use strict";
const SUPABASE_URL="https://nxplffvklkopwfjaqexo.supabase.co";
const SUPABASE_KEY="sb_publishable_dsWU7vWNRN2Nzi5D8JzH3g_W9vNsafQ";
const client=()=>window.NOVAAI_SUPABASE_CLIENT||(window.supabase&&window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY));
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const money=v=>"R "+Number(v||0).toLocaleString("en-ZA",{minimumFractionDigits:2,maximumFractionDigits:2});
function productHref(p){const property=["Property For Sale","Property To Rent"].includes(p.category);return property?"./property-details.html?id="+encodeURIComponent(p.id):"./index.html?product="+encodeURIComponent(p.id);}
async function approvedStores(){
 const sb=client();if(!sb)return new Map();
 const {data,error}=await sb.from("seller_stores").select("user_id,store_slug,store_name").eq("status","approved");
 if(error)throw error;
 return new Map((data||[]).filter(x=>x.user_id&&x.store_slug).map(x=>[String(x.user_id),x]));
}
function addStoreLinks(root,stores){
 root.querySelectorAll("[data-store-owner-id]").forEach(card=>{
  if(card.querySelector(":scope [data-nova-view-store]"))return;
  const store=stores.get(String(card.dataset.storeOwnerId||""));if(!store)return;
  const link=document.createElement("a");link.href="./store-page.html?store="+encodeURIComponent(store.store_slug);
  link.className="nova-store-card-link";link.dataset.novaViewStore="";link.textContent="View Store";
  link.setAttribute("aria-label","View "+store.store_name+" store");
  const host=card.querySelector(".home-product-info,.retail-product-info,.prodbody,.vehicle-card-body,.property-card-info,.property-card-body")||card;
  host.append(link);
 });
}
async function enhanceCards(){
 const sb=client();if(!sb||document.documentElement.dataset.novaStoreLinks==="loading")return;
 if(!document.getElementById("novaStoreCardLinkStyles")){const style=document.createElement("style");style.id="novaStoreCardLinkStyles";style.textContent=".nova-store-card-link{display:inline-flex;align-items:center;justify-content:center;min-height:34px;padding:7px 11px;margin-top:9px;border:1px solid #c9d8ef;border-radius:8px;color:#174ea6;font-size:12px;font-weight:800;background:#f5f8ff;position:relative;z-index:2}.nova-store-card-link:focus-visible{outline:3px solid #f5b900;outline-offset:2px}";document.head.append(style);}
 document.documentElement.dataset.novaStoreLinks="loading";
 try{
  const stores=await approvedStores();addStoreLinks(document,stores);
  const observer=new MutationObserver(()=>addStoreLinks(document,stores));
  observer.observe(document.body,{childList:true,subtree:true});
  document.addEventListener("click",e=>{const a=e.target.closest("[data-nova-view-store]");if(a)e.stopPropagation();},true);
  document.addEventListener("keydown",e=>{const a=e.target.closest("[data-nova-view-store]");if(a&&(e.key==="Enter"||e.key===" ")){e.stopPropagation();}},true);
  document.documentElement.dataset.novaStoreLinks="ready";
 }catch(error){document.documentElement.dataset.novaStoreLinks="error";console.warn("[NOVAAI Storefront] Store links unavailable",error);}
}
function renderProduct(p){
 const images=Array.isArray(p.images)&&p.images.length?p.images:(p.image_url?[p.image_url]:[]);
 const card=document.createElement("article");card.className="nova-store-product";
 const link=document.createElement("a");link.href=productHref(p);link.className="nova-store-product-main";
 const img=document.createElement("img");img.loading="lazy";img.alt=p.name||"Product";if(images[0])img.src=images[0];
 const name=document.createElement("strong");name.textContent=p.name||"Product";
 const price=document.createElement("span");price.textContent=money(p.price);
 link.append(img,name,price);card.append(link);return card;
}
async function toggleEngagement(sb,table,storeId,userId,button,activeLabel,inactiveLabel){
 button.disabled=true;
 try{
  const {data:existing,error:readError}=await sb.from(table).select("store_user_id").eq("store_user_id",storeId).eq("customer_id",userId).maybeSingle();
  if(readError)throw readError;
  if(existing){const {error}=await sb.from(table).delete().eq("store_user_id",storeId).eq("customer_id",userId);if(error)throw error;}
  else {const {error}=await sb.from(table).insert({store_user_id:storeId,customer_id:userId});if(error)throw error;}
  const updated=await refreshEngagement(sb,storeId,userId),status=document.getElementById("storeEngagementStatus");if(status&&updated)status.textContent=existing?(table==="seller_store_likes"?"Like removed.":"You unfollowed this store."):(table==="seller_store_likes"?"You liked this store.":"You are now following this store.");
 }catch(error){button.title="This action is not available yet. Please try again later.";const status=document.getElementById("storeEngagementStatus");if(status)status.textContent="This action could not be completed. Please try again.";console.warn("[NOVAAI Store engagement]",error);}
 finally{button.disabled=false;}
}
async function refreshEngagement(sb,storeId,userId){
 const {data,error}=await sb.rpc("get_seller_store_engagement",{p_store_user_id:storeId});const row=Array.isArray(data)?data[0]:data,ok=!error&&!!row;
 const likeCount=document.getElementById("storeLikeCount"),followCount=document.getElementById("storeFollowerCount");if(likeCount)likeCount.textContent=ok?String(row.likes_count??0):"—";if(followCount)followCount.textContent=ok?String(row.followers_count??0):"—";
 const likeButton=document.getElementById("storeLikeButton"),followButton=document.getElementById("storeFollowButton");
 const heart='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 8.8c0 5.2-8.8 11-8.8 11S3.2 14 3.2 8.8A4.8 4.8 0 0 1 12 6.1a4.8 4.8 0 0 1 8.8 2.7Z"/></svg>',followIcon='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M19 8v7M15.5 11.5h7"/></svg>';
 if(likeButton){likeButton.innerHTML=heart+'<span>'+(row?.liked?"Liked":"Like Store")+'</span>';likeButton.classList.toggle("is-active",!!row?.liked);likeButton.setAttribute("aria-pressed",String(!!row?.liked));}
 if(followButton){followButton.innerHTML=followIcon+'<span>'+(row?.following?"Following":"Follow Store")+'</span>';followButton.classList.toggle("is-active",!!row?.following);followButton.setAttribute("aria-pressed",String(!!row?.following));}return ok;
}
async function loadStorePage(){
 const root=document.getElementById("novaStorePage");if(!root)return;
 const sb=client();if(!sb){if(!root.querySelector(".nova-store-identity"))root.textContent="Store service is unavailable.";return;}
 const slug=new URLSearchParams(location.search).get("store");
 if(!slug){root.textContent="This store link is invalid.";return;}
 const hadContent=!!root.querySelector(".nova-store-identity");
 root.setAttribute("aria-busy","true");
 if(!hadContent)root.innerHTML='<div class="nova-store-loading" role="status">Loading approved store…</div>';
 try{
  const result=await sb.from("seller_stores").select("user_id,store_name,store_slug,status,store_banner_url,store_background_color").eq("store_slug",slug).eq("status","approved").maybeSingle();
  if(result.error)throw result.error;
  const store=result.data;if(!store){root.textContent="This approved store is unavailable.";return;}
  const storeBackground=/^#[0-9a-f]{6}$/i.test(store.store_background_color||"")?store.store_background_color:"#ffffff";
  const rgb=storeBackground.match(/[0-9a-f]{2}/gi).map(value=>parseInt(value,16)/255);
  const luminance=rgb.map(value=>value<=0.04045?value/12.92:Math.pow((value+0.055)/1.055,2.4)).reduce((sum,value,index)=>sum+value*[0.2126,0.7152,0.0722][index],0);
  const storeTextColor=luminance<0.42?"#ffffff":"#172033";
  const storeMutedColor=luminance<0.42?"#e5eaf2":"#526174";
  document.documentElement.style.setProperty("background-color",storeBackground,"important");
  document.documentElement.style.setProperty("background-image","none","important");
  document.body.style.setProperty("background-color",storeBackground,"important");
  document.body.style.setProperty("background-image","none","important");
  document.body.style.setProperty("min-height","100vh","important");
  const storeMain=document.querySelector("main");
  if(storeMain){
   storeMain.style.setProperty("background-color",storeBackground,"important");
   storeMain.style.setProperty("background-image","none","important");
   storeMain.style.setProperty("min-height","calc(100vh - 58px)","important");
  }
  root.style.setProperty("--nova-store-background",storeBackground);
  root.style.setProperty("--nova-store-text",storeTextColor);
  root.style.setProperty("--nova-store-muted",storeMutedColor);
  root.style.setProperty("background-color",storeBackground,"important");
  root.style.setProperty("background-image","none","important");
  root.style.setProperty("min-height","calc(100vh - 58px)","important");
  let backgroundStyle=document.getElementById("novaStoreBackgroundStyles");
  if(!backgroundStyle){
   backgroundStyle=document.createElement("style");
   backgroundStyle.id="novaStoreBackgroundStyles";
   backgroundStyle.textContent="#novaStorePage{background-color:var(--nova-store-background)!important}#novaStorePage .nova-store-identity,#novaStorePage .nova-store-products{background-color:var(--nova-store-background)!important}#novaStorePage .nova-store-products-heading{padding:8px 10px;border-radius:8px;background-color:var(--nova-store-background)!important}#novaStorePage .nova-store-identity h1,#novaStorePage .nova-store-location,#novaStorePage .nova-store-products-heading{color:var(--nova-store-text)!important}#novaStorePage .nova-store-location{color:var(--nova-store-muted)!important}#novaStorePage .nova-store-signin-hint,#novaStorePage .nova-store-contact,#novaStorePage .nova-store-public-whatsapp{color:var(--nova-store-text)!important}#novaStorePage .nova-store-public-whatsapp svg{stroke:currentColor!important}";
   document.head.append(backgroundStyle);
  }
  const authPromise=sb.auth.getUser().catch(error=>({data:{user:null},error}));
  const nextView=document.createDocumentFragment();
  const banner=document.createElement("div");banner.className="nova-store-banner";
  if(store.store_banner_url){const image=document.createElement("img");image.src=store.store_banner_url;image.alt=store.store_name+" banner";image.loading="eager";image.decoding="async";banner.append(image);}
  const identity=document.createElement("section");identity.className="nova-store-identity";
  const info=document.createElement("div");const titleRow=document.createElement("div");titleRow.className="nova-store-title-row";const title=document.createElement("h1");title.textContent=store.store_name;titleRow.append(title);const shareButton=document.createElement("button");shareButton.type="button";shareButton.className="nova-store-share";shareButton.setAttribute("aria-label","Share this storefront");shareButton.title="Share this storefront";shareButton.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.7 10.7 6.6-4.4M8.7 13.3l6.6 4.4"/></svg>';shareButton.addEventListener("click",async()=>{const url=new URL("./store-page.html?store="+encodeURIComponent(store.store_slug),location.href).href;const shareData={title:store.store_name||"NOVAAI MARKET Store",text:"Discover this storefront on NOVAAI MARKET.",url};try{if(navigator.share){await navigator.share(shareData);return;}if(navigator.clipboard&&window.isSecureContext){await navigator.clipboard.writeText(url);shareButton.title="Storefront link copied";return;}const field=document.createElement("textarea");field.value=url;field.setAttribute("readonly","");field.style.position="fixed";field.style.opacity="0";document.body.append(field);field.select();const copied=document.execCommand("copy");field.remove();shareButton.title=copied?"Storefront link copied":"Unable to copy storefront link";}catch(error){if(error?.name!=="AbortError")shareButton.title="Unable to share. Please try again.";}});titleRow.append(shareButton);info.append(titleRow);
  const contact=document.createElement("p");contact.className="nova-store-contact";contact.hidden=true;
  info.append(contact);
  const locationLine=document.createElement("p");locationLine.className="nova-store-location";locationLine.style.visibility="hidden";locationLine.setAttribute("aria-live","polite");info.append(locationLine);
  const counts=document.createElement("div");counts.className="nova-store-counts";counts.innerHTML='<span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 8.8c0 5.2-8.8 11-8.8 11S3.2 14 3.2 8.8A4.8 4.8 0 0 1 12 6.1a4.8 4.8 0 0 1 8.8 2.7Z"/></svg><b id="storeLikeCount">—</b> likes</span><span><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M19 8v7M15.5 11.5h7"/></svg><b id="storeFollowerCount">—</b> followers</span>';info.append(counts);
  const actions=document.createElement("div");actions.className="nova-store-actions";
  const like=document.createElement("button");like.id="storeLikeButton";like.type="button";like.disabled=true;like.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 8.8c0 5.2-8.8 11-8.8 11S3.2 14 3.2 8.8A4.8 4.8 0 0 1 12 6.1a4.8 4.8 0 0 1 8.8 2.7Z"/></svg><span>Like Store</span>';
  const follow=document.createElement("button");follow.id="storeFollowButton";follow.type="button";follow.disabled=true;follow.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M19 8v7M15.5 11.5h7"/></svg><span>Follow Store</span>';
  actions.append(like,follow);const engagementStatus=document.createElement("p");engagementStatus.id="storeEngagementStatus";engagementStatus.className="nova-store-engagement-status";engagementStatus.setAttribute("aria-live","polite");info.append(actions,engagementStatus);identity.append(info);nextView.append(banner,identity);
  const productHeading=document.createElement("h2");productHeading.className="nova-store-products-heading";productHeading.textContent="Products from this Store";nextView.append(productHeading);
  const productGrid=document.createElement("div");productGrid.className="nova-store-products";productGrid.id="novaStoreProducts";productGrid.setAttribute("aria-live","polite");productGrid.innerHTML='<div class="nova-store-loading" role="status">Loading this store’s products…</div>';nextView.append(productGrid);
  if(!hadContent)root.replaceChildren(nextView);
  const locationTask=(async()=>{const locationResult=await sb.from("seller_public_locations").select("province,city,suburb").eq("user_id",store.user_id).eq("public_location_enabled",true).eq("approval_status","approved").maybeSingle();if(locationResult.error)throw locationResult.error;if(locationResult.data){const parts=[locationResult.data.suburb,locationResult.data.city,locationResult.data.province].filter(Boolean);if(parts.length){locationLine.textContent="⌖ "+parts.join(", ");locationLine.style.visibility="visible";}}})();
  const productsTask=(async()=>{const {data:products,error:productsError}=await sb.from("Products").select("id,name,description,price,category,image_url,images,seller_id,status").eq("seller_id",store.user_id).eq("status","approved").order("created_at",{ascending:false});if(productsError)throw productsError;productGrid.replaceChildren();(products||[]).forEach(p=>productGrid.append(renderProduct(p)));if((products||[]).length){const contactLink=document.createElement("a");contactLink.className="nova-store-public-whatsapp";contactLink.href="https://nxplffvklkopwfjaqexo.supabase.co/functions/v1/property-contact-action?listing_id="+encodeURIComponent(String(products[0].id))+"&action=whatsapp";contactLink.target="_blank";contactLink.rel="noopener noreferrer";contactLink.setAttribute("aria-label","Contact this store on WhatsApp");contactLink.title="Contact this store on WhatsApp";contactLink.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 11.7a8.5 8.5 0 0 1-12.6 7.4L3 20l1.2-4.2a8.5 8.5 0 1 1 16.3-4.1Z"/><path d="M8.4 7.8c.3-.5.6-.5.9-.5h.5l1.1 2.4-.8.9c.7 1.3 1.7 2.2 3 2.8l.8-.9 2.4 1.1v.5c0 .4-.2.8-.6 1-1 .5-2.5.1-4.2-.8-1.7-.9-3.3-2.5-4-4.1-.5-1.2-.2-2 .9-2.4Z"/></svg>';contact.replaceChildren(document.createTextNode("WhatsApp "),contactLink);contact.hidden=false;}else{const empty=document.createElement("p");empty.className="nova-store-empty";empty.textContent="This store has no public products available right now.";productGrid.append(empty);contact.textContent="WhatsApp contact is unavailable because this store has no approved listings.";contact.hidden=false;}})();
  const [authResult]=await Promise.all([authPromise,locationTask.catch(error=>console.warn("[NOVAAI Store location] Location unavailable",error)),productsTask.catch(error=>{console.error("[NOVAAI Store products]",error);productGrid.innerHTML='<p class="nova-store-empty" role="status">Store information is available, but its products could not be loaded. Please try again.</p>';})]);
  if(hadContent)root.replaceChildren(nextView);
  const user=authResult?.data?.user||null;
  const engagementReady=await refreshEngagement(sb,store.user_id,user?.id);
  const signedIn=!!user,ownStore=signedIn&&user.id===store.user_id,canEngage=signedIn&&!ownStore&&engagementReady;
  [like,follow].forEach(button=>{button.disabled=!canEngage;button.title=!signedIn?"Sign in to interact with this store.":ownStore?"You cannot like or follow your own store.":!engagementReady?"Store engagement setup is awaiting approval.":"";});
  if(!canEngage){const hint=document.createElement("p");hint.className="nova-store-signin-hint";hint.textContent=!signedIn?"Sign in to like or follow this store.":ownStore?"You cannot like or follow your own store.":"Store likes and follows will become available after the database setup is approved.";actions.after(hint);}
  if(signedIn){like.addEventListener("click",()=>toggleEngagement(sb,"seller_store_likes",store.user_id,user.id,like,"Liked","Like Store"));follow.addEventListener("click",()=>toggleEngagement(sb,"seller_store_follows",store.user_id,user.id,follow,"Following","Follow Store"));}
 }catch(error){console.error("[NOVAAI Store Page]",error);if(!root.querySelector(".nova-store-identity"))root.textContent="The Store Page could not be loaded. Please try again later.";else{const notice=document.createElement("p");notice.className="nova-store-empty";notice.setAttribute("role","status");notice.textContent="Some store information could not be refreshed. Please try again.";root.prepend(notice);}}
 finally{root.removeAttribute("aria-busy");}
}
document.addEventListener("DOMContentLoaded",()=>{enhanceCards();loadStorePage();});
})();