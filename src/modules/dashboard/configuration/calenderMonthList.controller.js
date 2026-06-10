const { getCalendarMonthList } = require("./config.service");

const calenderMonthListHandler = async (req, res) => {
  try {
    const { year } = req.query;

    if (!year) {
      return res.status(400).json({
        success: false,
        message: "year query parameter is required",
      });
    }

    const result = await getCalendarMonthList(req.user.id, year);

    return res.status(200).json({
      success: true,
      message: result.generated
        ? "Calendar months generated and fetched successfully"
        : "Calendar month list fetched successfully",
      data: result,
    });
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Internal server error",
    });
  }
};

module.exports = { calenderMonthListHandler };
