const { selectYearRange } = require("./config.service");

const selectYearRangeHandler = async (req, res) => {
  try {
    const { years } = req.body;

    if (!years || !Array.isArray(years) || years.length === 0) {
      return res.status(400).json({
        success: false,
        message: "years array is required and must not be empty",
      });
    }

    const result = await selectYearRange(req.user.id, {
      selectedYears: years,
    });

    return res.status(201).json({
      success: true,
      message: "Years selected successfully",
      data: result,
    });
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Internal server error",
    });
  }
};

module.exports = { selectYearRangeHandler };
