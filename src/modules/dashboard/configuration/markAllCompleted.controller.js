const { markAllComplete} = require("./config.service");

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


module.exports = { markAllCompleted }