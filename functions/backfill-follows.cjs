// Run once with project credentials. Default is a dry run.
const {initializeApp} = require("firebase-admin/app");
const {getFirestore} = require("firebase-admin/firestore");
initializeApp();
const db = getFirestore();
async function migrate() {
  let count = 0;
  const apply = process.argv.includes("--apply");
  for await (const row of db.collectionGroup("followedStores").stream()) {
    if (row.ref.parent.parent?.parent.path !== "users" ||
      row.get("sellerId") === row.id) continue;
    if (apply) {
      await row.ref.update({sellerId: row.id}, {lastUpdateTime: row.updateTime});
    }
    count++;
  }
  console.log(apply ? "Updated" : "Would update", count);
}
migrate().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
