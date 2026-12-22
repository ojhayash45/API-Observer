require("dotenv").config();
require("./config/tracing");

const http = require("http");
const { Server } = require("socket.io");
const connectDB = require("./config/db");
const app = require("./app");
const { shutdownTracing } = require("./config/tracing");
const { corsOptions } = require("./config/cors");

const port = Number(process.env.PORT || 3000);

async function start() {
  await connectDB();

  const server = http.createServer(app);
  const io = new Server(server, {
    cors: {
      origin: corsOptions.origin,
      credentials: corsOptions.credentials,
      methods: corsOptions.methods,
    },
  });

  io.engine.use(require("cookie-parser")());
  io.use((socket, next) => {
    const deny = { status: () => ({ json: () => next(new Error("Login required")) }) };
    require("./middlewares/requireAuth")(socket.request, deny, next).catch(next);
  });
  app.set("io", io);
  io.on("connection", (socket) => {
    socket.join("user:" + socket.request.user.id);
    const timer = setTimeout(() => socket.disconnect(true), Math.max(0, socket.request.sessionExpiresAt - Date.now()));
    socket.once("disconnect", () => clearTimeout(timer));
  });

  server.listen(port, "0.0.0.0", () => {
    console.log(`API Observability backend listening on port ${port}`);
  });

  const shutdown = async (signal) => {
    console.log(`Received ${signal}; shutting down tracing and HTTP server`);
    await shutdownTracing();
    server.close(() => process.exit(0));
  };

  process.once("SIGTERM", () => shutdown("SIGTERM"));
  process.once("SIGINT", () => shutdown("SIGINT"));
}

start().catch((error) => {
  console.error("Failed to start backend:", error.message);
  process.exit(1);
});