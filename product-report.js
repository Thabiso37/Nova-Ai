(function(){
 "use strict";
 const reasons=[["suspected_scam","Suspected scam or fraud"],["fake_or_misleading","Fake or misleading listing"],["incorrect_information","Incorrect information"],["prohibited_item","Prohibited or inappropriate item"],["duplicate_listing","Duplicate listing"],["other","Other concern"]];
 let active=null,busy=false;
 function ensureDialog(){
  if(document.getElementById("novaSharedReportDialog"))return;
  const d=document.createElement("div");d.id="novaSharedReportDialog";d.hidden=true;d.className="nova-report-dialog";
  d.innerHTML='<form class="nova-report-card" id="novaSharedReportForm"><button type="button" class="nova-report-close" id="novaSharedReportClose" aria-label="Close">×</button><h2>Report this listing</h2><p>Your report is private and can only be viewed by authorised NOVAAI MARKET administrators.</p><label for="novaSharedReportReason">Reason</label><select id="novaSharedReportReason" required><option value="">Choose a reason</option>'+reasons.map(r=>'<option value="'+r[0]+'">'+r[1]+'</option>').join("")+'</select><label for="novaSharedReportDetails">Additional details (optional)</label><textarea id="novaSharedReportDetails" maxlength="1000" rows="4"></textarea><p id="novaSharedReportStatus" role="status" aria-live="polite"></p><button class="btn primary" id="novaSharedReportSubmit" type="submit">Submit private report</button></form>';
  document.body.appendChild(d);
  d.addEventListener("click",e=>{if(e.target===d)d.hidden=true});
  d.querySelector("#novaSharedReportClose").addEventListener("click",()=>d.hidden=true);
  d.querySelector("form").addEventListener("submit",submit);
 }
 function open(id,market){active={id:String(id||""),market:String(market||"")};if(!/^\d{1,18}$/.test(active.id)||!["motors","property"].includes(active.market))return;ensureDialog();const d=document.getElementById("novaSharedReportDialog");d.querySelector("form").reset();d.querySelector("#novaSharedReportStatus").textContent="";d.hidden=false}
 async function submit(e){
  e.preventDefault();if(busy||!active)return;
  const sb=window.NOVAAI_SUPABASE_CLIENT;if(!sb){alert("The reporting service is unavailable. Please try again later.");return}
  const status=document.getElementById("novaSharedReportStatus"),button=document.getElementById("novaSharedReportSubmit"),reason=document.getElementById("novaSharedReportReason").value,details=document.getElementById("novaSharedReportDetails").value.trim();
  const last=Number(sessionStorage.getItem("novaProductReportLastAt")||0);if(Date.now()-last<30000){status.textContent="Please wait before submitting another report.";return}
  if(!reason){status.textContent="Choose a reason before submitting.";return}
  busy=true;button.disabled=true;status.textContent="Submitting your private report…";
  try{const {error}=await sb.from("product_reports").insert({product_id:active.id,marketplace:active.market,reason,details});if(error)throw error;sessionStorage.setItem("novaProductReportLastAt",String(Date.now()));status.textContent="Thank you. Your report has been sent privately to the NOVAAI MARKET admin team.";setTimeout(()=>document.getElementById("novaSharedReportDialog").hidden=true,1500)}
  catch(err){console.error("Report submission failed",err);status.textContent="Your report could not be submitted. Please try again later."}
  finally{busy=false;button.disabled=false}
 }
 document.addEventListener("click",e=>{const b=e.target.closest("[data-nova-report-listing]");if(!b)return;e.preventDefault();e.stopPropagation();open(b.dataset.novaReportListing,b.dataset.novaReportMarketplace)});
})();