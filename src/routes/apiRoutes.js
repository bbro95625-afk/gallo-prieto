const express = require("express");
const {
  getMenu,
  getRestaurantInfo
} = require("../controllers/restaurantController");

const router = express.Router();

router.get("/menu", getMenu);
router.get("/info", getRestaurantInfo);

module.exports = router;
