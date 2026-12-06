/* NOVAAI MARKET client-side product image optimisation. Mirrors the MALLS upload flow. */
(function(){
 "use strict";
 async function optimizeNovaAIImage(file,options){
  if(!file||!file.type||!file.type.startsWith("image/"))throw new Error("Please choose a valid image.");
  const maxWidth=(options&&options.maxWidth)||1000,maxHeight=(options&&options.maxHeight)||1400,qualities=[0.90,0.86,0.82,0.78];let bitmap;
  try{
   if("createImageBitmap" in window)bitmap=await createImageBitmap(file,{imageOrientation:"from-image"});
   else bitmap=await new Promise((resolve,reject)=>{const img=new Image(),url=URL.createObjectURL(file);img.onload=()=>{URL.revokeObjectURL(url);resolve(img)};img.onerror=()=>{URL.revokeObjectURL(url);reject(new Error("This image could not be opened. Please choose another photo."))};img.src=url});
   const sw=bitmap.width,sh=bitmap.height;if(!sw||!sh)throw new Error("This image has no readable dimensions.");
   const scale=Math.min(1,maxWidth/sw,maxHeight/sh),w=Math.max(1,Math.round(sw*scale)),h=Math.max(1,Math.round(sh*scale));
   const canvas=document.createElement("canvas");canvas.width=w;canvas.height=h;const ctx=canvas.getContext("2d",{alpha:false});if(!ctx)throw new Error("Your browser could not prepare this image.");
   ctx.fillStyle="#ffffff";ctx.fillRect(0,0,w,h);ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality="high";ctx.drawImage(bitmap,0,0,w,h);
   let blob;for(const q of qualities){blob=await new Promise(resolve=>canvas.toBlob(resolve,"image/webp",q));if(!blob)throw new Error("Your browser could not convert this image.");if(blob.size<=450*1024||q===qualities[qualities.length-1])break;}
   return new File([blob],(file.name||"photo").replace(/\.[^.]+$/,"")+".webp",{type:"image/webp",lastModified:Date.now()});
  }finally{if(bitmap&&typeof bitmap.close==="function")bitmap.close()}
 }
 window.optimizeNovaAIImage=optimizeNovaAIImage;
})();