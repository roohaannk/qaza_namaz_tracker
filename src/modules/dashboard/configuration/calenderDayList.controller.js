const { getCalendarDayList } = require("./config.service");

const calenderDayListHandler = async (req, res) => {
  try {
    const { year, month } = req.query;

    if (!year || !month) {
      return res.status(400).json({
        success: false,
        message: "year and month query parameters are required",
      });
    }

    const result = await getCalendarDayList(req.user.id, year, month);

    return res.status(200).json({
      success: true,
      message: result.generated
        ? "Calendar days generated and fetched successfully"
        : "Calendar day list fetched successfully",
      data: result,
    });
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Internal server error",
    });
  }
};

module.exports = { calenderDayListHandler };
