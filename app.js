// MOMO MTN. POS — final menu and order workflow.
// Firebase is used for live sharing between cashier and kitchen devices.
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, signInAnonymously } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getFirestore, collection, addDoc, onSnapshot, doc, updateDoc,
  query, orderBy, serverTimestamp, setDoc, runTransaction
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyChonCA_x5ecD3o6buFsdeBm5js6Kjew4E",
  authDomain: "momo-mtn-9a01c.firebaseapp.com",
  projectId: "momo-mtn-9a01c",
  storageBucket: "momo-mtn-9a01c.firebasestorage.app",
  messagingSenderId: "988663160490",
  appId: "1:988663160490:web:f20b13b643800e497afad3",
  measurementId: "G-XTL9B7L1H8"
};

// Full-plate and half-plate prices are configured in the menu and shared by all cashier devices.
const MENU = [
  {id:"kurkure-paneer",category:"Kurkure",name:"Paneer Kurkure",fullPrice:100},
  {id:"kurkure-veg",category:"Kurkure",name:"Veg Kurkure",fullPrice:80},
  {id:"kurkure-cheese-corn",category:"Kurkure",name:"Cheese Corn Kurkure",fullPrice:110},
  {id:"steam-veg",category:"Steam",name:"Veg Steam",fullPrice:60},
  {id:"steam-paneer",category:"Steam",name:"Paneer Steam",fullPrice:70},
  {id:"steam-cheese-corn",category:"Steam",name:"Cheese Corn Steam",fullPrice:100},
  {id:"fry-veg",category:"Fry",name:"Veg Fry",fullPrice:70},
  {id:"fry-paneer",category:"Fry",name:"Paneer Fry",fullPrice:80},
  {id:"fry-cheese-corn",category:"Fry",name:"Cheese Corn Fry",fullPrice:100},
  {id:"afghani-paneer",category:"Gravy – Afghani Style",name:"Paneer Afghani Style",fullPrice:150},
  {id:"afghani-veg",category:"Gravy – Afghani Style",name:"Veg Afghani Style",fullPrice:140},
  {id:"afghani-cheese-corn",category:"Gravy – Afghani Style",name:"Cheese Corn Afghani Style",fullPrice:170},
  {id:"malai-veg",category:"Gravy – Malai",name:"Veg Malai Style",fullPrice:150},
  {id:"malai-paneer",category:"Gravy – Malai",name:"Paneer Malai Style",fullPrice:140},
  {id:"malai-cheese-corn",category:"Gravy – Malai",name:"Cheese Corn Malai Style",fullPrice:170},
  {id:"manchurian-veg",category:"Gravy – Manchurian Style",name:"Veg Manchurian Style",fullPrice:140},
  {id:"manchurian-paneer",category:"Gravy – Manchurian Style",name:"Paneer Manchurian Style",fullPrice:180},
  {id:"manchurian-cheese-corn",category:"Gravy – Manchurian Style",name:"Cheese Corn Manchurian Style",fullPrice:200},
  {id:"ragi-veg",category:"Ragi Style",name:"Veg Ragi Style",fullPrice:90},
  {id:"ragi-paneer",category:"Ragi Style",name:"Paneer Ragi Style",fullPrice:100},
  {id:"ragi-cheese-corn",category:"Ragi Style",name:"Cheese Corn Ragi Style",fullPrice:150},
  {id:"makhani-veg",category:"Makhani",name:"Veg Makhani",fullPrice:120},
  {id:"makhani-paneer",category:"Makhani",name:"Paneer Makhani",fullPrice:150},
  {id:"makhani-cheese-corn",category:"Makhani",name:"Cheese Corn Makhani",fullPrice:170}
];

const HALF_PRICES = {
  "steam-veg":40, "steam-paneer":40, "steam-cheese-corn":40,
  "kurkure-veg":50, "kurkure-paneer":60, "kurkure-cheese-corn":70,
  "afghani-veg":90, "afghani-paneer":100, "afghani-cheese-corn":130,
  "malai-veg":90, "malai-paneer":100, "malai-cheese-corn":130,
  "manchurian-veg":110, "manchurian-paneer":110, "manchurian-cheese-corn":110,
  "makhani-veg":90, "makhani-paneer":100, "makhani-cheese-corn":130
};

const $ = id => document.getElementById(id);
let db=null, orders=[], cart={}, orderType="Dine in", availability={};

function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function money(n){return "₹"+Number(n).toFixed(2).replace(/\.00$/,"");}
function getPrice(item,size){return size==="Full"?item.fullPrice:(HALF_PRICES[item.id]===undefined?null:HALF_PRICES[item.id]);}
function setConnection(s,good=false){$("connection").textContent=s;$("connection").style.color=good?"#477b59":"#8a705a";}
function message(s,error=false){$("orderMessage").textContent=s;$("orderMessage").style.color=error?"#a33":"#3d8056";}
function renderMenu(){
  const categories=[...new Set(MENU.map(x=>x.category))];
  $("menuGrid").innerHTML=categories.map(category=>`<section class="menu-category"><h3 class="category-title">${escapeHtml(category)}</h3><div class="category-items">${MENU.filter(x=>x.category===category).map(item=>`
    <article class="menu-card ${availability[item.id]===false?"sold-out":""}"><div class="product-heading"><h3>${escapeHtml(item.name)}</h3><span class="stock-label">${availability[item.id]===false?"OUT OF STOCK":"AVAILABLE"}</span></div><div class="plate-options">
      <button class="plate" data-add="${item.id}" data-size="Half" ${availability[item.id]===false?"disabled":""}>HALF PLATE<strong>${getPrice(item,"Half")===null?"Price unavailable":"Add · "+money(getPrice(item,"Half"))}</strong></button>
      <button class="plate" data-add="${item.id}" data-size="Full" ${availability[item.id]===false?"disabled":""}>FULL PLATE<strong>${money(item.fullPrice)}</strong></button>
    </div><button class="stock-toggle" data-stock="${item.id}">${availability[item.id]===false?"Mark Available":"Mark Out of Stock"}</button></article>`).join("")}</div></section>`).join("");
}
function renderCart(){
  const entries=Object.entries(cart);
  $("cartItems").innerHTML=entries.length?entries.map(([key,x])=>`<div class="cart-line"><div><strong>${escapeHtml(x.name)} · ${x.size} plate</strong><small>${x.unitPrice===null?"Half-plate price not set":money(x.unitPrice)+" each"} · Quantity: ${x.qty}</small></div><div class="qty-controls"><button data-change="${key}" data-delta="-1">−</button><b>${x.qty}</b><button data-change="${key}" data-delta="1">+</button></div></div>`).join(""):'<p class="empty-copy">Your order is waiting to be filled.</p>';
  const count=entries.reduce((n,[,x])=>n+x.qty,0);
  const missing=entries.some(([,x])=>x.unitPrice===null);
  const total=entries.reduce((n,[,x])=>n+(x.unitPrice===null?0:x.unitPrice*x.qty),0);
  $("itemCount").textContent=count;
  $("grandTotal").textContent=missing?"Set half price":"₹"+total.toFixed(2).replace(/\.00$/,"");
  $("priceNote").textContent=missing?"A price is not configured for one of the selected plate sizes.":"All item prices included.";
  $("placeOrder").disabled=!entries.length||missing||!db;
}
function addItem(id,size){
  const item=MENU.find(x=>x.id===id);if(!item)return;
  if(availability[id]===false){message(item.name+" is out of stock.",true);return;}
  const key=id+"_"+size,price=getPrice(item,size);
  if(price===null){message("This plate-size price is not configured yet.",true);return;}
  if(!cart[key])cart[key]={id,name:item.name,size,qty:0,unitPrice:price};
  cart[key].qty++;renderCart();
}
function changeQty(key,delta){if(!cart[key])return;cart[key].qty+=delta;if(cart[key].qty<=0)delete cart[key];renderCart();}
function orderDate(o){
  return o.createdAt?.toDate ? o.createdAt.toDate() : null;
}
function dateKeyLocal(d){
  return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");
}
function renderSalesHistory(){
  const selected=$("historyDate")?.value || "";
  const shown=orders.filter(o=>{
    const d=orderDate(o);
    return !selected || (d && dateKeyLocal(d)===selected);
  });
  const active=shown.filter(o=>o.status!=="Cancelled");
  $("historyCount").textContent=shown.length;
  $("historySales").textContent=money(active.reduce((n,o)=>n+Number(o.total||0),0));
  $("historyCancelled").textContent=shown.filter(o=>o.status==="Cancelled").length;
  $("historyOrders").innerHTML=shown.length ? shown.map(o=>{
    const d=orderDate(o);
    const when=d?d.toLocaleString([],{day:"2-digit",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit"}):"Time unavailable";
    const items=(o.items||[]).map(i=>`${escapeHtml(i.name)} · ${escapeHtml(i.size)} × ${Number(i.qty)||0}`).join("<br>");
    return `<article class="history-card">
      <div class="history-card-top"><div><strong>Order #${escapeHtml(o.orderNumber||"—")}</strong><small>${when} · ${escapeHtml(o.customerName||"Walk-in")} · ${escapeHtml(o.orderType||"")}</small></div>
      <span class="history-status ${String(o.status||"").toLowerCase()}">${escapeHtml(o.status||"Unknown")}</span></div>
      <div class="history-items">${items || "No item details"}</div>
      <div class="history-card-bottom"><strong>${money(o.total||0)}</strong><button type="button" class="quiet-button" data-print-order="${escapeHtml(o.id)}">Print Bill</button></div>
    </article>`;
  }).join("") : '<div class="empty-state">No orders found for this date.</div>';
}
function printBill(order, popup){
  const w=popup || window.open("","_blank","width=420,height=700");
  if(!w){message("Print window was blocked. Allow pop-ups for this POS and try again.",true);return;}
  const lines=(order.items||[]).map(i=>{
    const qty=Number(i.qty)||0;
    const rate=Number(i.unitPrice)||0;
    return `<tr><td>${escapeHtml(i.name)}<br><small>${escapeHtml(i.size)} plate</small></td><td>${qty}</td><td>${money(rate)}</td><td>${money(rate*qty)}</td></tr>`;
  }).join("");
  const created=order.createdAt?.toDate?order.createdAt.toDate().toLocaleString():"Just now";
  const totalQty=(order.items||[]).reduce((n,i)=>n+(Number(i.qty)||0),0);
  w.document.open();
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Bill #${escapeHtml(order.orderNumber||"")}</title>
    <style>
      @page{size:80mm auto;margin:3mm}
      *{box-sizing:border-box}body{font:13px/1.35 Arial,sans-serif;color:#000;width:72mm;margin:0 auto}
      h1{text-align:center;font-size:20px;margin:0 0 3px}h2{text-align:center;font-size:15px;margin:0 0 8px}
      .rule{border-top:1px dashed #000;margin:7px 0}p{margin:3px 0;font-size:12px}
      table{width:100%;border-collapse:collapse;margin-top:8px;font-size:11px}
      th{text-align:left;border-bottom:1px solid #000;padding:5px 2px}
      td{padding:6px 2px;vertical-align:top;border-bottom:1px dotted #bbb}
      th:nth-child(n+2),td:nth-child(n+2){text-align:right}
      small{font-size:10px}.totals{display:flex;justify-content:space-between;font-weight:bold;font-size:16px;margin-top:9px}
      .foot{text-align:center;margin-top:12px;font-weight:bold;font-size:12px}
    </style></head><body>
    <h1>MOO MOO BUCKS</h1><h2>RECEIPT / CUSTOMER BILL</h2><div class="rule"></div>
    <p><b>BILL NO:</b> ${escapeHtml(order.orderNumber||"—")}</p>
    <p><b>Customer:</b> ${escapeHtml(order.customerName||"Walk-in")}</p>
    <p><b>Order type:</b> ${escapeHtml(order.orderType||"")}</p>
    <p><b>Date &amp; time:</b> ${escapeHtml(created)}</p>
    <div class="rule"></div>
    <table><thead><tr><th>Item</th><th>Qty</th><th>Rate</th><th>Amount</th></tr></thead><tbody>${lines}</tbody></table>
    <div class="rule"></div>
    <p><b>Total quantity:</b> ${totalQty}</p>
    <div class="totals"><span>GRAND TOTAL</span><span>${money(order.total||0)}</span></div>
    <div class="rule"></div><div class="foot">THANK YOU! PLEASE VISIT AGAIN.</div>
    <script>window.onload=()=>{window.focus();window.print();};window.onafterprint=()=>window.close();<\/script>
    </body></html>`);
  w.document.close();
}
function renderTodaySummary(){
  const now=new Date();
  const today=orders.filter(o=>{
    const d=o.createdAt?.toDate?o.createdAt.toDate():null;
    return d && d.getFullYear()===now.getFullYear() && d.getMonth()===now.getMonth() && d.getDate()===now.getDate();
  });
  const active=today.filter(o=>o.status!=="Cancelled");
  const sales=active.reduce((n,o)=>n+Number(o.total||0),0);
  $("todayDate").textContent=now.toLocaleDateString(undefined,{day:"numeric",month:"short",year:"numeric"});
  $("todayOrders").textContent=today.length;
  $("todaySales").textContent=money(sales);
  $("todayCompleted").textContent=today.filter(o=>o.status==="Ready"||o.status==="Completed").length;
  $("todayPending").textContent=today.filter(o=>o.status==="New"||o.status==="Preparing").length;
  $("todayCancelled").textContent=today.filter(o=>o.status==="Cancelled").length;
  const popular={};active.forEach(o=>(o.items||[]).forEach(i=>popular[i.name]=(popular[i.name]||0)+Number(i.qty||0)));
  const best=Object.entries(popular).sort((a,b)=>b[1]-a[1])[0];
  $("bestSeller").textContent=best?`${best[0]} (${best[1]} plates)`:"—";
}
async function toggleStock(id){
  if(!db){message("Firebase connect hone ke baad stock status save hoga.",true);return;}
  const next=availability[id]===false;
  try{await setDoc(doc(db,"products",id),{available:next,updatedAt:serverTimestamp()},{merge:true});}
  catch(e){console.error(e);message("Stock update failed. Check Firestore rules.",true);}
}
async function bulkOutOfStock(flavour){
  if(!db){message("Firebase connect hone ke baad bulk stock save hoga.",true);return;}
  const suffix=flavour==="Cheese Corn"?"cheese-corn":flavour.toLowerCase();
  const items=MENU.filter(item=>item.id.endsWith("-"+suffix));
  if(!items.length){message("No matching items found.",true);return;}
  try{
    await Promise.all(items.map(item=>setDoc(doc(db,"products",item.id),{available:false,updatedAt:serverTimestamp()},{merge:true})));
    message(`All ${flavour} items marked Out of Stock.`);
  }catch(e){console.error(e);message(`Could not update all ${flavour} items. Check Firestore rules.`,true);}
}
function renderKitchen(){
  const groups={New:$("newOrders"),Preparing:$("preparingOrders"),Ready:$("readyOrders")};
  const counts={New:$("newCount"),Preparing:$("preparingCount"),Ready:$("readyCount")};
  Object.entries(groups).forEach(([status,el])=>{
    const list=orders.filter(o=>o.status===status);counts[status].textContent=list.length;el.innerHTML="";
    if(!list.length)el.innerHTML='<div class="empty-state">No orders here yet</div>';
    list.forEach(order=>{
      const card=document.createElement("article");card.className="order-card";
      const next=status==="New"?"Preparing":status==="Preparing"?"Ready":null;
      const time=order.createdAt?.toDate?order.createdAt.toDate().toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"}):"Just now";
      const total=(order.items||[]).reduce((n,i)=>n+(Number(i.unitPrice)||0)*i.qty,0);
      card.innerHTML=`<div class="order-top"><span>ORDER #${escapeHtml(order.orderNumber||"—")}</span><span>${status.toUpperCase()}</span></div><div class="order-meta">${escapeHtml(order.customerName||"Walk-in")} · ${escapeHtml(order.orderType||"")} · ${time}</div><ul>${(order.items||[]).map(i=>`<li>${escapeHtml(i.name)} — ${escapeHtml(i.size)} × ${i.qty}</li>`).join("")}</ul><div class="order-total">Total: ${money(total)}</div>${next?`<button class="status-button" data-status="${order.id}" data-next="${next}">Mark ${next}</button><button class="cancel-button" data-status="${order.id}" data-next="Cancelled">Cancel order</button>`:'<div class="ready-note">Ready for collection</div>'}`;
      el.appendChild(card);
    });
  });
}
async function placeOrder(){
  const items=Object.values(cart);if(!items.length)return;
  if(!db){message("Firebase is not connected. Follow the setup guide in README.",true);return;}
  if(items.some(i=>i.unitPrice===null)){message("Set all half-plate prices before sending.",true);return;}
  $("placeOrder").disabled=true;
  // Open the print context directly inside the user's click gesture so browsers
  // are less likely to block it after the Firebase transaction completes.
  const kotWindow=window.open("","_blank","width=420,height=700");
  try{
    // Local calendar date; Firestore transaction prevents duplicate numbers
    // when multiple cashier devices place orders at the same time.
    const now=new Date();
    const dateKey=[now.getFullYear(),String(now.getMonth()+1).padStart(2,"0"),String(now.getDate()).padStart(2,"0")].join("-");
    const counterRef=doc(db,"dailyOrderCounters",dateKey);
    const orderRef=doc(collection(db,"orders"));
    const total=items.reduce((n,i)=>n+i.unitPrice*i.qty,0);
    let orderNumber;
    await runTransaction(db,async transaction=>{
      const counterSnap=await transaction.get(counterRef);
      orderNumber=Number(counterSnap.exists()?counterSnap.data().lastNumber||0:0)+1;
      transaction.set(counterRef,{dateKey,lastNumber:orderNumber,updatedAt:serverTimestamp()});
      transaction.set(orderRef,{orderNumber:String(orderNumber),dateKey,customerName:$("customerName").value.trim()||"Walk-in",orderType,items,total,status:"New",createdAt:serverTimestamp()});
    });
    const savedOrder={orderNumber:String(orderNumber),dateKey,customerName:$("customerName").value.trim()||"Walk-in",orderType,items:items.map(i=>({...i})),total,status:"New",createdAt:{toDate:()=>new Date()}};
    cart={};$("customerName").value="";renderCart();message(`Order #${orderNumber} sent to kitchen.`);
    printBill(savedOrder,kotWindow);
  }catch(e){if(kotWindow)kotWindow.close();console.error(e);message("Could not send order. Check Firebase setup and internet.",true);}
  finally{renderCart();}
}
async function changeStatus(id,status){try{await updateDoc(doc(db,"orders",id),{status});}catch(e){console.error(e);alert("Status update failed. Check internet and Firebase rules.");}}
async function startFirebase(){
  try{
    const app=initializeApp(firebaseConfig);
    const auth=getAuth(app);
    db=getFirestore(app);
    setConnection("Signing in securely…");
    renderCart();
    // Firestore rules require an authenticated session. Anonymous sign-in
    // gives this POS a Firebase-authenticated session without customer accounts.
    await signInAnonymously(auth);
    setConnection("Connecting to live orders…");
    onSnapshot(query(collection(db,"orders"),orderBy("createdAt","desc")),snap=>{
      orders=snap.docs.map(d=>({id:d.id,...d.data()}));
      setConnection("Live · Synced",true);
      renderKitchen();renderCart();renderTodaySummary();renderSalesHistory();
    },e=>{
      console.error(e);setConnection("Database connection error");
      message("Firestore access failed. Check that the published rules allow signed-in users.",true);
    });
    onSnapshot(collection(db,"products"),snap=>{
      availability={};snap.docs.forEach(d=>availability[d.id]=d.data().available!==false);
      renderMenu();
    },e=>{console.error(e);message("Could not load product availability. Check Firestore rules.",true);});
  }catch(e){
    console.error(e);
    db=null;
    setConnection(e.code==="auth/operation-not-allowed"?"Enable Anonymous sign-in":"Firebase connection failed");
    renderCart();
  }
}

document.querySelectorAll(".tab").forEach(btn=>btn.addEventListener("click",()=>{
  document.querySelectorAll(".tab").forEach(b=>b.classList.toggle("active",b===btn));
  ["cashier","kitchen","history"].forEach(view=>$(`${view}View`).classList.toggle("hidden",btn.dataset.view!==view));
  if(btn.dataset.view==="history")renderSalesHistory();
}));
$("historyDate").addEventListener("change",renderSalesHistory);
$("clearHistoryDate").addEventListener("click",()=>{$("historyDate").value="";renderSalesHistory();});
$("historyOrders").addEventListener("click",e=>{
  const b=e.target.closest("[data-print-order]");
  if(!b)return;
  const order=orders.find(o=>o.id===b.dataset.printOrder);
  if(order)printBill(order);
});
document.querySelectorAll("[data-order-type]").forEach(btn=>btn.addEventListener("click",()=>{orderType=btn.dataset.orderType;document.querySelectorAll("[data-order-type]").forEach(b=>b.classList.toggle("selected",b===btn));}));
$("menuGrid").addEventListener("click",e=>{const stock=e.target.closest("[data-stock]");if(stock){toggleStock(stock.dataset.stock);return;}const b=e.target.closest("[data-add]");if(b&&!b.disabled)addItem(b.dataset.add,b.dataset.size);});
$("bulkStock").addEventListener("click",e=>{const b=e.target.closest("[data-bulk-stock]");if(b)bulkOutOfStock(b.dataset.bulkStock);});
$("cartItems").addEventListener("click",e=>{const b=e.target.closest("[data-change]");if(b)changeQty(b.dataset.change,Number(b.dataset.delta));});
$("clearCart").addEventListener("click",()=>{cart={};renderCart();message("");});$("placeOrder").addEventListener("click",placeOrder);
document.addEventListener("click",e=>{const b=e.target.closest("[data-status]");if(b)changeStatus(b.dataset.status,b.dataset.next);});
renderMenu();renderCart();renderKitchen();renderTodaySummary();startFirebase();
