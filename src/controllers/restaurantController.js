const menu = require("../../data/menu.json");

const restaurantInfo = {
  name: "Gallo Prieto",
  slogan: "Bar & Restaurant",
  description: "Gallo Prieto Bar & Restaurant, en Navarrete, Santiago.",
  address: "Avenida Duarte 259, Navarrete, Santiago, República Dominicana",
  phone: "+1 849-388-4239"
};

function getMenu(req, res) {
  res.json(menu);
}

function getRestaurantInfo(req, res) {
  res.json(restaurantInfo);
}

module.exports = { getMenu, getRestaurantInfo };
