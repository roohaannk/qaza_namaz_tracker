const { getCalendarYearList } = require("./config.service");

const calenderListHandler = async (req, res) => {
  try {
    const years = await getCalendarYearList(req.user.id);

    return res.status(200).json({
      success: true,
      message: "Calendar year list fetched successfully",
      data: years,
    });
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Internal server error",
    });
  }
};

module.exports = { calenderListHandler };
