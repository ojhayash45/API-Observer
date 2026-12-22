db.getSiblingDB("api-observability").createUser({
  user: "observer",
  pwd: process.env.DB_PASSWORD,
  roles: [{ role: "readWrite", db: "api-observability" }]
});
