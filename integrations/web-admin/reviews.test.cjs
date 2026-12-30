const assert = require("node:assert/strict");
const {decision, checks} = require("./SellerProductReviews.js");
const p = {status:"Pending", reviewState:"Pending", ownerId:"seller", name:"Tee",
  category:"shirt", price:400, originalPrice:500, image:"https://example.org/a",
  images:["https://example.org/a"],stock:1,stockBySize:{XS:1,S:0,M:0,L:0,XL:0,XXL:0,XXXL:0}};
assert.equal(decision(p,"Approved","",checks).status,"Active");
assert.equal(decision({...p,stock:0,stockBySize:{...p.stockBySize,XS:0}},"Approved","",checks).status,"Out of Stock");
assert.throws(()=>decision(p,"Approved","",[]));
assert.throws(()=>decision({...p,images:[]},"Approved","",checks));
assert.throws(()=>decision({...p,status:"Rejected"},"Approved","",checks));
for(const reason of ["  ","a".repeat(501)]) assert.throws(()=>decision(p,"Rejected",reason,[]));
assert.equal(decision(p,"Rejected"," Bad photo ",[]).reviewNote,"Bad photo");
console.log("8 checks passed");