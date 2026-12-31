const ts = require("typescript");
const fs = require("node:fs");
const assert = require("node:assert/strict");
const read = p => fs.readFileSync(p, "utf8");
const compile = s => ts.transpileModule(s, {compilerOptions:{module:1,target:9,jsx:4}}).outputText;
const server = read("functions/src/index.ts").split("export const checkoutOffers = ")[1];
const fixtures = [
  {code:"PRIVATE",active:true}, {code:"inactive",showAtCheckout:true,active:false},
  {code:"past",active:true,showAtCheckout:true,expiresAt:{toMillis:()=>1}},
  {code:" sale ",active:true,showAtCheckout:true,secret:"hidden"},
  {code:"SALE",active:true,showAtCheckout:true},
];
const db = {collection:()=>({where:()=>({get:async()=>({docs:fixtures.map(c=>({data:()=>c}))})})})};
const handler = Function("getFirestore","HttpsError","onCall",compile("const fn = "+server)+";return fn;")(()=>db,Error,f=>f);
const app = read("app/checkout/index.tsx");
const render = app.slice(app.indexOf("type CartLine ="),app.indexOf("export default function Checkout"));
let effect, rows;
const mockFetch = async (_,opts)=>{
  const body = JSON.parse(opts.body);
  assert.equal(body.action,"quote-coupon");
  assert.equal(body.items[0].size,"M");
  if(body.couponCode==="BAD") return {ok:false,json:async()=>({message:"Minimum not met"})};
  return {ok:true,json:async()=>({coupon:{discountPaise:body.couponCode==="BEST"?2500:1000},amount:9000,subtotal:10000,deliveryPaise:0})};
};
const make = Function("useState","useEffect","httpsCallable","functions","auth","fetch","normalizeCouponCode","require",
  "const exports={}, ActivityIndicator={};"+compile(render)+";return AvailableOffers;");
const View = make(v=>[v,x=>{if(Array.isArray(x)) rows=x;}],f=>{effect=f;},
  ()=>async()=>({data:{codes:["BAD","OK","BEST"]}}),{}, {currentUser:{getIdToken:async()=>"mock"}},
  mockFetch,String,()=>({jsx:()=>null}));
(async()=>{
  await assert.rejects(handler({}));
  assert.deepEqual(await handler({auth:{uid:"test"}}),{codes:["SALE"]});
  View({items:[{id:"1",size:"M",quantity:1}],cartKey:"one"});
  const cleanup=effect();
  await new Promise(resolve=>setImmediate(resolve));
  cleanup();
  assert.deepEqual(rows.map(r=>r.code),["BEST","OK","BAD"]);
  assert.equal(rows[2].message,"Minimum not met");
  assert.equal(rows[0].discountPaise,2500);
  console.log("Offer visibility, quote and ranking checks passed");
})().catch(err=>{console.error(err);process.exitCode=1;});
