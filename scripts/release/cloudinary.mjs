import { createRequire } from "node:module";
import { resolve } from "node:path";
import { Writable } from "node:stream";
const require = createRequire(resolve("package.json"));
const cloud = require("cloudinary").v2;
cloud.uploader.upload_stream = (options, callback) => {
  const chunks = [];
  return new Writable({ write(chunk, encoding, done) {
    chunks.push(chunk);
    done();
  }, final(done) {
    callback(null, { secure_url: "https://images.example.test/" + Buffer.concat(chunks).toString("hex") + ".png", public_id: options.folder + "/" + crypto.randomUUID() });
    done();
  } });
};
cloud.uploader.destroy = async () => ({ result: "ok" });
