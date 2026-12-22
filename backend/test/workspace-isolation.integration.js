// Run from the repository root with local MongoDB and both npm dependency sets installed.
const assert = require("node:assert/strict");
const { test } = require("node:test");
const { randomUUID } = require("node:crypto");
const { spawn } = require("node:child_process");
const http = require("node:http");
const { once } = require("node:events");
const mongoose = require("mongoose");
const { io } = require("../../frontend/node_modules/socket.io-client");

test("workspace records and live events stay with the signed-in user", { timeout: 60000 }, async t => {
  const dbName = "isolation_" + randomUUID().replaceAll("-", "");
  const uri = "mongodb://127.0.0.1:27017/" + dbName;
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 4000 });
  t.after(async () => {
    if (mongoose.connection.name === dbName) await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });
  const mock = http.createServer((req, res) => {
    res.writeHead(200, { "content-type": "application/json" });
    res.end('{"ok":true}');
  });
  mock.listen(0, "127.0.0.1");
  await once(mock, "listening");
  const target = "http://127.0.0.1:" + mock.address().port;
  const port = 20000 + Math.floor(Math.random() * 10000);
  const base = "http://127.0.0.1:" + port;
  const child = spawn(process.execPath, ["server.js"], {
    cwd: require("node:path").resolve(__dirname, ".."),
    env: { ...process.env, PORT: String(port), MONGO_URI: uri, AUTH_JWT_SECRET: randomUUID(),
      NODE_ENV: "test", OWNER_IP: "", COOKIE_SECURE: "false", HISTORY_REQUIRE_AUTH: "false",
      EXECUTION_ORIGINS: "", ALLOW_LOCAL_DEMO_TARGETS: "true", OTEL_SDK_DISABLED: "true",
      JAEGER_QUERY_URL: target }, stdio: ["ignore", "pipe", "inherit"]
  });
  const clients = [];
  t.after(() => {
    clients.forEach(s => s.disconnect());
    child.kill();
    mock.close();
  });
  await new Promise((resolve, reject) => {
    child.stdout.on("data", chunk => { if (chunk.toString().includes("listening")) resolve(); });
    child.once("exit", () => reject(Error("Could not start test API")));
  });
  async function account() {
    const r = await fetch(base + "/api/auth/register", {method:"POST",headers:{"Content-Type":"application/json"},
      body: JSON.stringify({name:"Isolation check",email: randomUUID()+"@example.invalid",password:randomUUID()})});
    assert.equal(r.status, 201);
    const cookie = r.headers.get("set-cookie").split(";")[0];
    const user = (await r.json()).user;
    const socket = io(base, {extraHeaders:{Cookie:cookie},transports:["websocket"],forceNew:true});
    clients.push(socket);
    await once(socket, "connect");
    const events = [];
    socket.onAny(name => events.push(name));
    async function api(path, method="GET", data, status=200) {
      const res = await fetch(base + "/api/" + path,{method,headers:{cookie,"Content-Type":"application/json"},
        body:JSON.stringify(data)});
      assert.equal(res.status,status,method+" "+path);
      if(status!==204) return res.json();
    }
    return {api,user,events};
  }
  const a=await account(), b=await account();
  await mongoose.connection.collection("logs").insertOne({createdAt:new Date(),url:"legacy"});
  const c=await a.api("collections","POST",{name:"Private",ownerId:b.user.id});
  const saved=await a.api("requests/save/"+c._id,"POST",{method:"GET",url:target,ownerId:b.user.id});
  assert.equal(saved.ownerId,a.user.id);
  assert.equal((await a.api("collections/"+c._id+"/requests")).length,1);
  assert.deepEqual(await b.api("collections"),[]);
  await b.api("collections/"+c._id+"/requests","GET",undefined,404);
  await b.api("collections/"+c._id,"DELETE",undefined,404);
  await b.api("requests/save/"+c._id,"POST",{},404);
  await b.api("requests","POST",{collectionId:c._id},404);
  await b.api("requests/"+saved._id+"/run","POST",{},404);
  await a.api("requests/"+saved._id+"/run","POST",{});
  const actual=await a.api("requests/execute","POST",{url:target+"/a",ownerId:b.user.id});
  assert.equal(actual.status,200);
  const logs=await a.api("logs");
  assert.equal(logs.length,2);
  assert.deepEqual(await b.api("request-history"),[]);
  await b.api("logs/"+logs[0]._id,"GET",undefined,404);
  await b.api("request-history/"+logs[0]._id,"DELETE",undefined,404);
  await b.api("traces/"+actual.traceId,"GET",undefined,404);
  assert.equal((await b.api("logs/stats")).totalRequests,0);
  const dash=await b.api("analytics");
  assert.equal(dash.overview.totalRequests,0);
  assert.deepEqual(dash.endpoints,[]);
  assert.equal((await a.api("analytics")).overview.totalRequests,2);
  await b.api("requests/execute","POST",{url:"invalid"},400);
  assert.equal((await b.api("logs")).length,1);
  assert.equal((await a.api("logs/stats")).totalRequests,2);
  assert.deepEqual(a.events,["api-started","api-finished"]);
  assert.deepEqual(b.events,[]);
  await a.api("logs/"+logs[0]._id,"DELETE");
  assert.equal((await a.api("logs")).length,1);
});
