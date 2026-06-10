const { markAllComplete, selectYearRange } = require("./namaz.service");

const markAllCompleted = async (req, res) => {
  try {
    const result = await markAllComplete(req.user.id);

    return res.status(201).json({
      success: true,
      message: "All namaz records marked as completed",
      data: result,
    });
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Internal server error",
    });
  }
};

const selectYearRangeHandler = async (req, res) => {
  try {
    const { start_year, end_year } = req.body;

    if (!start_year || !end_year) {
      return res.status(400).json({
        success: false,
        message: "start_year and end_year are required",
      });
    }

    const result = await selectYearRange(req.user.id, {
      startYear: start_year,
      endYear: end_year,
    });

    return res.status(201).json({
      success: true,
      message: "Year range selected successfully",
      data: result,
    });
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Internal server error",
    });
  }
};

module.exports = { markAllCompleted, selectYearRangeHandler };
