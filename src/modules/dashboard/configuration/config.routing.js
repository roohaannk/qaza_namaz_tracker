const authMiddleware = require("../../../middlewares/auth_middleware");
const markAllCompletedController = require("./markAllCompleted.controller");
const yearRangeController = require("./yearRange.controller");
const monthController = require("./month.controller");

const dayController = require("./day.controller");

const calenderListController = require("./calenderYearList.controller");

const calenderMonthListController = require("./calenderMonthList.controller");

const calenderDayListController = require("./calenderDayList.controller");

const prayerUpdateController = require("./prayerUpdate.controller");

const qazaSummaryController = require("./qazaSummery.controller");

const express = require("express");
const router = express.Router();

router.post(
  "/mark-all-completed",
  authMiddleware,
  markAllCompletedController.markAllCompleted,
);

router.post(
  "/select-year-range",
  authMiddleware,
  yearRangeController.selectYearRangeHandler,
);

router.post("/select-months", authMiddleware, monthController.monthHandler);

router.post("/select-days", authMiddleware, dayController.dayHandler);

router.get(
  "/calender-list",
  authMiddleware,
  calenderListController.calenderListHandler,
);

router.get(
  "/calender-month-list",
  authMiddleware,
  calenderMonthListController.calenderMonthListHandler,
);


router.get("/calender-day-list", authMiddleware , calenderDayListController.calenderDayListHandler);

router.post("/prayer-update", authMiddleware, prayerUpdateController.prayerUpdateHandler);

router.get(
  "/qaza-summary",
  authMiddleware,
  qazaSummaryController.qazaSummaryHandler,
);

module.exports = router;
