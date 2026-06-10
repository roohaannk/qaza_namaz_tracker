const { updatePrayer } = require("./config.service");

const prayerUpdateHandler = async (req, res) => {
  try {
    const { date, prayer, status } = req.body;

    if (!date || !prayer || !status) {
      return res.status(400).json({
        success: false,
        message: "date, prayer and status are required",
      });
    }

    const result = await updatePrayer(req.user.id, { date, prayer, status });

    return res.status(200).json({
      success: true,
      message: "Prayer updated successfully",
      data: result,
    });
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Internal server error",
    });
  }
};

module.exports = { prayerUpdateHandler };
