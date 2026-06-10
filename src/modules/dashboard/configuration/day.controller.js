const { selectDays } = require("./config.service");

const dayHandler = async (req, res) => {
  try {
    const { year, month, days } = req.body;

    if (
      !year ||
      !month ||
      !days ||
      !Array.isArray(days) ||
      days.length === 0
    ) {
      return res.status(400).json({
        success: false,
        message: "year, month and days array are required",
      });
    }

    const result = await selectDays(req.user.id, {
      year,
      month,
      selectedDays: days,
    });

    return res.status(201).json({
      success: true,
      message: "Days selected successfully",
      data: result,
    });
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Internal server error",
    });
  }
};

module.exports = { dayHandler };
