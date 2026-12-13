// Đổi URL ảnh tuyệt đối trỏ vào máy dev thành đường dẫn tương đối /uploads/...
// Chỉ sửa http(s)://<host nội bộ>[:cổng]/uploads/...; giữ nguyên ảnh ngoài.
// Chạy thử: mongosh socialhub --quiet --file migrate-image-urls.js
// Chạy thật (PowerShell): $env:APPLY="1"; mongosh socialhub --quiet --file migrate-image-urls.js

const APPLY = typeof process !== "undefined" && process.env && process.env.APPLY === "1";
const COLLECTIONS = ["users", "conversations", "posts", "messages", "notifications"];

const INTERNAL_URL = new RegExp(
  "^https?://(?:localhost|127\\.0\\.0\\.1|10(?:\\.\\d{1,3}){3}|192\\.168(?:\\.\\d{1,3}){2}|172\\.(?:1[6-9]|2\\d|3[01])(?:\\.\\d{1,3}){2})(?::\\d+)?(/uploads/\\S*)$",
  "i"
);

function isPlain(value) {
  if (value === null || typeof value !== "object") return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function rewrite(value) {
  if (typeof value === "string") {
    const match = value.match(INTERNAL_URL);
    return match ? match[1] : value;
  }
  if (Array.isArray(value)) return value.map(rewrite);
  if (isPlain(value)) {
    const rewritten = {};
    Object.keys(value).forEach((key) => {
      rewritten[key] = rewrite(value[key]);
    });
    return rewritten;
  }
  return value;
}

print("Chế độ:", APPLY ? "CHẠY THẬT (sẽ ghi vào DB)" : "CHẠY THỬ (không ghi gì)");
let totalDocuments = 0;
let totalFields = 0;

COLLECTIONS.forEach((collectionName) => {
  if (!db.getCollectionNames().includes(collectionName)) return;
  let documents = 0;
  let fields = 0;
  const examples = [];

  db.getCollection(collectionName).find().forEach((document) => {
    const updates = {};
    Object.keys(document).forEach((key) => {
      if (key === "_id") return;
      const before = document[key];
      const after = rewrite(before);
      if (JSON.stringify(before) !== JSON.stringify(after)) {
        updates[key] = after;
        fields++;
        if (examples.length < 3) {
          examples.push(
            key + ": " + JSON.stringify(before).slice(0, 110) +
            "  ->  " + JSON.stringify(after).slice(0, 110)
          );
        }
      }
    });

    if (Object.keys(updates).length) {
      documents++;
      if (APPLY) {
        db.getCollection(collectionName).updateOne(
          { _id: document._id },
          { $set: updates }
        );
      }
    }
  });

  totalDocuments += documents;
  totalFields += fields;
  print(
    "  " + collectionName + ": " + documents + " document, " + fields +
    " trường " + (APPLY ? "đã đổi" : "sẽ đổi")
  );
  examples.forEach((example) => print("     vd " + example));
});

print(
  "Tổng:", totalDocuments, "document,", totalFields, "trường",
  APPLY ? "đã đổi" : "sẽ đổi"
);
if (!APPLY) print('Để chạy thật: $env:APPLY="1"; mongosh socialhub --quiet --file migrate-image-urls.js');
