(function(){
"use strict";
const labels={retail:"Retail",motors:"Motors",property:"Property"};
const icon={dashboard:"⌂",store:"▤",listings:"◇",analytics:"▥",enquiries:"✉",verification:"✓",location:"◎",access:"⬡",account:"⚙",orders:"▣",support:"☏"};
let active="dashboard",ready=false,approved=false,market=null,partsAllowed=false;
const $=id=>document.getElementById(id);
function addNav(parent,id,label,ico,disabled=false){const b=document.createElement("button");b.type="button";b.className="sp2080-nav";b.dataset.spview=id;b.dataset.icon=ico;b.textContent=label;if(disabled){b.disabled=true;const s=document.createElement("span");s.className="sp2080-future";s.textContent="Future";b.append(s)}parent.append(b);return b}
function makeTile(id,label,desc,ico,disabled=false){const b=document.createElement("button");b.type="button";b.className="sp2080-tile";b.dataset.spview=id;b.disabled=disabled;const i=document.createElement("span");i.className="sp2080-tileico";i.textContent=ico;const t=document.createElement("span");const strong=document.createElement("b");strong.textContent=label;const small=document.createElement("small");small.textContent=desc;t.append(strong,small);const arrow=document.createElement("span");arrow.className="sp-arrow";arrow.textContent=disabled?"Future":"›";b.append(i,t,arrow);return b}
function createShell(){
 if(ready)return;ready=true;document.body.classList.add("sp2080");
 const shell=document.createElement("div");shell.className="sp2080-shell";shell.id="sp2080Shell";shell.hidden=true;
 shell.innerHTML='<header class="sp2080-top"><div><div class="sp2080-brand">NOVA<span>AI</span></div><div class="sp2080-edition">Seller Portal · 2080 Edition</div></div><div class="sp2080-topright"><span class="sp2080-chip" id="sp2080MarketChip">SELLER CENTRE</span><span class="sp2080-avatar" id="sp2080Avatar">S</span></div></header><div class="sp2080-layout"><aside class="sp2080-side"><nav id="sp2080SideNav"></nav><div class="sp2080-trust">✦ NOVAAI TRUST SHIELD<small>Secure · Trusted · Local</small></div></aside><main class="sp2080-main"><section id="sp2080Dashboard" class="sp2080-view active"><div class="sp2080-welcome"><div><div class="sp2080-kicker">Your business command centre</div><h1>Welcome back, <span id="sp2080SellerName">Seller</span></h1><p>Manage your NOVAAI business from one secure workspace.</p><button class="btn" type="button" data-spview="store">Manage Your Store →</button></div><div class="sp2080-market"><small>Your approved marketplace</small><strong id="sp2080MarketName">Checking…</strong><em id="sp2080Approval">VERIFYING APPROVAL</em></div></div><div class="sp2080-sectionhead"><h2>Business tools</h2><small id="sp2080Caption">Approved seller workspace</small></div><div class="sp2080-tiles" id="sp2080Tiles"></div><div class="sp2080-content"><h3>My Store</h3><p id="sp2080StoreSummary">Your existing store information will appear here after it is verified.</p><button class="btn outline" type="button" data-spview="store">Open My Store →</button></div></section><section id="sp2080Store" class="sp2080-view"><div class="sp2080-content"><h2>My Store</h2><p>Existing store details and approved public location.</p><div id="sp2080StoreMount"></div></div></section><section id="sp2080Listings" class="sp2080-view"><div class="sp2080-content"><h2 id="sp2080ListingsTitle">My Listings</h2><p>Existing listing editor, moderation and order tools are retained below.</p><div id="sp2080ListingMount"></div></div></section><section id="sp2080Access" class="sp2080-view"><div class="sp2080-content"><h2>Marketplace Access</h2><div id="sp2080AccessMount"></div></div></section><section id="sp2080Analytics" class="sp2080-view"><div class="sp2080-content"><h2>Business Analytics</h2><p>Track how customers discover and engage with your store. Figures will appear only when verified tracking is connected.</p><div class="sp2080-metric-grid"><article class="sp2080-metric"><small>Store views</small><strong>—</strong><span>Tracking not connected</span></article><article class="sp2080-metric"><small>Product views</small><strong>—</strong><span>Tracking not connected</span></article><article class="sp2080-metric"><small>Likes</small><strong>—</strong><span>Existing store engagement</span></article><article class="sp2080-metric"><small>Followers</small><strong>—</strong><span>Existing store engagement</span></article><article class="sp2080-metric"><small>Product shares</small><strong>—</strong><span>Share tracking not connected</span></article><article class="sp2080-metric"><small>Buyer enquiries</small><strong>—</strong><span>Enquiry tracking not connected</span></article></div><div class="sp2080-content-inner"><h3>Product performance</h3><div class="sp2080-placeholder-row"><span>Most viewed products</span><b>Awaiting tracking</b></div><div class="sp2080-placeholder-row"><span>Most liked products</span><b>Awaiting tracking</b></div><div class="sp2080-placeholder-row"><span>Most shared products</span><b>Awaiting tracking</b></div></div><p class="sp2080-design-note">Design preview only · no figures are invented or collected by this screen.</p></div></section>
<section id="sp2080Enquiries" class="sp2080-view"><div class="sp2080-content"><h2>Customer Enquiries</h2><p>A future workspace for tracking genuine buyer enquiries about your products and store.</p><div class="sp2080-feature-banner"><span class="sp2080-feature-icon">✉</span><div><strong>Buyer enquiry centre</strong><small>Review interested buyers, enquiry details and follow-up status in one place.</small></div><span class="sp2080-status-pill">Planned</span></div><div class="sp2080-empty-panel"><strong>Enquiry inbox is not connected yet</strong><p>This is a design preview. Phone and WhatsApp button clicks will not be presented as confirmed conversations.</p></div></div></section>
<section id="sp2080Verification" class="sp2080-view"><div class="sp2080-content"><h2>Verified Seller</h2><p>Build buyer confidence through a separate seller verification review.</p><div class="sp2080-feature-banner"><span class="sp2080-feature-icon">✓</span><div><strong>Seller verification</strong><small>Submit eligible business details for administrator review when this workflow is available.</small></div><span class="sp2080-status-pill">Not submitted</span></div><div class="sp2080-empty-panel"><strong>Verification is separate from store approval</strong><p>An approved store will not automatically receive a Verified Seller badge. Verification criteria and secure review controls must be completed first.</p></div></div></section><section id="sp2080Notifications" class="sp2080-view"><div class="sp2080-content"><h2>Notifications</h2><div class="sp2080-authgate">No live notification source is connected to this integration preview.</div></div></section><section id="sp2080Account" class="sp2080-view"><div class="sp2080-content"><h2>Account &amp; Security</h2><div id="sp2080AccountMount"></div></div></section><section id="sp2080Advertising" class="sp2080-view"><div class="sp2080-content"><h2>Store Promotions</h2><p>Promote your approved store or products through NOVAAI advertising boards. Existing once-off payment and administrator approval rules remain in place.</p><div id="sp2080BannerMount"></div></div></section><section id="sp2080Support" class="sp2080-view"><div class="sp2080-content" style="padding:0;border-radius:0;overflow:hidden"><iframe id="sp2080SupportFrame" src="support.html" title="NOVAAI Support Centre" loading="lazy" referrerpolicy="strict-origin-when-cross-origin" style="display:block;width:100%;height:1200px;max-width:100%;border:0;border-radius:0;background:#fff"></iframe></div></section><section id="sp2080Gate" class="sp2080-view"><div class="sp2080-authgate"><h2 id="sp2080GateTitle">Seller account status</h2><p id="sp2080GateText">Sign in to continue.</p><button class="btn" type="button" id="sp2080OpenAuth">Open seller sign-in</button></div></section></main></div><nav class="sp2080-bottom" aria-label="Seller quick navigation" id="sp2080Bottom"></nav></div>';
 document.body.append(shell);
 const supportFrame=$("sp2080SupportFrame");
 supportFrame?.addEventListener("load",()=>{
  try{
   const doc=supportFrame.contentDocument;
   const height=Math.max(1050,doc?.documentElement?.scrollHeight||0,doc?.body?.scrollHeight||0);
   supportFrame.style.height=height+"px";
  }catch(error){/* Keep the responsive fallback height. */}
 });
 const side=$("sp2080SideNav");
 [["dashboard","Dashboard"],["store","My Store"],["listings","My Listings"],["advertising","Store Promotions"],["analytics","Business Analytics"],["enquiries","Customer Enquiries"],["verification","Verified Seller"],["reputation","Store Reputation"],["notifications","Notifications"],["account","Account & Security"],["support","Help & Support"]].forEach(([id,l])=>addNav(side,id,l,icon[id]||"✧",["reputation"].includes(id)));
 const bottom=$("sp2080Bottom");[["dashboard","Home"],["store","My Store"],["listings","Listings"],["account","Account"],["support","Support"]].forEach(([id,l])=>{const b=document.createElement("button");b.type="button";b.dataset.spview=id;b.innerHTML='<span>'+({dashboard:"⌂",store:"▤",listings:"◇",account:"⚙",support:"☏"}[id])+'</span><span>'+l+'</span>';bottom.append(b)});
 const picker=$("marketplacePicker");if(picker){picker.classList.add("sp2080-registration");shell.before(picker)}
 const workspace=$("sellerWorkspace");if(workspace){workspace.classList.add("hidden")}
 $("sp2080OpenAuth").addEventListener("click",()=>{
  navigate("account");
  const account=$("sellerAccountPanel");account?.classList.remove("hidden");account?.classList.add("seller-account-visible");
  const focusAuth=()=>{const form=$("authForm"),email=$("email");form?.scrollIntoView({behavior:"smooth",block:"center"});email?.focus({preventScroll:true})};
  if(typeof requestAnimationFrame==="function")requestAnimationFrame(focusAuth);else focusAuth();
 });
 shell.addEventListener("click",e=>{const b=e.target.closest("[data-spview]");if(b&&!b.disabled)navigate(b.dataset.spview)});
}
function mountExisting(){
 const location=$("sellerPublicLocationPanel"),access=$("marketplaceAccessStatus"),account=$("sellerAccountPanel"),inventory=$("sellerInventoryPanel");
 if(location)$("sp2080StoreMount").append(location);
 if(access)$("sp2080AccessMount").append(access);
 if(account)$("sp2080AccountMount").append(account);
 if(inventory)$("sp2080ListingMount").append(inventory);
 const advertising=$("sellerBannerAdvertisingPage");if(advertising){advertising.classList.remove("hidden");$("sp2080BannerMount").append(advertising);}
 const workspace=$("sellerWorkspace");if(workspace)workspace.classList.add("hidden");
}
function navigate(id){
 // The marketplace button can be tapped before DOMContentLoaded fires on slower phones.
 // Build and mount the shell synchronously so the picker is never hidden before its destination exists.
 createShell();
 mountExisting();
 if(!approved && !["dashboard","account","support","gate"].includes(id)){showGate("Marketplace approval is required before seller tools can be opened.");return}
 const shell=$("sp2080Shell");
 if(!shell){console.error("[NOVAAI Seller Portal] Seller workspace could not be created.");return}
 shell.hidden=false;
 active=id;
 document.querySelectorAll(".sp2080-view").forEach(x=>x.classList.remove("active"));
 const target=$("sp2080"+({dashboard:"Dashboard",store:"Store",listings:"Listings",access:"Access",analytics:"Analytics",enquiries:"Enquiries",verification:"Verification",notifications:"Notifications",account:"Account",support:"Support",advertising:"Advertising",gate:"Gate"}[id]||"Dashboard"));
 target?.classList.add("active");
 document.querySelectorAll("[data-spview]").forEach(x=>x.classList.toggle("active",x.dataset.spview===id));
 const inventory=$("sellerInventoryPanel"),heading=$("sellerInventoryHeading"),tabs=$("sellerInventoryTabs");
 const editor=$("sellerListingEditorPage"),moderation=$("sellerModerationPage"),orders=$("sellerOrdersPage");
 const location=$("sellerPublicLocationPanel"),access=$("marketplaceAccessStatus"),account=$("sellerAccountPanel"),advertising=$("sellerBannerAdvertisingPage");
 inventory?.classList.add("hidden");heading?.classList.add("hidden");tabs?.classList.add("hidden");
 editor?.classList.add("hidden");moderation?.classList.add("hidden");orders?.classList.add("hidden");
 location?.classList.add("hidden");access?.classList.add("hidden");account?.classList.add("hidden");account?.classList.remove("seller-account-visible");advertising?.classList.add("hidden");
 if(id==="store"){location?.classList.remove("hidden");if(typeof window.loadSellerPublicLocation==="function")window.loadSellerPublicLocation().catch(error=>console.error("[NOVAAI Seller Portal 2080 location refresh]",error));}
 if(id==="access")access?.classList.remove("hidden");
 if(id==="account"){account?.classList.remove("hidden");account?.classList.add("seller-account-visible");}
 if(id==="advertising")advertising?.classList.remove("hidden");
 if(id==="listings"){
  inventory?.classList.remove("hidden");heading?.classList.remove("hidden");tabs?.classList.remove("hidden");
  editor?.classList.remove("hidden");moderation?.classList.remove("hidden");orders?.classList.remove("hidden");
 }
}
function showGate(message){$("sp2080GateTitle").textContent="Application status";$("sp2080GateText").textContent=message||"Your marketplace application is awaiting administrator approval.";navigate("gate")}
function refresh(){
 createShell();mountExisting();
 const state=window.NOVAAISellerState?.()||{}; const u=state.user,store=state.storeData,perms=state.marketplacePermissions||[];
 if(!u){approved=false;if(active!=="account"&&active!=="support")$("sp2080Shell").hidden=true;return}
 market=store?.primary_marketplace;
 const allowed=!!market&&typeof window.hasMarketplaceAccess==="function"&&window.hasMarketplaceAccess(market);
 approved=allowed;
 $("sp2080Avatar").textContent=(u.email||"S").charAt(0).toUpperCase();
 $("sp2080MarketChip").textContent=market?labels[market]?.toUpperCase()||"SELLER CENTRE":"SELLER APPLICATION";
 $("sp2080SellerName").textContent=store?.store_name||u.user_metadata?.full_name||"Seller";
 $("sp2080StoreSummary").textContent=store?.store_name?store.store_name+" · Store status: "+String(store.status||"not available"):"Existing store information is unavailable.";
 if(!store){if(active!=="account"&&active!=="support")$("sp2080Shell").hidden=true;return}
 if(!allowed){showGate("Your "+(labels[market]||"marketplace")+" application is "+String(store.status||"pending")+". Seller tools remain unavailable until both store and marketplace permission are approved.");return}
 $("sp2080MarketName").textContent=labels[market]||"Approved marketplace";
 $("sp2080Approval").textContent="● STORE & MARKETPLACE APPROVED";
 $("sp2080Caption").textContent=(labels[market]||"Seller")+" seller workspace";
 buildTiles(market);
 $("sp2080ListingsTitle").textContent=({retail:"My Products",motors:"My Vehicles",property:"My Properties"})[market];
 navigate(active==="gate"?"dashboard":active);
}
function buildTiles(market){
 const title=({retail:"My Products",motors:"My Vehicles",property:"My Properties"})[market];
 const tiles=$("sp2080Tiles");tiles.replaceChildren();
 [[ "store","My Store","Store details and public location","▤"],["listings",title,"Manage existing marketplace listings","◇"],["analytics","Business Analytics","Views, likes, followers, shares and product performance","▥"],["enquiries","Customer Enquiries","A dedicated place to track interested buyers","✉"],["advertising","Store Promotions","Promote your store and products on NOVAAI","▣"],["verification","Verified Seller","Separate seller verification and review","✓"],["reputation","Store Reputation","Future feature · unavailable","✦"],["notifications","Notifications","No unverified alerts","♧"],["access","Marketplace Access","View your application status","⬡"],["account","Account & Security","Your existing NOVAAI account","⚙"],["support","Help & Support","Seller assistance","☏"]].forEach(t=>tiles.append(makeTile(t[0],t[1],t[2],t[3],t[0]==="reputation")));
}
window.NOVAAISeller2080={refresh,navigate};
document.addEventListener("DOMContentLoaded",()=>{createShell();mountExisting()});
})();