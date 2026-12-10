/* NOVAAI Advertisement Placement Registry
 * Version 1 placement contract and live approved-campaign renderer.
 * Advertising boards remain empty until a live approved campaign is supplied.
 */
(function(){
  'use strict';
  const placements = [
    {slot_id:'home_hero',board_number:1,label:"Home – Main advertising board",page:'home',element_id:"novaHeroCarousel",format:'carousel',max_creatives:5,rotation_seconds:5},
    {slot_id:'shop_tv',board_number:2,label:"Shop – Main carousel",page:'shop',element_id:"shopTvAds",format:'carousel',max_creatives:5,rotation_seconds:5},
    {slot_id:'cart_banner',board_number:3,label:"Enquiry List – paid store-name board (text only)",page:'cart',element_id:"cartAdBoard",format:'carousel',max_creatives:5,rotation_seconds:5},
    {slot_id:'wishlist_banner',board_number:4,label:"Wishlist (heart) advertising board",page:'wishlist',element_id:"wishlistAdSlot",format:'carousel',max_creatives:5,rotation_seconds:5},
    {slot_id:'motors_banner',board_number:5,label:"Motors – Main advertising board",page:'motors',element_id:"motorsWelcomeAd",format:'carousel',max_creatives:5,rotation_seconds:5},
    {slot_id:'property_banner',board_number:6,label:"Property – Main advertising board",page:'property',element_id:"propertyAdSlot",format:'carousel',max_creatives:5,rotation_seconds:5},
    {slot_id:'shop_footer',board_number:7,label:"Shop – Bottom advertising board",page:'shop',element_id:"shopFooterAd",format:'carousel',max_creatives:5,rotation_seconds:5},
    {slot_id:'motors_footer',board_number:8,label:"Motors – Bottom advertising board",page:'motors',element_id:"motorsFooterAd",format:'carousel',max_creatives:5,rotation_seconds:5},
    {slot_id:'property_footer',board_number:9,label:"Property – Bottom advertising board",page:'property',element_id:"propertyFooterAd",format:'carousel',max_creatives:5,rotation_seconds:5},
    {slot_id:'wishlist_footer',board_number:10,label:"Wishlist – Bottom advertising board",page:'wishlist',element_id:"wishlistFooterAd",format:'carousel',max_creatives:5,rotation_seconds:5}
  ].map(item=>Object.freeze({...item,status:'ready_for_admin_management'}));
  const requiredCampaignFields=['campaign_id','slot_id','title','description','creative_type','creative_url','destination_url','status','starts_at','ends_at','priority','duration_seconds'];
  const api={
    version:1,
    placements:Object.freeze(placements),
    requiredCampaignFields:Object.freeze(requiredCampaignFields),
    getPlacements(){return placements.map(item=>({...item}));},
    getPlacement(slotId){const item=placements.find(p=>p.slot_id===String(slotId));return item?{...item}:null;},
    announceCampaigns(campaigns){
      const safe=Array.isArray(campaigns)?campaigns.filter(c=>c&&placements.some(p=>p.slot_id===c.slot_id)).map(c=>({...c})):[];
      window.dispatchEvent(new CustomEvent('novaai:ads:campaigns-ready',{detail:{version:1,campaigns:safe}}));
      return safe.length;
    }
  };


  // Admin campaign feed: management can publish approved campaign rows through NOVAAI_ADS.announceCampaigns(rows).
  // Empty placements remain visually blank; only live approved campaigns render creative content.
  const managedTimers=Object.create(null);
  let campaignBoundaryTimer=null;
  function scheduleCampaignBoundary(rows){
    if(campaignBoundaryTimer)clearTimeout(campaignBoundaryTimer);
    const now=Date.now();
    const boundaries=(Array.isArray(rows)?rows:[]).flatMap(c=>[c&&c.starts_at,c&&c.ends_at])
      .map(value=>Date.parse(value)).filter(value=>Number.isFinite(value)&&value>now);
    if(!boundaries.length)return;
    const nextBoundary=Math.min(...boundaries);
    campaignBoundaryTimer=window.setTimeout(()=>{
      campaignBoundaryTimer=null;
      loadManagedCampaigns();
    },Math.min(2147483000,Math.max(0,nextBoundary-now+25)));
  }
  function safeHttpsUrl(value){
    try{const u=new URL(String(value||''),location.href);return u.protocol==='https:'?u.href:null;}catch(e){return null;}
  }
  const knownDemoCampaignCodes=new Set(["NOVA-70F75B8696","NOVA-2E67B9950D","NOVA-MOTORS-01","NOVA-E8262B3A0F","NOVA-08A1F95038","NOVA-268BBD0FF9","NOVA-F8DE3CFF62","NOVA-A2571691D1","NOVA-FB8C10789A","NOVA-PROPERTY-01","NOVA-MOTORS-02","NOVA-SHOP-03","NOVA-SHOP-02","NOVA-PROPERTY-02","NOVA-PROPERTY-03","NOVA-MOTORS-03"]);
  function isDemoCampaign(campaign){
    const code=String(campaign&&(campaign.campaign_code||campaign.campaign_id)||'').trim().toUpperCase();
    const creative=String(campaign&&campaign.creative_url||'').toLowerCase();
    return knownDemoCampaignCodes.has(code)||creative.includes('images.unsplash.com')||creative.includes('source.unsplash.com');
  }
  function campaignIsActive(c){
    if(!c||c.status!=='active')return false;
    const now=Date.now();
    if(c.starts_at){
      const start=Date.parse(c.starts_at);
      if(!Number.isFinite(start)||now<start)return false;
    }
    if(c.ends_at){
      const end=Date.parse(c.ends_at);
      if(!Number.isFinite(end)||now>=end)return false;
    }
    return true;
  }
  function adSlotIsActuallyVisible(slot){
    if(!slot||document.visibilityState==='hidden'||slot.closest('[hidden]'))return false;
    const style=window.getComputedStyle(slot);
    if(style.display==='none'||style.visibility==='hidden'||Number(style.opacity)===0)return false;
    const rect=slot.getBoundingClientRect();
    if(rect.width<=0||rect.height<=0)return false;
    const visibleWidth=Math.max(0,Math.min(rect.right,window.innerWidth)-Math.max(rect.left,0));
    const visibleHeight=Math.max(0,Math.min(rect.bottom,window.innerHeight)-Math.max(rect.top,0));
    return (visibleWidth*visibleHeight)/(rect.width*rect.height)>=0.5;
  }
  function recordDisplayedImpression(slot,campaignCode){
    if(!slot||!campaignCode)return;
    if(!slot.__novaAdImpressions)slot.__novaAdImpressions=new Set();
    const check=()=>{
      const observerConfirmed=!('IntersectionObserver' in window)||slot.__novaAdIntersectionVisible===true;
      if(slot.dataset.novaCampaignCode!==campaignCode||slot.__novaAdImpressions.has(campaignCode)||!observerConfirmed||!adSlotIsActuallyVisible(slot))return;
      slot.__novaAdImpressions.add(campaignCode);
      recordAdEvent(campaignCode,'impression');
    };
    if(!slot.__novaAdVisibilityObserver&&'IntersectionObserver' in window){
      slot.__novaAdIntersectionVisible=false;
      slot.__novaAdVisibilityObserver=new IntersectionObserver(entries=>{
        entries.forEach(entry=>{
          slot.__novaAdIntersectionVisible=Boolean(entry.isIntersecting&&entry.intersectionRatio>=0.5);
        });
        if(slot.__novaAdIntersectionVisible){
          const current=slot.dataset.novaCampaignCode;
          if(current)recordDisplayedImpression(slot,current);
        }
      },{threshold:[0.5]});
      slot.__novaAdVisibilityObserver.observe(slot);
    }
    if(!slot.__novaAdVisibilityRefreshBound){
      slot.__novaAdVisibilityRefreshBound='1';
      document.addEventListener('visibilitychange',()=>{if(!document.hidden){const current=slot.dataset.novaCampaignCode;if(current)recordDisplayedImpression(slot,current);}});
    }
    if(typeof requestAnimationFrame==='function')requestAnimationFrame(check);else window.setTimeout(check,0);
  }
  window.__novaAdsRefreshImpressions=function(){
    document.querySelectorAll('[data-nova-ad-slot][data-nova-campaign-code]').forEach(slot=>{
      const current=slot.dataset.novaCampaignCode;
      if(current)recordDisplayedImpression(slot,current);
    });
  };
  function bindCampaignClick(target,id){
    if(!target||target.dataset.novaAdClickBound==='1')return;
    target.dataset.novaAdClickBound='1';
    target.addEventListener('click',event=>{
      const code=target.dataset.novaAdClickCampaign;
      const destination=target.dataset.novaAdDestination;
      if(!code||!destination)return;
      recordAdEvent(code,'click');
      if(id==='motors_banner'){
        event.preventDefault();
        event.stopImmediatePropagation();
        window.location.assign(destination);
      }
    },id==='motors_banner');
  }
  function recordAdEvent(campaignCode,eventType){
    if(!campaignCode||!['impression','click'].includes(eventType))return;
    if(!window.crypto||typeof window.crypto.randomUUID!=='function')return;
    fetch('https://nxplffvklkopwfjaqexo.supabase.co/functions/v1/record-novaai-ad-event',{
      method:'POST',
      headers:{'apikey':'sb_publishable_dsWU7vWNRN2Nzi5D8JzH3g_W9vNsafQ','Content-Type':'application/json'},
      body:JSON.stringify({event_id:window.crypto.randomUUID(),campaign_code:campaignCode,event_type:eventType}),
      keepalive:true
    }).catch(()=>{});
  }
  function setCampaignMedia(imageNode,slot,campaign,id,mediaUrl){
    const isVideo=campaign.creative_type==='video';
    let host=imageNode||slot;
    if(imageNode&&imageNode.tagName==='IMG')host=imageNode.parentElement||slot;
    if(!host)return;

    if(!host.__novaAdMediaFallback)host.__novaAdMediaFallback={
      style:host.getAttribute('style'),
      ariaHidden:host.getAttribute('aria-hidden'),
      hadClass:host.classList.contains('nova-ad-media-host')
    };

    host.classList.add('nova-ad-media-host');
    const hostCss=getComputedStyle(host);
    if(hostCss.position==='static')host.style.position='relative';
    if(hostCss.overflowX==='visible'&&hostCss.overflowY==='visible')host.style.overflow='hidden';
    if(host.hasAttribute('aria-hidden'))host.setAttribute('aria-hidden','false');
    if(imageNode&&imageNode.tagName==='IMG')imageNode.style.display='none';

    const oldMedia=Array.from(host.querySelectorAll(
      ':scope > img[data-nova-ad-image],:scope > video[data-nova-ad-video],:scope > img[data-nova-ad-backdrop]'
    ));

    const media=document.createElement(isVideo?'video':'img');

    if(isVideo){
      media.setAttribute('data-nova-ad-video','1');
      media.muted=true;
      media.defaultMuted=true;
      media.autoplay=true;
      media.loop=true;
      media.playsInline=true;
      media.preload='auto';
      media.setAttribute('autoplay','');
      media.setAttribute('muted','');
      media.setAttribute('loop','');
      media.setAttribute('playsinline','');
      media.setAttribute('aria-label',String(campaign.title||'NOVAAI video advertisement').slice(0,120));
      media.addEventListener('error',()=>{
        media.controls=true;
        media.style.pointerEvents='auto';
      });
    }else{
      media.setAttribute('data-nova-ad-image','1');
      media.alt=String(campaign.title||'NOVAAI featured advertisement').slice(0,120);
      media.decoding='async';
      media.loading='eager';
    }

    media.style.cssText='position:absolute;inset:0;width:100%;height:100%;max-width:100%;max-height:100%;object-fit:contain;object-position:center center;display:block;z-index:1;opacity:0;transition:opacity 450ms ease;pointer-events:none';

    // Fill unused banner space with a soft, enlarged copy while keeping the full product visible.
    if(!isVideo){
      const backdrop=document.createElement('img');
      backdrop.setAttribute('data-nova-ad-backdrop','1');
      backdrop.alt='';
      backdrop.setAttribute('aria-hidden','true');
      backdrop.decoding='async';
      backdrop.loading='eager';
      backdrop.src=mediaUrl;
      backdrop.style.cssText='position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:center center;filter:blur(14px);transform:scale(1.12);opacity:'+(id==='motors_banner'?1:.58)+';display:block;z-index:0;pointer-events:none';
      host.insertBefore(backdrop,host.firstChild);
    }

    if(id==='motors_banner'){
      media.style.left='0';
      media.style.right='auto';
      media.style.width='100%';
    }else if(id==='cart_banner'){
      media.style.left='0';
      media.style.width='75%';
    }else if(['shop_footer','motors_footer','property_footer','wishlist_banner','wishlist_footer'].includes(id)&&host.classList.contains('nova-footer-ad-image')){
      host.style.position='absolute';
      host.style.left='25%';
      host.style.right='0';
      host.style.top='0';
      host.style.bottom='0';
      host.style.width='75%';
      host.style.zIndex='0';
      host.style.opacity='1';
    }

    media.src=mediaUrl;
    host.insertBefore(media,host.firstChild);

    requestAnimationFrame(()=>{
      media.style.opacity='1';
      oldMedia.forEach(old=>{
        old.style.transition='opacity 450ms ease';
        old.style.opacity='0';
      });
    });

    setTimeout(()=>{
      oldMedia.forEach(old=>{
        if(old.tagName==='VIDEO')old.pause();
        old.remove();
      });
      media.style.zIndex='1';
    },500);

    if(isVideo){
      const playAttempt=media.play();
      if(playAttempt&&typeof playAttempt.catch==='function'){
        playAttempt.catch(()=>{
          media.controls=true;
          media.style.pointerEvents='auto';
        });
      }
    }

    host.dataset.novaManagedImage='1';
  }
  function captureAdFallback(slot,id){
    if(slot.__novaAdFallback)return;
    let selectors;
    if(id==='home_hero')selectors=['.nova-hero-slide .nova-hero-copy h1','.nova-hero-slide .nova-hero-copy p','.nova-hero-slide .nova-hero-copy a','.nova-hero-slide .nova-hero-art'];
    else if(id==='shop_tv')selectors=['.shop-tv-slide .shop-tv-copy h2','.shop-tv-slide .shop-tv-copy p','.shop-tv-slide .shop-tv-copy a','.shop-tv-slide .shop-tv-art'];
    else if(id==='cart_banner')selectors=['strong','span',null,null];
    else if(id==='motors_banner')selectors=['.motors-hero-copy h1','.motors-hero-copy p','.motors-explore',null];
    else if(id==='property_banner')selectors=['.property-promo-copy h2','.property-promo-copy p','.property-promo-link','.property-promo-photo img'];
    else selectors=['.nova-footer-ad-copy strong','.nova-footer-ad-copy small','.nova-footer-ad-copy a','.nova-footer-ad-image'];
    const nodes=selectors.map(selector=>selector?slot.querySelector(selector):null);
    const outerSizing=Object.fromEntries(['width','height','min-height','max-height','box-sizing'].map(name=>[name,{value:slot.style.getPropertyValue(name),priority:slot.style.getPropertyPriority(name)}]));
    slot.__novaAdFallback={outerSizing,slotBackgroundImage:slot.style.backgroundImage,slotHref:slot.getAttribute('href'),slotTarget:slot.getAttribute('target'),slotRel:slot.getAttribute('rel'),nodes:nodes.map(node=>node?{
      element:node,text:node.textContent,href:node.getAttribute('href'),target:node.getAttribute('target'),rel:node.getAttribute('rel'),
      backgroundImage:node.style.backgroundImage,src:node.tagName==='IMG'?node.getAttribute('src'):null,display:node.style.display,order:node.style.order,ariaLabel:node.getAttribute('aria-label')
    }:null)};
  }
  function restoreAdFallback(slot,id){
    const saved=slot.__novaAdFallback;if(!saved)return;
    let selectors;
    if(id==='home_hero')selectors=['.nova-hero-slide .nova-hero-copy h1','.nova-hero-slide .nova-hero-copy p','.nova-hero-slide .nova-hero-copy a','.nova-hero-slide .nova-hero-art'];
    else if(id==='shop_tv')selectors=['.shop-tv-slide .shop-tv-copy h2','.shop-tv-slide .shop-tv-copy p','.shop-tv-slide .shop-tv-copy a','.shop-tv-slide .shop-tv-art'];
    else if(id==='cart_banner')selectors=['strong','span',null,null];
    else if(id==='motors_banner')selectors=['.motors-hero-copy h1','.motors-hero-copy p','.motors-explore',null];
    else if(id==='property_banner')selectors=['.property-promo-copy h2','.property-promo-copy p','.property-promo-link','.property-promo-photo img'];
    else selectors=['.nova-footer-ad-copy strong','.nova-footer-ad-copy small','.nova-footer-ad-copy a','.nova-footer-ad-image'];
    slot.style.backgroundImage=saved.slotBackgroundImage||'';
    if(saved.outerSizing){
      Object.entries(saved.outerSizing).forEach(([name,value])=>{
        if(value&&value.value)slot.style.setProperty(name,value.value,value.priority||'');
        else slot.style.removeProperty(name);
      });
    }
    if(id==='home_hero'){
      slot.querySelectorAll('.nova-hero-art').forEach(art=>delete art.dataset.novaManagedImage);
    }
    slot.removeAttribute('data-nova-ad-click-campaign');slot.removeAttribute('data-nova-ad-destination');
    if(id==='cart_banner'){
      if(saved.slotHref===null)slot.removeAttribute('href');else if(saved.slotHref!==undefined)slot.setAttribute('href',saved.slotHref);
      if(saved.slotTarget===null)slot.removeAttribute('target');else if(saved.slotTarget!==undefined)slot.setAttribute('target',saved.slotTarget);
      if(saved.slotRel===null)slot.removeAttribute('rel');else if(saved.slotRel!==undefined)slot.setAttribute('rel',saved.slotRel);
    }
    selectors.forEach((selector,index)=>{
      const value=saved.nodes[index];const node=value&&value.element&&slot.contains(value.element)?value.element:(selector?slot.querySelector(selector):null);if(!node||!value)return;
      node.removeAttribute('data-nova-ad-click-campaign');node.removeAttribute('data-nova-ad-destination');node.removeAttribute('data-nova-ad-destination-link');
      node.textContent=value.text;
      if(value.ariaLabel===null)node.removeAttribute('aria-label');else if(value.ariaLabel!==undefined)node.setAttribute('aria-label',value.ariaLabel);
      if(value.href===null)node.removeAttribute('href');else if(value.href!==undefined)node.setAttribute('href',value.href);
      if(value.target===null)node.removeAttribute('target');else if(value.target!==undefined)node.setAttribute('target',value.target);
      if(value.rel===null)node.removeAttribute('rel');else if(value.rel!==undefined)node.setAttribute('rel',value.rel);
      node.style.backgroundImage=value.backgroundImage||'';
      if(node.tagName==='IMG'&&value.src)node.setAttribute('src',value.src);
      node.style.display=value.display||'';
      node.style.order=value.order||'';
    });
    slot.querySelectorAll('img[data-nova-ad-image],video[data-nova-ad-video]').forEach(media=>{if(media.tagName==='VIDEO')media.pause();media.remove();});
    slot.querySelectorAll('.nova-ad-media-host').forEach(host=>{const savedHost=host.__novaAdMediaFallback;if(savedHost){if(savedHost.style===null)host.removeAttribute('style');else host.setAttribute('style',savedHost.style);if(savedHost.ariaHidden===null)host.removeAttribute('aria-hidden');else host.setAttribute('aria-hidden',savedHost.ariaHidden);delete host.dataset.novaManagedImage;if(!savedHost.hadClass)host.classList.remove('nova-ad-media-host');delete host.__novaAdMediaFallback;}});
    delete slot.dataset.novaCampaignCode;
    delete slot.dataset.productName;
    delete slot.dataset.productDescription;
    delete slot.dataset.productUrl;
    delete slot.dataset.campaignCode;
    slot.removeAttribute('data-nova-managed-campaign');
    slot.removeAttribute('data-nova-managed-layout');
    slot.removeAttribute('data-nova-original-width');
    slot.removeAttribute('data-nova-original-height');
    delete slot.__novaOriginalBoardSize;
  }
  function preloadCampaignCreative(campaign){
    return new Promise(resolve=>{
      const url=safeHttpsUrl(campaign.creative_url);
      if(!url){resolve(false);return;}
      let finished=false;
      let timer;
      const media=campaign.creative_type==='video'
        ? document.createElement('video')
        : new Image();

      const finish=ok=>{
        if(finished)return;
        finished=true;
        clearTimeout(timer);
        media.onload=null;
        media.onerror=null;
        media.onloadeddata=null;
        media.onerror=null;
        resolve(ok);
      };

      timer=setTimeout(()=>finish(false),8000);

      if(campaign.creative_type==='video'){
        media.muted=true;
        media.preload='auto';
        media.onloadeddata=()=>finish(true);
        media.onerror=()=>finish(false);
        media.src=url;
        media.load();
      }else{
        media.decoding='async';
        media.onload=()=>finish(true);
        media.onerror=()=>finish(false);
        media.src=url;
      }
    });
  }

  let lastManagedCampaignRows=[];
  function applyManagedCampaigns(rows,onlySlot){
    if(!onlySlot){
      lastManagedCampaignRows=Array.isArray(rows)?rows:[];
      scheduleCampaignBoundary(lastManagedCampaignRows);
    }
    const managedSlots=["home_hero","shop_tv","wishlist_banner","wishlist_footer","motors_banner","property_banner","shop_footer","motors_footer","property_footer"].filter(id=>!onlySlot||id===onlySlot);
    managedSlots.forEach(id=>{
      if(id!=='property_banner'&&managedTimers[id]){clearTimeout(managedTimers[id]);delete managedTimers[id];}
      const slot=document.querySelector('[data-nova-ad-slot="'+id+'"]')||document.getElementById(({home_hero:"novaHeroCarousel",shop_tv:"shopTvAds",cart_banner:"cartAdBoard",wishlist_banner:"wishlistAdSlot",wishlist_footer:"wishlistFooterAd",motors_banner:"motorsWelcomeAd",property_banner:"propertyAdSlot",shop_footer:"shopFooterAd",motors_footer:"motorsFooterAd",property_footer:"propertyFooterAd"})[id]);
      if(!slot)return;
      const campaigns=(Array.isArray(rows)?rows:[])
        .filter(c=>c&&c.slot_id===id&&!isDemoCampaign(c)&&campaignIsActive(c)&&safeHttpsUrl(c.creative_url)&&safeHttpsUrl(c.destination_url))
        .sort((a,b)=>(Number(b.priority)||0)-(Number(a.priority)||0)).slice(0,5);
      const campaignSignature=id==='property_banner'?JSON.stringify(campaigns.map(c=>[
        c.campaign_id,c.title,c.description,c.creative_type,c.creative_url,
        c.destination_url,c.status,c.starts_at,c.ends_at,c.priority,
        c.duration_seconds,c.cta_text,c.campaign_code,c.location,c.price
      ])):'';
      if(id==='property_banner'&&slot.dataset.novaAdCampaignSignature===campaignSignature&&slot.getAttribute('data-nova-ad-status')==='management_campaign_active')return;
      if(id==='property_banner'&&managedTimers[id]){clearTimeout(managedTimers[id]);delete managedTimers[id];}
      const renderToken=(slot.__novaAdRenderToken||0)+1;
      slot.__novaAdRenderToken=renderToken;
      captureAdFallback(slot,id);
      if(!campaigns.length){
        if(id==='property_banner'){
          delete slot.dataset.novaAdCampaignSignature;
          document.documentElement.classList.remove('nova-property-ad-pending');
        }
        restoreAdFallback(slot,id);
        slot.classList.add('nova-ad-empty');
        slot.setAttribute('data-nova-ad-status','awaiting_management_campaign');
        return;
      }
      slot.classList.remove('nova-ad-empty');
      // Defer hidden boards (Cart, Wishlist, Motors/Property footers) until their
      // containing view is shown, so the original natural dimensions can be measured.
      const visibleRect=slot.getBoundingClientRect();
      if(visibleRect.width<=0||visibleRect.height<=0){
        if(!slot.__novaDeferredCampaignObserver&&typeof ResizeObserver!=='undefined'){
          const observer=new ResizeObserver(()=>{
            const rect=slot.getBoundingClientRect();
            if(rect.width>0&&rect.height>0){
              observer.disconnect();delete slot.__novaDeferredCampaignObserver;
              applyManagedCampaigns(rows,id);
            }
          });
          slot.__novaDeferredCampaignObserver=observer;
          observer.observe(slot);
        }
        return;
      }
      // Shop footer shares the top Shop board's responsive viewport-sized frame; never freeze an older measured height.
      let originalBoardSize=id==='shop_footer'?null:(slot.__novaOriginalBoardSize||null);
      // Start each page load with the campaign after the one most recently shown
      // in this board, so refreshing does not keep returning to the same first ad.
      const rotationStorageKey='novaai_ad_last_campaign_'+id;
      let index=0;
      try{
        const previousCampaign=localStorage.getItem(rotationStorageKey);
        if(previousCampaign&&campaigns.length>1){
          const previousIndex=campaigns.findIndex(c=>String(c.campaign_id||c.campaign_code||'')===previousCampaign);
          if(previousIndex>=0)index=(previousIndex+1)%campaigns.length;
        }
      }catch(error){}
      const show=async()=>{
        // Wishlist's original node is removed by main's renderer before managed
        // campaigns can replace its copy. Preserve that static board baseline.
        if((id==='wishlist_banner'||id==='wishlist_footer')&&!originalBoardSize){
          const baselineRect=slot.getBoundingClientRect();
          if(baselineRect.width>0&&baselineRect.height>0){
            originalBoardSize={width:baselineRect.width,height:baselineRect.height};
            slot.__novaOriginalBoardSize=originalBoardSize;
            slot.dataset.novaOriginalWidth=String(baselineRect.width);
            slot.dataset.novaOriginalHeight=String(baselineRect.height);
          }
        }
        const c=campaigns[index];
        if(!campaignIsActive(c)){loadManagedCampaigns();return;}
        const creativeReady=await preloadCampaignCreative(c);
        if(slot.__novaAdRenderToken!==renderToken)return;
        if(!campaignIsActive(c)){loadManagedCampaigns();return;}
        if(!creativeReady){
          if(id==='property_banner')document.documentElement.classList.remove('nova-property-ad-pending');
          slot.classList.add('nova-ad-empty');
          slot.setAttribute('data-nova-ad-status','creative_unavailable');
          index=(index+1)%campaigns.length;
          if(campaigns.length>1&&!document.hidden){
            const retryDelay=Math.max(2,Math.min(60,Number(c.duration_seconds)||5))*1000;
            managedTimers[id]=setTimeout(show,retryDelay);
          }
          return;
        }
        slot.classList.remove('nova-ad-empty');
        const title=String(c.title||'Featured offer').slice(0,100);
        const description=String(c.description||'Discover this featured offer.').slice(0,180);
        const locationText=String(c.location||'').trim();
        const numericPrice=c.price===null||c.price===undefined||c.price===''?NaN:Number(c.price);
        const priceText=Number.isFinite(numericPrice)?new Intl.NumberFormat('en-ZA',{style:'currency',currency:'ZAR'}).format(numericPrice):'';
        const boardDetails=[locationText,priceText].filter(Boolean).join(' · ');
        const campaignCode=String(c.campaign_id||c.campaign_code||'').trim().toUpperCase();
        let destinationHost='';
        try{destinationHost=new URL(String(c.destination_url||'')).hostname.toLowerCase();}catch(e){}
        const isNovaAiDestination=destinationHost==='thabiso37.github.io'||destinationHost==='novaaimarket.com'||destinationHost.endsWith('.novaaimarket.com');
        const isOutsideAdvertiser=campaignCode.startsWith('NOVA-PF-')&&!isNovaAiDestination;
        const outsideAdvertiserText=priceText||String(c.description||'').trim().slice(0,180);
        const displayDetails=isOutsideAdvertiser?outsideAdvertiserText:boardDetails;
        const href=safeHttpsUrl(c.destination_url);
        const imageUrl=safeHttpsUrl(c.creative_url);
        let titleNode=null,descNode=null,linkNode=null,imageNode=null;
        if(id==='home_hero'){
          const slide=slot.querySelector('.nova-hero-slide');
          // Activate the exact slide receiving the managed creative before marking it managed.
          slot.querySelectorAll('.nova-hero-slide').forEach((el,k)=>{
            el.classList.toggle('active',k===0);
            el.setAttribute('aria-hidden',String(k!==0));
          });
          slot.querySelectorAll('[data-hero-slide]').forEach((dot,k)=>dot.classList.toggle('active',k===0));
          titleNode=slide?.querySelector('.nova-hero-copy h1');descNode=slide?.querySelector('.nova-hero-copy p');linkNode=slide?.querySelector('.nova-hero-copy a');imageNode=slide?.querySelector('.nova-hero-art');
        }else if(id==='shop_tv'){
          const slide=slot.querySelector('.shop-tv-slide');
          titleNode=slide?.querySelector('.shop-tv-copy h2');descNode=slide?.querySelector('.shop-tv-copy p');linkNode=slide?.querySelector('.shop-tv-copy a');imageNode=slide?.querySelector('.shop-tv-art');
          if(slide){slot.querySelectorAll('.shop-tv-slide').forEach((el,k)=>{el.classList.toggle('is-active',k===0);el.setAttribute('aria-hidden',String(k!==0));});}
        }else if(id==='cart_banner'){
          titleNode=slot.querySelector('strong');descNode=slot.querySelector('span');linkNode=slot;imageNode=slot;
        }else if(id==='motors_banner'){
          titleNode=slot.querySelector('.motors-hero-copy h1');descNode=slot.querySelector('.motors-hero-copy p');linkNode=slot.querySelector('.motors-explore');imageNode=slot;
        }else if(id==='property_banner'){
          titleNode=slot.querySelector('.property-promo-copy h2');descNode=slot.querySelector('.property-promo-copy p');linkNode=slot.querySelector('.property-promo-link');imageNode=slot.querySelector('.property-promo-photo img');
        }else{
          titleNode=slot.querySelector('.nova-footer-ad-copy strong');descNode=slot.querySelector('.nova-footer-ad-copy small');linkNode=slot.querySelector('.nova-footer-ad-copy a');imageNode=slot.querySelector('.nova-footer-ad-image');
        }
        const isFooterSlot=['shop_footer','motors_footer','property_footer','wishlist_footer'].includes(id);
        if(isFooterSlot){
          if(titleNode){titleNode.textContent='';titleNode.style.display='none';}
          if(descNode){descNode.textContent=displayDetails;descNode.style.display=displayDetails?'':'none';descNode.style.order='2';}
          if(linkNode)linkNode.style.order='1';
        }else{
          if(titleNode)titleNode.textContent=displayDetails;
          if(descNode)descNode.textContent='';
        }
        if(linkNode){
          if(isFooterSlot){
            // Footer boards show the campaign artwork and message only: no CTA label or yellow button.
            linkNode.textContent='';
            linkNode.setAttribute('aria-hidden','true');
            linkNode.removeAttribute('data-nova-ad-destination-link');
          }else if(id!=='cart_banner'){
            linkNode.textContent=String(c.cta_text||'Explore offer →').slice(0,36);
            linkNode.removeAttribute('data-nova-ad-destination-link');
            linkNode.removeAttribute('aria-label');
          }
          if(linkNode.tagName==='A'){linkNode.href=href;linkNode.target='_blank';linkNode.rel='noopener noreferrer sponsored';}
          linkNode.dataset.novaAdClickCampaign=c.campaign_id||'';
          linkNode.dataset.novaAdDestination=href;
          bindCampaignClick(linkNode,id);
        }
        const captureOriginalSize=()=>{
          if(id==='shop_footer'||originalBoardSize)return;
          const naturalRect=slot.getBoundingClientRect();
          if(naturalRect.width>0&&naturalRect.height>0){
            originalBoardSize={width:naturalRect.width,height:naturalRect.height};
            slot.__novaOriginalBoardSize=originalBoardSize;
            slot.dataset.novaOriginalWidth=String(naturalRect.width);
            slot.dataset.novaOriginalHeight=String(naturalRect.height);
          }
        };
        // Preserve the original media -> managed state -> measurement order for
        // normally rendered boards. Wishlist is measured from its static node
        // before media because main removes that node before campaign rendering.
        if(id==='wishlist_banner'||id==='wishlist_footer'){
          slot.dataset.novaManagedCampaign=c.campaign_id||'managed-campaign';
          captureOriginalSize();
          if(imageNode)setCampaignMedia(imageNode,slot,c,id,imageUrl);
        }else{
          if(imageNode)setCampaignMedia(imageNode,slot,c,id,imageUrl);
          slot.dataset.novaManagedCampaign=c.campaign_id||'managed-campaign';
          captureOriginalSize();
        }
        if(id==='property_banner'){
          slot.dataset.novaAdCampaignSignature=campaignSignature;
          document.documentElement.classList.remove('nova-property-ad-pending');
        }
        slot.dataset.novaManagedLayout='1';
        if(originalBoardSize&&id!=='shop_footer'){
          slot.style.setProperty('box-sizing','border-box','important');
          slot.style.setProperty('width',originalBoardSize.width+'px','important');
          slot.style.setProperty('height',originalBoardSize.height+'px','important');
          slot.style.setProperty('min-height',originalBoardSize.height+'px','important');
          slot.style.setProperty('max-height',originalBoardSize.height+'px','important');
        }
        slot.dataset.novaCampaignCode=c.campaign_id||'';
        try{
          localStorage.setItem(rotationStorageKey,String(c.campaign_id||c.campaign_code||''));
        }catch(error){}
        updateAdShareButton(slot,c,id);
        recordDisplayedImpression(slot,c.campaign_id);
        slot.setAttribute('data-nova-ad-status','management_campaign_active');
        slot.setAttribute('aria-label','Featured advertisement: '+title);
        const delay=Math.max(2,Math.min(60,Number(c.duration_seconds)||5))*1000;
        index=(index+1)%campaigns.length;
        if(campaigns.length>1&&!document.hidden)managedTimers[id]=setTimeout(show,delay);
      };
      show();
    });
  }
  function observeDynamicWishlistBoards(){
    if(!document.body||window.__novaWishlistAdObserver)return;
    const observer=new MutationObserver(mutations=>{
      const addedSlots=new Set();
      mutations.forEach(mutation=>mutation.addedNodes.forEach(node=>{
        if(node.nodeType!==1)return;
        if(node.matches&&node.matches('[data-nova-ad-slot="wishlist_banner"],[data-nova-ad-slot="wishlist_footer"]')){
          addedSlots.add(node.getAttribute('data-nova-ad-slot'));
        }
        if(node.querySelectorAll){
          node.querySelectorAll('[data-nova-ad-slot="wishlist_banner"],[data-nova-ad-slot="wishlist_footer"]').forEach(slot=>addedSlots.add(slot.getAttribute('data-nova-ad-slot')));
        }
      }));
      addedSlots.forEach(id=>applyManagedCampaigns(lastManagedCampaignRows,id));
    });
    observer.observe(document.body,{childList:true,subtree:true});
    window.__novaWishlistAdObserver=observer;
  }

  window.addEventListener('novaai:ads:campaigns-ready',event=>{
    const detail=event&&event.detail;
    if(detail&&detail.version===1)applyManagedCampaigns(detail.campaigns);
  });
  api.setCampaigns=rows=>api.announceCampaigns(rows);
  api.clearManagedCampaigns=()=>api.announceCampaigns([]);

  let managedCampaignLoadSequence=0;
  let hasSuccessfulCampaignFeed=false;
  async function loadManagedCampaigns(){
    const apiUrl='https://nxplffvklkopwfjaqexo.supabase.co/rest/v1/rpc/get_live_novaai_ad_campaigns';
    const publishableKey='sb_publishable_dsWU7vWNRN2Nzi5D8JzH3g_W9vNsafQ';
    const requestId=++managedCampaignLoadSequence;
    const controller=typeof AbortController==='function'?new AbortController():null;
    let requestTimeoutId;
    const requestDeadline=Date.now()+12000;
    const requestTimeout=new Promise((resolve,reject)=>{
      requestTimeoutId=window.setTimeout(()=>{
        if(controller)controller.abort();
        reject(new Error('Campaign feed timed out after 12 seconds'));
      },12000);
    });
    try{
      let campaigns;
      try{
        campaigns=await Promise.race([
          (async()=>{
            const response=await fetch(apiUrl,{
              method:'POST',
              headers:{'apikey':publishableKey,'Authorization':'Bearer '+publishableKey,'Content-Type':'application/json'},
              body:'{}',
              signal:controller?controller.signal:undefined
            });
            if(!response.ok)throw new Error('Campaign feed returned HTTP '+response.status);
            const responseBody=await response.text();
            if(Date.now()>=requestDeadline)throw new Error('Campaign feed timed out after 12 seconds');
            const payload=JSON.parse(responseBody);
            if(!Array.isArray(payload))throw new Error('Campaign feed returned an invalid response');
            if(Date.now()>=requestDeadline)throw new Error('Campaign feed timed out after 12 seconds');
            return payload;
          })(),
          requestTimeout
        ]);
      }finally{
        window.clearTimeout(requestTimeoutId);
      }
      if(requestId!==managedCampaignLoadSequence)return;
      // Wait briefly for web fonts before measuring managed campaign content.
      // This wait is bounded and does not block the campaign request.
      if(Array.isArray(campaigns)&&campaigns.length&&document.fonts&&document.fonts.ready){
        let fontTimeoutId;
        try{
          await Promise.race([
            Promise.resolve(document.fonts.ready).catch(()=>{}),
            new Promise(resolve=>{fontTimeoutId=window.setTimeout(resolve,1200);})
          ]);
        }finally{
          if(fontTimeoutId)window.clearTimeout(fontTimeoutId);
        }
      }
      if(requestId===managedCampaignLoadSequence){
        hasSuccessfulCampaignFeed=true;
        api.announceCampaigns(campaigns);
      }
    }catch(error){
      if(requestId===managedCampaignLoadSequence){
        console.warn('NOVAAI managed advertisement feed unavailable; retaining previously loaded active campaigns.',error);
        if(hasSuccessfulCampaignFeed){
          // A temporary network/API failure must not erase already loaded paid ads.
          // Still remove campaigns whose scheduled end time has passed.
          api.announceCampaigns(lastManagedCampaignRows.filter(c=>campaignIsActive(c)));
        }else{
          // No successful feed has been received on this page yet: hide empty
          // placeholders, then let the next successful refresh reveal campaigns.
          api.announceCampaigns([]);
        }
      }
    }
  }
  function bootLiveAds(){
    if(window.__novaAdsBooted)return;
    window.__novaAdsBooted=true;
    observeDynamicWishlistBoards();
    try{
      loadManagedCampaigns().catch(error=>{
        console.warn('NOVAAI managed advertisement refresh failed; preserving the current campaign display.',error);
        if(!hasSuccessfulCampaignFeed)api.announceCampaigns([]);
      }).finally(()=>{
        if(typeof window.__novaAdsRevealBoards==='function')window.__novaAdsRevealBoards();
      });
      if(!window.__novaAdRefreshTimer)window.__novaAdRefreshTimer=window.setInterval(loadManagedCampaigns,60000);
      document.addEventListener('visibilitychange',()=>{if(!document.hidden)loadManagedCampaigns();});
    }catch(error){
      console.error('NOVAAI advertising initialisation failed; boards remain empty until approved campaigns load.',error);
      if(typeof window.__novaAdsRevealBoards==='function')window.__novaAdsRevealBoards();
    }
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bootLiveAds,{once:true});else bootLiveAds();

  window.NOVAAI_ADS=api;
  const style=document.createElement('style');
  style.textContent='.nova-hero-art[data-nova-managed-image="1"] .hero-art-circle,.nova-hero-art[data-nova-managed-image="1"] .hero-art-card{display:none!important}.nova-hero-art{background-size:cover!important;background-position:center!important}.nova-hero-art .hero-art-circle{opacity:.16}.nova-hero-art .hero-art-card{background:rgba(16,40,75,.88);backdrop-filter:blur(3px)}';
  style.textContent += '.nova-ad-media-host{position:relative;overflow:hidden}.nova-ad-media-host>:not([data-nova-ad-image]):not([data-nova-ad-video]){position:relative;z-index:1}';
  style.textContent += '[data-nova-ad-slot="motors_banner"][data-nova-managed-campaign] .motors-hero-copy{position:relative;z-index:1;max-width:54%}[data-nova-ad-slot="motors_banner"][data-nova-managed-campaign] .motors-avatar{display:none}[data-nova-ad-slot="cart_banner"][data-nova-managed-campaign]{position:relative;display:flex;flex-direction:column;justify-content:center;align-items:flex-start;min-height:58px;padding-left:70px;text-align:left}[data-nova-ad-slot="cart_banner"][data-nova-managed-campaign]>strong,[data-nova-ad-slot="cart_banner"][data-nova-managed-campaign]>span{position:relative;z-index:1}[data-nova-ad-slot="shop_tv"][data-nova-managed-campaign] .shop-tv-art[data-nova-managed-image="1"]::before,[data-nova-ad-slot="shop_tv"][data-nova-managed-campaign] .shop-tv-art[data-nova-managed-image="1"]::after{display:none!important}[data-nova-ad-slot="shop_footer"][data-nova-managed-campaign] .nova-footer-ad-copy,[data-nova-ad-slot="motors_footer"][data-nova-managed-campaign] .nova-footer-ad-copy,[data-nova-ad-slot="property_footer"][data-nova-managed-campaign] .nova-footer-ad-copy,[data-nova-ad-slot="wishlist_banner"][data-nova-managed-campaign] .nova-footer-ad-copy,[data-nova-ad-slot="wishlist_footer"][data-nova-managed-campaign] .nova-footer-ad-copy{position:relative;z-index:1;width:52%}';
  // Managed campaigns retain the board's pre-layout outer dimensions and use
  // a strict 75% media / 25% copy split. Copy wraps at word boundaries; no text
  // is clipped with line clamps or hidden overflow.
  style.textContent += `
  [data-nova-ad-slot][data-nova-managed-layout]{box-sizing:border-box!important;overflow:hidden!important}
  [data-nova-ad-slot="home_hero"][data-nova-managed-layout] .nova-hero-slide{display:grid!important;grid-template-columns:minmax(0,3fr) minmax(0,1fr)!important;grid-template-rows:minmax(0,1fr)!important}
  [data-nova-ad-slot="home_hero"][data-nova-managed-layout] .nova-hero-art{grid-column:1!important;grid-row:1!important;width:100%!important;min-width:0!important;min-height:0!important}
  [data-nova-ad-slot="home_hero"][data-nova-managed-layout] .nova-hero-copy{grid-column:2!important;grid-row:1!important;width:100%!important;max-width:none!important;min-width:0!important;min-height:0!important;box-sizing:border-box!important;padding:30px 4px 6px!important;display:flex!important;flex-direction:column!important;justify-content:center!important;align-items:flex-start!important;gap:6px!important;overflow:visible!important;overflow-wrap:normal!important;word-break:normal!important}
  [data-nova-ad-slot="shop_tv"][data-nova-managed-layout] .shop-tv-slide{position:relative!important;width:100%!important;height:100%!important;min-height:0!important}
  [data-nova-ad-slot="shop_tv"][data-nova-managed-layout] .shop-tv-art[data-nova-managed-image="1"]{position:absolute!important;left:0!important;right:auto!important;top:0!important;bottom:0!important;width:75%!important;height:100%!important;aspect-ratio:auto!important;transform:none!important;border-radius:0!important}
  [data-nova-ad-slot="shop_tv"][data-nova-managed-layout] .shop-tv-copy{position:absolute!important;top:0!important;right:0!important;bottom:0!important;left:auto!important;width:25%!important;max-width:none!important;min-width:0!important;height:100%!important;box-sizing:border-box!important;padding:24px 3px 4px!important;display:flex!important;flex-direction:column!important;justify-content:center!important;align-items:flex-start!important;gap:5px!important;overflow:visible!important;background:linear-gradient(145deg,#10284b,#174ea6)!important;overflow-wrap:break-word!important;word-break:normal!important}
  [data-nova-ad-slot="cart_banner"][data-nova-managed-layout]{position:relative!important;display:block!important;padding:0!important;min-height:0!important}
  [data-nova-ad-slot="cart_banner"][data-nova-managed-layout]>.nova-ad-media-host{position:absolute!important;inset:0 auto 0 0!important;width:75%!important;height:100%!important;overflow:hidden!important}
  [data-nova-ad-slot="cart_banner"][data-nova-managed-layout]>strong,[data-nova-ad-slot="cart_banner"][data-nova-managed-layout]>span{position:absolute!important;left:75%!important;right:0!important;width:25%!important;box-sizing:border-box!important;padding:2px 2px!important;text-align:left!important;overflow:visible!important;overflow-wrap:break-word!important;word-break:normal!important}
  [data-nova-ad-slot="cart_banner"][data-nova-managed-layout]>strong{top:8px!important;font-size:14px!important;line-height:1.1!important}
  [data-nova-ad-slot="cart_banner"][data-nova-managed-layout]>span{top:0!important;display:none!important}
  [data-nova-ad-slot="motors_banner"][data-nova-managed-layout] .motors-hero-copy{position:absolute!important;top:0!important;right:0!important;bottom:0!important;left:auto!important;width:25%!important;max-width:none!important;min-width:0!important;height:100%!important;box-sizing:border-box!important;margin:0!important;padding:28px 4px 8px!important;display:flex!important;flex-direction:column!important;justify-content:center!important;align-items:flex-start!important;gap:7px!important;overflow:visible!important;background:linear-gradient(145deg,#10284b,#174ea6)!important;overflow-wrap:break-word!important;word-break:normal!important}
  [data-nova-ad-slot="motors_banner"][data-nova-managed-layout] .motors-welcome-top{position:absolute!important;top:4px!important;right:0!important;left:75%!important;width:25%!important;box-sizing:border-box!important;justify-content:center!important;padding:0 3px!important;font-size:9px!important;z-index:2!important}
  [data-nova-ad-slot="motors_banner"][data-nova-managed-layout] .motors-avatar{display:none!important};
  [data-nova-ad-slot="motors_banner"][data-nova-managed-layout] .motors-welcome-top{display:none!important}
  [data-nova-ad-slot="property_banner"][data-nova-managed-layout]{display:grid!important;grid-template-columns:minmax(0,3fr) minmax(0,1fr)!important;grid-template-rows:minmax(0,1fr)!important;align-items:stretch!important}
  [data-nova-ad-slot="property_banner"][data-nova-managed-layout] .property-promo-photo{grid-column:1!important;grid-row:1!important;width:100%!important;height:100%!important;min-width:0!important;min-height:0!important;overflow:hidden!important}
  [data-nova-ad-slot="property_banner"][data-nova-managed-layout] .property-promo-copy{grid-column:2!important;grid-row:1!important;width:100%!important;height:100%!important;min-width:0!important;min-height:0!important;box-sizing:border-box!important;display:flex!important;flex-direction:column!important;justify-content:center!important;align-items:flex-start!important;gap:6px!important;padding:24px 3px 5px!important;overflow:visible!important;overflow-wrap:break-word!important;word-break:normal!important}
  [data-nova-ad-slot$="_footer"][data-nova-managed-layout] .nova-footer-ad-copy,[data-nova-ad-slot="wishlist_banner"][data-nova-managed-layout] .nova-footer-ad-copy{position:absolute!important;z-index:2!important;left:0!important;right:auto!important;top:0!important;bottom:0!important;width:25%!important;max-width:25%!important;min-width:0!important;height:100%!important;box-sizing:border-box!important;padding:24px 2px 6px!important;display:flex!important;flex-direction:column!important;justify-content:center!important;align-items:flex-start!important;gap:5px!important;overflow:visible!important;overflow-wrap:normal!important;word-break:normal!important}
  [data-nova-ad-slot$="_footer"][data-nova-managed-layout] .nova-footer-ad-image,[data-nova-ad-slot="wishlist_banner"][data-nova-managed-layout] .nova-footer-ad-image{position:absolute!important;left:25%!important;right:0!important;top:0!important;bottom:0!important;width:75%!important;height:100%!important;overflow:hidden!important}
  [data-nova-ad-slot][data-nova-managed-layout] .nova-hero-copy h1,
  [data-nova-ad-slot][data-nova-managed-layout] .shop-tv-copy h2,
  [data-nova-ad-slot][data-nova-managed-layout] .motors-hero-copy h1,
  [data-nova-ad-slot][data-nova-managed-layout] .property-promo-copy h2,
  [data-nova-ad-slot][data-nova-managed-layout] .nova-footer-ad-copy strong,
  [data-nova-ad-slot="cart_banner"][data-nova-managed-layout]>strong{display:block!important;max-width:100%!important;max-height:none!important;height:auto!important;margin:0!important;font-size:14px!important;line-height:1.15!important;font-weight:800!important;white-space:normal!important;overflow:visible!important;text-overflow:clip!important;-webkit-line-clamp:unset!important;-webkit-box-orient:initial!important;overflow-wrap:normal!important;word-break:normal!important;hyphens:none!important}
  [data-nova-ad-slot][data-nova-managed-layout] .nova-hero-copy p,
  [data-nova-ad-slot][data-nova-managed-layout] .shop-tv-copy p,
  [data-nova-ad-slot][data-nova-managed-layout] .motors-hero-copy p,
  [data-nova-ad-slot][data-nova-managed-layout] .property-promo-copy p,
  [data-nova-ad-slot][data-nova-managed-layout] .nova-footer-ad-copy small{display:block!important;max-width:100%!important;max-height:none!important;height:auto!important;margin:0!important;font-size:12px!important;line-height:1.2!important;white-space:normal!important;overflow:visible!important;text-overflow:clip!important;-webkit-line-clamp:unset!important;-webkit-box-orient:initial!important;overflow-wrap:break-word!important;word-break:normal!important;hyphens:none!important}
  [data-nova-ad-slot][data-nova-managed-layout] .nova-hero-copy>a,
  [data-nova-ad-slot][data-nova-managed-layout] .shop-tv-cta,
  [data-nova-ad-slot][data-nova-managed-layout] .motors-explore,
  [data-nova-ad-slot][data-nova-managed-layout] .property-promo-link,
  [data-nova-ad-slot][data-nova-managed-layout] .nova-footer-ad-copy a{display:inline-flex!important;align-items:center!important;justify-content:center!important;max-width:100%!important;min-width:0!important;box-sizing:border-box!important;padding:5px 3px!important;margin:0!important;font-size:12px!important;line-height:1.15!important;white-space:normal!important;text-align:left!important;overflow:visible!important;text-overflow:clip!important;overflow-wrap:break-word!important;word-break:normal!important}
  [data-nova-ad-slot][data-nova-managed-layout] .nova-hero-kicker,
  [data-nova-ad-slot][data-nova-managed-layout] .shop-tv-kicker,
  [data-nova-ad-slot][data-nova-managed-layout] .motors-eyebrow,
  [data-nova-ad-slot][data-nova-managed-layout] .property-promo-kicker,
  [data-nova-ad-slot][data-nova-managed-layout] .nova-footer-ad-kicker{display:block!important;font-size:11px!important;line-height:1.15!important;letter-spacing:.2px!important;white-space:normal!important;overflow-wrap:break-word!important;word-break:normal!important}
  [data-nova-ad-slot][data-nova-managed-layout] .shop-tv-controls{position:absolute!important;z-index:8!important;top:4px!important;bottom:auto!important;left:auto!important;right:3px!important;width:calc(25% - 6px)!important;max-width:calc(25% - 6px)!important;min-width:0!important;box-sizing:border-box!important;display:flex!important;align-items:center!important;justify-content:center!important;gap:3px!important;padding:0!important}
  [data-nova-ad-slot][data-nova-managed-layout] .shop-tv-onair{display:none!important}
  [data-nova-ad-slot][data-nova-managed-layout] .shop-tv-dots{display:flex!important;align-items:center!important;justify-content:center!important;gap:3px!important}
  [data-nova-ad-slot][data-nova-managed-layout] .shop-tv-dots button{width:5px!important;height:5px!important;min-width:5px!important;padding:0!important}
  [data-nova-ad-slot][data-nova-managed-layout] .shop-tv-dots button.active{width:12px!important;min-width:12px!important}
  [data-nova-ad-slot="home_hero"][data-nova-managed-layout] .nova-hero-controls{position:absolute!important;z-index:8!important;left:75%!important;right:4px!important;top:4px!important;bottom:auto!important;width:auto!important;display:flex!important;align-items:center!important;justify-content:center!important;gap:3px!important;box-sizing:border-box!important}
  [data-nova-ad-slot="home_hero"][data-nova-managed-layout] .nova-hero-controls>button{width:18px!important;height:18px!important;min-width:18px!important;font-size:14px!important}
  [data-nova-ad-slot="home_hero"][data-nova-managed-layout] .nova-hero-copy{padding-top:30px!important}
  @media(max-width:380px){
    [data-nova-ad-slot][data-nova-managed-layout] .nova-hero-kicker,
    [data-nova-ad-slot][data-nova-managed-layout] .shop-tv-kicker,
    [data-nova-ad-slot][data-nova-managed-layout] .motors-eyebrow,
    [data-nova-ad-slot][data-nova-managed-layout] .property-promo-kicker,
    [data-nova-ad-slot][data-nova-managed-layout] .nova-footer-ad-kicker{display:none!important}
    [data-nova-ad-slot][data-nova-managed-layout] .nova-hero-copy p,
    [data-nova-ad-slot][data-nova-managed-layout] .shop-tv-copy p,
    [data-nova-ad-slot][data-nova-managed-layout] .motors-hero-copy p,
    [data-nova-ad-slot][data-nova-managed-layout] .property-promo-copy p,
    [data-nova-ad-slot][data-nova-managed-layout] .nova-footer-ad-copy small,
    [data-nova-ad-slot="cart_banner"][data-nova-managed-layout]>span{display:none!important}
    [data-nova-ad-slot="cart_banner"][data-nova-managed-layout]>strong{top:14px!important}
    [data-nova-ad-slot="shop_tv"][data-nova-managed-layout] .shop-tv-copy{padding-top:22px!important;gap:4px!important}
    [data-nova-ad-slot="property_banner"][data-nova-managed-layout] .property-promo-copy{padding-top:22px!important;gap:5px!important}
    [data-nova-ad-slot="motors_banner"][data-nova-managed-layout] .motors-hero-copy{padding-top:24px!important;gap:6px!important}
    [data-nova-ad-slot$="_footer"][data-nova-managed-layout] .nova-footer-ad-copy,
    [data-nova-ad-slot="wishlist_banner"][data-nova-managed-layout] .nova-footer-ad-copy{padding:20px 2px 5px!important;gap:4px!important}
    [data-nova-ad-slot$="_footer"][data-nova-managed-layout] .nova-footer-ad-copy strong,[data-nova-ad-slot="wishlist_banner"][data-nova-managed-layout] .nova-footer-ad-copy strong{font-size:11.5px!important;line-height:1.12!important;letter-spacing:-.3px!important;overflow-wrap:normal!important;word-break:normal!important}
    [data-nova-ad-slot$="_footer"][data-nova-managed-layout] .nova-footer-ad-copy small,[data-nova-ad-slot="wishlist_banner"][data-nova-managed-layout] .nova-footer-ad-copy small{font-size:11.5px!important;line-height:1.15!important;letter-spacing:-.25px!important;overflow-wrap:normal!important;word-break:normal!important}
    [data-nova-ad-slot$="_footer"][data-nova-managed-layout] .nova-footer-ad-copy a,[data-nova-ad-slot="wishlist_banner"][data-nova-managed-layout] .nova-footer-ad-copy a{font-size:12px!important;line-height:1.1!important;padding:4px 2px!important;letter-spacing:-.2px!important;overflow-wrap:normal!important;word-break:normal!important}
  }`;
  style.textContent += '[data-nova-ad-slot="home_hero"][data-nova-managed-layout] .nova-hero-controls{left:calc(75% - 6px)!important;right:auto!important;width:calc(25% - 12px)!important;max-width:calc(25% - 12px)!important;gap:2px!important}[data-nova-ad-slot="home_hero"][data-nova-managed-layout] .nova-hero-controls>button{width:16px!important;height:16px!important;min-width:16px!important;font-size:14px!important}[data-nova-ad-slot="home_hero"][data-nova-managed-layout] .nova-hero-dots{gap:2px!important}[data-nova-ad-slot="home_hero"][data-nova-managed-layout] .nova-hero-dots button{width:5px!important;height:5px!important}[data-nova-ad-slot="home_hero"][data-nova-managed-layout] .nova-hero-dots button.active{width:10px!important}';
  style.textContent += `
  /* Cart: the full header is the ad board; utility buttons overlay its edges. */
  #cartModal .cart-page-header{position:relative!important;box-sizing:border-box!important;overflow:hidden!important;height:62px!important;min-height:62px!important;padding:0!important}
  #cartModal .cart-page-header>#cartAdBoard{position:absolute!important;inset:0!important;width:100%!important;height:100%!important;min-height:0!important;max-height:none!important;max-width:none!important;margin:0!important;display:block!important;flex:none!important;z-index:1!important;text-align:left!important;overflow:hidden!important}
  #cartModal .cart-page-header>button{position:absolute!important;z-index:12!important;top:50%!important;transform:translateY(-50%)!important;padding:8px!important}
  #cartModal .cart-page-header>button:first-child{left:8px!important}
  #cartModal .cart-page-header>button:last-child{right:calc(25% + 8px)!important;top:8px!important;transform:none!important}
  #cartModal .cart-page-header>#cartAdBoard>strong{top:26px!important;left:75%!important;right:0!important;width:25%!important;padding:2px 1px!important;font-size:14px!important;line-height:1.15!important;overflow-wrap:normal!important;word-break:normal!important;hyphens:none!important;letter-spacing:-.2px!important}
  #cartModal .cart-page-header>#cartAdBoard>span{display:none!important}
  @media(max-width:380px){#cartModal .cart-page-header{height:101px!important;min-height:101px!important}}
  @media(max-width:340px){#cartModal .cart-page-header{height:148.5px!important;min-height:148.5px!important}}
  `;
  style.textContent += '\n  /* Footer ad boards have no Explore Offer CTA or yellow button. */\n  [data-nova-ad-slot$="_footer"] .nova-footer-ad-copy a{display:none!important;visibility:hidden!important;pointer-events:none!important}\n  ';\n  document.head.appendChild(style);
  document.querySelectorAll('[data-nova-ad-slot]').forEach(el=>{
    const id=el.getAttribute('data-nova-ad-slot');
    const placement=placements.find(p=>p.slot_id===id);
    if(placement){el.setAttribute('data-nova-ad-status','ready_for_admin_management');el.setAttribute('data-nova-ad-contract-version','1');}
  });
  /* ==========================================
     NOVAAI ADVERTISEMENT SHARING
  ========================================== */
  const NOVA_SHARE_BASE='https://thabiso37.github.io/Nova-Ai/';
  const novaShareSlots={
    home_hero:{title:'.nova-hero-slide.active .nova-hero-copy h1',description:'.nova-hero-slide.active .nova-hero-copy p',link:'.nova-hero-slide.active .nova-hero-copy a'},
    shop_tv:{title:'.shop-tv-slide.is-active .shop-tv-copy h2',description:'.shop-tv-slide.is-active .shop-tv-copy p',link:'.shop-tv-slide.is-active .shop-tv-copy a'},
    motors_banner:{title:'.motors-hero-copy h1',description:'.motors-hero-copy p',link:'.motors-explore'},
    property_banner:{title:'.property-promo-copy h2',description:'.property-promo-copy p',link:'.property-promo-link'},
    shop_footer:{title:'.nova-footer-ad-copy strong',description:'.nova-footer-ad-copy small',link:'.nova-footer-ad-copy a'},
    motors_footer:{title:'.nova-footer-ad-copy strong',description:'.nova-footer-ad-copy small',link:'.nova-footer-ad-copy a'},
    property_footer:{title:'.nova-footer-ad-copy strong',description:'.nova-footer-ad-copy small',link:'.nova-footer-ad-copy a'},
    wishlist_banner:{title:'.nova-footer-ad-copy strong',description:'.nova-footer-ad-copy small',link:'.nova-footer-ad-copy a'},
    wishlist_footer:{title:'.nova-footer-ad-copy strong',description:'.nova-footer-ad-copy small',link:'.nova-footer-ad-copy a'}
  };

  function updateAdShareButton(slot,campaign,id){
    if(!slot)return;
    id=id||slot.getAttribute('data-nova-ad-slot')||'';
    slot.setAttribute('data-nova-ad-card','');
    if(campaign){
      slot.dataset.productName=String(campaign.title||'Discover this advertisement on NOVAAI').slice(0,150);
      slot.dataset.productDescription=String(campaign.description||'Discover this offer on NOVAAI MARKET.').slice(0,500);
      slot.dataset.productUrl=String(campaign.destination_url||'');
      slot.dataset.campaignCode=String(campaign.campaign_code||campaign.campaign_id||'');
    }
    let button=slot.__novaAdShareButton;
    if(button&&button.isConnected)return button;

    button=document.createElement('button');
    button.type='button';
    button.className='nova-ad-share-button';
    button.setAttribute('data-nova-ad-share','');
    button.setAttribute('aria-label','Share advertisement');
    button.setAttribute('title','Share advertisement');
    button.innerHTML='<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"></circle><circle cx="6" cy="12" r="3"></circle><circle cx="18" cy="19" r="3"></circle><path d="M8.7 10.7l6.6-4.4M8.7 13.3l6.6 4.4"></path></svg>';
    button.__novaAdCard=slot;

    // Cart's ad board is itself an anchor. Mount beside it, not inside it.
    if(id==='cart_banner'){
      const mount=slot.parentElement;
      if(!mount)return null;
      mount.appendChild(button);
      button.classList.add('nova-ad-share-cart');
    }else{
      slot.appendChild(button);
    }
    slot.__novaAdShareButton=button;
    return button;
  }

  function addNovaAIShareTracking(destination,campaignCode,boardId){
    const url=new URL(destination,window.location.origin);
    const validCampaign=/^[A-Za-z0-9_-]{1,150}$/.test(String(campaignCode||''));
    const validBoard=Object.prototype.hasOwnProperty.call(novaShareSlots,boardId);
    if(!validCampaign||!validBoard)return url.toString();

    url.searchParams.set('utm_source','novaai');
    url.searchParams.set('utm_medium','share');
    url.searchParams.set('utm_campaign',campaignCode);
    url.searchParams.set('nova_share','1');
    url.searchParams.set('nova_campaign',campaignCode);
    url.searchParams.set('nova_board',boardId);

    return url.toString();
  }

  function getAdvertisementDetails(button){
    const card=button.__novaAdCard||
      button.closest('[data-nova-ad-card]')||
      button.closest('.nova-ad-card');
    if(!card)return null;

    const id=card.getAttribute('data-nova-ad-slot')||'';
    const selectors=novaShareSlots[id]||{};
    const readText=selector=>{
      if(!selector)return '';
      const node=card.querySelector(selector);
      return node?String(node.textContent||'').replace(/\s+/g,' ').trim():'';
    };

    const title=card.dataset.productName||
      readText(selectors.title)||
      'Discover this advertisement on NOVAAI';

    const description=card.dataset.productDescription||
      readText(selectors.description)||
      'Discover this offer on NOVAAI MARKET.';

    const linkNode=selectors.link?card.querySelector(selectors.link):null;
    const candidate=card.dataset.productUrl||
      (linkNode&&linkNode.tagName==='A'?linkNode.href:'')||
      (id==='motors_banner'?new URL('seller-motors-houses.html?market=motors',NOVA_SHARE_BASE).toString():
       id==='property_banner'?new URL('seller-motors-houses.html?market=property',NOVA_SHARE_BASE).toString():
       id==='motors_footer'?new URL('seller-motors-houses.html?market=motors',NOVA_SHARE_BASE).toString():
       id==='property_footer'?new URL('seller-motors-houses.html?market=property',NOVA_SHARE_BASE).toString():NOVA_SHARE_BASE);

    let url;
    try{
      url=new URL(candidate||NOVA_SHARE_BASE,NOVA_SHARE_BASE);
      if(!['https:','http:'].includes(url.protocol))url=new URL(NOVA_SHARE_BASE);
    }catch(error){
      url=new URL(NOVA_SHARE_BASE);
    }

    const campaignCode=card.dataset.campaignCode||
      card.dataset.novaCampaignCode||
      '';
    const trackedUrl=addNovaAIShareTracking(url.toString(),campaignCode,id);

    return {
      title,
      text:description+'\n\nDiscover more on NOVAAI MARKET.',
      url:trackedUrl,
      campaignCode,
      boardId:id
    };
  }

  function recordNovaAIAdShare(campaignCode){
    if(!campaignCode||campaignCode==='advertisement')return;
    const apiUrl='https://nxplffvklkopwfjaqexo.supabase.co/functions/v1/record-novaai-ad-event';
    const publishableKey='sb_publishable_dsWU7vWNRN2Nzi5D8JzH3g_W9vNsafQ';
    if(!window.crypto||typeof window.crypto.getRandomValues!=='function')return;
    let eventId;
    if(typeof window.crypto.randomUUID==='function'){
      eventId=window.crypto.randomUUID();
    }else{
      const bytes=new Uint8Array(16);
      window.crypto.getRandomValues(bytes);
      bytes[6]=(bytes[6]&15)|64;
      bytes[8]=(bytes[8]&63)|128;
      const hex=Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
      eventId=hex.slice(0,8)+'-'+hex.slice(8,12)+'-'+hex.slice(12,16)+'-'+hex.slice(16,20)+'-'+hex.slice(20);
    }
    fetch(apiUrl,{
      method:'POST',
      headers:{'apikey':publishableKey,'Content-Type':'application/json'},
      body:JSON.stringify({event_id:eventId,campaign_code:campaignCode,event_type:'share'}),
      keepalive:true
    }).catch(()=>{});
  }

  async function shareAdvertisement(button){
    const details=getAdvertisementDetails(button);
    if(!details){
      console.warn('NOVAAI: Advertisement details unavailable.');
      return;
    }

    try{
      if(typeof navigator.share==='function'){
        await navigator.share(details);
        recordNovaAIAdShare(details.campaignCode);
        button.classList.add('nova-share-complete');
        button.setAttribute('aria-label','Advertisement shared');
        window.setTimeout(()=>{
          button.classList.remove('nova-share-complete');
          button.setAttribute('aria-label','Share advertisement');
        },1200);
        return;
      }

      if(navigator.clipboard&&window.isSecureContext){
        await navigator.clipboard.writeText(details.url);
        recordNovaAIAdShare(details.campaignCode);
        button.classList.add('nova-share-complete');
        button.setAttribute('aria-label','Advertisement link copied');
        window.setTimeout(()=>{
          button.classList.remove('nova-share-complete');
          button.setAttribute('aria-label','Share advertisement');
        },1800);
        return;
      }

      window.prompt('Copy this NOVAAI advertisement link:',details.url);
    }catch(error){
      if(error&&error.name!=='AbortError'){
        console.error('NOVAAI sharing error:',error);
      }
    }
  }

  document.addEventListener('click',event=>{
    const target=event.target;
    const button=target instanceof Element?target.closest('[data-nova-ad-share]'):null;
    if(!button)return;
    event.preventDefault();
    event.stopPropagation();
    shareAdvertisement(button);
  });

  const novaAdShareStyle=document.createElement('style');
  novaAdShareStyle.textContent=
    '.nova-ad-share-button{position:absolute!important;top:8px!important;left:8px!important;z-index:30!important;display:grid!important;place-items:center!important;width:38px!important;height:38px!important;min-width:38px!important;padding:0!important;border:1px solid rgba(255,255,255,.72)!important;border-radius:50%!important;background:rgba(16,40,75,.9)!important;color:#fff!important;box-shadow:0 3px 12px rgba(0,0,0,.25)!important;cursor:pointer!important;touch-action:manipulation!important}' +
    '#propertyAdSlot{position:relative!important}' +
    '#propertyAdSlot .nova-ad-share-button{left:8px!important;right:auto!important}' +
    '.nova-ad-share-button svg{display:block!important;width:21px!important;height:21px!important}' +
    '.nova-ad-share-button:focus-visible{outline:3px solid #f5b900!important;outline-offset:3px!important}' +
    '.nova-ad-share-button.nova-share-complete{background:#f5b900!important;color:#10284b!important}' +
    '#cartModal .nova-ad-share-cart{top:10px!important;left:auto!important;right:8px!important;z-index:20!important}';
  document.head.appendChild(novaAdShareStyle);

  function initializeNovaAdSharing(){
    Object.keys(novaShareSlots).forEach(id=>{
      const slot=document.querySelector('[data-nova-ad-slot="'+id+'"]')||
        document.getElementById(({
          home_hero:'novaHeroCarousel',shop_tv:'shopTvAds',cart_banner:'cartAdBoard',
          wishlist_banner:'wishlistAdSlot',wishlist_footer:'wishlistFooterAd',motors_banner:'motorsWelcomeAd',
          property_banner:'propertyAdSlot',shop_footer:'shopFooterAd',
          motors_footer:'motorsFooterAd',property_footer:'propertyFooterAd'
        })[id]);
      if(slot)updateAdShareButton(slot,null,id);
    });
  }
  initializeNovaAdSharing();

})();
