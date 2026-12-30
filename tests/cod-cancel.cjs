const assert = require("node:assert/strict");
const ts = require("typescript");
const fs = require("node:fs");
const source = fs.readFileSync("functions/src/market.ts","utf8");
const {outputText} = ts.transpileModule(source,{compilerOptions:{module:1,target:9}});
let order, products;
const db = {
  collection: name => ({doc: id => ({name,id,get:async()=>({exists:false,get:()=>false})})}),
  runTransaction: async cb => {
    const writes = [];
    await cb({
      get:async()=>({data:()=>order}),
      getAll:async(...refs)=>refs.map(ref=>({ref,id:ref.id,data:()=>products[ref.id]})),
      update:(ref,data)=>writes.push(()=>Object.assign(ref.name==="orders"?order:products[ref.id],data)),
      create:()=>{}
    });
    writes.forEach(write=>write());
  }
};
const out = {};
const mocks = {
  "firebase-functions/v2/https":{onCall:f=>f,HttpsError:class extends Error{}},
  "firebase-functions/v2/firestore":{onDocumentUpdated:()=>{}},
  "firebase-admin/firestore":{getFirestore:()=>db,FieldValue:{serverTimestamp:()=>1}},
  "firebase-admin/auth":{}
};
new Function("exports","require",outputText)(out,k=>mocks[k]||require(k));
const cancel = (uid="u")=>out.marketplace({auth:{uid,token:{}},data:{action:"cancelCOD",order:"o"}});
(async()=>{
  const line={id:"a",size:"S",quantity:1,sellerId:"s"};
  order={userId:"u",paymentMethod:"COD",paymentStatus:"Pending",status:"Placed",
    items:[line,line,{...line,id:"b",size:"UK 7"}]};
  products={a:{ownerId:"s",stockBySize:{S:0},status:"Out of Stock"},
    b:{ownerId:"other",stockBySize:{"UK 7":1,"UK 8":2},status:"Active"}};
  await assert.rejects(cancel("other"));
  await assert.rejects(cancel());
  assert.equal(products.a.stockBySize.S,0);
  products.b.ownerId="s";
  order.status="Packed";
  await assert.rejects(cancel());
  order.status="Placed";
  order.paymentStatus="Paid";
  await assert.rejects(cancel());
  order.paymentStatus="Pending";
  await cancel();
  await cancel();
  assert.equal(order.status,"Cancelled");
  assert.equal(products.a.stockBySize.S,2);
  assert.equal(products.a.status,"Active");
  assert.equal(products.b.stock,4);
  const items = [{...line,price:100,quantity:2},{...line,size:"M",price:100},
    {...line,id:"b",size:"UK 7",price:199.99}];
  order={userId:"u",paymentMethod:"COD",paymentStatus:"Pending",status:"Placed",
    items,subtotal:499.99,deliveryCharge:50,total:549.99};
  const data={action:"cancelCODItem",order:"o",product:"a",size:"S",index:0,
    quantity:2,count:3,total:549.99,newTotalPaise:34999};
  const remove=(changes={},uid="u")=>out.marketplace({auth:{uid,token:{}},data:{...data,...changes}});
  await assert.rejects(remove({},"visitor"));
  await assert.rejects(remove({index:1}));
  await assert.rejects(remove({newTotalPaise:1}));
  order.couponCode="X";
  await assert.rejects(remove());
  delete order.couponCode;
  order.status="Packed";
  await assert.rejects(remove());
  order.status="Placed";
  products.a.stockBySize.M=0;
  assert.equal(products.a.stockBySize.S,2);
  await remove();
  assert.equal(order.status,"Placed");
  assert.equal(order.total,349.99);
  assert.equal(order.subtotal,299.99);
  assert.equal(order.deliveryCharge,50);
  assert.deepEqual(order.items,items.slice(1));
  assert.deepEqual(order.cancelledItems,[items[0]]);
  await assert.rejects(remove());
  await cancel();
  await cancel();
  assert.deepEqual(products.a.stockBySize,{S:4,M:1});
  assert.equal(products.b.stock,5);
  console.log("COD cancellation checks passed");
})().catch(e=>{console.error(e);process.exitCode=1});
