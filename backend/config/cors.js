const defaultOrigins = [
  "http://localhost:3003",
  "http://localhost:3000",
  "http://localhost:8080",
];

function getAllowedOrigins() {
  const values = [
    process.env.CORS_ORIGINS,
    process.env.CORS_ORIGIN,
    ...defaultOrigins,
  ].filter(Boolean);

  return new Set(values.flatMap((value) =>
    String(value).split(",").map((origin) => origin.trim()).filter(Boolean)
 ));
}

function originCallback(origin, callback) {
  if (!origin || getAllowedOrigins().has(origin)) {
    callback(null, true);
  } else {
    callback(null, false);
  }
}

const corsOptions = {
  origin: originCallback,
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With", "X-Api-Key"],
  exposedHeaders: ["Content-Length", "Content-Type"],
  optionsSuccessStatus: 204,
};

module.exports = { corsOptions, getAllowedOrigins };
