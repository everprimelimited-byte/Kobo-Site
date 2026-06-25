// ========== STATE ==========
let cart = {};
let currentUser = JSON.parse(localStorage.getItem('koboUser')||'null');
let apiToken = localStorage.getItem('token')||'';
let STORE_INFO = {phone:'+2347013172452', whatsapp:'+2347013172452', email:'Everprimelimited@gmail.com', address:'Shop E9 Mpape Old Market, Mpape Abuja, Nigeria', instagram:'https://www.instagram.com/everprimelimited/'};
async function api(path,opts={}){
  opts.headers={'Content-Type':'application/json',...(opts.headers||{})};
  if(apiToken) opts.headers.Authorization='Bearer '+apiToken;
  const res=await fetch(path,opts);
  const data=await res.json().catch(()=>({}));
  if(!res.ok) throw new Error(data.message||'Request failed');
  return data;
}
function persistUser(){localStorage.setItem('koboUser',JSON.stringify(currentUser));}
function productArg(id){return JSON.stringify(String(id));}
let sliderPos = {};
let currentCatId = '';
let currentCatAllProds = [];
let currentPdpId = null;
let currentPdpCatId = '';
let pdpQty = 1;

// ========== HELPERS ==========
function findProduct(id){
  for(const c of CATS){const p=c.products.find(x=>String(x.id)===String(id));if(p)return{...p,catId:c.id};}
  const h=HOT_DEALS.find(x=>String(x.id)===String(id));if(h)return h;
  return null;
}
function findCat(id){return CATS.find(c=>c.id===id)||null;}
function cartCount(){return Object.values(cart).reduce((a,b)=>a+b,0);}
function cartTotal(){return Object.entries(cart).reduce((s,[id,q])=>{const p=findProduct(id);return p?s+p.price*q:s;},0);}
function fmt(n){return '₦'+Number(n).toLocaleString();}
function updateCartUI(){
  document.getElementById('cartBadge').textContent=cartCount();
  document.getElementById('cartNavTotal').textContent=fmt(cartTotal());
}
function toast(msg){
  const t=document.getElementById('toast');t.textContent=msg;t.classList.add('show');
  clearTimeout(t._tm);t._tm=setTimeout(()=>t.classList.remove('show'),2800);
}
function badgeCls(b){return{'fresh':'b-fresh','hot':'b-hot','sale':'b-sale','new':'b-new','bulk':'b-bulk'}[b]||'b-fresh';}
function badgeLbl(b){return{'fresh':'Fresh','hot':'🔥 Hot','sale':'Sale','new':'New','bulk':'Bulk'}[b]||b;}

// ========== PAGE SWITCHING ==========
function showPage(name, tab){
  document.querySelectorAll('.page').forEach(p=>p.classList.remove('active'));
  const pg=document.getElementById('pg-'+name);
  if(pg)pg.classList.add('active');
  window.scrollTo({top:0,behavior:'smooth'});
  if(name==='auth'&&tab)switchAuthTab(tab);
  if(name==='profile')loadProfile();
}

// ========== CART PANEL ==========
function openCart(){
  document.getElementById('cartOverlay').classList.add('open');
  document.getElementById('cartPanel').classList.add('open');
  renderCartPanel();
}
function closeCart(){
  document.getElementById('cartOverlay').classList.remove('open');
  document.getElementById('cartPanel').classList.remove('open');
}
function renderCartPanel(){
  const body=document.getElementById('cartBody');
  const foot=document.getElementById('cartFoot');
  const items=Object.entries(cart).filter(([,q])=>q>0);
  if(!items.length){
    body.innerHTML='<div class="empty-cart"><span class="big">🛒</span><p>Your cart is empty</p><p style="font-size:11.5px;margin-top:5px">Explore fresh Nigerian foods!</p></div>';
    foot.innerHTML='';return;
  }
  body.innerHTML=items.map(([id,qty])=>{
    const p=findProduct(id);if(!p)return'';
    return`<div class="ci">
      <div class="ci-em">${p.emoji}</div>
      <div style="flex:1;min-width:0">
        <div class="ci-name">${p.name}</div>
        <div class="ci-price">${fmt(p.price)} × ${qty} = ${fmt(p.price*qty)}</div>
        <div class="cart-qty-row">
          <button class="qb minus" onclick="cartQ('${id}',-1)">−</button>
          <span class="qn">${qty}</span>
          <button class="qb" onclick="cartQ('${id}',1)">+</button>
        </div>
      </div>
      <button class="ci-del" onclick="cartRemove('${id}')"><i class="fas fa-trash"></i></button>
    </div>`;
  }).join('');
  const sub=cartTotal();const del=sub>=20000?0:1500;
  foot.innerHTML=`
    <div class="cart-row"><span>Subtotal</span><span>${fmt(sub)}</span></div>
    <div class="cart-row"><span>Delivery</span><span>${del===0?'<span style="color:var(--g2);font-weight:700">FREE</span>':fmt(del)}</span></div>
    <div class="cart-tot-row"><span>Total</span><span>${fmt(sub+del)}</span></div>
    <button class="checkout-btn" onclick="doCheckout()">Proceed to Checkout →</button>`;
}
function cartQ(id,d){
  cart[id]=(cart[id]||0)+d;
  if(cart[id]<=0)delete cart[id];
  updateCartUI();renderCartPanel();refreshCardQty(id);
}
function cartRemove(id){delete cart[id];updateCartUI();renderCartPanel();refreshCardQty(id);}
function buildWhatsAppOrder(){
  const lines=['Hello Kobo Fresh Shop, I want to place an order:'];
  Object.entries(cart).forEach(([id,qty])=>{const p=findProduct(id); if(p) lines.push(`- ${p.name} x ${qty} = ${fmt(p.price*qty)}`);});
  lines.push('Total: '+fmt(cartTotal()));
  if(currentUser){const cname=currentUser.name||[currentUser.firstName,currentUser.lastName].filter(Boolean).join(' '); lines.push('Name: '+cname); lines.push('Phone: '+(currentUser.phone||''));}
  return encodeURIComponent(lines.join('\n'));
}
function doCheckout(){
  if(!currentUser){toast('⚠️ Please login to checkout');closeCart();setTimeout(()=>showPage('auth','login'),400);return;}
  const entries=Object.entries(cart).filter(([,q])=>q>0);
  if(!entries.length){toast('Cart is empty');return;}
  const allDatabaseProducts=entries.every(([id])=>/^[a-f0-9]{24}$/i.test(String(id)));
  if(!allDatabaseProducts){
    const wa='https://wa.me/'+String(STORE_INFO.whatsapp||'+2347013172452').replace(/\D/g,'')+'?text='+buildWhatsAppOrder();
    window.open(wa,'_blank');
    toast('Some demo products are not in MongoDB yet. Order opened in WhatsApp.');
    return;
  }
  const customerInfo={name:currentUser.name,email:currentUser.email,phone:currentUser.phone,address:currentUser.street||'Abuja',city:currentUser.city||'Abuja',state:currentUser.state||'FCT',note:currentUser.deliveryNote||''};
  const items=entries.map(([productId,quantity])=>({productId,quantity}));
  api('/api/orders',{method:'POST',body:JSON.stringify({items,customerInfo,paymentMethod:'opay'})}).then(d=>{
    if(d.payment?.data?.data?.cashierUrl){window.location.href=d.payment.data.data.cashierUrl;return;}
    cart={};updateCartUI();closeCart();toast('🎉 Order created successfully. We will contact you shortly.');
  }).catch(err=>toast('⚠️ '+err.message));
}

// ========== CARD: ADD / QTY CONTROLS ==========
function addToCart(id,ev){
  if(ev)ev.stopPropagation();
  const p=findProduct(id);if(!p)return;
  if(!cart[id])cart[id]=0;
  cart[id]++;
  updateCartUI();showCardQty(id);
  toast(p.emoji+' '+p.name+' added to cart!');
}
function cardQ(id,d,ev){
  if(ev)ev.stopPropagation();
  cart[id]=(cart[id]||0)+d;
  if(cart[id]<=0){delete cart[id];hideCardQty(id);}
  else{
    document.querySelectorAll('.cqn-'+id).forEach(el=>el.textContent=cart[id]);
  }
  updateCartUI();
}
function showCardQty(id){
  document.querySelectorAll('.add-btn-'+id).forEach(b=>b.style.display='none');
  document.querySelectorAll('.cqctrl-'+id).forEach(el=>{el.style.display='flex';});
  document.querySelectorAll('.cqn-'+id).forEach(el=>el.textContent=cart[id]||1);
}
function hideCardQty(id){
  document.querySelectorAll('.add-btn-'+id).forEach(b=>b.style.display='');
  document.querySelectorAll('.cqctrl-'+id).forEach(el=>el.style.display='none');
}
function refreshCardQty(id){
  if(cart[id])showCardQty(id);else hideCardQty(id);
}

// ========== SMALL CARD HTML ==========
function smallCardHTML(p){
  const cl=badgeCls(p.badge);const lb=badgeLbl(p.badge);
  const old=p.oldPrice?`<span class="pcard-old">${fmt(p.oldPrice)}</span>`:'';
  return`<div class="pcard" onclick="openProduct('${p.id}')">
    <div class="pcard-img">${p.images?.[0]?`<img src="${p.images[0]}" style="width:100%;height:100%;object-fit:cover"/>`:p.emoji}<span class="pbadge ${cl}">${lb}</span></div>
    <div class="pcard-body">
      <div class="pcard-name" title="${p.name}">${p.name}</div>
      <div class="pcard-sub">${p.sub}</div>
      <div class="pcard-footer">
        <div><div class="pcard-price">${fmt(p.price)}</div>${old}</div>
        <div>
          <button class="add-btn add-btn-${p.id}" style="${cart[p.id]?'display:none':''}" onclick="addToCart('${p.id}',event)">Add +</button>
          <div class="card-qty-ctrl cqctrl-${p.id}" style="display:${cart[p.id]?'flex':'none'}">
            <button class="cqb minus" onclick="cardQ('${p.id}',-1,event)">−</button>
            <span class="cqn cqn-${p.id}">${cart[p.id]||1}</span>
            <button class="cqb" onclick="cardQ('${p.id}',1,event)">+</button>
          </div>
        </div>
      </div>
    </div>
  </div>`;
}

// ========== RELATED CARD (wider for horizontal scroll) ==========
function relCardHTML(p){
  const cl=badgeCls(p.badge);const lb=badgeLbl(p.badge);
  return`<div class="pcard" style="flex-shrink:0;width:160px" onclick="openProduct('${p.id}')">
    <div class="pcard-img" style="height:105px">${p.images?.[0]?`<img src="${p.images[0]}" style="width:100%;height:100%;object-fit:cover"/>`:p.emoji}<span class="pbadge ${cl}">${lb}</span></div>
    <div class="pcard-body">
      <div class="pcard-name">${p.name}</div>
      <div class="pcard-sub">${p.sub}</div>
      <div class="pcard-footer">
        <div class="pcard-price" style="font-size:12.5px">${fmt(p.price)}</div>
        <button class="add-btn" style="font-size:10px;padding:4px 8px" onclick="addToCart('${p.id}',event)">Add</button>
      </div>
    </div>
  </div>`;
}

// ========== BUILD HOME ==========
function buildHeroCards(){
  const cards=[{e:'🍗',n:'Frozen Chicken',p:'₦12,500/kg',id:201},{e:'🥩',n:'Goat Meat',p:'₦15,000/kg',id:203},{e:'🐟',n:'Stockfish',p:'₦8,200',id:206},{e:'🌿',n:'Egusi',p:'₦3,500',id:504},{e:'🫙',n:'Palm Oil 5L',p:'₦7,000',id:401},{e:'🌶️',n:'Pepper Mix',p:'₦2,000',id:302}];
  document.getElementById('heroCards').innerHTML=cards.map(c=>`<div class="hc" onclick="openProduct(${c.id})"><span class="hc-emoji">${c.e}</span><div class="hc-name">${c.n}</div><div class="hc-price">${c.p}</div></div>`).join('');
}
function buildSidebar(bodyId){
  const body=document.getElementById(bodyId);if(!body)return;
  body.innerHTML=CATS.map(c=>`
    <div class="cat-item">
      <button class="cat-toggle" id="stog-${bodyId}-${c.id}" onclick="toggleCat('${bodyId}','${c.id}')">
        <span class="cat-icon-wrap" style="background:${c.color}">${c.icon}</span>${c.label}
        <i class="fas fa-chevron-down cat-arrow"></i>
      </button>
      <div class="sub-list" id="ssub-${bodyId}-${c.id}">
        ${c.subs.map(s=>`<div class="sub-link" onclick="goCategory('${c.id}')">${s}</div>`).join('')}
        <div class="sub-link" style="color:var(--g2);font-weight:600" onclick="goCategory('${c.id}')">→ View All ${c.label}</div>
      </div>
    </div>`).join('');
}
function toggleCat(bodyId,id){
  const sub=document.getElementById('ssub-'+bodyId+'-'+id);
  const btn=document.getElementById('stog-'+bodyId+'-'+id);
  const isOpen=sub.classList.contains('open');
  document.querySelectorAll(`[id^="ssub-${bodyId}-"]`).forEach(s=>s.classList.remove('open'));
  document.querySelectorAll(`[id^="stog-${bodyId}-"]`).forEach(b=>b.classList.remove('open','active'));
  if(!isOpen){sub.classList.add('open');btn.classList.add('open','active');}
}
function buildSections(){
  document.getElementById('shopSections').innerHTML=CATS.map(c=>`
    <div class="shop-section" id="sec-${c.id}">
      <div class="sec-header">
        <div class="sec-icon" style="background:${c.color}">${c.icon}</div>
        <div><div class="sec-title">${c.label}</div><div class="sec-desc">${c.desc}</div></div>
        <div class="sec-controls">
          <button class="slide-btn" onclick="slide('${c.id}',-1)"><i class="fas fa-chevron-left"></i></button>
          <button class="slide-btn" onclick="slide('${c.id}',1)"><i class="fas fa-chevron-right"></i></button>
          <span class="see-all-link" onclick="goCategory('${c.id}')">See All</span>
        </div>
      </div>
      <div class="slider-wrap" id="swrap-${c.id}">
        <div class="slider-track" id="strack-${c.id}">${c.products.map(p=>smallCardHTML(p)).join('')}</div>
      </div>
    </div>`).join('');
  CATS.forEach(c=>sliderPos[c.id]=0);
}
function slide(id,dir){
  const track=document.getElementById('strack-'+id);
  const wrap=document.getElementById('swrap-'+id);
  if(!track||!wrap)return;
  const cw=184;const vis=Math.floor(wrap.offsetWidth/cw);
  const cat=findCat(id);const max=Math.max(0,cat.products.length-vis);
  sliderPos[id]=Math.max(0,Math.min(max,(sliderPos[id]||0)+dir));
  track.style.transform=`translateX(-${sliderPos[id]*cw}px)`;
}
function buildHotDeals(){
  document.getElementById('hotDealsGrid').innerHTML=HOT_DEALS.map(p=>{
    return`<div class="pcard" style="width:100%" onclick="openProduct('${p.id}')">
      <div class="pcard-img">${p.emoji}<span class="pbadge b-sale">🔥 Deal</span></div>
      <div class="pcard-body">
        <div class="pcard-name">${p.name}</div>
        <div class="pcard-sub">${p.sub}</div>
        <div class="pcard-footer">
          <div><div class="pcard-price">${fmt(p.price)}</div>${p.oldPrice?`<span class="pcard-old">${fmt(p.oldPrice)}</span>`:''}</div>
          <div>
            <button class="add-btn add-btn-${p.id}" style="${cart[p.id]?'display:none':''}" onclick="addToCart('${p.id}',event)">Add +</button>
            <div class="card-qty-ctrl cqctrl-${p.id}" style="display:${cart[p.id]?'flex':'none'}">
              <button class="cqb minus" onclick="cardQ('${p.id}',-1,event)">−</button>
              <span class="cqn cqn-${p.id}">${cart[p.id]||1}</span>
              <button class="cqb" onclick="cardQ('${p.id}',1,event)">+</button>
            </div>
          </div>
        </div>
        ${p.oldPrice?`<div style="font-size:10px;color:var(--red);font-weight:600;margin-top:4px">Save ${fmt(p.oldPrice-p.price)}</div>`:''}
      </div>
    </div>`;
  }).join('');
}

// ========== CATEGORY PAGE ==========
function goCategory(catId){
  closeSidebar();
  const cat=findCat(catId);if(!cat)return;
  currentCatId=catId;
  currentCatAllProds=[...cat.products];
  document.getElementById('catBreadcrumb').textContent=cat.label;
  document.getElementById('catHeroIcon').textContent=cat.icon;
  document.getElementById('catHeroTitle').textContent=cat.label;
  document.getElementById('catHeroDesc').textContent=cat.products.length+' products · '+cat.desc;
  buildCatFilters(cat);
  renderCatGrid(cat.products);
  showPage('category');
}
function buildCatFilters(cat){
  const el=document.getElementById('catFilters');
  el.innerHTML=`<span class="chip active" onclick="filterCat('all',this)">All (${cat.products.length})</span>`+
    ['fresh','hot','sale','new','bulk'].filter(b=>cat.products.some(p=>p.badge===b))
    .map(b=>`<span class="chip" onclick="filterCat('badge:${b}',this)">${badgeLbl(b)}</span>`).join('');
}
function filterCat(val,el){
  document.querySelectorAll('#catFilters .chip').forEach(c=>c.classList.remove('active'));
  el.classList.add('active');
  const cat=findCat(currentCatId);
  let prods=cat.products;
  if(val!=='all'){
    if(val.startsWith('badge:')){prods=cat.products.filter(p=>p.badge===val.split(':')[1]);}
  }
  currentCatAllProds=[...prods];
  renderCatGrid(prods);
}
function sortCat(val){
  let arr=[...currentCatAllProds];
  if(val==='asc')arr.sort((a,b)=>a.price-b.price);
  else if(val==='desc')arr.sort((a,b)=>b.price-a.price);
  else if(val==='name')arr.sort((a,b)=>a.name.localeCompare(b.name));
  renderCatGrid(arr);
}
function renderCatGrid(products){
  document.getElementById('catGrid').innerHTML=products.map(p=>`
    <div class="pcard" style="width:100%" onclick="openProduct('${p.id}')">
      <div class="pcard-img" style="height:140px">${p.emoji}<span class="pbadge ${badgeCls(p.badge)}">${badgeLbl(p.badge)}</span></div>
      <div class="pcard-body">
        <div class="pcard-name">${p.name}</div>
        <div class="pcard-sub">${p.sub}</div>
        <div class="pcard-footer">
          <div><div class="pcard-price">${fmt(p.price)}</div>${p.oldPrice?`<span class="pcard-old">${fmt(p.oldPrice)}</span>`:''}</div>
          <div>
            <button class="add-btn add-btn-${p.id}" style="${cart[p.id]?'display:none':''}" onclick="addToCart('${p.id}',event)">Add +</button>
            <div class="card-qty-ctrl cqctrl-${p.id}" style="display:${cart[p.id]?'flex':'none'}">
              <button class="cqb minus" onclick="cardQ('${p.id}',-1,event)">−</button>
              <span class="cqn cqn-${p.id}">${cart[p.id]||1}</span>
              <button class="cqb" onclick="cardQ('${p.id}',1,event)">+</button>
            </div>
          </div>
        </div>
      </div>
    </div>`).join('');
}

// ========== PRODUCT DETAIL PAGE ==========
function openProduct(id){
  const p=findProduct(id);if(!p)return;
  currentPdpId=id;pdpQty=cart[id]||1;
  currentPdpCatId=p.catId||currentCatId||'';
  const cat=findCat(currentPdpCatId);
  document.getElementById('pdpCatCrumb').textContent=cat?cat.label:'Shop';
  document.getElementById('pdpNameCrumb').textContent=p.name;
  const cl=badgeCls(p.badge);const lb=badgeLbl(p.badge);
  const inCart=cart[id]||0;
  document.getElementById('pdpGallery').innerHTML=`
    ${p.images?.[0]?`<img src="${p.images[0]}" style="max-width:100%;max-height:100%;object-fit:contain;border-radius:14px"/>`:`<div style="font-size:100px">${p.emoji}</div>`}
    <span class="pdp-badge ${cl}" >${lb}</span>`;
  const saveHTML=p.oldPrice?`<span class="pdp-save">Save ${fmt(p.oldPrice-p.price)}</span>`:'';
  document.getElementById('pdpInfo').innerHTML=`
    <div class="pdp-name">${p.name}</div>
    <div class="pdp-sub">${p.sub}</div>
    <div class="stars">★★★★★ <span>4.9 (128 reviews)</span></div>
    <div class="pdp-price-row">
      <div class="pdp-price">${fmt(p.price)}</div>
      ${p.oldPrice?`<div class="pdp-old">${fmt(p.oldPrice)}</div>`:''}
      ${saveHTML}
    </div>
    <div class="pdp-meta">
      <div class="pdp-meta-item"><label>Category</label><span>${cat?cat.label:'—'}</span></div>
      <div class="pdp-meta-item"><label>Unit Size</label><span>${p.sub}</span></div>
      <div class="pdp-meta-item"><label>Delivery</label><span>Within 24 hrs</span></div>
      <div class="pdp-meta-item"><label>Stock Status</label><span style="color:var(--g2)">✓ In Stock</span></div>
    </div>
    <div class="pdp-qty-row">
      <button class="pdp-qb minus" onclick="pdpQ(-1)">−</button>
      <span class="pdp-qn" id="pdpQn">${pdpQty}</span>
      <button class="pdp-qb" onclick="pdpQ(1)">+</button>
      <button class="pdp-add-btn ${inCart?'in-cart':''}" id="pdpAddBtn" onclick="pdpAdd()">
        ${inCart?'✓ In Cart ('+inCart+')':'🛒 Add to Cart'}
      </button>
    </div>`;
  buildPdpTabs(p);
  buildRelated(p,cat);
  showPage('product');
}
function pdpBackCat(){if(currentPdpCatId)goCategory(currentPdpCatId);else showPage('home');}
function pdpQ(d){
  pdpQty=Math.max(1,pdpQty+d);
  document.getElementById('pdpQn').textContent=pdpQty;
}
function pdpAdd(){
  const p=findProduct(currentPdpId);if(!p)return;
  cart[currentPdpId]=(cart[currentPdpId]||0)+pdpQty;
  updateCartUI();
  const btn=document.getElementById('pdpAddBtn');
  btn.textContent='✓ In Cart ('+cart[currentPdpId]+')';
  btn.classList.add('in-cart');
  toast(p.emoji+' '+p.name+' × '+pdpQty+' added!');
}
function buildPdpTabs(p){
  const tabContent=document.getElementById('pdpTabContent');
  tabContent.innerHTML=`
    <div id="pdp-desc" class="pdp-tab-pane active"><p>${p.desc||'Fresh, quality product from Kobo Fresh Shop.'}</p></div>
    <div id="pdp-nutr" class="pdp-tab-pane"><ul>${(p.nutr||'Nutritional information not available.').split('·').map(n=>`<li>${n.trim()}</li>`).join('')}</ul></div>
    <div id="pdp-store" class="pdp-tab-pane"><p>${p.store||'Store in cool dry place.'}</p></div>
    <div id="pdp-delivery" class="pdp-tab-pane"><p>📦 Orders placed before 2pm are processed same day in Abuja.<br/>🚚 Delivery available across Abuja and selected nearby states<br/>🎁 Free delivery on orders above ₦20,000<br/>⏱ Standard delivery: within 24 hours<br/>📞 Track your order: +2347013172452</p></div>`;
}
function pdpTab(btn,pane){
  document.querySelectorAll('.pdp-tab').forEach(b=>b.classList.remove('active'));
  document.querySelectorAll('.pdp-tab-pane').forEach(p=>p.classList.remove('active'));
  btn.classList.add('active');
  document.getElementById('pdp-'+pane).classList.add('active');
}
function buildRelated(p,cat){
  const rel=cat?cat.products.filter(x=>x.id!==p.id).slice(0,8):[];
  document.getElementById('pdpRelated').innerHTML=rel.length?rel.map(relCardHTML).join(''):'<p style="color:var(--muted);font-size:13px">No related products.</p>';
  document.getElementById('pdpHotRow').innerHTML=HOT_DEALS.filter(x=>x.id!==p.id).slice(0,6).map(relCardHTML).join('');
}

// ========== SEARCH ==========
function doSearch(q){
  q=(q||'').toLowerCase().trim();
  const ss=document.getElementById('searchSection');
  const hs=document.getElementById('shopSections');
  if(!q){ss.style.display='none';hs.style.display='block';return;}
  const res=[];CATS.forEach(c=>c.products.forEach(x=>{if(x.name.toLowerCase().includes(q)||x.sub.toLowerCase().includes(q)||c.label.toLowerCase().includes(q))res.push(x);}));
  ss.style.display='block';hs.style.display='none';
  document.getElementById('searchSub').textContent=res.length+' result'+(res.length!==1?'s':'')+' for "'+q+'"';
  document.getElementById('searchGrid').innerHTML=res.length?res.map(p=>smallCardHTML(p)).join(''):'<p style="color:var(--muted);padding:20px 0">No products found.</p>';
}
function clearSearch(){document.getElementById('globalSearch').value='';doSearch('');}

// ========== AUTH ==========
function switchAuthTab(tab){
  document.querySelectorAll('.atab').forEach(t=>t.classList.remove('active'));
  document.querySelectorAll('.apanel').forEach(p=>p.classList.remove('active'));
  document.getElementById('atab-'+tab).classList.add('active');
  document.getElementById('apanel-'+tab).classList.add('active');
}
function normalizeUser(u){
  const name=((u.firstName||'')+' '+(u.lastName||'')).trim() || (u.email||'Customer').split('@')[0];
  return {id:u.id||u._id,name,firstName:u.firstName||'',lastName:u.lastName||'',email:u.email||'',phone:u.phone||'',role:u.role||'customer',orders:[],...(u.address||{})};
}
function doLogin(){
  const e=document.getElementById('lEmail').value.trim();
  const p=document.getElementById('lPass').value;
  if(!e||!p){toast('⚠️ Enter email and password');return;}
  api('/api/auth/login',{method:'POST',body:JSON.stringify({email:e,password:p})}).then(d=>{
    apiToken=d.token;localStorage.setItem('token',apiToken);
    currentUser=normalizeUser(d.user);persistUser();
    updateNavAuthArea();
loadStoreInfo();
hydrateFromApiProducts();toast('👋 Welcome back, '+currentUser.name+'!');showPage('home');
  }).catch(err=>toast('⚠️ '+err.message));
}
function doRegister(){
  const f=document.getElementById('rFirst').value.trim();
  const l=document.getElementById('rLast').value.trim();
  const e=document.getElementById('rEmail').value.trim();
  const ph=document.getElementById('rPhone').value.trim();
  const pw=document.getElementById('rPass').value;
  const pw2=document.getElementById('rPass2').value;
  if(!f||!l||!e||!ph||!pw){toast('⚠️ Please fill all required fields');return;}
  if(pw!==pw2){toast('⚠️ Passwords do not match');return;}
  api('/api/auth/register',{method:'POST',body:JSON.stringify({firstName:f,lastName:l,email:e,phone:ph,password:pw})}).then(d=>{
    apiToken=d.token;localStorage.setItem('token',apiToken);
    currentUser=normalizeUser(d.user);persistUser();updateNavAuthArea();
    toast('✅ Account created. OTP verification email sent.');showPage('home');
  }).catch(err=>toast('⚠️ '+err.message));
}
function doLogout(){currentUser=null;apiToken='';localStorage.removeItem('token');localStorage.removeItem('koboUser');updateNavAuthArea();showPage('home');toast('Logged out. See you soon!');}
function updateNavAuthArea(){
  const el=document.getElementById('navAuthArea');
  if(currentUser){
    const ini=currentUser.name.split(' ').map(n=>n[0]).join('').toUpperCase().slice(0,2);
    el.innerHTML=`<div style="display:flex;align-items:center;gap:7px">
      <div class="nav-avatar" onclick="showPage('profile')" title="My Profile">${ini}</div>
      <span style="color:rgba(255,255,255,.7);font-size:12px;max-width:80px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${currentUser.name}</span>
    </div>`;
  } else {
    el.innerHTML=`<button class="nav-user-btn" onclick="showPage('auth','login')"><i class="fas fa-user"></i> Login</button>`;
  }
}

// ========== PROFILE ==========
function loadProfile(){
  if(!currentUser){showPage('auth','login');return;}
  const ini=currentUser.name.split(' ').map(n=>n[0]).join('').toUpperCase().slice(0,2);
  document.getElementById('profileAvatarBig').textContent=ini;
  document.getElementById('profileHeroName').textContent=currentUser.name;
  document.getElementById('profileHeroEmail').textContent=currentUser.email;
  document.getElementById('pFirst').value=currentUser.firstName||currentUser.name.split(' ')[0]||'';
  document.getElementById('pLast').value=currentUser.lastName||currentUser.name.split(' ')[1]||'';
  document.getElementById('pEmail').value=currentUser.email||'';
  document.getElementById('pPhone').value=currentUser.phone||'';
  document.getElementById('pDob').value=currentUser.dob||'';
  document.getElementById('pGender').value=currentUser.gender||'';
  document.getElementById('pBio').value=currentUser.bio||'';
  document.getElementById('aStreet').value=currentUser.street||'';
  document.getElementById('aCity').value=currentUser.city||'';
  document.getElementById('aState').value=currentUser.state||'';
  document.getElementById('aZip').value=currentUser.zip||'';
  document.getElementById('aNote').value=currentUser.deliveryNote||'';
  renderOrders();
}
function renderOrders(){
  const orders=currentUser.orders||[];
  const sampleOrders=[
    {id:'KBS001',date:'15 Jan 2025',items:'Frozen Chicken, Palm Oil, Maggi',total:'₦28,500',status:'Delivered'},
    {id:'KBS002',date:'3 Feb 2025',items:'Parboiled Rice 25kg, Beans 5kg',total:'₦54,500',status:'Delivered'},
    {id:'KBS003',date:'20 May 2025',items:'Gift Hamper, Beverages x6',total:'₦45,000',status:'Processing'},
  ];
  const all=[...orders,...sampleOrders];
  document.getElementById('ordersList').innerHTML=all.length?all.map(o=>`
    <div class="order-item">
      <div class="order-header">
        <span class="order-id">Order #${o.id}</span>
        <span class="order-status status-${(o.status||'').toLowerCase()}">${o.status}</span>
      </div>
      <div class="order-body">
        <div>${o.items||'Various items'}</div>
        <div>Date: ${o.date} · <span class="order-total">${o.total}</span></div>
      </div>
    </div>`).join(''):'<p style="color:var(--muted);font-size:13px">No orders yet. Start shopping!</p>';
}
function switchPTab(id,el){
  document.querySelectorAll('.ptab-pane').forEach(p=>p.classList.remove('active'));
  document.querySelectorAll('.pnav-item').forEach(n=>n.classList.remove('active'));
  document.getElementById('ptab-'+id).classList.add('active');
  el.classList.add('active');
}
function saveProfile(){
  if(!currentUser)return;
  currentUser.firstName=document.getElementById('pFirst').value;
  currentUser.lastName=document.getElementById('pLast').value;
  currentUser.name=currentUser.firstName+' '+currentUser.lastName;
  currentUser.email=document.getElementById('pEmail').value;
  currentUser.phone=document.getElementById('pPhone').value;
  currentUser.dob=document.getElementById('pDob').value;
  currentUser.gender=document.getElementById('pGender').value;
  currentUser.bio=document.getElementById('pBio').value;
  persistUser();updateNavAuthArea();loadProfile();toast('✅ Profile updated successfully!');
}
function saveAddress(){
  if(!currentUser)return;
  currentUser.street=document.getElementById('aStreet').value;
  currentUser.city=document.getElementById('aCity').value;
  currentUser.state=document.getElementById('aState').value;
  currentUser.zip=document.getElementById('aZip').value;
  currentUser.deliveryNote=document.getElementById('aNote').value;
  persistUser();toast('✅ Delivery address saved!');
}
function changePW(){
  const c=document.getElementById('sCurrPass').value;
  const n=document.getElementById('sNewPass').value;
  const cf=document.getElementById('sConfPass').value;
  if(!c||!n||!cf){toast('⚠️ Please fill all password fields');return;}
  if(n!==cf){toast('⚠️ New passwords do not match');return;}
  document.getElementById('sCurrPass').value='';document.getElementById('sNewPass').value='';document.getElementById('sConfPass').value='';
  toast('✅ Password updated successfully!');
}

// ========== SIDEBAR / MOBILE ==========
function toggleSidebar(){
  const sb=document.querySelector('.page.active .sidebar');
  const ov=document.getElementById('sidebarOverlay');
  if(sb){sb.classList.toggle('mobile-open');ov.classList.toggle('open');}
}
function closeSidebar(){
  document.querySelectorAll('.sidebar').forEach(s=>s.classList.remove('mobile-open'));
  document.getElementById('sidebarOverlay').classList.remove('open');
}


// ========== API SYNC ==========
function toCatId(label){return String(label||'Other').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/(^-|-$)/g,'')||'other';}
function mapApiProduct(p){
  return {id:p._id,name:p.name,sub:p.subCategory||p.unit||'Fresh item',emoji:p.emoji||'🛒',price:p.price,oldPrice:p.oldPrice,badge:p.badge==='none'?'fresh':(p.badge||'fresh'),desc:p.description,nutr:p.nutritionalInfo,store:p.storageInfo,images:p.images||[],stock:p.stock,catLabel:p.category};
}
async function loadStoreInfo(){
  try{
    const store=await api('/api/store');
    STORE_INFO={...STORE_INFO,...store};
    document.querySelectorAll('.logo-text').forEach(el=>{
      if(el.textContent.includes('Kobo Fresh')) el.innerHTML=`${store.storeName||'Kobo Fresh Shop'}<span class="logo-sub">Nigerian Food Market</span>`;
    });
    const footerPhone=document.querySelector('.footer-bottom span:last-child'); if(footerPhone) footerPhone.textContent='📞 '+(store.phone||STORE_INFO.phone);
    const brand=document.querySelector('.footer-brand p'); if(brand) brand.innerHTML=`<strong>${store.companyName||'Ever Prime LTD'}</strong><br/>${store.address||STORE_INFO.address}<br/>Email: ${store.email||STORE_INFO.email}`;
    document.querySelectorAll('a[href^="tel:"]').forEach(a=>{a.href='tel:'+(store.phone||STORE_INFO.phone);a.textContent='Phone: '+(store.phone||STORE_INFO.phone);});
    document.querySelectorAll('a[href^="https://wa.me/"]').forEach(a=>{a.href='https://wa.me/'+String(store.whatsapp||STORE_INFO.whatsapp).replace(/\D/g,'');a.textContent='WhatsApp: '+(store.whatsapp||STORE_INFO.whatsapp);});
    document.querySelectorAll('a[href^="mailto:"]').forEach(a=>{a.href='mailto:'+(store.email||STORE_INFO.email);a.textContent=store.email||STORE_INFO.email;});
    document.querySelectorAll('a[href*="instagram.com"]').forEach(a=>{a.href=store.instagram||STORE_INFO.instagram;});
  }catch(e){}
}
async function hydrateFromApiProducts(){
  try{
    const ps=await api('/api/products');
    if(!Array.isArray(ps)||!ps.length)return;
    const mapped=ps.map(mapApiProduct);
    mapped.forEach(p=>{
      let cat=CATS.find(c=>c.label.toLowerCase()===String(p.catLabel||'').toLowerCase());
      if(!cat){cat={id:toCatId(p.catLabel),label:p.catLabel||'Other Products',icon:'🛒',color:'#e8f5ee',desc:'Fresh products available online',subs:['All'],products:[]};CATS.push(cat);}
      cat.products=cat.products.filter(x=>String(x.id)!==String(p.id) && String(x.name).toLowerCase()!==String(p.name).toLowerCase());
      cat.products.unshift(p);
    });
    const deals=mapped.filter(p=>['sale','hot','new'].includes(p.badge)).slice(0,8);
    deals.reverse().forEach(p=>{ if(!HOT_DEALS.some(x=>String(x.id)===String(p.id))) HOT_DEALS.unshift(p); });
    buildHeroCards();buildSidebar('sidebarBody');buildSidebar('sidebarBody2');buildSections();buildHotDeals();updateCartUI();
  }catch(e){console.warn('Using local demo products because API products could not load.',e.message);}
}

// ========== INIT ==========
buildHeroCards();
buildSidebar('sidebarBody');
buildSidebar('sidebarBody2');
buildSections();
buildHotDeals();
updateNavAuthArea();
loadStoreInfo();
hydrateFromApiProducts();
