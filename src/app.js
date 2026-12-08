const path = require("path");
const express = require("express");

const apiRoutes = require("./routes/apiRoutes");
const pageRoutes = require("./routes/pageRoutes");

const app = express();

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, "../public")));

app.use("/api", apiRoutes);
app.use("/", pageRoutes);

module.exports = app;
