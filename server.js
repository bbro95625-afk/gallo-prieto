const path = require("path");
const express = require("express");
const { exec } = require("child_process");

const app = express();
const PORT = process.env.PORT || 3000;
const URL = `http://localhost:${PORT}`;

const menu = require("./data/menu.json");

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));
app.use("/data", express.static(path.join(__dirname, "data")));

app.get("/api/menu", (req, res) => {
  res.json(menu);
});

app.get("/api/info", (req, res) => {
  res.json({
    name: "Gallo Prieto",
    slogan: "Bar & Restaurant",
    description: "Gallo Prieto Bar & Restaurant, en Navarrete, Santiago.",
    address: "Avenida Duarte 259, Navarrete, Santiago, República Dominicana",
    phone: "+1 849-388-4239"
  });
});

const server = app.listen(PORT, () => {
  console.log(`Gallo Prieto está disponible en ${URL}`);

  const command = process.platform === "win32"
    ? `start "" "${URL}"`
    : process.platform === "darwin"
      ? `open "${URL}"`
      : `xdg-open "${URL}"`;

  exec(command);
});

server.on("error", (error) => {
  if (error.code === "EADDRINUSE") {
    console.error(`El puerto ${PORT} ya está en uso. Cierra el servidor anterior o usa otro puerto.`);
  } else {
    console.error(error);
  }
  process.exit(1);
});
