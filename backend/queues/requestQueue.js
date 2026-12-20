const { Queue } = require("bullmq");
const IORedis = require("ioredis");

const connection = new IORedis();

const requestQueue = new Queue("api-queue", { connection });

module.exports = requestQueue;