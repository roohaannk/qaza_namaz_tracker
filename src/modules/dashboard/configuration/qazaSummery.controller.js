const { getQazaSummary } = require("./config.service");

const qazaSummaryHandler = async (req, res) => {
  try {
    const summary = await getQazaSummary(req.user.id);

    if (!summary) {
      return res.status(404).json({
        success: false,
        message: "Qaza summary not found for this user",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Qaza summary fetched successfully",
      data: summary,
    });
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Internal server error",
    });
  }
};

module.exports = { qazaSummaryHandler };
