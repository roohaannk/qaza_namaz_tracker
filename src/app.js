const express = require("express");
const registerRoutes = require("./modules/auth/register/register.routes");
const loginRoutes = require("./modules/auth/login/login.routes");
const configRoutes = require("./modules/dashboard/configuration/config.routing");

const app = express();

app.use(express.json());
app.use("/api/auth", registerRoutes);
app.use("/api/auth", loginRoutes);
app.use("/api/modules", configRoutes);

module.exports = app;
