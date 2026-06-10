const { selectMonths } = require("./config.service");

const monthHandler = async (req, res) => {
  try {
    const { year, months } = req.body;

    if (!year || !months || !Array.isArray(months) || months.length === 0) {
      return res.status(400).json({
        success: false,
        message: "year and months array are required",
      });
    }

    const result = await selectMonths(req.user.id, {
      year,
      selectedMonths: months,
    });

    return res.status(201).json({
      success: true,
      message: "Months selected successfully",
      data: result,
    });
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Internal server error",
    });
  }
};

module.exports = { monthHandler };
